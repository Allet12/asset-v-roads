import type { VaultOwner } from './workflows';
export async function backgroundSyncStatus(){return {available:false,enabled:false,expiresAt:undefined as number|undefined};}
export async function enableBackgroundSync(_owner:VaultOwner,_token:string){throw new Error('Background tasks require the native app.');}
export async function disableBackgroundSync(){}
