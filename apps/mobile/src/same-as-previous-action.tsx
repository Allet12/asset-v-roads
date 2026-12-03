import {useEffect,useRef,useState} from 'react';
import {Modal,ScrollView,Text} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Action,styles} from './components';
import {api,useSession} from './session';
import {useNotebook} from './notebook';
import {readPrivateRecords} from './evidence-vault';
import {notebookRecord} from './notebook-model';
import {newestPrevious,previousInspectionForm,type PreviousInspection} from './same-as-previous';
import {can} from './workflows';
import type {Asset360} from './api';
import {AssessmentForm} from './assessment-flows';
export function SameAsPreviousAction({assetId}:{assetId:string}){
 const {session,preview}=useSession(),notebook=useNotebook(),token=session?.sessionToken||'',userId=session?.user.id||'';
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[form,setForm]=useState<{asset:Asset360;prefill:ReturnType<typeof previousInspectionForm>}|null>(null);const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[token,assetId]);
 const allowed=!!session&&!preview&&can(session.user,'verification.write');
 async function open(){if(!allowed||request.current)return;const controller=new AbortController();request.current=controller;setBusy(true);setMessage('Loading your previous inspection\u2026');try{
  const [road,server,local]=await Promise.allSettled([api.asset360(token,assetId,controller.signal),api.previousTmh9(token,userId,controller.signal),notebook.owner?.userId===userId?readPrivateRecords(notebook.owner):Promise.resolve([])]);if(controller.signal.aborted)return;
  if(road.status!=='fulfilled'||road.value.capture_profile!=='road-linear')throw Error('The selected road could not be verified in the authorised register.');
  const candidates:PreviousInspection[]=server.status==='fulfilled'?server.value.map(row=>({assetId:row.asset_id,capturedAt:row.captured_at,payload:row.payload})):[];
  if(local.status==='fulfilled')for(const raw of local.value){try{const row=notebookRecord(raw);if(row.data.captureType==='TMH9_VISUAL_DRAFT'&&row.data.state!=='Discarded'&&row.data.submission)candidates.push({assetId:row.data.assetId,capturedAt:row.data.updatedAt,payload:row.data.submission.payload});}catch{/* Invalid or unrelated encrypted records remain preserved. */}}
  const previous=newestPrevious(candidates);if(!previous)throw Error(server.status==='rejected'?'Saved inspection history is unavailable. Reconnect or save a TMH 9 assessment on this device first.':'No saved TMH 9 inspection found for your account. Save your first assessment to enable Same as prev.');
  setForm({asset:road.value,prefill:previousInspectionForm(road.value,previous)});setMessage('New TMH 9 sheet opened with your previous inspection filled in. Check each value for this segment and take new photographs.');
 }catch(error){if(!controller.signal.aborted)setMessage(error instanceof Error?error.message:'Could not retrieve your previous TMH 9 inspection.');}finally{request.current=null;setBusy(false);}}
 return <><Action variant="secondary" label={busy?'Loading\u2026':'Same as prev'} disabled={!allowed||busy} onPress={()=>void open()}/>{!!message&&<Text accessibilityRole="status" style={styles.body}>{message}</Text>}<Modal visible={!!form} onRequestClose={()=>{}} animationType="slide" presentationStyle="pageSheet"><SafeAreaView style={{flex:1,backgroundColor:'#fff'}}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>{form&&<AssessmentForm asset={form.asset} kind="TMH9_VISUAL_DRAFT" prefill={form.prefill} onClose={()=>setForm(null)}/>}</ScrollView></SafeAreaView></Modal></>;
}
