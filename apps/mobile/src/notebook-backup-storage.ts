import * as Crypto from 'expo-crypto';
import {validateNotebookBackup,encodeBackupBytes} from './notebook-backup-model';
import type {VaultOwner} from './workflows';
import type {NotebookBackup} from './notebook-backup-model';
import {assertNativeNotebook} from './native-offline-state';
import {exportNotebookEntries as readEntries,restoreNotebookEntries as restoreEntries} from './evidence-vault';
export async function exportNotebookEntries(owner:VaultOwner){assertNativeNotebook(owner);return readEntries(owner);}
export async function restoreNotebookEntries(owner:VaultOwner,backup:NotebookBackup){assertNativeNotebook(owner);await validateNotebookBackup(backup,owner,async bytes=>encodeBackupBytes(new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,Uint8Array.from(bytes).buffer))));return restoreEntries(owner,backup,()=>assertNativeNotebook(owner));}
