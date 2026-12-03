import { createWebVault,unlockWebVault,scopeOf,type OpenWebVault } from './web-vault-core';
import { webVaultDatabase } from './web-vault-db';
import type { VaultOwner } from './workflows';
import { requireMutableWorkspace } from './preview-policy';
let active:OpenWebVault|undefined,revision=0;const listeners=new Set<()=>void>();
const changed=()=>{revision++;for(const listener of listeners)listener();};
export const browserVaultRevision=()=>revision;
export const subscribeBrowserVault=(listener:()=>void)=>{listeners.add(listener);return ()=>{listeners.delete(listener);};};
export const getBrowserVault=()=>active;
export function lockBrowserVault(){active?.lock();active=undefined;changed();}
export async function createBrowserVault(owner:VaultOwner,email:string,name:string,passphrase:string,role:string){requireMutableWorkspace();lockBrowserVault();const expected=revision;const next=await createWebVault(webVaultDatabase,owner,email,name,passphrase,role);if(revision!==expected){next.lock();throw new Error('Notebook operation was cancelled by a lock or account change.');}active=next;changed();return active;}
export async function unlockBrowserVault(project:string,email:string,passphrase:string){lockBrowserVault();const expected=revision;const next=await unlockWebVault(webVaultDatabase,project,email,passphrase);if(revision!==expected){next.lock();throw new Error('Notebook operation was cancelled by a lock or account change.');}active=next;changed();return active;}
export async function browserVaultFor(owner:VaultOwner){const scope=await scopeOf(owner);if(active?.scope===scope)return active;const headers=await webVaultDatabase.headers();if(headers.some(value=>value.scope===scope))throw new Error('Unlock your encrypted browser notebook under Offline access before saving or reopening this work.');return undefined;}
export async function saveOfflineAsset(owner:VaultOwner,asset:{id:string;asset_tag:string;name:string;capture_profile:string;domain_metadata?:Record<string,unknown>}){requireMutableWorkspace();const vault=await browserVaultFor(owner);if(!vault)throw new Error('Enable and unlock the encrypted browser notebook first.');if(!['road-linear','civil-structure'].includes(asset.capture_profile)||! /^[0-9a-f-]{36}$/i.test(asset.id))throw new Error('Choose an authorised road or structure.');const id='asset:'+asset.id;const rows=await vault.listJSON('asset:');if(rows.unrecoverable.includes(id))throw new Error('The saved asset is damaged; its ciphertext was preserved.');if(rows.items.length>=100&&!rows.items.some(row=>row.id===id))throw new Error('Offline selection is limited to 100 assets.');const current=rows.items.find(row=>row.id===id);return vault.writeJSON(id,{kind:'offline-asset',asset:{id:asset.id,asset_tag:asset.asset_tag,name:asset.name,capture_profile:asset.capture_profile,domain_metadata:asset.domain_metadata||{}},savedAt:new Date().toISOString()},current?.generation||0);}

export function activateBrowserVault(vault:OpenWebVault,expected:number){if(revision!==expected){vault.lock();throw new Error('Offline access was locked or the account changed.');}active=vault;changed();}
