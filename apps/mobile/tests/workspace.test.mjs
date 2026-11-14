import test from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../src/api.ts';
import { captureRecord, canAmend, csvExport } from '../src/workspace-api.ts';
import { notebookRecord, queueOutcome } from '../src/notebook-model.ts';
const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const config={baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'};
const time='2026-11-13T08:00:00.000Z',next='2026-11-13T08:00:01.000Z';
const record={id,asset_id:id,captured_by:id,capture_type:'TRAFFIC_COUNT',capture_profile:'road-linear',status:'Staged',payload:{counts:{cars:0}},evidence_ids:[id],source_context:{},updated_at:time,captured_at:time,idempotency_key:id};
const json=(value,status=200)=>new Response(JSON.stringify(value),{status});
test('capture history is bounded, optionally scoped and never sends client tenant identity',async()=>{
 const api=createApi(config,async(url,options)=>{assert.deepEqual(Object.fromEntries(new URL(url).searchParams),{limit:'25',offset:'25',assetId:id,mine:'1'});assert.equal(options.headers.Authorization,'Bearer session');return json({items:[record],limit:25,offset:25});});
 assert.equal((await api.captureHistory('session',25,id,true)).items[0].id,id);
 const wrong=createApi(config,async()=>json({items:[{...record,asset_id:other}],limit:25,offset:0}));
 await assert.rejects(wrong.captureHistory('session',0,id),{code:'INVALID_RESPONSE'});
});
test('malformed capture dates and states are rejected rather than displayed as saved',()=>{
 assert.throws(()=>captureRecord({...record,status:'Approved'}),{code:'INVALID_RESPONSE'});
 assert.throws(()=>captureRecord({...record,updated_at:'bad'}),{code:'INVALID_RESPONSE'});
});
test('amendments preserve the original version check, correction reason and original GPS choice',async()=>{
 const api=createApi(config,async(url,options)=>{assert.equal(options.method,'PATCH');assert.equal(url,config.baseUrl+'/api/domain-captures/'+id+'/amend');assert.deepEqual(JSON.parse(options.body),{payload:{counts:{cars:1}},reason:'Correct observed count',expectedUpdatedAt:time,removeRecordedPosition:false});return json({capture:{...record,updated_at:next,payload:{counts:{cars:1}}}});});
 assert.equal((await api.amendCapture('session',captureRecord(record),{counts:{cars:1}},'Correct observed count')).updated_at,next);
 const never=createApi(config,async()=>assert.fail('must not fetch'));
 await assert.rejects(never.amendCapture('session',captureRecord({...record,status:'Delivered'}),{},'Reason given'),{code:'AMENDMENT_REASON_REQUIRED'});
});
test('amendment access remains staged, author scoped and read-only for Viewer',()=>{
 const row=captureRecord(record);assert.equal(canAmend('Field Verifier',id,row),true);assert.equal(canAmend('Field Verifier',other,row),false);assert.equal(canAmend('Viewer',id,row),false);assert.equal(canAmend('Administrator',other,{...row,status:'Delivered'}),false);
});
test('governed decisions refuse self approval and verify the decision receipt',async()=>{
 const item={id,type:'Disposal',maker_id:other,status:'Pending'};
 const api=createApi(config,async(url,options)=>{assert.equal(url,config.baseUrl+'/api/disposals/'+id+'/decision');assert.deepEqual(JSON.parse(options.body),{decision:'Rejected',comment:'Source evidence is incomplete.'});return json({...item,status:'Rejected'});});
 assert.equal((await api.decideApproval('session',item,id,'Rejected','Source evidence is incomplete.')).status,'Rejected');
 await assert.rejects(api.decideApproval('session',{...item,maker_id:id},id,'Approved','Inspected evidence carefully.'),{code:'SELF_APPROVAL_BLOCKED'});
});
test('engineering decisions use the correct signed route and block the original author',async()=>{
 const source=captureRecord({...record,capture_type:'TMH19_STRUCTURE_INSPECTION',capture_profile:'civil-structure'});
 const api=createApi(config,async(url,options)=>{assert.equal(url,config.baseUrl+'/api/roads/tender/tmh19/inspections/'+id+'/review');assert.deepEqual(JSON.parse(options.body),{decision:'Approved',reviewerNote:'Original photos and DERU checked.',engineerSignoffRef:'Signed engineer reference 123'});return json({item:{capture_id:id,decision:'Approved'}});});
 await api.reviewAssessment('session',source,other,'Approved','Original photos and DERU checked.','Signed engineer reference 123');
 await assert.rejects(api.reviewAssessment('session',source,id,'Approved','Original photos and DERU checked.','Signed engineer reference 123'),{code:'SELF_APPROVAL_BLOCKED'});
});
test('TMH9 preview never becomes an approval request',async()=>{
 const api=createApi(config,async(url,options)=>{assert.equal(url,config.baseUrl+'/api/roads/engineering/preview');assert.deepEqual(JSON.parse(options.body),{draftId:id,methodologyId:other});return json({draftId:id,official:false,reviewRequired:true,value:'50'});});
 assert.equal((await api.previewRoad('session',id,other)).official,false);
});
test('mobile capability flags fail closed when the guards are not verified',async()=>{
 const api=createApi(config,async()=>json({reviewSourceGuards:'true',transactionalApprovals:false,evidenceDownloadTickets:true}));assert.deepEqual(await api.mobileCapabilities('session'),{integrationProbeOnly:false,tmh9Amendments:false,reviewSourceGuards:false,transactionalApprovals:false,evidenceDownloadTickets:true});
});
test('CSV exports quote data, preserve zero and neutralise spreadsheet formula cells',()=>{
 const csv=csvExport([{name:'=HYPERLINK("evil")',count:0,note:'a,b\nc'}],['name','count','note']);assert.match(csv,/"'=HYPERLINK\(""evil""\)"/);assert.match(csv, /"0"/);assert.match(csv,/"a,b\nc"/);
});
const draft=()=>({id,generation:1,data:{kind:'assessment',assetId:id,assetTag:'R1',captureProfile:'road-linear',captureType:'TRAFFIC_COUNT',state:'Draft',updatedAt:time,form:{asset:{id,asset_tag:'R1',name:'Road',capture_profile:'road-linear'},values:{count_cars:''},surface:'Paved',attributes:{},observations:{},evidence:[id]}}});
test('encrypted notebook recovery binds the form to its original asset and keeps blanks',()=>{
 assert.equal(notebookRecord(draft()).data.form.values.count_cars,'');
 const wrong=draft();wrong.data.form.asset.id=other;assert.throws(()=>notebookRecord(wrong),/asset binding/);
});
test('queued submissions cannot change asset or idempotency identity during recovery',()=>{
 const row=draft();row.data.state='Queued';row.data.submission={assetId:id,captureProfile:'road-linear',captureType:'TRAFFIC_COUNT',payload:{counts:{cars:0}},evidenceIds:[id],idempotencyKey:id};assert.equal(notebookRecord(row).data.state,'Queued');row.data.submission.idempotencyKey=other;assert.throws(()=>notebookRecord(row),/binding/);
});
test('uncertain network outcomes retain the frozen submission; definite rejections require correction',()=>{
 assert.equal(queueOutcome({status:0}),'Uncertain');assert.equal(queueOutcome({status:503}),'Uncertain');assert.equal(queueOutcome({status:409}),'Conflict');assert.equal(queueOutcome({status:422}),'Conflict');
 const row=draft();row.data.state='Received';assert.throws(()=>notebookRecord(row));
});
test('original download uses a verified storage URL and never forwards API credentials',async()=>{
 let calls=0;const bytes=new Uint8Array([1,2,3]);
 const api=createApi(config,async(url,options)=>{
  if(calls++===0){assert.equal(options.headers.Authorization,'Bearer session');assert.match(url,/download-ticket$/);return json({evidenceId:id,assetId:id,url:'https://example.invalid/storage/v1/object/sign/evidence/file?token=signed',sha256:'a'.repeat(64),sizeBytes:3,filename:'photo.jpg',contentType:'image/jpeg'});}
  assert.equal(options.headers,undefined);assert.equal(options.redirect,'error');assert.match(url,/\/storage\/v1\/object\/sign\//);return new Response(bytes);
 });
 assert.equal((await api.evidenceDownload('session',id,id)).bytes.byteLength,3);assert.equal(calls,2);
});
test('original download tickets cannot exfiltrate credentials or files to other origins',async()=>{
 let calls=0;const api=createApi(config,async()=>{calls++;return json({evidenceId:id,assetId:id,url:'https://evil.invalid/storage/v1/object/sign/file',sha256:'a'.repeat(64),sizeBytes:3,filename:'photo.jpg',contentType:'image/jpeg'});});
 await assert.rejects(api.evidenceDownload('session',id,id),{code:'INVALID_RESPONSE'});assert.equal(calls,1);
});
test('admin updates use role changes rather than client permission arrays',async()=>{
 const api=createApi(config,async(url,options)=>{assert.equal(options.method,'PATCH');assert.deepEqual(JSON.parse(options.body),{role:'Viewer',active:true});return json({id,role:'Viewer',active:true});});
 assert.equal((await api.updateUser('session',id,{role:'Viewer',active:true})).role,'Viewer');
});

// Recovery model checks exercise interrupted and cross-record journals without claiming native Keychain acceptance.

test('assignment creation uses server scheduling without client status/tenant overrides',async()=>{
 const api=createApi(config,async(url,options)=>{assert.equal(url,config.baseUrl+'/api/road-field-assignments');assert.deepEqual(JSON.parse(options.body),{assetId:id,assigneeId:other,dueAt:null,notes:'Inspect after rain'});return json({assignment:{id,asset_id:id,assignee_id:other,status:'Assigned'}});});
 assert.equal((await api.createAssignment('session',{assetId:id,assigneeId:other,dueAt:null,notes:'Inspect after rain'})).status,'Assigned');
});
test('new roles copy an explicit permission definition rather than receiving server secrets',async()=>{
 const api=createApi(config,async(url,options)=>{assert.equal(url,config.baseUrl+'/api/admin/roles');assert.deepEqual(JSON.parse(options.body),{name:'Survey reader',description:'Read assigned road data',permissions:['assets.read']});return json({id,name:'Survey reader'});});
 assert.equal((await api.createRole('session','Survey reader','Read assigned road data',['assets.read'])).name,'Survey reader');
});

test('role definition updates verify that the receipt belongs to the selected role',async()=>{
 const api=createApi(config,async(url,options)=>{assert.equal(url,config.baseUrl+'/api/admin/roles/'+id);assert.equal(options.method,'PATCH');return json({id,description:'Reviewed role'});});
 assert.equal((await api.updateRole('session',id,{description:'Reviewed role'})).id,id);
 const wrong=createApi(config,async()=>json({id:other}));await assert.rejects(wrong.updateRole('session',id,{description:'Reviewed role'}),{code:'INVALID_RESPONSE'});
});
