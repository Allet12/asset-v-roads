import type {NativeProfileCrypto} from './native-offline-model.ts';
import type {VaultOwner} from './workflows';
import {BACKUP_PLAIN_LIMIT,validateNotebookBackup,type NotebookBackup} from './notebook-backup-model.ts';
const format='assetv-app-encrypted-field-backup/1';
const scope=(owner:VaultOwner)=>owner.project.replace(/\/$/,'')+':'+owner.entityId+':'+owner.userId;
export async function sealNotebookBackup(crypto:NativeProfileCrypto,backup:NotebookBackup,passphrase:string){
 if(passphrase.length<12||passphrase.length>200)throw Error('Choose an offline passphrase of 12–200 characters for the encrypted backup.');
 const plain=JSON.stringify(backup);if(new TextEncoder().encode(plain).length>BACKUP_PLAIN_LIMIT)throw Error('Encrypted notebook backup exceeds the device export limit. Nothing was omitted.');
 const owner=await crypto.hash(scope(backup.owner)),salt=crypto.randomHex();
 return JSON.stringify({format,owner,salt,iterations:600000,sealed:await crypto.seal(passphrase,salt,plain,format+':'+owner)});
}
export async function openNotebookBackup(crypto:NativeProfileCrypto,text:string,owner:VaultOwner,passphrase:string,hash:(bytes:Uint8Array)=>Promise<string>){
 if(text.length>60*1024*1024||passphrase.length<1||passphrase.length>200)throw Error('Select a valid encrypted notebook backup under 60 MB.');
 let envelope;try{envelope=JSON.parse(text);}catch{throw Error('Backup is not valid JSON.');}
 const expected=await crypto.hash(scope(owner));
 if(envelope?.format!==format||envelope.owner!==expected||envelope.iterations!==600000||! /^[a-f0-9]{64}$/.test(envelope.salt)||typeof envelope.sealed!=='string'||envelope.sealed.length>BACKUP_PLAIN_LIMIT*2+256)throw Error('Backup is incompatible or belongs to another account or municipality. Nothing was restored.');
 let plain;try{plain=JSON.parse(await crypto.open(passphrase,envelope.salt,envelope.sealed,format+':'+expected));}catch{throw Error('Passphrase or backup integrity verification failed. Nothing was restored.');}
 return validateNotebookBackup(plain,owner,hash);
}
