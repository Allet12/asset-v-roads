import {RoadMetadataStatus} from '../src/road-metadata-status';
import {OfflineRoadTools} from '../src/offline-road-tools';
import {NotebookBackupTools} from '../src/notebook-backup-tools';
import { AppAlert as Alert } from '../src/app-alert';
import { AutomaticOfflineSettings } from '../src/automatic-offline-settings';
import { Link } from 'expo-router';
import { BrowserOfflineTools } from '../src/browser-offline-tools';
import { useBrowserNotebookVersion } from '../src/use-browser-notebook-version';
import { useEffect } from 'react';
import { backgroundSyncStatus,enableBackgroundSync,disableBackgroundSync } from '../src/background-sync';
import { useCallback, useRef, useState } from 'react';
import { Platform, Text } from 'react-native';
import { Action, Card, Page, styles } from '../src/components';
import { api, useSession } from '../src/session';
import { useNotebook } from '../src/notebook';
import { readPrivateRecords, writePrivateRecord } from '../src/evidence-vault';
import { notebookRecord, queueOutcome, type QueuedAssessment } from '../src/notebook-model';
import { ApiError, errorMessage } from '../src/api';
import { useRemote } from '../src/use-remote';
import { AssessmentForm } from '../src/assessment-flows';
import { WorkspaceBack } from '../src/workspace-ui';
export default function Offline(){
 const vaultRevision=useBrowserNotebookVersion();
 const {session,expire}=useSession();const {owner,error,retry:retryIdentity}=useNotebook();const token=session?.sessionToken||'';const [selected,setSelected]=useState<QueuedAssessment>();const [busy,setBusy]=useState(false);const syncing=useRef(false);const [message,setMessage]=useState('');
 const load=useCallback(async()=>{if(!owner)return {items:[] as QueuedAssessment[],unrecoverable:[] as string[]};const records=await readPrivateRecords(owner);const items:QueuedAssessment[]=[];const unrecoverable=[...records.unrecoverable];for(const record of records){try{items.push(notebookRecord(record));}catch{unrecoverable.push(record.id);}}return {items,unrecoverable};},[owner]);
 const remote=useRemote('local-notebook:'+owner?.entityId+':'+vaultRevision,owner?token:'',load);
 async function sync(record:QueuedAssessment){
  if(!owner||!record.data.submission||syncing.current)return;syncing.current=true;setBusy(true);setMessage('');
  try{
   const user=await api.me(token);if(user.id!==owner.userId)throw new Error('Notebook identity changed. Sign in again.');
   const asset=await api.asset360(token,record.data.assetId);
   if(asset.capture_profile!==record.data.captureProfile)throw new ApiError('REVISION_CONFLICT',409);
   const result=await api.saveAssessment(token,record.data.submission);
   await writePrivateRecord(owner,record.id,{...record.data,state:'Received',receipt:result.id,message:'Matching server receipt received.',updatedAt:new Date().toISOString()},record.generation);
   setMessage(result.status==='Delivered'?'Server receipt confirmed. Road surface change delivered; engineering review remains separate.':'Server receipt confirmed. This observation is Staged, pending review.');
  }catch(failure){
   if(failure instanceof ApiError&&failure.status===401)expire(token);
   const text=failure instanceof ApiError?errorMessage(failure):failure instanceof Error?failure.message:'Sync failed.';
   try{await writePrivateRecord(owner,record.id,{...record.data,state:queueOutcome(failure instanceof ApiError?failure:{}),message:text,updatedAt:new Date().toISOString()},record.generation);}catch{/* Do not remove an unacknowledged submission. */}
   setMessage(text+' Original encrypted data was retained.');
  }finally{syncing.current=false;setBusy(false);remote.retry();}
 }
 useEffect(()=>{setSelected(undefined);},[vaultRevision]);
 const [background,setBackground]=useState<{available:boolean;enabled:boolean;expiresAt?:number}>();
 useEffect(()=>{let active=true;void backgroundSyncStatus().then(value=>{if(active)setBackground(value);}).catch(()=>{});return ()=>{active=false;};},[owner]);
 async function configureBackground(enable:boolean){if(!owner||busy)return;setBusy(true);setMessage('');try{if(enable)await enableBackgroundSync(owner,token);else await disableBackgroundSync();setBackground(await backgroundSyncStatus());setMessage(enable?'Background sync enabled for already-queued observations. The OS chooses when to run; encrypted storage must be available.':'Background sync disabled. Retained drafts remain encrypted.');}catch(error){setMessage(error instanceof Error?error.message:'Could not configure background sync.');}finally{setBusy(false);}}
 const snapshot=selected?.data.form.asset as {id:string;asset_tag:string;name:string;capture_profile:string}|undefined;
 return <Page title="Encrypted drafts & sync" description="Retain fieldwork, recover drafts and explicitly confirm server receipts." notice={Platform.OS==='web'?'Automatic encrypted offline access - check readiness before leaving coverage':'Encrypted on this device - background sync is optional and OS-scheduled'}><WorkspaceBack/><AutomaticOfflineSettings/><BrowserOfflineTools/><NotebookBackupTools onRestored={remote.retry}/><OfflineRoadTools/><RoadMetadataStatus/><Card title="Background synchronisation"><Text>Optional, best-effort native background work sends only observations you have already queued. Enabling stores this session in OS-protected storage for up to 11 hours; server expiry/revocation still applies. Sign-out disables it. Original keys require an unlocked device. It does not grant engineering approval.</Text><Text>{background?.enabled?"Enabled":"Disabled"}{background?.expiresAt?" until "+new Date(background.expiresAt).toLocaleString():""}</Text><Action label="Enable background sync" disabled={busy||!owner||!background?.available||background.enabled} onPress={()=>Alert.alert("Allow background submissions?","The app will securely retain your short-lived session and send already-queued records when the OS permits. No new drafts are sent automatically.",[{text:"Cancel",style:"cancel"},{text:"Enable",onPress:()=>{void configureBackground(true);}}])}/><Action label="Disable background sync" disabled={busy} onPress={()=>{void configureBackground(false);}}/>{!background?.available&&<Text>Use a development/signed build for background tasks. Foreground sync remains available in Expo Go.</Text>}</Card>
 {!!error&&<><Text style={styles.error}>{error}</Text><Action label="Retry workspace verification" onPress={retryIdentity}/></>}
 {selected&&snapshot?<AssessmentForm key={selected.id} asset={snapshot} kind={selected.data.captureType} resume={selected} onClose={()=>{setSelected(undefined);remote.retry();}}/>:<>
 <Action label="Refresh encrypted notebook" disabled={busy} onPress={remote.retry}/>{remote.loading&&<Text>Opening notebook...</Text>}{remote.error&&<Text style={styles.error}>{remote.error}</Text>}{!!message&&<Text accessibilityRole="alert">{message}</Text>}
 <Text>Connect to sign in and verify workspace identity first. While that session stays open, drafts can be saved without a connection. Local records are scoped to your account and organisation. GPS retained longer than the server allows requires a fresh reading.</Text>
 {!!remote.data?.unrecoverable.length&&<Text style={styles.error}>{remote.data.unrecoverable.length} local records could not be authenticated. Their ciphertext was preserved; do not reset this device. Other recovered drafts remain usable.</Text>}
 {remote.data?.items.filter(item=>item.data.state!=='Discarded').map(record=><Card key={record.id+':'+record.generation} title={record.data.assetTag+' - '+record.data.captureType}><Text>{record.data.state} - {record.data.updatedAt}</Text><Text>{record.data.message}</Text>{typeof record.data.batchId==="string"&&<Link href={{pathname:"/sign-batch",params:{batchId:record.data.batchId}}} style={styles.link}>Reopen sign batch</Link>}{record.data.receipt&&<Text selectable>Server receipt: {record.data.receipt}</Text>}
 {['Draft','Conflict'].includes(record.data.state)&&<Action label={record.data.state==='Conflict'?'Create corrected draft; keep rejected original':'Resume draft'} disabled={busy} onPress={()=>setSelected(record)}/>}
 {['Queued','Uncertain'].includes(record.data.state)&&<Action label="Sync same frozen submission" disabled={busy} onPress={()=>Alert.alert('Send retained observation?','The same payload and idempotency key will be sent. This does not approve or transfer an assessment.',[{text:'Cancel',style:'cancel'},{text:'Sync',onPress:()=>{void sync(record);}}])}/>}
 {record.data.state==='Draft'&&<Action label="Discard draft" disabled={busy} onPress={()=>Alert.alert('Discard this local draft?','A tombstone is retained in the encrypted journal; no server record is changed.',[{text:'Keep',style:'cancel'},{text:'Discard',style:'destructive',onPress:()=>{if(owner){setBusy(true);void writePrivateRecord(owner,record.id,{...record.data,state:'Discarded',updatedAt:new Date().toISOString()},record.generation).then(()=>remote.retry()).catch(error=>setMessage(error instanceof Error?error.message:'Could not discard.')).finally(()=>setBusy(false));}}}])}/>}
 </Card>)}{remote.data&&!remote.data.items.length&&<Text>No retained assessment drafts.</Text>}
 </>}
 </Page>;
}
