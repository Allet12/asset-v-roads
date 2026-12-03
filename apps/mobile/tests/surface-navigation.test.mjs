import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildSpecialSurface,specialSurfaceItems,savedSpecialResponses,savedSpecialDetails} from '../src/special-surface.ts';
import {validateSpecialSurfaceObservations} from '../src/vendor/special-surface-contract.mjs';
import {preserveSpecialisedObservations} from '../src/assessment-context.ts';
import {roleActions,navigationSelected,navigationProfile} from '../src/role-navigation.ts';
import {notebookRecord} from '../src/notebook-model.ts';
import {fieldWorkStatus,savedAssetStatus} from '../src/field-work-status.ts';
const id='11111111-1111-4111-8111-111111111111',assetId='22222222-2222-4222-8222-222222222222';
const responses=(subtype,construction='Unknown')=>Object.fromEntries(specialSurfaceItems(subtype,construction).map(([code,,,kind])=>[code,kind==='de'?{degree:'0',extent:'0'}:{rating:'NA'}]));
test('block submissions round-trip every verified Part D field without a calculated index',()=>{
 const observed=responses('Block pavement');observed.BLK_BROKEN={degree:'2',extent:'3'};
 const result=buildSpecialSurface('Block pavement',{blockThicknessMm:'80',blockShapeCode:'S-A',blockLayPattern:'HB',blockChamfer:'R'},observed);
 assert.equal(result.surfaceObservations.length,14);assert.equal(result.surfaceDetails.blockThicknessMm,80);
 assert.equal(validateSpecialSurfaceObservations(result),null);assert.equal(result.vci,undefined);assert.equal(result.index_value,undefined);
 assert.deepEqual(result.surfaceObservations.find(row=>row.code==='BLK_BROKEN'),{code:'BLK_BROKEN',degree:2,extent:3});
 assert.equal(result.surfaceObservations.find(row=>row.code==='BLK_OVERALL').rating,null);
 assert.deepEqual(buildSpecialSurface('Block pavement',savedSpecialDetails(result),savedSpecialResponses(result)),result);
});
test('blank, absent and not-applicable block observations remain distinct',()=>{
 assert.throws(()=>buildSpecialSurface('Block pavement',{},{}),/Record/);
 const observed=responses('Block pavement');observed.BLK_BROKEN={degree:'NA',extent:''};
 const result=buildSpecialSurface('Block pavement',{},observed);
 assert.deepEqual(result.surfaceObservations[0],{code:'BLK_BROKEN',degree:null,extent:null});
 assert.deepEqual(result.surfaceObservations[1],{code:'BLK_INTEGRITY',degree:0,extent:0});
 observed.BLK_BROKEN={degree:'2',extent:''};assert.throws(()=>buildSpecialSurface('Block pavement',{},observed),/extent/);
 observed.BLK_BROKEN={degree:'2',extent:'0'};assert.throws(()=>buildSpecialSurface('Block pavement',{},observed));
});
test('concrete family changes include the correct jointed and reinforced rows',()=>{
 for(const family of ['Unknown','JCP','JCD','CRC','UTCRC']){
  const result=buildSpecialSurface('Concrete pavement',{concreteType:family},responses('Concrete pavement',family));
  assert.equal(validateSpecialSurfaceObservations(result),null);
  const codes=result.surfaceObservations.map(row=>row.code);
  assert.equal(codes.length,family==='Unknown'?18:16);
  if(['JCP','JCD'].includes(family)){assert.ok(codes.includes('CON_CORNER_CRACK'));assert.ok(!codes.includes('CON_PUNCHOUT'));}
  if(['CRC','UTCRC'].includes(family)){assert.ok(!codes.includes('CON_CORNER_CRACK'));assert.ok(codes.includes('CON_PUNCHOUT'));}
 }
});
test('invalid thickness, invented characteristics, invalid grades and unrecorded ratings cannot submit',()=>{
 const observed=responses('Block pavement');
 for(const details of [{blockThicknessMm:'0'},{blockThicknessMm:'80.5'},{blockThicknessMm:'301'},{blockShapeCode:'invented'}])assert.throws(()=>buildSpecialSurface('Block pavement',details,observed));
 observed.BLK_OVERALL={rating:''};assert.throws(()=>buildSpecialSurface('Block pavement',{},observed),/Record/);
 observed.BLK_OVERALL={rating:'6'};assert.throws(()=>buildSpecialSurface('Block pavement',{},observed));
 assert.throws(()=>buildSpecialSurface('Concrete pavement',{concreteType:'invented'},responses('Concrete pavement')));
});
test('complete special amendments retain edited observations rather than restoring the old values',()=>{
 const original={surface:'Paved',ratings:[],...buildSpecialSurface('Block pavement',{},responses('Block pavement'))};
 const edits=responses('Block pavement');edits.BLK_BROKEN={degree:'3',extent:'4'};
 const draft={surface:'Paved',ratings:[],...buildSpecialSurface('Block pavement',{},edits,original)};
 const result=preserveSpecialisedObservations(draft,original);
 assert.equal(result.surfaceObservations[0].degree,3);assert.equal(original.surfaceObservations[0].degree,0);
 const damaged={...original,surfaceObservations:[...original.surfaceObservations,{code:'FUTURE_SCHEMA',rating:1}]};
 assert.throws(()=>buildSpecialSurface('Block pavement',{},edits,damaged),/verified contract/);
});
const user=(role,permissions=[])=>({id,email:'test@example.invalid',displayName:'Test',role,permissions,mustChangePassword:false});
test('field and administrator role shortcuts follow website priorities',()=>{
 const field=roleActions(user('Field Verifier',['command.read','assets.read','verification.capture','verification.read']));
 assert.deepEqual(field.map(item=>item.id),['home','roads','camera','assess','status']);
 assert.deepEqual(roleActions(user('System Administrator',['*'])).map(item=>item.id),['home','users','audit','reports','sync']);
 assert.equal(navigationProfile('Roads Engineer'),'engineering');assert.equal(navigationProfile('Internal Audit'),'audit');assert.equal(navigationProfile('GIS officer'),'gis');
});
test('navigation respects explicit grants, read-only previews and unknown roles without adding permissions',()=>{
 const identity=user('Custom reviewer',['assets.read']),before=structuredClone(identity);
 assert.ok(roleActions(identity).every(item=>!item.write&&item.id!=='users'));assert.deepEqual(identity,before);
 assert.deepEqual(roleActions(user('Unrecognised custom role')).map(item=>item.id),['more','sync']);
 const preview=roleActions(user('Field Verifier',['*']),{preview:true});assert.ok(!preview.some(item=>['camera','status'].includes(item.id)));
 assert.ok(roleActions(user('Finance',['*'])).every(item=>!['validation','costs'].includes(item.id)));
});
test('audit and report navigation distinguish workspaces and map aliases',()=>{
 const actions=roleActions(user('System Administrator',['*'])),audit=actions.find(item=>item.id==='audit'),reports=actions.find(item=>item.id==='reports');
 assert.equal(navigationSelected(audit,'/reports','audit'),true);assert.equal(navigationSelected(reports,'/reports','audit'),false);
 assert.equal(navigationSelected(reports,'/reports','register'),true);
 const gis=roleActions(user('Viewer')).find(item=>item.id==='gis');assert.equal(navigationSelected(gis,'/network-map'),true);
 assert.equal(new Set(actions.map(item=>item.href)).size,actions.length);
});
const record=(state='Draft',surface='')=>({id,generation:1,data:{kind:'assessment',assetId,assetTag:'R1',captureProfile:'road-linear',captureType:'TMH9_VISUAL_DRAFT',state,updatedAt:'2026-12-01T10:00:00Z',form:{asset:{id:assetId,asset_tag:'R1',name:'Road',capture_profile:'road-linear'},values:{},evidence:[],surface,observations:{},attributes:{}}}});
test('incomplete drafts recover without inventing a surface, but queued TMH9 still requires its catalogue',()=>{
 assert.equal(notebookRecord(record()).data.form.surface,'');
 const queued=record('Queued');queued.data.submission={assetId,captureType:'TMH9_VISUAL_DRAFT',captureProfile:'road-linear',idempotencyKey:id,payload:{},evidenceIds:[]};
 assert.throws(()=>notebookRecord(queued),/surface/);
 queued.data.captureType='TRAFFIC_COUNT';queued.data.submission.captureType='TRAFFIC_COUNT';assert.doesNotThrow(()=>notebookRecord(queued));
});
test('status counts only valid receipts, preserves damaged records and counts readable saved assets once',()=>{
 const received=record('Received','Paved');received.data.submission={assetId,captureType:'TMH9_VISUAL_DRAFT',captureProfile:'road-linear',idempotencyKey:id,payload:{},evidenceIds:[]};received.data.receipt=assetId;
 const damaged=structuredClone(received);delete damaged.data.receipt;
 const rows=[record(),received,damaged],before=structuredClone(rows);
 assert.deepEqual(fieldWorkStatus(rows),{drafts:1,waiting:0,received:1,needsReview:0,unreadable:1});assert.deepEqual(rows,before);
 const saved={data:{kind:'offline-asset',asset:{id:assetId,name:'Road',asset_tag:'R1',capture_profile:'road-linear'}}};
 assert.deepEqual(savedAssetStatus([saved,saved,{data:{kind:'damaged'}}]),{roads:1,structures:0,unreadable:1});
});
