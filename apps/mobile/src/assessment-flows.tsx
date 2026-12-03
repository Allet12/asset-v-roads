import {isRoadReassessment,reassessmentRange,pavingTypes} from './road-reassessment';
import { AppAlert as Alert } from './app-alert';
import { Platform } from 'react-native';
import { useNotebook } from './notebook';
import { writePrivateRecord } from './evidence-vault';
import { queueOutcome, type QueuedAssessment } from './notebook-model';
import { useCallback, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Action, Card, styles } from './components';
import { api, useSession } from './session';
import { ApiError, errorMessage, type Asset360 } from './api';
import { useRemote } from './use-remote';
import { captureGps, newSubmissionId } from './device-actions';
import { captureFields, makeFieldPayload, type CaptureKind, type Field } from './assessment-fields';
import { buildRoadDraft, descriptor } from './vendor/assessment-draft.mjs';
import {ROAD_SURFACE_SUBTYPES,assessmentCataloguePolicy,EARTH_NOT_APPLICABLE_RATINGS,EARTH_NOT_APPLICABLE_ATTRIBUTES} from './vendor/assessment-surface-types.mjs';
import type { PositionObservation } from './workflows';
import type { CaptureRecord } from './workspace-api';
import {ROAD_CONTEXT_FIELDS,buildRoadContext,contextValues,preserveSpecialisedObservations} from './assessment-context';
import {Entry} from './field-entry';
export {Entry} from './field-entry';
import {SpecialSurfaceForm} from './special-surface-form';
import {buildSpecialSurface,isSpecialSurface,savedSpecialDetails,savedSpecialResponses,type SpecialResponses} from './special-surface';
const labels:Record<CaptureKind,string>={ROAD_STATUS_REASSESSMENT:'Re-assess road status',ROAD_SURFACE_REASSESSMENT:'Re-assess surface \u00b7 Unpaved to Paved',TMH9_VISUAL_DRAFT:'TMH 9 visual assessment',TRAFFIC_COUNT:'Traffic count',ROAD_SIGN:'Road sign survey',TMH19_STRUCTURE_INSPECTION:'TMH 19 structure inspection'};
export function AssessmentFlows({asset}:{asset:Asset360}) {
 const {session}=useSession();
 const [kind,setKind]=useState<CaptureKind|null>(null);
 const allowed=!!session&&['System Administrator','Administrator','Asset Manager','Field Verifier'].includes(session.user.role);
 return <Card title="Assessment workflows"><Text style={styles.body}>Save source observations for review. These forms do not calculate official indices or grant engineering approval.</Text>
 {!allowed?<Text>Your role cannot create field observations.</Text>:kind?<AssessmentForm key={asset.id+kind} asset={asset} kind={kind} onClose={()=>setKind(null)} />:
 (Object.keys(labels) as CaptureKind[]).filter(value=>asset.capture_profile==='civil-structure'?value==='TMH19_STRUCTURE_INSPECTION':value!=='TMH19_STRUCTURE_INSPECTION').map(value=><Action key={value} label={labels[value]} onPress={()=>setKind(value)} />)}
 </Card>;
}
export function AssessmentForm({asset,kind,onClose,amend,resume,prefill,localOnly=false}:{asset:Pick<Asset360,'id'|'asset_tag'|'name'|'capture_profile'>&Partial<Pick<Asset360,'domain_metadata'>>;kind:CaptureKind;onClose:()=>void;amend?:CaptureRecord;resume?:QueuedAssessment;prefill?:Record<string,unknown>;localOnly?:boolean}) {
 const {session,expire}=useSession();
 const token=session?.sessionToken||'';
 const today=new Date().toISOString().slice(0,10);
 const notebook=useNotebook();
 const [localId]=useState(()=>resume?.data.state==='Draft'?resume.id:newSubmissionId());
 const generation=useRef(resume?.data.state==='Draft'?resume.generation:0);
 const saved=resume?.data.form||prefill;
 const [values,setValues]=useState<Record<string,string>>(()=>saved?.values?saved.values as Record<string,string>:amend?{...Object.fromEntries(Object.entries(amend.payload).filter(([,value])=>value===null||typeof value!=='object').map(([key,value])=>[key,value==null?'':String(value)])),...Object.fromEntries(Object.entries(amend.payload.counts&&typeof amend.payload.counts==='object'?amend.payload.counts:{}).map(([key,value])=>['count_'+key,String(value)]))}:{observedAt:today,countDate:today,surveyedAt:today,inspectedAt:today,...(isRoadReassessment(kind)?{assessor:session?.user.displayName||'',startKm:reassessmentRange(asset.domain_metadata||{})?.startKm.toString()||'',endKm:reassessmentRange(asset.domain_metadata||{})?.endKm.toString()||''}:{}),...(kind==='TMH9_VISUAL_DRAFT'?{startKm:asset.domain_metadata?.startKm==null?'':String(asset.domain_metadata.startKm),endKm:asset.domain_metadata?.endKm==null?'':String(asset.domain_metadata.endKm),surfaceSubtype:(ROAD_SURFACE_SUBTYPES[String(asset.domain_metadata?.roadSurface)]||[]).includes(String(asset.domain_metadata?.roadSurfaceSubtype))?String(asset.domain_metadata?.roadSurfaceSubtype):''}:{})});
 const [upgrade,setUpgrade]=useState(false);
 const [reason,setReason]=useState('');
 const [removePosition,setRemovePosition]=useState(false);
 const [surface,setSurface]=useState(String(saved?.surface||amend?.payload.surface||(['Paved','Gravel'].includes(String(asset.domain_metadata?.roadSurface))?asset.domain_metadata?.roadSurface:'')));
 const [contextOriginal]=useState<Record<string,unknown>>(()=>(saved?.roadContextOriginal||amend?.payload.roadContext||{}) as Record<string,unknown>);
 const [roadDetails,setRoadDetails]=useState<Record<string,string>>(()=>saved?.roadContextValues?saved.roadContextValues as Record<string,string>:contextValues(asset,amend?.payload.roadContext as Record<string,unknown>|undefined));
 const [contextEnabled,setContextEnabled]=useState(saved? saved.roadContextEnabled===true : !!amend?.payload.roadContext||!amend&&!resume);
 const [showContext,setShowContext]=useState(false);
 const [specialDetails,setSpecialDetails]=useState<Record<string,string>>(()=>saved?.specialDetails?saved.specialDetails as Record<string,string>:savedSpecialDetails(amend?.payload));
 const [specialResponses,setSpecialResponses]=useState<SpecialResponses>(()=>saved?.specialResponses?saved.specialResponses as SpecialResponses:savedSpecialResponses(amend?.payload));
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
 const field=(definition:Field)=> <Entry key={definition.key} field={definition.key==='tmh18SurfaceType'?{...definition,options:[...(pavingTypes[values.surfaceSubtype]||[])]}:definition} value={values[definition.key]||''} disabled={disabled||kind==='ROAD_SURFACE_REASSESSMENT'&&values.changeExtent==='Full'&&['startKm','endKm'].includes(definition.key)} onChange={value=>{if(kind==='ROAD_STATUS_REASSESSMENT'&&definition.key==='segmentStatus'){if(value==='clear'){setValues(current=>({...current,segmentStatus:''}));setMessage('Status response cleared. No road record was deleted.');return;}if(value==='5'){if(asset.domain_metadata?.roadSurface!=='Gravel'){setMessage('This road is already registered as paved. Upgrade to Paved is only valid for unpaved roads. Choose another status.');return;}setUpgrade(true);return;}}setValues(current=>{const next={...current,[definition.key]:value};if(kind==='ROAD_SURFACE_REASSESSMENT'&&definition.key==='surfaceSubtype')next.tmh18SurfaceType='';if(kind==='ROAD_SURFACE_REASSESSMENT'&&definition.key==='changeExtent'&&value==='Full'){const range=reassessmentRange(asset.domain_metadata||{});if(range){next.startKm=String(range.startKm);next.endKm=String(range.endKm);}}return next;});}} />;
 function roadPayload(){
  if(!amend&&!(ROAD_SURFACE_SUBTYPES[surface]||[]).includes(values.surfaceSubtype))throw Error('Choose the actual road surface classification before submitting.');
  let payload=buildRoadDraft({surface,surfaceSubtype:values.surfaceSubtype||undefined,roadContext:contextEnabled?buildRoadContext(roadDetails,contextOriginal):undefined,observedAt:values.observedAt,startKm:values.startKm||'',endKm:values.endKm||'',notes:values.notes||'',observations,attributes});
  if(isSpecialSurface(values.surfaceSubtype))payload={...payload,...buildSpecialSurface(values.surfaceSubtype,specialDetails,specialResponses,amend?.payload)};
  return preserveSpecialisedObservations(payload,amend?.payload);
 }
 async function gps(){
  if(lock.current)return; lock.current=true;setBusy(true);setMessage('');
  try{setPosition(await captureGps());}catch(error){setMessage(error instanceof Error?error.message:'GPS unavailable.');}finally{lock.current=false;setBusy(false);}
 }
 async function persist(state:QueuedAssessment['data']['state'],submission?:Submission,receipt?:string,message?:string){
  if(!notebook.owner)throw new Error(notebook.error||'Encrypted notebook identity is not ready.');
  const form={asset:{id:asset.id,asset_tag:asset.asset_tag,name:asset.name,capture_profile:asset.capture_profile,...(asset.domain_metadata?{domain_metadata:asset.domain_metadata}:{})},values,surface,observations,attributes,evidence,roadContextValues:roadDetails,roadContextOriginal:contextOriginal,roadContextEnabled:contextEnabled,specialDetails,specialResponses,...(position?{position}:{})};
  const record=await writePrivateRecord(notebook.owner,localId,{kind:'assessment',assetId:asset.id,assetTag:asset.asset_tag,captureProfile:asset.capture_profile,captureType:kind,state,form,...(submission?{submission}:{}),...(receipt?{receipt}:{}),...(message?{message}:{}),updatedAt:new Date().toISOString()},generation.current);
  generation.current=record.generation;
 }
 async function localSave(){
  if(lock.current)return;lock.current=true;setBusy(true);setMessage('');
  try{await persist('Draft');setMessage('Encrypted draft saved on this device. Reopen it under More > Encrypted drafts and sync.');}catch(error){setMessage(error instanceof Error?error.message:'Could not save the local draft.');}finally{lock.current=false;setBusy(false);}
 }
 async function save(){
  if(localOnly){setMessage('Reconnect and sign in as the original account to send this saved draft.');return;}
  if(lock.current)return;lock.current=true;setBusy(true);setMessage('');
  let submission=pending;
  try{
   if(amend){
    if(reason.trim().length<5)throw new Error('Provide an amendment reason of 5-500 characters.');
    const payload=kind==='TMH9_VISUAL_DRAFT'?roadPayload():makeFieldPayload(kind,values,asset.capture_profile,undefined,asset.domain_metadata||{});
    if(kind==='ROAD_SIGN'&&!removePosition){payload.latitude=amend.payload.latitude??null;payload.longitude=amend.payload.longitude??null;}
    const result=await api.amendCapture(token,amend,payload,reason,removePosition);
    setReceipt(result.id);setMessage('Amendment saved. Original payload and reason remain in the audit history.');return;
   }
   if(!submission){
    if(isRoadReassessment(kind)&&(evidence.length<1||evidence.length>12))throw Error('Attach 1 to 12 original photographs before saving.');
    if(kind==='TMH9_VISUAL_DRAFT'&&(!/^\d{4}-\d{2}-\d{2}$/.test(values.observedAt||'')||!Number.isFinite(Date.parse(values.observedAt))||new Date(values.observedAt).toISOString().slice(0,10)!==values.observedAt))throw new Error('Enter a valid observation date.');
    const payload=kind==='TMH9_VISUAL_DRAFT'?roadPayload():makeFieldPayload(kind,values,asset.capture_profile,position?{...position}:undefined,asset.domain_metadata||{});
    submission={assetId:asset.id,captureProfile:asset.capture_profile,captureType:kind,payload,evidenceIds:[...evidence],idempotencyKey:localId};
   }
   await persist('Queued',submission);
   setPending(submission);
   const verified=await api.me(token);if(verified.id!==notebook.owner?.userId)throw new ApiError('UNAUTHENTICATED',401);
   const result=await api.saveAssessment(token,submission);
   setReceipt(result.id);setPending(undefined);
   await persist('Received',submission,result.id);
   setMessage(kind==='ROAD_SURFACE_REASSESSMENT'?'Re-assessment synchronised. Server receipt: '+result.id+'. RRAMS surface synchronisation confirmed.':'Saved as Staged. Server receipt: '+result.id+'. Independent review is still required.');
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
 const policy=assessmentCataloguePolicy(surface,values.surfaceSubtype);
 const sourceCatalogue=descriptor(surface);
 const classified=!!values.surfaceSubtype||!!amend&&!amend.payload.surfaceSubtype;
 const catalogue={items:sourceCatalogue.items.filter(item=>classified&&policy!=='notes-only'&&(policy!=='earth'||!EARTH_NOT_APPLICABLE_RATINGS.includes(item.code))),choices:sourceCatalogue.choices.filter(choice=>classified&&policy!=='notes-only'&&(policy!=='earth'||!EARTH_NOT_APPLICABLE_ATTRIBUTES.includes(choice.column)))};
 if(upgrade)return <AssessmentForm asset={asset} kind="ROAD_SURFACE_REASSESSMENT" localOnly={localOnly} onClose={()=>setUpgrade(false)}/>;
 return <View style={{gap:16}}><Text accessibilityRole="header" style={styles.cardTitle}>{labels[kind]}</Text>
 <Text>{asset.asset_tag} - {asset.name}</Text><Text>{localOnly?'Offline preparation only. Save explicitly before closing. Server evidence lists need a connection. ':'Server submissions need a connection. '}Attach originals using the asset evidence action, then refresh the list below. Use Save encrypted draft to retain incomplete work before leaving. New server submissions are retained locally before sending.</Text>
 {isRoadReassessment(kind)&&<Text>{kind==='ROAD_STATUS_REASSESSMENT'?'Record the status you personally observed. Non-existent/delete does not delete a road. Attach at least one original road photograph. Ordinary status observations do not change the registered surface.':'Registered surface: Unpaved. This is a new dated field observation; the existing road ID, road centreline and historical unpaved assessments are preserved. After synchronisation, RRAMS updates its authoritative classification. Attach at least one road photograph.'}</Text>}
 {kind==='TMH9_VISUAL_DRAFT'?<>
  <Entry field={{key:'surfaceSubtype',label:'Road surface classification · Required',options:['Flexible Pavement','Block pavement','Concrete pavement','Gravel Road','Earth Road'],optionLabels:{'Flexible Pavement':'Paved · Flexible Pavement','Block pavement':'Paved · Block pavement','Concrete pavement':'Paved · Concrete pavement','Gravel Road':'Unpaved · Gravel Road','Earth Road':'Unpaved · Earth Road'}}} value={values.surfaceSubtype||''} disabled={disabled} onChange={value=>{
   setValues(current=>({...current,surfaceSubtype:value}));if(!value){if(!amend)setSurface('');return;}
   const next=(ROAD_SURFACE_SUBTYPES.Paved||[]).includes(value)?'Paved':'Gravel',nextPolicy=assessmentCataloguePolicy(next,value),nextCatalogue=descriptor(next);
   setSurface(next);
   const allowedItems=new Set(nextCatalogue.items.filter(item=>nextPolicy!=='notes-only'&&(nextPolicy!=='earth'||!EARTH_NOT_APPLICABLE_RATINGS.includes(item.code))).map(item=>item.code));
   const allowedChoices=nextCatalogue.choices.filter(choice=>nextPolicy!=='notes-only'&&(nextPolicy!=='earth'||!EARTH_NOT_APPLICABLE_ATTRIBUTES.includes(choice.column)));
   setObservations(current=>Object.fromEntries(Object.entries(current).filter(([code])=>allowedItems.has(code))));
   setAttributes(current=>Object.fromEntries(Object.entries(current).filter(([key,entry])=>allowedChoices.some(choice=>choice.column===key&&choice.options.some(option=>option.value===entry)))));
  }}/>
  {!classified&&<Text>Choose the actual surface to load its assessment fields. A broad register category alone does not establish a surface subtype.</Text>}
  {isSpecialSurface(values.surfaceSubtype)&&<SpecialSurfaceForm subtype={values.surfaceSubtype} details={specialDetails} responses={specialResponses} disabled={disabled} onDetails={(key,value)=>setSpecialDetails(current=>({...current,[key]:value}))} onResponse={(code,key,value)=>setSpecialResponses(current=>({...current,[code]:{...current[code],[key]:value,...(key==='degree'&&(value==='0'||value==='NA'||value==='')?{extent:value==='0'?'0':''}:{})}}))}/>}
  <Action variant="secondary" label={showContext?'Hide road details':'Road details and assessment context'} disabled={disabled} onPress={()=>setShowContext(value=>!value)}/>
  {showContext&&<View style={{gap:12}}><Text style={styles.cardTitle}>Road details at assessment time</Text><Text>Register values are starting references. Confirm or correct recorded details before saving. Blank fields remain unrecorded. Use decimal points for numeric values.</Text>
   {!contextEnabled?<Action label="Add road details to this assessment" disabled={disabled} onPress={()=>setContextEnabled(true)}/>:<>{ROAD_CONTEXT_FIELDS.filter(field=>field.key!=='dustinessDegree'||surface==='Gravel').map(definition=><Entry key={definition.key} field={definition} value={roadDetails[definition.key]||''} disabled={disabled} onChange={value=>setRoadDetails(current=>({...current,[definition.key]:value}))}/>)}<Text>Gradient: F flat, M medium, S steep. Terrain: F flat, R rolling, M mountainous. Traffic: VL very low, L low, M medium, H high, VH very high.</Text></>}
  </View>}
  {field({key:'observedAt',label:'Observed date (YYYY-MM-DD)',max:10})}
  {field({key:'startKm',label:'Segment start km (optional)',numeric:true})}{field({key:'endKm',label:'Segment end km (optional)',numeric:true})}
  <Text>Leave unobserved items blank. Degree/extent 0/0 means looked for and absent. Single ratings use 1 (very good) to 5 (very poor).</Text>
  {catalogue.items.map(item=><View key={item.code} style={{gap:8}}><Text style={styles.cardTitle}>{item.name}</Text><Text>{item.description}</Text>{(item.kind==='de'?['degree','extent']:['rating']).map(key=><Entry key={key} field={{key,label:key,options:item.kind==='de'?['0','1','2','3','4','5']:['1','2','3','4','5']}} value={observations[item.code]?.[key]||''} disabled={disabled} onChange={value=>setObservations(current=>({...current,[item.code]:{...current[item.code],[key]:value}}))} />)}</View>)}
  {catalogue.choices.map(choice=><Entry key={choice.column} field={{key:choice.column,label:choice.label,options:choice.options.map(option=>option.value)}} value={attributes[choice.column]||''} disabled={disabled} onChange={value=>setAttributes(current=>{const next={...current};if(value)next[choice.column]=value;else delete next[choice.column];return next;})} />)}
 </>:captureFields[kind].filter(def=>kind!=='TMH19_STRUCTURE_INSPECTION'||!['degree','extent','relevancy','urgency'].includes(def.key)||values.assessmentState==='Assessed'&&(def.key==='degree'||Number(values.degree)>0)).map(field)}
 <Text>{kind==='ROAD_STATUS_REASSESSMENT'?'What was actually observed':kind==='ROAD_SURFACE_REASSESSMENT'?'Description of the upgrade':'Factual notes '+(kind==='TMH9_VISUAL_DRAFT'?'(up to 2000 characters)':'')}</Text><TextInput accessibilityLabel="Factual notes" multiline style={styles.input} value={values.notes||''} maxLength={kind==='TMH19_STRUCTURE_INSPECTION'?3000:kind==='ROAD_SIGN'?1000:2000} editable={!disabled} onChangeText={notes=>setValues(current=>({...current,notes}))} />
 {kind!=='TMH9_VISUAL_DRAFT'&&!amend&&<><Action label="Capture optional device GPS" disabled={disabled} onPress={()=>{void gps();}} />{position&&<><Text>{position.latitude}, {position.longitude} - accuracy {position.accuracyM} m - {position.capturedAt}</Text><Action label="Clear GPS" disabled={disabled} onPress={()=>setPosition(undefined)} /></>}</>}
 <Text style={styles.cardTitle}>Stored original evidence</Text><Action label="Refresh evidence" disabled={disabled||localOnly} onPress={documents.retry} />
 {documents.loading&&<Text>Loading evidence...</Text>}{documents.error&&<Text style={styles.error}>{documents.error}</Text>}
 {documents.data?.filter(row=>row.status==='Stored'&&(!isRoadReassessment(kind)||/^image\//.test(String(row.content_type||'')))).map(row=><Action key={String(row.id)} label={(evidence.includes(String(row.id))?'Selected: ':'')+String(row.original_filename||row.kind||row.id)} disabled={disabled||!!amend} onPress={()=>setEvidence(current=>current.includes(String(row.id))?current.filter(id=>id!==row.id):current.length<12?[...current,String(row.id)]:current)} />)}
 <Text>{evidence.length} originals selected (maximum 12). TMH 9 assignment submission requires photo evidence.</Text>
 {amend&&<><Text>Original evidence links stay unchanged. The server preserves previous payloads.</Text><TextInput accessibilityLabel="Amendment reason" placeholder="Reason for correction (5-500 characters)" style={styles.input} value={reason} maxLength={500} editable={!disabled} onChangeText={setReason}/>{!!amend.payload.position&&<Action label={removePosition?'Original GPS will be removed':'Remove incorrect original GPS'} disabled={disabled} onPress={()=>setRemovePosition(value=>!value)}/>}</>}
 {!!message&&<Text accessibilityRole="alert" style={styles.body}>{message}</Text>}
 {!amend&&!receipt&&<Action label="Save encrypted draft" disabled={busy||!!pending||!notebook.owner} onPress={()=>{void localSave();}}/>}
 {!receipt&&!localOnly&&<Action label={busy?'Saving...':pending?'Retry same submission':kind==='ROAD_STATUS_REASSESSMENT'?'Save road status':kind==='ROAD_SURFACE_REASSESSMENT'?'Save re-assessment':'Save observation for review'} disabled={busy} onPress={()=>{void save();}} />}
 <Action label={receipt?'Done':'Close form'} disabled={busy} onPress={()=>receipt?onClose():Platform.OS==='web'?(globalThis.confirm('Leave this form? Only explicitly saved drafts are retained.')&&onClose()):Alert.alert('Leave this form?', 'Explicitly saved encrypted drafts, frozen submissions and uploaded originals remain available. Changes since your last save stay only in memory.', [{text:'Keep editing',style:'cancel'},{text:'Discard form',style:'destructive',onPress:onClose}])} />
 </View>;
}
