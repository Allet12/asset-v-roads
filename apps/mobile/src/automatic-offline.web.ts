import {clearOfflineSessionTicket} from './offline-session-ticket';
﻿import { getBrowserVault,lockBrowserVault,browserVaultRevision,activateBrowserVault,saveOfflineAsset } from './browser-vault-state.web';
import { aliasOf,scopeOf,createAutomaticWebVault,unlockAutomaticWebVault,type LocalIdentity } from './web-vault-core';
import { webVaultDatabase } from './web-vault-db';
import { ownerMatches } from './automatic-offline-policy';
import { requireMutableWorkspace } from './preview-policy';
import { nativeAssetSnapshot } from './native-offline-model';
import { migrateMemoryNotebook } from './evidence-vault.web';
import type { VaultOwner } from './workflows';
import type { User } from './api';
export const biometricOfflineSupported=()=>false;
export async function prepareAutomaticOffline(owner:VaultOwner,user:User,password:string,valid:()=>boolean){
 requireMutableWorkspace();if(!valid())throw new Error('Sign-in or offline preparation was cancelled.');if(user.mustChangePassword)throw new Error('Complete your password change first.');
 const expected=browserVaultRevision(),header=await webVaultDatabase.header(await aliasOf(owner.project,user.email));
 let vault=getBrowserVault();
 if(vault&&!ownerMatches(vault.identity.owner,owner))vault=undefined;
 if(!vault){if(header){if(!header.automatic)throw new Error('Your older notebook is preserved. Unlock it under More, then link your account password once.');vault=await unlockAutomaticWebVault(webVaultDatabase,owner.project,user.email,password,true);}
 else{if(!valid()||browserVaultRevision()!==expected)throw new Error('Account changed.');vault=await createAutomaticWebVault(webVaultDatabase,owner,user.email,user.displayName,password,user.role);}}
 if(!valid()||browserVaultRevision()!==expected||await scopeOf(owner)!==vault.scope){vault.lock();throw new Error('Account changed. Existing work was preserved.');}
 const generation=browserVaultRevision();
 const identity:LocalIdentity={owner:{...owner},email:user.email.trim().toLowerCase(),displayName:user.displayName,role:user.role,createdAt:new Date().toISOString()};
 await vault.enableAutomatic(password,identity);
 if(!valid()||browserVaultRevision()!==generation){vault.lock();throw new Error('Account changed or access was locked during offline preparation.');}
 // Re-open with the verified role; do not retain an older cached capture permission.
 lockBrowserVault();const revision=browserVaultRevision();const opened=await unlockAutomaticWebVault(webVaultDatabase,owner.project,user.email,password);activateBrowserVault(opened,revision);
 await migrateMemoryNotebook(owner);
 if(typeof navigator.storage?.persist==='function')void navigator.storage.persist().catch(()=>false);
 return 'Offline access ready. Your usual password unlocks saved work in this browser.';
}
export async function unlockAutomaticOffline(project:string,email:string,password:string){lockBrowserVault();const expected=browserVaultRevision();const vault=await unlockAutomaticWebVault(webVaultDatabase,project,email,password);activateBrowserVault(vault,expected);return vault.identity;}
export function automaticOfflineReady(owner:VaultOwner){const vault=getBrowserVault();return !!vault&&ownerMatches(vault.identity.owner,owner);}
export async function cacheAutomaticAsset(owner:VaultOwner,value:unknown){if(!automaticOfflineReady(owner))return;const asset=nativeAssetSnapshot(value);return saveOfflineAsset(owner,asset);}
export async function enableBiometricOffline(_owner:VaultOwner){throw new Error('Use your account password for offline access in this browser.');}
export async function unlockBiometricOffline(_project:string,_email:string){throw new Error('Use your account password for offline access in this browser.');}
export async function refreshAutomaticBiometrics(_owner:VaultOwner,_user:User){}
export async function forgetAutomaticOffline(project:string,email:string){await clearOfflineSessionTicket(project,email);const header=await webVaultDatabase.header(await aliasOf(project,email));if(header?.automatic&&webVaultDatabase.replaceHeader){const generation=header.automatic.generation;await webVaultDatabase.replaceHeader({...header,automatic:{...header.automatic,blocked:true,generation:generation+1}},generation);}}

export function offlineAccountMatches(userId:string,project:string){const identity=getBrowserVault()?.identity;return !!identity&&identity.owner.userId===userId&&identity.owner.project.replace(/\/$/,'')===project.replace(/\/$/,'');}

export async function recoverAutomaticOffline(owner:VaultOwner,email:string,previousPassword:string,valid:()=>boolean){requireMutableWorkspace();if(!valid())throw new Error('Online verification required.');lockBrowserVault();const expected=browserVaultRevision();const vault=await unlockAutomaticWebVault(webVaultDatabase,owner.project,email,previousPassword,true);if(!valid()||!ownerMatches(vault.identity.owner,owner)){vault.lock();throw new Error('Offline recovery account changed.');}activateBrowserVault(vault,expected);}
