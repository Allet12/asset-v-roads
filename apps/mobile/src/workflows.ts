import type { Asset360, AssetRecord, User } from './api';

export type PositionObservation = { latitude: number; longitude: number; accuracyM: number; capturedAt: string; source: 'device-geolocation' };
export type VerificationPolicy = { gpsAccuracyMaxM: number; evidenceRequired: boolean; offlineAllowed: boolean };
export type VerificationDraft = {
  assetId: string; revision: number; evidenceIds: string[]; serialMatched: boolean;
  custodianConfirmed: boolean; locationMatched: boolean; condition: string;
  capturedAt: string; idempotencyKey: string; latitude: number; longitude: number; accuracyM: number;
};
export type EvidenceFile = { originalFilename: string; contentType: string; sha256: string; bytes: ArrayBuffer; kind: string; sourceUri?: string };
export type VaultOwner = { userId: string; entityId: string; project: string };
export type PendingEvidence = { id: string; assetId: string; originalFilename: string; contentType: string; sha256: string; sizeBytes: number; kind: string; createdAt: string; generation: number; status: 'Pending' | 'Stored'; ticket?: UploadTicket; owner: VaultOwner };
export type UploadTicket = { evidenceId: string; uploadUrl: string };
export type AuditPack = { generatedAt: string; generatedBy: string; entityId: string; assets: AssetRecord[]; events: AssetRecord[]; checksum: string; scope?: unknown };
export function can(user: User, capability: string): boolean {
  const role = user.role.trim().toLowerCase();
  if (role === 'viewer') return ['dashboard.read','assets.read','verification.read','approvals.read','exceptions.read','reconciliation.read','gis.read','reports.read','evidence.read','audit.read'].includes(capability);
  const permissions = user.permissions.map(value => value.toLowerCase());
  const aliases: Record<string, string[]> = {
    'verification.write': ['verification.write', 'verification.capture', 'verification.manage'],
    'evidence.write': ['evidence.write', 'verification.capture', 'verification.manage'],
    'exceptions.write': ['exceptions.write', 'exceptions.manage'],
  };
  const matches = aliases[capability] || [capability];
  if (permissions.length) return permissions.some(permission => permission === '*' || permission === '*.*' || matches.some(match => permission === match || permission === match.split('.')[0] + '.*'));
  if (role === 'system administrator' || role === 'administrator') return true;
  if (capability === 'assets.write') return role === 'asset manager';
  if (capability === 'exceptions.write') return ['asset manager', 'field verifier', 'supervisor / approver'].includes(role);
  if (capability === 'verification.write' || capability === 'evidence.write') return ['field verifier', 'asset manager'].includes(role);
  if (capability === 'audit.read' || capability === 'reports.read') return ['internal audit', 'executive', 'finance', 'asset manager', 'supervisor / approver', 'roads engineer'].includes(role);
  return false;
}
export function canGeneratePack(user: User) { return user.role.trim().toLowerCase() !== 'viewer' && (can(user, 'audit.read') || can(user, 'reports.read')); }
export function validatePosition(position: PositionObservation, now = Date.now()): string | null {
  if (![position.latitude, position.longitude, position.accuracyM].every(Number.isFinite) || position.latitude < -36 || position.latitude > -21 || position.longitude < 16 || position.longitude > 34 || position.accuracyM < 0 || position.accuracyM > 5000) return 'GPS is invalid or outside supported municipal coverage. Nothing was saved.';
  const timestamp = Date.parse(position.capturedAt);
  if (!Number.isFinite(timestamp) || timestamp > now + 300000 || timestamp < now - 300000 || position.source !== 'device-geolocation') return 'Capture a fresh device GPS reading before submitting.';
  return null;
}
export function verificationError(asset: Asset360, policy: VerificationPolicy, draft: VerificationDraft, confirmedTag: boolean, evidence: AssetRecord[], now = Date.now()): string | null {
  if (!confirmedTag || !draft.locationMatched) return 'Confirm the asset tag and observed location.';
  if (draft.assetId !== asset.id || draft.revision !== asset.revision) return 'The road revision changed. Reload before submitting.';
  const gps = validatePosition({ latitude: draft.latitude, longitude: draft.longitude, accuracyM: draft.accuracyM, capturedAt: draft.capturedAt, source: 'device-geolocation' }, now);
  if (gps) return gps;
  if (draft.accuracyM > policy.gpsAccuracyMaxM) return 'GPS accuracy is outside the workspace policy. Move to clearer sky and capture again.';
  // The current verification API requires evidence even when a workspace disables the UI requirement.
  if (!draft.evidenceIds.length) return 'Attach at least one original stored evidence file.';
  if (!draft.evidenceIds.every(id => evidence.some(item => item.id === id && item.status === 'Stored'))) return 'Wait until every selected evidence file has a confirmed Stored receipt.';
  if (policy.evidenceRequired && !draft.evidenceIds.some(id => evidence.some(item => item.id === id && String(item.content_type || '').startsWith('image/')))) return 'The verification policy requires an original photograph.';
  if (!/^[0-9a-f-]{36}$/i.test(draft.idempotencyKey)) return 'A valid submission reference is required.';
  return null;
}
export function escapeHtml(value: unknown) { return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] || character)); }

