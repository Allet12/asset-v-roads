import {notebookRecord} from './notebook-model.ts';
import {roadMetadataRecord} from './road-metadata-queue.ts';
import {nativeAssetSnapshot,sameNativeOwner,validateNativeOwner} from './native-offline-model.ts';
import type {VaultOwner,PendingEvidence} from './workflows';
export type BackupEntry={id:string;hex:string};
export type NotebookBackup={format:'ASSETV_FIELD_NOTEBOOK_BACKUP_V1';owner:VaultOwner;createdAt:string;entries:BackupEntry[]};
export const BACKUP_PLAIN_LIMIT=28*1024*1024;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const encodeBackupBytes=(bytes:Uint8Array)=>{const parts:string[]=[];for(let start=0;start<bytes.length;start+=8192)parts.push(Array.from(bytes.subarray(start,start+8192),value=>value.toString(16).padStart(2,'0')).join(''));return parts.join('');};
export function decodeBackupBytes(hex:string){if(typeof hex!=='string'||hex.length%2||!/^[a-f0-9]*$/i.test(hex)||hex.length>BACKUP_PLAIN_LIMIT)throw Error('Invalid encrypted notebook record.');const bytes=new Uint8Array(hex.length/2);for(let i=0;i<bytes.length;i++)bytes[i]=parseInt(hex.slice(i*2,i*2+2),16);return bytes;}
export const backupJson=(entry:BackupEntry)=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decodeBackupBytes(entry.hex))) as Record<string,unknown>;
export function backupJsonEntry(id:string,value:unknown):BackupEntry{return {id,hex:encodeBackupBytes(new TextEncoder().encode(JSON.stringify(value)))};}
export async function validateNotebookBackup(value:unknown,owner:VaultOwner,hash:(bytes:Uint8Array)=>Promise<string>):Promise<NotebookBackup>{
 validateNativeOwner(owner);const backup=value as NotebookBackup;
 if(!backup||backup.format!=='ASSETV_FIELD_NOTEBOOK_BACKUP_V1'||!backup.owner||!sameNativeOwner(backup.owner,owner)||!Number.isFinite(Date.parse(backup.createdAt))||!Array.isArray(backup.entries)||backup.entries.length>6500)throw Error('Backup is not an encrypted Asset V notebook for this same account and municipality.');
 const seen=new Set<string>(),metas=new Map<string,PendingEvidence>(),files=new Map<string,BackupEntry>(),drafts:ReturnType<typeof notebookRecord>[]=[],assets=new Set<string>();let size=0;
 for(const entry of backup.entries){if(!entry||typeof entry.id!=='string'||! /^(draft|road-meta|asset|evidence-meta|evidence-file):[a-f0-9-]{36}$/i.test(entry.id)||!uuid.test(entry.id.split(':')[1])||seen.has(entry.id)||typeof entry.hex!=='string')throw Error('Backup contains invalid or duplicate record references.');seen.add(entry.id);size+=entry.hex.length;if(size>BACKUP_PLAIN_LIMIT)throw Error('Encrypted notebook backup exceeds the device restore limit.');
  const [kind,id]=entry.id.split(':');if(kind==='evidence-file'){files.set(id,entry);continue;}
  const data=backupJson(entry);if(entry.hex.length>1024*1024)throw Error('Notebook record exceeds its encrypted record limit.');
  if(kind==='draft'){drafts.push(notebookRecord({id,generation:1,data}));if(drafts.length>200)throw Error('Backup contains too many retained drafts.');}
  else if(kind==='road-meta'){roadMetadataRecord({id,generation:1,data});}
  else if(kind==='asset'){const asset=nativeAssetSnapshot(data.asset);if(data.kind!=='offline-asset'||asset.id!==id||!Number.isFinite(Date.parse(String(data.savedAt))))throw Error('Saved road identity is invalid.');assets.add(id);if(assets.size>100)throw Error('Backup exceeds the saved-road limit.');}
  else {const meta=data as unknown as PendingEvidence;if(meta.id!==id||!meta.owner||!sameNativeOwner(meta.owner,owner)||!uuid.test(meta.assetId)||!['Pending','Stored'].includes(meta.status)||!Number.isSafeInteger(meta.sizeBytes)||meta.sizeBytes<1||meta.sizeBytes>50*1024*1024||! /^[a-f0-9]{64}$/i.test(meta.sha256)||typeof meta.originalFilename!=='string'||typeof meta.contentType!=='string'||typeof meta.kind!=='string'||!Number.isFinite(Date.parse(meta.createdAt)))throw Error('Original photo manifest does not match this account.');
   if(meta.ticket){let url:URL;try{url=new URL(meta.ticket.uploadUrl);}catch{throw Error('Invalid original upload ticket.');}if(!uuid.test(meta.ticket.evidenceId)||url.protocol!=='https:'||url.origin!==new URL(owner.project).origin||url.username||url.password||!url.pathname.startsWith('/storage/v1/object/upload/sign/'))throw Error('Original upload ticket belongs to another service.');}
   metas.set(id,meta);
  }
 }
 for(const [id,entry] of files){const meta=metas.get(id);if(!meta)throw Error('Original photo is missing its manifest.');const bytes=decodeBackupBytes(entry.hex);if(bytes.length!==meta.sizeBytes||await hash(bytes)!==meta.sha256)throw Error('Original photo integrity check failed. Nothing was restored.');}
 for(const [id,meta] of metas)if(meta.status==='Pending'&&!files.has(id))throw Error('Encrypted backup is missing one or more original field photographs. Nothing was restored.');
 for(const draft of drafts)for(const id of (draft.data.form.evidence as string[]))if(!metas.has(id)&&!['Received','Discarded'].includes(draft.data.state))throw Error('Draft refers to a missing original evidence manifest. Nothing was restored.');
 return backup;
}
