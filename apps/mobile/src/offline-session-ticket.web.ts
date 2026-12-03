import type {VaultOwner} from './workflows';
import type {User} from './api';
import {readDeviceState,writeDeviceState} from './device-state';
import {aliasOf,digestText,resumeDeviceWebVault,type LocalIdentity} from './web-vault-core';
import {getBrowserVault,browserVaultRevision,activateBrowserVault} from './browser-vault-state.web';
import {webVaultDatabase} from './web-vault-db';
import {validOfflineSessionTicket,type OfflineSessionTicket} from './offline-session-policy';
const slot=async(project:string,email:string)=>'offline-session-'+await aliasOf(project,email);
export async function clearOfflineSessionTicket(project:string,email:string){await writeDeviceState(await slot(project,email),null);}
export async function rememberOfflineSession(owner:VaultOwner,user:User,token:string,expiresAt:number){const vault=getBrowserVault();if(!vault||vault.identity.owner.userId!==owner.userId||vault.identity.owner.entityId!==owner.entityId||vault.identity.owner.project.replace(/\/$/,'')!==owner.project.replace(/\/$/,''))return;const header=await webVaultDatabase.header(await aliasOf(owner.project,user.email));if(!header?.automatic||header.automatic.blocked)return;const material=vault.deviceSessionMaterial();try{await writeDeviceState(await slot(owner.project,user.email),{version:1,owner,email:user.email.trim().toLowerCase(),role:user.role,permissions:[...user.permissions],tokenHash:await digestText(token),expiresAt,generation:header.automatic.generation,material,preparedAt:vault.identity.createdAt} satisfies OfflineSessionTicket);}finally{material.fill(0);}}
// Caller must first verify this remembered session with /auth/me and workspace.
// This function never grants offline access from a remembered token alone.
export async function resumeOfflineSession(owner:VaultOwner,user:User,token:string,expiresAt:number,valid:()=>boolean){const ticket=await readDeviceState<OfflineSessionTicket>(await slot(owner.project,user.email));if(!valid()||!validOfflineSessionTicket(ticket,owner,user,await digestText(token),expiresAt)||!ticket?.material||!Number.isSafeInteger(ticket.generation))return false;const expected=browserVaultRevision(),identity:LocalIdentity={owner:{...owner},email:user.email.trim().toLowerCase(),displayName:user.displayName,role:user.role,createdAt:ticket.preparedAt};try{const vault=await resumeDeviceWebVault(webVaultDatabase,identity,ticket.material,ticket.generation!);if(!valid()||browserVaultRevision()!==expected){vault.lock();return false;}activateBrowserVault(vault,expected);return true;}finally{ticket.material.fill(0);}}
