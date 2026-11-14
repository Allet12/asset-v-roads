import { requireMutableWorkspace } from './preview-policy';
import type { EvidenceFile, PendingEvidence, UploadTicket, VaultOwner } from './workflows';
// Web preview deliberately keeps pending files in memory; no plaintext localStorage or IndexedDB queue.
const entries = new Map<string, { record: PendingEvidence; file: EvidenceFile }>();
const prefix = (owner: VaultOwner) => owner.project + ':' + owner.entityId + ':' + owner.userId + ':';
export async function retainEvidence(owner: VaultOwner, assetId: string, file: EvidenceFile): Promise<PendingEvidence> {
  requireMutableWorkspace();
  const id = globalThis.crypto.randomUUID();
  const record: PendingEvidence = { id, owner, assetId, originalFilename: file.originalFilename, contentType: file.contentType, sha256: file.sha256, sizeBytes: file.bytes.byteLength, kind: file.kind, createdAt: new Date().toISOString(), generation: 1, status: 'Pending' };
  entries.set(prefix(owner) + id, { record, file: { ...file, bytes: file.bytes.slice(0) } }); return record;
}
export async function listPendingEvidence(owner: VaultOwner, assetId: string) { return [...entries.entries()].filter(([key, value]) => key.startsWith(prefix(owner)) && value.record.assetId === assetId && value.record.status === 'Pending').map(([, value]) => value.record); }
export async function readPendingEvidence(owner: VaultOwner, id: string) {
  const entry = entries.get(prefix(owner) + id); if (!entry) throw new Error('Pending evidence is unavailable.');
  return { ...entry.file, bytes: entry.file.bytes.slice(0) };
}
export async function rememberEvidenceTicket(owner: VaultOwner, id: string, ticket: UploadTicket) {
  const entry = entries.get(prefix(owner) + id); if (!entry) throw new Error('Pending evidence is unavailable.');
  entry.record = { ...entry.record, ticket, generation: entry.record.generation + 1 }; return entry.record;
}
export async function acknowledgeStoredEvidence(owner: VaultOwner, id: string, receipt: Record<string, unknown>) {
  const entry = entries.get(prefix(owner) + id);
  if (!entry || receipt.status !== 'Stored' || receipt.sha256 !== entry.record.sha256 || receipt.asset_id !== entry.record.assetId || receipt.id !== entry.record.ticket?.evidenceId) throw new Error('A matching Stored receipt is required.');
  new Uint8Array(entry.file.bytes).fill(0); entries.delete(prefix(owner) + id);
}

const privateRecords=new Map<string,{id:string;generation:number;data:Record<string,unknown>}>();
export async function readPrivateRecords(owner:VaultOwner){return Object.assign([...privateRecords.entries()].filter(([key])=>key.startsWith(prefix(owner))).map(([,record])=>structuredClone(record)),{unrecoverable:[] as string[]});}
export async function writePrivateRecord(owner:VaultOwner,id:string,data:Record<string,unknown>,expectedGeneration:number){
 requireMutableWorkspace();
 const key=prefix(owner)+id;const current=privateRecords.get(key);if((current?.generation||0)!==expectedGeneration)throw new Error('This draft changed. Reload.');
 const record={id,generation:expectedGeneration+1,data:structuredClone(data)};privateRecords.set(key,record);return structuredClone(record);
}
