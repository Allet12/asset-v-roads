import { Platform } from 'react-native';
import { useNotebook } from './notebook';
import { writePrivateRecord } from './evidence-vault';
import { queueOutcome, type QueuedAssessment } from './notebook-model';
import { useCallback, useRef, useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import { Action, Card, styles } from './components';
import { api, useSession } from './session';
import { ApiError, errorMessage, type Asset360 } from './api';
import { useRemote } from './use-remote';
import { captureGps, newSubmissionId } from './device-actions';
import { captureFields, makeFieldPayload, type CaptureKind, type Field } from './assessment-fields';
import { buildRoadDraft, descriptor } from './vendor/assessment-draft.mjs';
import type { PositionObservation } from './workflows';
import type { CaptureRecord } from './workspace-api';
const labels:Record<CaptureKind,string>={TMH9_VISUAL_DRAFT:'TMH 9 visual assessment',TRAFFIC_COUNT:'Traffic count',ROAD_SIGN:'Road sign survey',TMH19_STRUCTURE_INSPECTION:'TMH 19 structure inspection'};
export function Entry({field,value,onChange,disabled}:{field:Field;value:string;onChange:(value:string)=>void;disabled:boolean}) {
 return <View style={{gap:6}}><Text style={styles.body}>{field.label}</Text>{field.options ? <View style={{gap:6,flexDirection:'row',flexWrap:'wrap'}}>{['',...field.options].map(option=><Action key={option} label={(option===value?'Selected: ':'')+(option||'Not recorded')} disabled={disabled} onPress={()=>onChange(option)} />)}</View> : <TextInput accessibilityLabel={field.label} style={styles.input} value={value} editable={!disabled} onChangeText={onChange} maxLength={field.max||40} keyboardType={field.numeric?'decimal-pad':'default'} />}</View>;
}
export function AssessmentFlows({asset}:{asset:Asset360}) {
 const {session}=useSession();
 const [kind,setKind]=useState<CaptureKind|null>(null);
 const allowed=!!session&&['System Administrator','Administrator','Asset Manager','Field Verifier'].includes(session.user.role);
 return <Card title="Assessment workflows"><Text style={styles.body}>Save source observations for review. These forms do not calculate official indices or grant engineering approval.</Text>
 {!allowed?<Text>Your role cannot create field observations.</Text>:kind?<AssessmentForm key={asset.id+kind} asset={asset} kind={kind} onClose={()=>setKind(null)} />:
 (Object.keys(labels) as CaptureKind[]).filter(value=>asset.capture_profile==='civil-structure'?value==='TMH19_STRUCTURE_INSPECTION':value!=='TMH19_STRUCTURE_INSPECTION').map(value=><Action key={value} label={labels[value]} onPress={()=>setKind(value)} />)}
 </Card>;
}
export function AssessmentForm({asset,kind,onClose,amend,resume,localOnly=false}:{asset:Pick<Asset360,'id'|'asset_tag'|'name'|'capture_profile'>;kind:CaptureKind;onClose:()=>void;amend?:CaptureRecord;resume?:QueuedAssessment;localOnly?:boolean}) {
 const {session,expire}=useSession();
 const token=session?.sessionToken||'';
 const today=new Date().toISOString().slice(0,10);
 const notebook=useNotebook();
 const [localId]=useState(()=>resume?.data.state==='Draft'?resume.id:newSubmissionId());
 const generation=useRef(resume?.data.state==='Draft'?resume.generation:0);
 const saved=resume?.data.form;
 const [values,setValues]=useState<Record<string,string>>(()=>saved?.values?saved.values as Record<string,string>:amend?{...Object.fromEntries(Object.entries(amend.payload).filter(([,value])=>value===null||typeof value!=='object').map(([key,value])=>[key,value==null?'':String(value)])),...Object.fromEntries(Object.entries(amend.payload.counts&&typeof amend.payload.counts==='object'?amend.payload.counts:{}).map(([key,value])=>['count_'+key,String(value)]))}:{observedAt:today,countDate:today,surveyedAt:today,inspectedAt:today});
 const [reason,setReason]=useState('');
 const [removePosition,setRemovePosition]=useState(false);
 const [surface,setSurface]=useState(String(saved?.surface||amend?.payload.surface||'Paved'));
 const [observations,setObservations]=useState<Record<string,Record<string,string>>>(()=>{if(saved?.observations)return saved.observations as Record<string,Record<string,string>>;if(amend?.capture_type==='TMH9_VISUAL_DRAFT'&&Array.isArray(amend.payload.ratings)){const catalogue=descriptor(String(amend.payload.surface));return Object.fromEntries(amend.payload.ratings.map((row:{code:string;degree:number;extent:number})=>[row.code,catalogue.items.find(item=>item.code===row.code)?.kind==='rating'?{rating:String(row.degree+1)}:{degree:String(row.degree),extent:String(row.extent)}] as [string,Record<string,string>]));}return {};});
 const [attributes,setAttributes]=useState<Record<string,string>>((saved?.attributes||amend?.payload.attributes||{}) as Record<string,string>);
 const [evidence,setEvidence]=useState<string[]>(amend?.evidence_ids||(saved?.evidence as string[])||[]);
 const [position,setPosition]=useState<PositionObservation|undefined>(saved?.position as PositionObservation|undefined);
 const [busy,setBusy]=useState(false); const lock=useRef(false);
 const [message,setMessage]=useState(''); const [receipt,setReceipt]=useState('');
 type Submission={assetId:string;captureProfile:string;captureType:CaptureKind;payload:Record<string,unknown>;evidenceIds:string[];idempotencyKey:string};
 const [pending,setPending]=useState<Submission>();
 const load=useCallback((signal:AbortSignal)=>api.assetRecords(token,asset.id,'documents',signal),[token,asset.id]);
 const documents=useRemote('assessment-evidence:'+asset.id,localOnly?'':token,load);
 const disabled=busy||!!pending||!!receipt;
 const field=(definition:Field)=> <Entry key={definition.key} field={definition} value={values[definition.key]||''} disabled={disabled} onChange={value=>setValues(current=>({...current,[definition.key]:value}))} />;
 async function gps(){
  if(lock.current)return; lock.current=true;setBusy(true);setMessage('');
  try{setPosition(await captureGps());}catch(error){setMessage(error instanceof Error?error.message:'GPS unavailable.');}finally{lock.current=false;setBusy(false);}
 }
 async function persist(state:QueuedAssessment['data']['state'],submission?:Submission,receipt?:string,message?:string){
  if(!notebook.owner)throw new Error(notebook.error||'Encrypted notebook identity is not ready.');
  const form={asset:{id:asset.id,asset_tag:asset.asset_tag,name:asset.name,capture_profile:asset.capture_profile},values,surface,observations,attributes,evidence,...(position?{position}:{})};
  const record=await writePrivateRecord(notebook.owner,localId,{kind:'assessment',assetId:asset.id,assetTag:asset.asset_tag,captureProfile:asset.capture_profile,captureType:kind,state,form,...(submission?{submission}:{}),...(receipt?{receipt}:{}),...(message?{message}:{}),updatedAt:new Date().toISOString()},generation.current);
  generation.current=record.generation;
 }
 async function localSave(){
  if(lock.current)return;lock.current=true;setBusy(true);setMessage('');
  try{await persist('Draft');setMessage(Platform.OS==='web'?'Draft saved locally. Enable and unlock the encrypted browser notebook for recovery after closing Safari.':'Encrypted draft saved on this device. Reopen it under More > Encrypted drafts and sync.');}catch(error){setMessage(error instanceof Error?error.message:'Could not save the local draft.');}finally{lock.current=false;setBusy(false);}
 }
 async function save(){
  if(localOnly){setMessage('Reconnect and sign in as the original account to send this saved draft.');return;}
  if(lock.current)return;lock.current=true;setBusy(true);setMessage('');
  let submission=pending;
  try{
   if(amend){
    if(reason.trim().length<5)throw new Error('Provide an amendment reason of 5â€“500 characters.');
    const payload=kind==='TMH9_VISUAL_DRAFT'?buildRoadDraft({surface,observedAt:values.observedAt,startKm:values.startKm||'',endKm:values.endKm||'',notes:values.notes||'',observations,attributes}):makeFieldPayload(kind,values,asset.capture_profile);
    if(kind==='ROAD_SIGN'&&!removePosition){payload.latitude=amend.payload.latitude??null;payload.longitude=amend.payload.longitude??null;}
    const result=await api.amendCapture(token,amend,payload,reason,removePosition);
    setReceipt(result.id);setMessage('Amendment saved. Original payload and reason remain in the audit history.');return;
   }
   if(!submission){
    if(kind==='TMH9_VISUAL_DRAFT'&&(!/^\d{4}-\d{2}-\d{2}$/.test(values.observedAt||'')||!Number.isFinite(Date.parse(values.observedAt))||new Date(values.observedAt).toISOString().slice(0,10)!==values.observedAt))throw new Error('Enter a valid observation date.');
    const payload=kind==='TMH9_VISUAL_DRAFT'?buildRoadDraft({surface,observedAt:values.observedAt,startKm:values.startKm||'',endKm:values.endKm||'',notes:values.notes||'',observations,attributes}):makeFieldPayload(kind,values,asset.capture_profile,position?{...position}:undefined);
    submission={assetId:asset.id,captureProfile:asset.capture_profile,captureType:kind,payload,evidenceIds:[...evidence],idempotencyKey:localId};
   }
   await persist('Queued',submission);
   setPending(submission);
   const verified=await api.me(token);if(verified.id!==notebook.owner?.userId)throw new ApiError('UNAUTHENTICATED',401);
   const result=await api.saveAssessment(token,submission);
   setReceipt(result.id);setPending(undefined);
   await persist('Received',submission,result.id);
   setMessage('Saved as Staged. Server receipt: '+result.id+'. Independent review is still required.');
  }catch(error){
   if(error instanceof ApiError&&error.status===401)expire(token);
   if(amend){setMessage((error instanceof ApiError?errorMessage(error):error instanceof Error?error.message:'Amendment failed.')+' Reload the saved record to confirm its current version before retrying.');return;}
   if(submission&&error instanceof ApiError){
    const state=queueOutcome(error);
    try{await persist(state,submission,undefined,errorMessage(error));}catch{/* Preserve the preceding authenticated queue entry. */}
    if(state==='Conflict'){setPending(undefined);setMessage(errorMessage(error)+' The rejected entry was retained in the notebook. Correct it as a new draft.');setReceipt('conflict');}
    else{setPending(submission);setMessage(errorMessage(error)+' The frozen submission is retained in the encrypted notebook. Retry the same submission or return later.');}
   }else setMessage(error instanceof Error?error.message:'Could not save.');
  }finally{lock.current=false;setBusy(false);}
 }
 const catalogue=descriptor(surface);
 return <View style={{gap:16}}><Text accessibilityRole="header" style={styles.cardTitle}>{labels[kind]}</Text>
 <Text>{asset.asset_tag} Ãƒâ€šÃ‚Â· {asset.name}</Text><Text>{localOnly?'Offline preparation only. Save explicitly before closing. Server evidence lists need a connection. ':'Server submissions need a connection. '}Attach originals using the asset evidence action, then refresh the list below. Use Save encrypted draft to retain incomplete work before leaving. New server submissions are retained locally before sending.</Text>
 {kind==='TMH9_VISUAL_DRAFT'?<>
  <Entry field={{key:'surface',label:'Observed road surface',options:['Paved','Gravel']}} value={surface} disabled={disabled} onChange={value=>{if(value){setSurface(value);setObservations({});setAttributes({});}}} />
  {field({key:'observedAt',label:'Observed date (YYYY-MM-DD)',max:10})}
  {field({key:'startKm',label:'Segment start km (optional)',numeric:true})}{field({key:'endKm',label:'Segment end km (optional)',numeric:true})}
  <Text>Leave unobserved items blank. Degree/extent 0/0 means looked for and absent. Single ratings use 1 (very good) to 5 (very poor).</Text>
  {catalogue.items.map(item=><View key={item.code} style={{gap:8}}><Text style={styles.cardTitle}>{item.name}</Text><Text>{item.description}</Text>{(item.kind==='de'?['degree','extent']:['rating']).map(key=><Entry key={key} field={{key,label:key,options:item.kind==='de'?['0','1','2','3','4','5']:['1','2','3','4','5']}} value={observations[item.code]?.[key]||''} disabled={disabled} onChange={value=>setObservations(current=>({...current,[item.code]:{...current[item.code],[key]:value}}))} />)}</View>)}
  {catalogue.choices.map(choice=><Entry key={choice.column} field={{key:choice.column,label:choice.label,options:choice.options.map(option=>option.value)}} value={attributes[choice.column]||''} disabled={disabled} onChange={value=>setAttributes(current=>{const next={...current};if(value)next[choice.column]=value;else delete next[choice.column];return next;})} />)}
 </>:captureFields[kind].filter(def=>kind!=='TMH19_STRUCTURE_INSPECTION'||!['degree','extent','relevancy','urgency'].includes(def.key)||values.assessmentState==='Assessed'&&(def.key==='degree'||Number(values.degree)>0)).map(field)}
 <Text>Factual notes {kind==='TMH9_VISUAL_DRAFT'?'(10ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“2000 characters required)':''}</Text><TextInput accessibilityLabel="Factual notes" multiline style={styles.input} value={values.notes||''} maxLength={kind==='TMH19_STRUCTURE_INSPECTION'?3000:kind==='ROAD_SIGN'?1000:2000} editable={!disabled} onChangeText={notes=>setValues(current=>({...current,notes}))} />
 {kind!=='TMH9_VISUAL_DRAFT'&&!amend&&<><Action label="Capture optional device GPS" disabled={disabled} onPress={()=>{void gps();}} />{position&&<><Text>{position.latitude}, {position.longitude} Ãƒâ€šÃ‚Â· accuracy {position.accuracyM} m Ãƒâ€šÃ‚Â· {position.capturedAt}</Text><Action label="Clear GPS" disabled={disabled} onPress={()=>setPosition(undefined)} /></>}</>}
 <Text style={styles.cardTitle}>Stored original evidence</Text><Action label="Refresh evidence" disabled={disabled||localOnly} onPress={documents.retry} />
 {documents.loading&&<Text>Loading evidenceÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦</Text>}{documents.error&&<Text style={styles.error}>{documents.error}</Text>}
 {documents.data?.filter(row=>row.status==='Stored').map(row=><Action key={String(row.id)} label={(evidence.includes(String(row.id))?'Selected: ':'')+String(row.original_filename||row.kind||row.id)} disabled={disabled||!!amend} onPress={()=>setEvidence(current=>current.includes(String(row.id))?current.filter(id=>id!==row.id):current.length<12?[...current,String(row.id)]:current)} />)}
 <Text>{evidence.length} originals selected (maximum 12). TMH 9 assignment submission requires photo evidence.</Text>
 {amend&&<><Text>Original evidence links stay unchanged. The server preserves previous payloads.</Text><TextInput accessibilityLabel="Amendment reason" placeholder="Reason for correction (5Ã¢â‚¬â€œ500 characters)" style={styles.input} value={reason} maxLength={500} editable={!disabled} onChangeText={setReason}/>{!!amend.payload.position&&<Action label={removePosition?'Original GPS will be removed':'Remove incorrect original GPS'} disabled={disabled} onPress={()=>setRemovePosition(value=>!value)}/>}</>}
 {!!message&&<Text accessibilityRole="alert" style={styles.body}>{message}</Text>}
 {!amend&&!receipt&&<Action label="Save encrypted draft" disabled={busy||!!pending||!notebook.owner} onPress={()=>{void localSave();}}/>}
 {!receipt&&!localOnly&&<Action label={busy?'SavingÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦':pending?'Retry same submission':'Save observation for review'} disabled={busy} onPress={()=>{void save();}} />}
 <Action label={receipt?'Done':'Close form'} disabled={busy} onPress={()=>receipt?onClose():Platform.OS==='web'?(globalThis.confirm('Leave this form? Only explicitly saved drafts are retained.')&&onClose()):Alert.alert('Leave this form?', 'Explicitly saved encrypted drafts, frozen submissions and uploaded originals remain available. Changes since your last save stay only in memory.', [{text:'Keep editing',style:'cancel'},{text:'Discard form',style:'destructive',onPress:onClose}])} />
 </View>;
}