export function storedReceiptMatches(record: PendingEvidence, receipt: Record<string, unknown>): boolean {
  return receipt.status === 'Stored' && receipt.sha256 === record.sha256 && receipt.asset_id === record.assetId && receipt.id === record.ticket?.evidenceId;
}
export type LifecycleMode = 'maintenance' | 'incident' | 'disposal' | 'transfer';
export type WorkflowField = { key: string; label: string; required?: boolean; type?: 'date' | 'money' | 'notes'; choices?: string[]; initial?: string };
export const lifecycleForms: Record<LifecycleMode, { title: string; fields: WorkflowField[] }> = {
  maintenance: { title: 'Log maintenance', fields: [
    { key: 'kind', label: 'Maintenance type', required: true, initial: 'Preventive service' },
    { key: 'serviceDate', label: 'Service date (YYYY-MM-DD)', required: true, type: 'date' },
    { key: 'provider', label: 'Service provider / workshop' }, { key: 'cost', label: 'Cost (ZAR; enter 0 only for no charge)', required: true, type: 'money' },
    { key: 'referenceNumber', label: 'Work order / invoice reference' }, { key: 'notes', label: 'Work performed / maintenance notes', required: true, type: 'notes' },
  ] },
  incident: { title: 'Open loss / incident case', fields: [
    { key: 'incidentType', label: 'Incident type', required: true, choices: ['Missing asset', 'Theft', 'Unauthorized removal', 'Damage', 'Other'], initial: 'Missing asset' },
    { key: 'incidentDate', label: 'Incident / discovery date (YYYY-MM-DD)', required: true, type: 'date' },
    { key: 'lastKnownLocation', label: 'Last known location' }, { key: 'policeCaseNumber', label: 'Police / security case number' },
    { key: 'description', label: 'Incident description / circumstances', required: true, type: 'notes' },
  ] },
  disposal: { title: 'Propose disposal', fields: [
    { key: 'reason', label: 'Reason for disposal', required: true },
    { key: 'method', label: 'Proposed disposal method', required: true, choices: ['Auction', 'Transfer', 'Donation', 'Scrapping', 'Destruction', 'Other'], initial: 'Auction' },
    { key: 'proposedDate', label: 'Proposed disposal date (YYYY-MM-DD)', required: true, type: 'date' },
    { key: 'estimatedProceeds', label: 'Estimated proceeds (ZAR; enter 0 only when appropriate)', required: true, type: 'money' },
  ] },
  transfer: { title: 'Request responsible-unit / location change', fields: [
    { key: 'destinationLocation', label: 'Destination register location', required: true }, { key: 'newCustodian', label: 'New responsible unit' },
    { key: 'effectiveDate', label: 'Effective date (YYYY-MM-DD)', required: true, type: 'date' },
    { key: 'reason', label: 'Reason for transfer', required: true, type: 'notes' },
  ] },
};
export function lifecycleValues(mode: LifecycleMode): Record<string, string> {
  return Object.fromEntries(lifecycleForms[mode].fields.map(field => [field.key, field.initial ?? (field.type === 'date' ? new Date().toISOString().slice(0, 10) : '')]));
}
export function validateLifecycle(mode: LifecycleMode, values: Record<string, string>): Record<string, string | number | null> {
  const result: Record<string, string | number | null> = {};
  for (const field of lifecycleForms[mode].fields) {
    const value = (values[field.key] || '').trim();
    if (field.required && !value) throw new Error(field.label + ' is required.');
    if (field.choices && !field.choices.includes(value)) throw new Error('Choose a valid ' + field.label.toLowerCase() + '.');
    if (field.type === 'date' && value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) throw new Error('Enter a real date as YYYY-MM-DD.');
    if (field.type === 'money' && value) {
      if (!/^\d+([.,]\d{1,2})?$/.test(value) || !Number.isFinite(Number(value.replace(',', '.'))) || Number(value.replace(',', '.')) > Number.MAX_SAFE_INTEGER / 100) throw new Error('Enter a non-negative rand amount without thousands separators.');
      result[field.key] = Number(value.replace(',', '.'));
    } else result[field.key] = value || null;
  }
  return result;
}
