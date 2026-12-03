import {clearOfflineSessionTicket} from './offline-session-ticket';
import Constants,{ ExecutionEnvironment } from 'expo-constants';
﻿import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { File,Directory,Paths } from 'expo-file-system';
import { nativeProfileCrypto } from './native-offline-crypto';
import { nativeProfileAlias,prepareNativeProfile,openNativeProfile,verifyIdentity,type NativeProfileEnvelope } from './native-offline-model';
import { lockNativeNotebook,nativeNotebookRevision,openVerifiedNativeIdentity,getNativeNotebook,saveNativeOfflineAsset } from './native-offline-state';
import { requireMutableWorkspace } from './preview-policy';
import { ownerMatches } from './automatic-offline-policy';
import type { VaultOwner } from './workflows';
import type { User } from './api';
const folder=()=>new Directory(Paths.document,'asset-v-automatic-offline-v1');
const alias=(project:string,email:string)=>nativeProfileAlias(project,email,nativeProfileCrypto.hash);
const biometricOptions={requireAuthentication:true,keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,authenticationPrompt:'Unlock saved Asset V Roads work'};
export const biometricOfflineSupported=()=>Constants.executionEnvironment!==ExecutionEnvironment.StoreClient&&SecureStore.canUseBiometricAuthentication();
export async function prepareAutomaticOffline(owner:VaultOwner,user:User,password:string,valid:()=>boolean){
 requireMutableWorkspace();if(!valid())throw new Error('Sign-in or offline preparation was cancelled.');if(user.mustChangePassword)throw new Error('Complete your password change before preparing offline access.');
 const expected=nativeNotebookRevision(),id=await alias(owner.project,user.email);
 const prepared=await prepareNativeProfile(nativeProfileCrypto,owner,user,password,true);
 if(!valid()||nativeNotebookRevision()!==expected)throw new Error('Account changed during offline preparation.');
 const dir=folder();dir.create({intermediates:true,idempotent:true});
 const file=new File(dir,id+'.'+Crypto.randomUUID()+'.automatic');file.create();await file.write(JSON.stringify(prepared.envelope));
 await openVerifiedNativeIdentity(prepared.identity,expected);
 // Keep previous journals if a write/unlock is interrupted; never delete drafts.
 const obsolete=dir.list().filter((f):f is File=>f instanceof File&&f.name.startsWith(id+'.')&&f.name.endsWith('.automatic')&&f.uri!==file.uri);
 if(valid())for(const old of obsolete){try{old.delete();}catch{/* A retained older profile is reported by later recovery, never erase fieldwork. */}}
 return 'Offline access ready. Your usual password unlocks saved work without internet.';
}
export async function unlockAutomaticOffline(project:string,email:string,password:string){
 lockNativeNotebook();const expected=nativeNotebookRevision(),id=await alias(project,email),dir=folder();
 if(!dir.exists)throw new Error('Sign in online once on this device to prepare automatic offline access.');
 const files=dir.list().filter((f):f is File=>f instanceof File&&f.name.startsWith(id+'.')&&f.name.endsWith('.automatic'));
 if(!files.length)throw new Error('No automatic offline access for this account here. Sign in online once or use the older offline passphrase.');
 if(files.length>8)throw new Error('Offline access needs online recovery. Existing work was preserved.');
 for(const file of files){try{if(file.size>32000)continue;const identity=await openNativeProfile(nativeProfileCrypto,JSON.parse(await file.text()) as NativeProfileEnvelope,project,email,password);return await openVerifiedNativeIdentity(identity,expected);}catch(error){if(nativeNotebookRevision()!==expected)throw error;}}
 throw new Error('Offline password did not unlock saved work. Use the password from your last successful online sign-in.');
}
export async function cacheAutomaticAsset(owner:VaultOwner,value:unknown){if(!automaticOfflineReady(owner))return;return saveNativeOfflineAsset(owner,value);}
export function automaticOfflineReady(owner:VaultOwner){const identity=getNativeNotebook();return !!identity&&ownerMatches(identity.owner,owner);}
export async function enableBiometricOffline(owner:VaultOwner){requireMutableWorkspace();const expected=nativeNotebookRevision();const identity=getNativeNotebook();if(!identity||!ownerMatches(identity.owner,owner)||!biometricOfflineSupported())throw new Error('Unlock this account and enrol device biometrics first.');const id=await alias(owner.project,identity.email);await SecureStore.setItemAsync('assetv-auto-bio-'+id,JSON.stringify(identity),biometricOptions);if(nativeNotebookRevision()!==expected||getNativeNotebook()!==identity){await SecureStore.deleteItemAsync('assetv-auto-bio-'+id);throw new Error('Biometric setup was cancelled by a lock or account change.');}await SecureStore.setItemAsync('assetv-auto-bio-role-'+id,await nativeProfileCrypto.hash(owner.entityId+':'+owner.userId+':'+identity.role));}
export async function unlockBiometricOffline(project:string,email:string){lockNativeNotebook();const expected=nativeNotebookRevision(),raw=await SecureStore.getItemAsync('assetv-auto-bio-'+await alias(project,email),biometricOptions);if(!raw)throw new Error('Biometric offline access is not enabled here. Use your last online password.');const identity=verifyIdentity(JSON.parse(raw));if(identity.owner.project.replace(/\/$/,'')!==project.replace(/\/$/,'')||identity.email!==email.trim().toLowerCase())throw new Error('Offline account changed.');return openVerifiedNativeIdentity(identity,expected);}
export async function forgetAutomaticOffline(project:string,email:string){await clearOfflineSessionTicket(project,email);const id=await alias(project,email),dir=folder();if(dir.exists)for(const f of dir.list()){if(f instanceof File&&f.name.startsWith(id+'.')&&f.name.endsWith('.automatic'))f.delete();}await SecureStore.deleteItemAsync('assetv-auto-bio-'+id);await SecureStore.deleteItemAsync('assetv-auto-bio-role-'+id);}
export async function refreshAutomaticBiometrics(owner:VaultOwner,user:User){
 // Existing biometric profile permissions cannot silently survive an online role change.
 const id=await alias(owner.project,user.email),expected=await nativeProfileCrypto.hash(owner.entityId+':'+owner.userId+':'+user.role);if(await SecureStore.getItemAsync('assetv-auto-bio-role-'+id)!==expected){await SecureStore.deleteItemAsync('assetv-auto-bio-'+id);await SecureStore.deleteItemAsync('assetv-auto-bio-role-'+id);}
}

export function offlineAccountMatches(userId:string,project:string){const identity=getNativeNotebook();return !!identity&&identity.owner.userId===userId&&identity.owner.project.replace(/\/$/,'')===project.replace(/\/$/,'');}

export async function recoverAutomaticOffline(owner:VaultOwner,email:string,previousPassword:string,valid:()=>boolean){if(!valid())throw new Error('Online verification required.');const identity=await unlockAutomaticOffline(owner.project,email,previousPassword);if(!valid()||!ownerMatches(identity.owner,owner)){lockNativeNotebook();throw new Error('Offline recovery account changed.');}}
