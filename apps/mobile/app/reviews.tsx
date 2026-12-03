import { AppAlert as Alert } from '../src/app-alert';
import { OriginalEvidence } from '../src/original-evidence';
import { useCallback, useState } from 'react';
import { Text, TextInput } from 'react-native';
import { Link } from 'expo-router';
import { Action, Card, Page, styles } from '../src/components';
import { api, useSession } from '../src/session';
import { useRemote } from '../src/use-remote';
import { approvalRoutes, canReviewRoad, isAdmin, type CaptureRecord, type RecordData } from '../src/workspace-api';
import { LoadState, OperationNotice, RecordDetails, useOperation, WorkspaceBack } from '../src/workspace-ui';
function Decision({item,onChanged,ready}:{item:RecordData;onChanged:()=>void;ready:boolean}){
 const {session}=useSession();const [note,setNote]=useState('');const op=useOperation();
 const allowed=ready&&!!session&&['System Administrator','Administrator','Supervisor / Approver'].includes(session.user.role)&&item.maker_id!==session.user.id&&!!approvalRoutes[String(item.type)];
 return <Card title={String(item.type)+' · '+String(item.status)}><RecordDetails record={item}/>{item.asset_id!=null&&<Link href={{pathname:'/road/[id]',params:{id:String(item.asset_id)}}} style={styles.link}>Inspect asset and evidence</Link>}
 {item.maker_id===session?.user.id&&<Text>A different approver must decide your request.</Text>}
 {allowed&&item.status==='Pending'&&<><TextInput accessibilityLabel="Decision comment" style={styles.input} value={note} onChangeText={setNote} multiline maxLength={2000} placeholder="Decision comment (10+ characters)" editable={!op.busy&&!op.uncertain}/>{(['Approved','Rejected'] as const).map(decision=><Action key={decision} label={decision==='Approved'?'Approve request':'Reject request'} disabled={op.busy||op.uncertain||note.trim().length<10} onPress={()=>Alert.alert(decision+'?',decision==='Approved'?'Approval can apply the proposed register or financial action. Review the complete request first.':'Record a rejection with your comment.',[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>{void op.run(()=>api.decideApproval(session!.sessionToken,item,session!.user.id,decision,note),'Decision recorded.',onChanged);}}])}/>)}</>}
 <OperationNotice operation={op}/>{op.uncertain&&<Action label="Reload server state" onPress={onChanged}/>}</Card>;
}
function EngineeringDecision({item,onChanged,ready}:{item:CaptureRecord;onChanged:()=>void;ready:boolean}){
 const {session}=useSession();const token=session?.sessionToken||'';const [note,setNote]=useState('');const [reference,setReference]=useState('');const [inspected,setInspected]=useState(false);const [preview,setPreview]=useState<RecordData>();const op=useOperation();
 const road=item.capture_type==='TMH9_VISUAL_DRAFT';
 const allowed=ready&&!!session&&item.captured_by!==session.user.id&&(road?canReviewRoad(session.user.role):session.user.role==='Roads Engineer');
 const load=useCallback((signal:AbortSignal)=>road?Promise.all([api.methodologies(token,signal),api.roadReviews(token,item.asset_id,signal)]):api.structureReviews(token,signal).then(reviews=>[[],reviews]),[token,road,item.asset_id]);
 const remote=useRemote('engineering:'+item.id,allowed?token:'',load);
 const methods=(remote.data?.[0]||[]) as RecordData[];const reviews=(remote.data?.[1]||[]) as RecordData[];
 const reviewed=reviews.find(row=>road?row.draft_id===item.id:row.capture_id===item.id);
 return <Card title={item.capture_type.replaceAll('_',' ')}><RecordDetails record={{asset:item.asset_id,capturedAt:item.captured_at,capturedBy:item.captured_by,payload:item.payload,evidenceIds:item.evidence_ids}}/>
 <Link href={{pathname:'/road/[id]',params:{id:item.asset_id}}} style={styles.link}>Inspect asset and original evidence</Link>
 <OriginalEvidence assetId={item.asset_id} ids={item.evidence_ids}/>
 {reviewed?<RecordDetails record={reviewed}/>:!allowed?<Text>A permitted independent reviewer must decide this assessment.</Text>:<>
 <LoadState {...remote}/>
 {road?methods.filter(method=>method.index_type===(item.payload.surface==='Paved'?'VCI':'VGI')).map(method=><Action key={String(method.id)} label={(reference===method.id?'Selected: ':'')+method.index_type+' '+method.version} disabled={op.busy||op.uncertain} onPress={()=>{setReference(String(method.id));setPreview(undefined);}}/>):<TextInput accessibilityLabel="Engineer signoff reference" style={styles.input} placeholder="Engineer signoff reference (10–250 characters)" value={reference} onChangeText={setReference} maxLength={250} editable={!op.busy&&!op.uncertain}/>}
 {road&&<Action label="Preview approved methodology result" disabled={!reference||op.busy||op.uncertain} onPress={()=>{void op.run(async()=>setPreview(await api.previewRoad(token,item.id,reference)),'Preview calculated by server; review still required.');}}/>}
 {preview&&<RecordDetails record={preview}/>}
 <TextInput accessibilityLabel="Independent review note" style={styles.input} value={note} onChangeText={setNote} maxLength={road?2000:4000} multiline placeholder="Independent review note (at least 10 characters)" editable={!op.busy&&!op.uncertain}/>
 <Action label={inspected?'Original evidence inspected':'Confirm you inspected the original evidence'} disabled={op.busy||op.uncertain} onPress={()=>setInspected(value=>!value)}/>
 {(['Approved','Rejected'] as const).map(decision=><Action key={decision} label={decision==='Approved'?'Approve assessment':'Reject assessment'} disabled={op.busy||op.uncertain||!!remote.error||remote.loading||note.trim().length<10||decision==='Approved'&&(!inspected||!reference||!item.evidence_ids.length||road&&!preview)} onPress={()=>Alert.alert('Record independent review?',decision+' will be recorded under your account. Server evidence, methodology and role checks still apply.',[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>{void op.run(()=>api.reviewAssessment(token,item,session!.user.id,decision,note,reference),'Independent review recorded.',onChanged);}}])}/>)}</>}
 <OperationNotice operation={op}/>{op.uncertain&&<Action label="Reload server review state" onPress={onChanged}/>}</Card>;
}
export default function Reviews({governedOnly=false}:{governedOnly?:boolean}){
 const {session}=useSession();const token=session?.sessionToken||'';const [mode,setMode]=useState<'requests'|'assessments'>('requests');const [offset,setOffset]=useState(0);const [status,setStatus]=useState('Pending');const [selected,setSelected]=useState<RecordData>();
 const load=useCallback((signal:AbortSignal)=>mode==='requests'?api.approvals(token,status,signal).then(items=>({items,hasNext:false})):api.captureHistory(token,offset,'',false,signal),[token,mode,offset,status]);
 const capabilityLoad=useCallback((signal:AbortSignal)=>api.mobileCapabilities(token,signal),[token]);const capability=useRemote('review-capabilities',token,capabilityLoad);
 const remote=useRemote('reviews:'+mode+':'+offset+':'+status,token,load);
 return <Page title={governedOnly?"Approval Requests":"Reviews & approvals"} eyebrow={governedOnly?"APPROVALS WORKSPACE":undefined} description={governedOnly?"Review and decide on governed asset, assessment and register correction requests for Asset V Roads.":"Separate approvers review the original request and source evidence."} notice={governedOnly?"Governed requests raised in Asset 360, including disposal proposals, are reviewed by an authorised person. Engineering assessments follow RiskGrid RRAMS.":"Your own submissions cannot be self-approved"}><WorkspaceBack/>
 {!governedOnly&&<><Action label="Governed requests" onPress={()=>{setMode('requests');setOffset(0);setSelected(undefined);}}/><Action label="Assessment reviews" onPress={()=>{setMode('assessments');setOffset(0);setSelected(undefined);}}/></>}
 {mode==='requests'&&['Pending','Approved','Rejected'].map(value=><Action key={value} label={value} disabled={status===value} onPress={()=>setStatus(value)}/>)}
 {!capability.data?.reviewSourceGuards&&<Text>Independent decisions are unavailable until the workspace service update is installed. You can still inspect saved records.</Text>}
 <LoadState {...remote}/>
 {selected?<><Action label="Back to inbox" onPress={()=>setSelected(undefined)}/>{mode==='requests'?<Decision key={String(selected.id)} item={selected} ready={!!capability.data?.transactionalApprovals} onChanged={()=>{setSelected(undefined);remote.retry();}}/>:<EngineeringDecision key={String(selected.id)} item={selected as CaptureRecord} ready={!!capability.data?.reviewSourceGuards} onChanged={()=>{setSelected(undefined);remote.retry();}}/>}</>:remote.data?.items.filter(item=>mode==='requests'||['TMH9_VISUAL_DRAFT','TMH19_STRUCTURE_INSPECTION'].includes(String(item.capture_type))).map(item=><Card key={String(item.id)} title={String(item.type||item.capture_type).replaceAll('_',' ')}><Text>{String(item.asset_tag||item.asset_id||'Unlinked request')} - {String(item.status)} - {String(item.created_at||item.captured_at)}</Text><Action label="Inspect and review" onPress={()=>setSelected(item)}/></Card>)}
 {!remote.loading&&!remote.error&&!remote.data?.items.length&&<Text>No records on this page.</Text>}
 {mode==='assessments'&&<><Text>Assessment page {offset/25+1}; traffic and signs have no engineering decision endpoint.</Text><Action label="Previous page" disabled={!offset} onPress={()=>setOffset(value=>Math.max(0,value-25))}/><Action label="Next page" disabled={!remote.data?.hasNext} onPress={()=>setOffset(value=>value+25)}/></>}
 </Page>;
}
