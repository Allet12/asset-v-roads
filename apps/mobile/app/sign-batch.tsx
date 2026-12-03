import { AppAlert as Alert } from '../src/app-alert';
﻿import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Action, Card, Page, styles } from '../src/components';
import { Entry } from '../src/assessment-flows';
import { captureFields, makeFieldPayload } from '../src/assessment-fields';
import { useSession,api } from '../src/session';
import { useNotebook } from '../src/notebook';
import { readPrivateRecords,writePrivateRecord } from '../src/evidence-vault';
import { notebookRecord,type QueuedAssessment } from '../src/notebook-model';
import { runAssessmentQueue } from '../src/queue-runner';
import { useRemote } from '../src/use-remote';
import { newSubmissionId,captureGps } from '../src/device-actions';
import { ApiError,errorMessage } from '../src/api';
import { can } from '../src/workflows';
import type { PositionObservation } from '../src/workflows';
import { LoadState,WorkspaceBack } from '../src/workspace-ui';
export default function SignBatch(){
 const {session,selectedRoad}=useSession();const notebook=useNotebook();const token=session?.sessionToken||'';const params=useLocalSearchParams<{batchId?:string}>();const [batchId]=useState(()=>params.batchId&&/^[0-9a-f-]{36}$/i.test(params.batchId)?params.batchId:newSubmissionId());
 const [values,setValues]=useState<Record<string,string>>({surveyedAt:new Date().toISOString().slice(0,10)});const [position,setPosition]=useState<PositionObservation>();const [evidence,setEvidence]=useState<string[]>([]);const [busy,setBusy]=useState(false);const lock=useRef(false);const [message,setMessage]=useState('');
 const load=useCallback(async()=>{if(!notebook.owner)return [];return (await readPrivateRecords(notebook.owner)).filter(row=>row.data.batchId===batchId&&row.data.state!=='Discarded').map(notebookRecord);},[notebook.owner,batchId]);const remote=useRemote('sign-batch:'+batchId,notebook.owner?token:'',load);
 const source=remote.data?.[0]?.data.form.asset as {id:string;asset_tag:string;name:string;capture_profile:string}|undefined;const asset=source||selectedRoad;
 const docsLoad=useCallback((signal:AbortSignal)=>api.assetRecords(token,asset?.id||'','documents',signal),[token,asset?.id]);const docs=useRemote('sign-originals:'+asset?.id,asset?token:'',docsLoad);
 const allowed=!!session&&['System Administrator','Administrator','Asset Manager','Field Verifier'].includes(session.user.role);
 async function action(work:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setMessage('');try{await work();}catch(error){setMessage(error instanceof ApiError?errorMessage(error):error instanceof Error?error.message:'Action failed.');}finally{lock.current=false;setBusy(false);remote.retry();}}
 async function add(){if(!notebook.owner||!asset||asset.capture_profile!=='road-linear')throw new Error('Choose an authorised road and unlock the notebook first.');if((remote.data?.length||0)>=50)throw new Error('Start another batch after these 50 signs.');const payload=makeFieldPayload('ROAD_SIGN',values,'road-linear',position?{...position}:undefined);const id=newSubmissionId();const form={asset:{id:asset.id,asset_tag:asset.asset_tag,name:asset.name,capture_profile:asset.capture_profile},values:{...values},surface:'Paved',attributes:{},observations:{},evidence:[...evidence],...(position?{position}:{})};await writePrivateRecord(notebook.owner,id,{kind:'assessment',batchId,assetId:asset.id,assetTag:asset.asset_tag,captureProfile:'road-linear',captureType:'ROAD_SIGN',state:'Draft',form,updatedAt:new Date().toISOString()},0);setValues({surveyedAt:values.surveyedAt});setPosition(undefined);setEvidence([]);setMessage('Sign added to the encrypted batch. It has not been sent.');}
 async function send(){if(!notebook.owner||!session)throw new Error('Sign in and unlock the notebook.');const identity=await api.me(token);if(identity.id!==notebook.owner.userId)throw new Error('Notebook identity changed.');
  for(const record of remote.data||[]){if(record.data.state!=='Draft')continue;const form=record.data.form;const payload=makeFieldPayload('ROAD_SIGN',form.values as Record<string,string>,'road-linear',form.position as Record<string,unknown>|undefined);await writePrivateRecord(notebook.owner,record.id,{...record.data,state:'Queued',submission:{assetId:record.data.assetId,captureProfile:'road-linear',captureType:'ROAD_SIGN',payload,evidenceIds:form.evidence,idempotencyKey:record.id},updatedAt:new Date().toISOString()},record.generation);}
  const rows=(await readPrivateRecords(notebook.owner)).filter(row=>row.data.batchId===batchId);const result=await runAssessmentQueue({owner:notebook.owner,token,nonce:batchId,expiresAt:Date.now()+300000},{read:async()=>rows,write:writePrivateRecord,me:api.me,asset:api.asset360,save:api.saveAssessment,active:async()=>true},50);setMessage(result.sent+' matching server receipts; '+result.conflicts+' rejected records retained; '+result.waiting+' uncertain/pending. Previously received signs are never resent.');
 }
 return <Page title="Road sign batch" description="Prepare several signs for one road and preserve each independent original record." notice="Encrypted preparation; staged receipts remain separate from engineering approval"><WorkspaceBack/>
 {!allowed?<Text>Your role cannot capture field observations.</Text>:<><Text>{asset?asset.asset_tag+' - '+asset.name:'Choose a road from Roads first.'}</Text><LoadState {...remote}/>{!!notebook.error&&<Text>{notebook.error}</Text>}
 {captureFields.ROAD_SIGN.map(field=><Entry key={field.key} field={field} value={values[field.key]||''} disabled={busy} onChange={value=>setValues(current=>({...current,[field.key]:value}))}/>)}
 <Entry field={{key:'notes',label:'Observed notes',max:1000}} value={values.notes||''} disabled={busy} onChange={value=>setValues(current=>({...current,notes:value}))}/>
 <Action label="Capture GPS for this sign" disabled={busy} onPress={()=>{void action(async()=>setPosition(await captureGps()));}}/>{position&&<><Text>{position.latitude}, {position.longitude} - accuracy {position.accuracyM} m</Text><Action label="Clear GPS" disabled={busy} onPress={()=>setPosition(undefined)}/></>}
 <Text>Choose Stored original evidence for this sign. Upload originals through the asset's evidence action first.</Text><Action label="Refresh original references" disabled={busy} onPress={docs.retry}/>{docs.error&&<Text style={styles.error}>{docs.error}</Text>}
 {docs.data?.filter(row=>row.status==='Stored').map(row=><Action key={String(row.id)} label={(evidence.includes(String(row.id))?'Selected: ':'')+String(row.original_filename||row.id)} disabled={busy} onPress={()=>setEvidence(current=>current.includes(String(row.id))?current.filter(id=>id!==row.id):current.length<12?[...current,String(row.id)]:current)}/>)}
 <Action label="Add sign to encrypted batch" disabled={busy||!notebook.owner||!asset||asset.capture_profile!=='road-linear'} onPress={()=>{void action(add);}}/>
 <Text>{remote.data?.length||0} retained signs in this batch</Text>{remote.data?.map(row=><Card key={row.id+':'+row.generation} title={String((row.data.form.values as Record<string,string>).signCode)}><Text>{row.data.state} - {row.data.receipt||row.data.message||'Not yet sent'}</Text>{row.data.state==='Draft'&&<Action label="Remove prepared sign" disabled={busy} onPress={()=>{void action(async()=>{await writePrivateRecord(notebook.owner!,row.id,{...row.data,state:'Discarded'},row.generation);});}}/>}</Card>)}
 <Action label="Save / retry all retained signs" disabled={busy||!remote.data?.some(row=>['Draft','Queued','Uncertain'].includes(row.data.state))} onPress={()=>Alert.alert('Stage these signs?','Every sign keeps its own idempotency key. Completed receipts survive a partial failure.',[{text:'Cancel',style:'cancel'},{text:'Save batch',onPress:()=>{void action(send);}}])}/>
 {!!message&&<Text accessibilityRole="alert" style={styles.body}>{message}</Text>}</>}
 </Page>;
}
