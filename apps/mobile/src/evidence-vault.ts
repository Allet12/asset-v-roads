import { requireMutableWorkspace } from './preview-policy';
import { recoverPrivateJournals } from './notebook-journal';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Directory, File, Paths } from 'expo-file-system';
import type { EvidenceFile, PendingEvidence, UploadTicket, VaultOwner } from './workflows';
import { storedReceiptMatches } from './workflows';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const encoder = new TextEncoder(), decoder = new TextDecoder();
const keyCreation = new Map<string, Promise<void>>();
function checkOwner(owner: VaultOwner) { if (!uuid.test(owner.userId) || !uuid.test(owner.entityId) || !owner.project.startsWith('https://')) throw new Error('A verified workspace identity is required for encrypted evidence.'); }
async function context(owner: VaultOwner) {
  checkOwner(owner);
  const scope = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, owner.project.replace(/\/$/, '') + ':' + owner.entityId + ':' + owner.userId);
  const directory = new Directory(Paths.document, 'asset-v-evidence-v1', scope);
  const slot = 'assetv-evidence-' + scope;
  let hex = await SecureStore.getItemAsync(slot);
  if (!hex) {
    let creation = keyCreation.get(scope);
    if (!creation) {
      creation = (async () => {
        if (await SecureStore.getItemAsync(slot)) return;
        if (directory.exists && directory.list().length) throw new Error('The encryption key is unavailable. Existing evidence was preserved; do not reset this device.');
        const generated = await Crypto.AESEncryptionKey.generate();
        await SecureStore.setItemAsync(slot, await generated.encoded('hex'), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
      })();
      keyCreation.set(scope, creation);
    }
    try { await creation; } finally { if (keyCreation.get(scope) === creation) keyCreation.delete(scope); }
    hex = await SecureStore.getItemAsync(slot);
  }
  if (!hex) throw new Error('The evidence key could not be stored securely.');
  const key = await Crypto.AESEncryptionKey.import(hex, 'hex');
  directory.create({ intermediates: true, idempotent: true });
  return { key, directory, scope };
}
const binding = (scope: string, id: string, kind: string) => encoder.encode(scope + ':' + id + ':' + kind);
async function metadata(owner: VaultOwner, id: string) {
  if (!uuid.test(id)) throw new Error('Invalid local evidence reference.');
  const ctx = await context(owner);
  let latest: PendingEvidence | null = null;
  for (const item of ctx.directory.list()) {
    if (!(item instanceof File) || !item.name.startsWith(id + '.') || !item.name.endsWith('.meta')) continue;
    try {
      const sealed = Crypto.AESSealedData.fromCombined(await item.bytes());
      const plain = await Crypto.aesDecryptAsync(sealed, ctx.key, { additionalData: binding(ctx.scope, id, 'metadata'), output: 'bytes' });
      if (!(plain instanceof Uint8Array)) continue;
      const record = JSON.parse(decoder.decode(plain)) as PendingEvidence;
      if (record.id !== id || record.owner.userId !== owner.userId || record.owner.entityId !== owner.entityId || record.owner.project !== owner.project || !uuid.test(record.assetId) || !Number.isSafeInteger(record.generation)) continue;
      if (!latest || record.generation > latest.generation) latest = record;
    } catch { /* A partial new journal cannot destroy the preceding authenticated record. */ }
  }
  if (!latest) throw new Error('Encrypted evidence metadata could not be recovered. Original ciphertext was preserved.');
  return { ctx, record: latest };
}
async function journal(owner: VaultOwner, record: PendingEvidence) {
  const ctx = await context(owner);
  const sealed = await Crypto.aesEncryptAsync(encoder.encode(JSON.stringify(record)), ctx.key, { additionalData: binding(ctx.scope, record.id, 'metadata') });
  const bytes = await sealed.combined();
  if (!(bytes instanceof Uint8Array)) throw new Error('Encrypted metadata was not returned.');
  const output = new File(ctx.directory, record.id + '.' + Crypto.randomUUID() + '.meta');
  output.create(); output.write(bytes);
}
export async function retainEvidence(owner: VaultOwner, assetId: string, file: EvidenceFile): Promise<PendingEvidence> {
  requireMutableWorkspace();
  if (!uuid.test(assetId)) throw new Error('A selected authorised road is required.');
  const ctx = await context(owner);
  const id = Crypto.randomUUID();
  const record: PendingEvidence = { id, owner, assetId, originalFilename: file.originalFilename, contentType: file.contentType, sha256: file.sha256, sizeBytes: file.bytes.byteLength, kind: file.kind, createdAt: new Date().toISOString(), generation: 1, status: 'Pending' };
  const sealed = await Crypto.aesEncryptAsync(file.bytes, ctx.key, { additionalData: binding(ctx.scope, id, 'original') });
  const encrypted = await sealed.combined();
  if (!(encrypted instanceof Uint8Array)) throw new Error('Evidence encryption did not return ciphertext.');
  const output = new File(ctx.directory, id + '.bin'); output.create(); output.write(encrypted);
  await journal(owner, record);
  return record;
}
export async function listPendingEvidence(owner: VaultOwner, assetId: string): Promise<PendingEvidence[]> {
  const ctx = await context(owner);
  const ids = new Set(ctx.directory.list().filter(item => item instanceof File && item.name.endsWith('.meta')).map(item => item.name.split('.')[0]).filter(id => uuid.test(id)));
  const items: PendingEvidence[] = [];
  for (const id of ids) {
    const { record } = await metadata(owner, id);
    if (record.assetId === assetId && record.status === 'Pending') items.push(record);
  }
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export async function readPendingEvidence(owner: VaultOwner, id: string): Promise<EvidenceFile> {
  const { ctx, record } = await metadata(owner, id);
  const input = new File(ctx.directory, id + '.bin');
  if (!input.exists) throw new Error('The encrypted original is missing. Do not submit this evidence reference.');
  const sealed = Crypto.AESSealedData.fromCombined(await input.bytes());
  const plain = await Crypto.aesDecryptAsync(sealed, ctx.key, { additionalData: binding(ctx.scope, id, 'original'), output: 'bytes' });
  if (!(plain instanceof Uint8Array)) throw new Error('Evidence decryption failed.');
  const copy = new Uint8Array(plain.length); copy.set(plain);
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, copy.buffer);
  const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, '0')).join('');
  if (copy.byteLength !== record.sizeBytes || sha256 !== record.sha256) throw new Error('The retained original failed integrity verification. Nothing was uploaded.');
  return { bytes: copy.buffer, sha256, originalFilename: record.originalFilename, contentType: record.contentType, kind: record.kind };
}
export async function rememberEvidenceTicket(owner: VaultOwner, id: string, ticket: UploadTicket) {
  const { record } = await metadata(owner, id);
  const next = { ...record, ticket, generation: record.generation + 1 };
  await journal(owner, next); return next;
}
export async function acknowledgeStoredEvidence(owner: VaultOwner, id: string, receipt: Record<string, unknown>) {
  const { ctx, record } = await metadata(owner, id);
  if (!storedReceiptMatches(record, receipt)) throw new Error('A matching server Stored receipt is required before removing the local ciphertext.');
  await journal(owner, { ...record, generation: record.generation + 1, status: 'Stored' });
  const file = new File(ctx.directory, id + '.bin');
  if (file.exists) file.delete();
}

