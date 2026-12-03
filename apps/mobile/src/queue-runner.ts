import type { VaultOwner } from './workflows';
import { notebookRecord, queueOutcome, type QueuedAssessment } from './notebook-model.ts';
export type QueueCredential={owner:VaultOwner;token:string;expiresAt:number;nonce:string};
export type QueueDependencies={
 read:(owner:VaultOwner)=>Promise<{id:string;generation:number;data:Record<string,unknown>}[]>;
 write:(owner:VaultOwner,id:string,data:Record<string,unknown>,generation:number)=>Promise<unknown>;
 me:(token:string)=>Promise<{id:string;role:string}>;
 asset:(token:string,id:string)=>Promise<{capture_profile:string}>;
 save:(token:string,input:NonNullable<QueuedAssessment['data']['submission']>)=>Promise<{id:string;status:string}>;
 active:()=>Promise<boolean>;
};
export async function runAssessmentQueue(credential:QueueCredential,deps:QueueDependencies,maximum=2,now=Date.now()){
 if(!Number.isFinite(credential.expiresAt)||credential.expiresAt<=now||!await deps.active())return {sent:0,conflicts:0,waiting:0,expired:true};
 const identity=await deps.me(credential.token);
 if(identity.id!==credential.owner.userId||!['System Administrator','Administrator','Asset Manager','Field Verifier'].includes(identity.role))throw new Error('The background queue identity or capture role is no longer authorised.');
 const records=await deps.read(credential.owner);let sent=0,conflicts=0,waiting=0,attempted=0;
 for(const raw of records){let item:QueuedAssessment;try{item=notebookRecord(raw);}catch{conflicts++;continue;}if(!['Queued','Uncertain'].includes(item.data.state))continue;if(attempted>=maximum){waiting++;continue;}if(!await deps.active())break;attempted++;
  try{
   const current=await deps.asset(credential.token,item.data.assetId);if(current.capture_profile!==item.data.captureProfile)throw {status:409,code:'ASSET_PROFILE_CHANGED'};
   if(!await deps.active())break;
   const receipt=await deps.save(credential.token,item.data.submission!);
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(receipt.id)||receipt.status!==(item.data.captureType==='ROAD_SURFACE_REASSESSMENT'?'Delivered':'Staged'))throw new Error('The server did not acknowledge the matching field submission.');
   await deps.write(credential.owner,item.id,{...item.data,state:'Received',receipt:receipt.id,message:'Matching server receipt received.',updatedAt:new Date(now).toISOString()},item.generation);sent++;
  }catch(error){const issue=error as {status?:number;code?:string;message?:string};const state=queueOutcome(issue);const message=issue.code||issue.message||'Receipt is uncertain. Same frozen submission retained.';
   try{await deps.write(credential.owner,item.id,{...item.data,state,message,updatedAt:new Date(now).toISOString()},item.generation);}catch{/* Another sync may have stored a newer acknowledged generation; never overwrite it. */}
   if(state==='Conflict')conflicts++;else waiting++;
  }
 }
 return {sent,conflicts,waiting,expired:false};
}
