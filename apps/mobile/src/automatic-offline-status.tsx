import {runRoadMetadataQueue} from './road-metadata-queue';
import {readRoadMetadataRecords,writeRoadMetadataRecord} from './evidence-vault';
import {subscribeRoadMetadataQueue} from './road-metadata-events';
﻿import { useEffect,useRef,useState } from 'react';
import { AppState,Platform,Text,View } from 'react-native';
import { Link, usePathname } from 'expo-router';
import { ApiError } from './api';
import { api,useSession } from './session';
import { useNotebook } from './notebook';
import { useBrowserNotebookVersion } from './use-browser-notebook-version';
import { automaticOfflineReady } from './automatic-offline';
import { runAssessmentQueue } from './queue-runner';
import { readPrivateRecords,writePrivateRecord } from './evidence-vault';
import { mutationsBlocked } from './preview-policy';
export function AutomaticOfflineStatus(){
 const path=usePathname();
 const {session,offlineNotice,checking,preview,expire}=useSession(),{owner,error:notebookError}=useNotebook(),revision=useBrowserNotebookVersion();
 const current=useRef({session,owner,preview});current.current={session,owner,preview};const [syncMessage,setSyncMessage]=useState('');
 useEffect(()=>{
  let alive=true,running=false,rerun=false;const saved=session,scope=owner;
  setSyncMessage('');
  if(!saved||!scope||saved.user.mustChangePassword||preview)return;
  const valid=()=>alive&&!mutationsBlocked()&&!current.current.preview&&current.current.session?.sessionToken===saved.sessionToken&&current.current.owner?.userId===scope.userId&&current.current.owner?.entityId===scope.entityId&&automaticOfflineReady(scope);
  const sync=async()=>{
   if(running||!valid()||Platform.OS==='web'&&typeof navigator!=='undefined'&&!navigator.onLine)return;
   running=true;
   try{
    const user=await api.me(saved.sessionToken);if(user.mustChangePassword||user.id!==scope.userId||user.role!==saved.user.role){expire(saved.sessionToken);return;}const workspace=await api.workspace(saved.sessionToken);if(workspace.id!==scope.entityId){expire(saved.sessionToken);return;}if(!valid()||!['System Administrator','Administrator','Asset Manager','Field Verifier'].includes(user.role))return;
    const result=await runAssessmentQueue({owner:scope,token:saved.sessionToken,expiresAt:Date.now()+5*60*1000,nonce:'foreground-only'},{read:readPrivateRecords,write:writePrivateRecord,me:api.me,asset:api.asset360,save:api.saveAssessment,active:async()=>valid()},20);
    const updates=await runRoadMetadataQueue(scope,saved.sessionToken,{read:readRoadMetadataRecords,write:writeRoadMetadataRecord,me:api.me,asset:api.asset360,edit:api.editAsset,active:async()=>valid()},10);
    if(valid()&&(result.sent||result.waiting||result.conflicts||updates.sent||updates.waiting||updates.conflicts))setSyncMessage((result.sent+updates.sent)+' queued submissions received; '+(result.waiting+updates.waiting)+' waiting; '+(result.conflicts+updates.conflicts)+' need review. Drafts remain local until explicitly queued.');
    if(valid()&&(result.sent>0&&result.waiting>0||updates.sent>0&&updates.waiting>0))rerun=true;
   }catch(error){if(error instanceof ApiError&&[401,403].includes(error.status)){expire(saved.sessionToken);return;}if(valid())setSyncMessage('Queued work retained. Reconnect and sign in to recheck access before sync.');}finally{running=false;if(rerun&&valid()){rerun=false;void sync();}}
  };
  const requestSync=()=>{if(running){rerun=true;return;}void sync();};const removeMetadataListener=subscribeRoadMetadataQueue(requestSync);
  requestSync();const subscription=AppState.addEventListener('change',state=>{if(state==='active')requestSync();});
  const online=requestSync;if(Platform.OS==='web'&&typeof window!=='undefined')window.addEventListener('online',online);
  return ()=>{alive=false;removeMetadataListener();subscription.remove();if(Platform.OS==='web'&&typeof window!=='undefined')window.removeEventListener('online',online);};
 },[session?.sessionToken,owner?.userId,owner?.entityId,revision,preview,checking]);
 if(!session||path!=='/offline'&&!notebookError&&!syncMessage)return null;
 return <View style={{padding:10,backgroundColor:'#e6f1ec'}}><Text accessibilityLiveRegion="polite">{offlineNotice||'Sign in online to prepare automatic offline access.'}</Text>{!!notebookError&&<Text>{notebookError}</Text>}{!!syncMessage&&<Text>{syncMessage}</Text>}<Link href="/local-notebook" style={{paddingVertical:6,color:'#0694a7',fontWeight:'600'}}>Open saved roads and drafts</Link></View>;
}