// Small private documents share the OS-protected key but use separate AAD and journals.
export async function readPrivateRecords(owner: VaultOwner) {
 const ctx=await context(owner);
 const entries=ctx.directory.list().filter((item):item is File=>item instanceof File&&item.name.endsWith('.draft')&&uuid.test(item.name.split('.')[0]));
 return recoverPrivateJournals(entries.map(item=>({id:item.name.split('.')[0],open:async()=>{
  const id=item.name.split('.')[0];const sealed=Crypto.AESSealedData.fromCombined(await item.bytes());
  const plain=await Crypto.aesDecryptAsync(sealed,ctx.key,{additionalData:binding(ctx.scope,id,'field-draft'),output:'bytes'});
  if(!(plain instanceof Uint8Array))throw new Error('Draft authentication failed.');return JSON.parse(decoder.decode(plain));
 }})));
}
const privateWriters=new Set<string>();
export async function writePrivateRecord(owner:VaultOwner,id:string,data:Record<string,unknown>,expectedGeneration:number){
 if(!uuid.test(id))throw new Error('Invalid local draft ID.');
 requireMutableWorkspace();
 const ctx=await context(owner);const lock=ctx.scope+':'+id;if(privateWriters.has(lock))throw new Error('This draft is already being saved.');privateWriters.add(lock);
 try{
  const records=await readPrivateRecords(owner);if(records.unrecoverable.includes(id))throw new Error('This draft has no authenticated journal. Its ciphertext was preserved.');const current=records.find(record=>record.id===id);
  if((current?.generation||0)!==expectedGeneration)throw new Error('This local draft changed. Reload before editing.');
  if(!current&&records.filter(item=>!['Received','Discarded'].includes(String(item.data.state))).length+records.unrecoverable.length>=200)throw new Error('The local notebook contains 200 records. Review receipts before adding more.');
  const record={id,generation:expectedGeneration+1,data};const bytes=encoder.encode(JSON.stringify(record));
  if(bytes.length>512*1024)throw new Error('This draft exceeds the encrypted notebook size limit.');
  const sealed=await Crypto.aesEncryptAsync(bytes,ctx.key,{additionalData:binding(ctx.scope,id,'field-draft')});const encrypted=await sealed.combined();if(!(encrypted instanceof Uint8Array))throw new Error('Draft encryption failed.');
  const file=new File(ctx.directory,id+'.'+Crypto.randomUUID()+'.draft');file.create();file.write(encrypted);return record;
 }finally{privateWriters.delete(lock);}
}

