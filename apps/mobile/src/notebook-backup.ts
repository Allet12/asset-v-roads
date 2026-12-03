import * as Crypto from 'expo-crypto';
import type {VaultOwner} from './workflows';
import {nativeProfileCrypto} from './native-offline-crypto';
import {encodeBackupBytes,validateNotebookBackup,type NotebookBackup} from './notebook-backup-model';
import {sealNotebookBackup,openNotebookBackup} from './notebook-backup-crypto';
import {exportNotebookEntries,restoreNotebookEntries} from './notebook-backup-storage';
const hash=async(bytes:Uint8Array)=>encodeBackupBytes(new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,Uint8Array.from(bytes).buffer)));
export async function encryptedNotebookBackup(owner:VaultOwner,passphrase:string){const entries=await exportNotebookEntries(owner),backup:NotebookBackup={format:'ASSETV_FIELD_NOTEBOOK_BACKUP_V1',owner,createdAt:new Date().toISOString(),entries};await validateNotebookBackup(backup,owner,hash);return sealNotebookBackup(nativeProfileCrypto,backup,passphrase);}
export async function restoreEncryptedNotebookBackup(owner:VaultOwner,text:string,passphrase:string){const backup=await openNotebookBackup(nativeProfileCrypto,text,owner,passphrase,hash);await restoreNotebookEntries(owner,backup);return {drafts:backup.entries.filter(row=>row.id.startsWith('draft:')).length,roads:backup.entries.filter(row=>row.id.startsWith('asset:')).length,originals:backup.entries.filter(row=>row.id.startsWith('evidence-file:')).length};}
