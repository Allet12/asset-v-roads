import { requireMutableWorkspace } from './preview-policy';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { createApi } from './api';
import { apiConfig } from './config';
import { readPrivateRecords, writePrivateRecord } from './evidence-vault';
import { runAssessmentQueue, type QueueCredential } from './queue-runner';
import type { VaultOwner } from './workflows';
const task='assetvroads-assessment-sync-v1',slot='assetvroads-background-consent-v1';
const client=createApi(apiConfig);
async function credential():Promise<QueueCredential|null>{
 const raw=await SecureStore.getItemAsync(slot);if(!raw)return null;
 try{const value=JSON.parse(raw) as QueueCredential;
  if(!value?.owner||value.owner.project!==apiConfig.baseUrl.replace(/\/$/,'')||typeof value.owner.userId!=='string'||typeof value.owner.entityId!=='string'||typeof value.token!=='string'||value.token.length<20||value.token.length>160||typeof value.nonce!=='string'||!Number.isFinite(value.expiresAt)||value.expiresAt<=Date.now())throw new Error('Expired or invalid background consent.');
  return value;
 }catch{await SecureStore.deleteItemAsync(slot);return null;}
}
if(!TaskManager.isTaskDefined(task))TaskManager.defineTask(task,async()=>{
 try{const saved=await credential();if(!saved)return BackgroundTask.BackgroundTaskResult.Success;
 const result=await runAssessmentQueue(saved,{read:readPrivateRecords,write:writePrivateRecord,me:client.me,asset:client.asset360,save:client.saveAssessment,active:async()=>{const current=await credential();return current?.nonce===saved.nonce&&current.token===saved.token;}},2);
 return result.waiting?BackgroundTask.BackgroundTaskResult.Failed:BackgroundTask.BackgroundTaskResult.Success;
 }catch{return BackgroundTask.BackgroundTaskResult.Failed;}
});
export async function backgroundSyncStatus(){const available=await TaskManager.isAvailableAsync();const saved=await credential();return {available,enabled:!!saved,expiresAt:saved?.expiresAt};}
export async function enableBackgroundSync(owner:VaultOwner,token:string){
 requireMutableWorkspace();
 if(!await TaskManager.isAvailableAsync())throw new Error('Background tasks require a development or signed build on this device. Foreground sync remains available.');
 const identity=await client.me(token);if(identity.id!==owner.userId)throw new Error('Workspace identity changed. Sign in again.');
 const record:QueueCredential={owner,token,nonce:Crypto.randomUUID(),expiresAt:Date.now()+11*60*60*1000};
 await SecureStore.setItemAsync(slot,JSON.stringify(record),{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});
 try{await BackgroundTask.registerTaskAsync(task,{minimumInterval:15});}catch(error){await SecureStore.deleteItemAsync(slot);throw error;}
}
export async function disableBackgroundSync(){await SecureStore.deleteItemAsync(slot);if(await TaskManager.isAvailableAsync()&&await TaskManager.isTaskRegisteredAsync(task))await BackgroundTask.unregisterTaskAsync(task);}
