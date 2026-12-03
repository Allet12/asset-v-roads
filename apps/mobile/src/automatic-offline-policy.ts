import { ApiError } from './api-error.ts';
import type { Session } from './api';
import type { VaultOwner } from './workflows';
export const isConnectionFailure=(error:unknown)=>error instanceof ApiError&&['NETWORK','TIMEOUT'].includes(error.code)&&error.status===0;
export function ownerMatches(a:VaultOwner,b:VaultOwner){return a.userId===b.userId&&a.entityId===b.entityId&&a.project.replace(/\/$/,'')===b.project.replace(/\/$/,'');}
export async function signInOrUnlock(email:string,password:string,deps:{login:(email:string,password:string)=>Promise<Session>;online:(value:Session,password:string)=>Promise<void>;offline:(email:string,password:string)=>Promise<unknown>}){
 let session:Session;
 try{session=await deps.login(email,password);}catch(error){if(!isConnectionFailure(error))throw error;await deps.offline(email,password);return 'offline' as const;}
 await deps.online(session,password);return 'online' as const;
}
export function assignmentAssets(items:{asset_id:string;assignee_id:string;status:string}[],userId:string){return [...new Set(items.filter(item=>item.assignee_id===userId&&['Assigned','In Progress','Returned'].includes(item.status)).map(item=>item.asset_id))].slice(0,10);}