// Offline asset snapshots use the existing OS-protected key, with a separate AAD and file suffix.
export async function readOfflineAssetRecords(owner:VaultOwner){
 const ctx=await context(owner);const entries=ctx.directory.list().filter((item):item is File=>item instanceof File&&item.name.endsWith('.snapshot')&&uuid.test(item.name.split('.')[0]));
 return recoverPrivateJournals(entries.map(item=>({id:item.name.split('.')[0],open:async()=>{const id=item.name.split('.')[0];const sealed=Crypto.AESSealedData.fromCombined(await item.bytes());const plain=await Crypto.aesDecryptAsync(sealed,ctx.key,{additionalData:binding(ctx.scope,id,'offline-asset'),output:'bytes'});if(!(plain instanceof Uint8Array))throw new Error('Offline asset authentication failed.');return JSON.parse(decoder.decode(plain));}})));
}
export async function writeOfflineAssetRecord(owner:VaultOwner,id:string,data:Record<string,unknown>,expectedGeneration:number){
 requireMutableWorkspace();if(!uuid.test(id))throw new Error('Invalid saved asset ID.');const ctx=await context(owner),lock=ctx.scope+':offline-asset:'+id;if(privateWriters.has(lock))throw new Error('This asset snapshot is already being saved.');privateWriters.add(lock);
 try{const records=await readOfflineAssetRecords(owner);if(records.unrecoverable.includes(id))throw new Error('Damaged saved geometry was preserved.');const current=records.find(row=>row.id===id);if((current?.generation||0)!==expectedGeneration)throw new Error('Saved asset changed. Refresh before saving it again.');if(!current&&records.length+records.unrecoverable.length>=100)throw new Error('Save at most 100 selected assets for offline work.');const record={id,generation:expectedGeneration+1,data};const plain=encoder.encode(JSON.stringify(record));if(plain.length>512*1024)throw new Error('This asset snapshot exceeds the 512 KB encrypted record limit.');const sealed=await Crypto.aesEncryptAsync(plain,ctx.key,{additionalData:binding(ctx.scope,id,'offline-asset')});const encrypted=await sealed.combined();if(!(encrypted instanceof Uint8Array))throw new Error('Asset snapshot encryption failed.');const file=new File(ctx.directory,id+'.'+Crypto.randomUUID()+'.snapshot');file.create();file.write(encrypted);return record;}finally{privateWriters.delete(lock);}
}
export async function readAllPendingEvidence(owner:VaultOwner){const ctx=await context(owner),ids=new Set(ctx.directory.list().filter(item=>item instanceof File&&item.name.endsWith('.meta')).map(item=>item.name.split('.')[0]).filter(id=>uuid.test(id)));const records:PendingEvidence[]=[],unrecoverable:string[]=[];for(const id of ids){try{const {record}=await metadata(owner,id);if(record.status==='Pending')records.push(record);}catch{unrecoverable.push(id);}}return Object.assign(records,{unrecoverable});}
