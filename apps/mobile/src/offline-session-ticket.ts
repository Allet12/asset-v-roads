import type {VaultOwner} from './workflows';
import type {User} from './api';
import {readDeviceState,writeDeviceState} from './device-state';
import {nativeProfileCrypto} from './native-offline-crypto';
import {nativeProfileAlias} from './native-offline-model';
import {getNativeNotebook,nativeNotebookRevision,openVerifiedNativeIdentity,lockNativeNotebook} from './native-offline-state';
import {validOfflineSessionTicket,type OfflineSessionTicket} from './offline-session-policy';
const slot=async(project:string,email:string)=>'offline-session-'+await nativeProfileAlias(project,email,nativeProfileCrypto.hash);
export async function clearOfflineSessionTicket(project:string,email:string){await writeDeviceState(await slot(project,email),null);}
export async function rememberOfflineSession(owner:VaultOwner,user:User,token:string,expiresAt:number){const identity=getNativeNotebook();if(!identity||identity.owner.userId!==owner.userId||identity.owner.entityId!==owner.entityId||identity.owner.project.replace(/\/$/,'')!==owner.project.replace(/\/$/,''))return;await writeDeviceState(await slot(owner.project,user.email),{version:1,owner,email:user.email.trim().toLowerCase(),role:user.role,permissions:[...user.permissions],tokenHash:await nativeProfileCrypto.hash(token),expiresAt,preparedAt:identity.preparedAt} satisfies OfflineSessionTicket);}
export async function resumeOfflineSession(owner:VaultOwner,user:User,token:string,expiresAt:number,valid:()=>boolean){const ticket=await readDeviceState<OfflineSessionTicket>(await slot(owner.project,user.email));if(!valid()||!validOfflineSessionTicket(ticket,owner,user,await nativeProfileCrypto.hash(token),expiresAt))return false;const expected=nativeNotebookRevision();if(!valid())return false;await openVerifiedNativeIdentity({format:'ASSETV_NATIVE_OFFLINE_V1',owner:{...owner},email:user.email.trim().toLowerCase(),displayName:user.displayName,role:user.role,preparedAt:ticket!.preparedAt},expected);if(!valid()){lockNativeNotebook();return false;}return true;}
