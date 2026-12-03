import { mutationsBlocked } from './preview-policy.ts';
import {invalidateRemoteCache} from './remote-cache.ts';
import { applyRegisterFilters } from './register-fields.ts';
import { createSpatialApi } from './spatial-api.ts';
import { ApiError } from './api-error.ts';
export { ApiError };
import { workspaceApi } from './workspace-api.ts';
import { assignmentStatuses, type Assignment, type AssignmentStatus } from './assignments.ts';
import type { AuditPack, EvidenceFile, PositionObservation, UploadTicket, VerificationDraft, VerificationPolicy } from './workflows';
export type User = { id: string; email: string; displayName: string; role: string; permissions: string[]; mustChangePassword: boolean };
export type Session = { sessionToken: string; user: User };
export type Road = {
  id: string; asset_tag: string; name: string; capture_profile: string;
  condition: string; status: string; verification_status: string;
  verification_confidence: number | null; revision: number | null;
  domain_metadata: Record<string, unknown>;
  serial_number?:string|null; current_custodian_name?:string|null;carrying_value?:number|null;risk_score?:number|null;risk_band?:string|null;last_latitude?:number|null;last_longitude?:number|null;
  asset_class_id: string | null; department_id: string | null; location_id: string | null;
  asset_class_name: string | null; department_name: string | null; current_location_name: string | null;
};
export type AssetRecord = Record<string, unknown>;
export type Asset360 = Road & {
  serial_number: string | null; current_custodian_name: string | null;
  carrying_value: number | null; acquisition_cost: number | null; acquisition_date: string | null;
  useful_life_months: number | null; residual_value: number | null;
  accumulated_depreciation: number | null; impairment_value: number | null;
  financial_match_state: string | null; risk_score: number | null; risk_band: string | null;
  events: AssetRecord[]; verifications: AssetRecord[];
};
export type RoadPage = { items: Road[]; total: number; limit: number; offset: number };
export const PAGE_SIZE = 25;

export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';
  const messages: Record<string, string> = {
    PHOTO_EVIDENCED_TMH9_DRAFT_REQUIRED: 'Save a TMH 9 draft with original photo evidence for this road before submitting the assignment.',
    INVALID_ASSIGNMENT_TRANSITION: 'This assignment changed or the transition is not permitted. Refresh the list.',
    ASSIGNMENT_CONFLICT: 'This assignment changed. Refresh before trying again.',
    ASSIGNMENTS_UNAVAILABLE: 'Assignments are temporarily unavailable. Try again shortly.',
    SELF_APPROVAL_BLOCKED: 'A different authorised reviewer must decide this record.',
    REVIEW_NOTE_REQUIRED: 'Enter a factual review note of at least 10 characters.',
    AMENDMENT_REASON_REQUIRED: 'Enter an amendment reason of 5-500 characters.',
    CAPTURE_CHANGED_RELOAD: 'This capture changed. Reload the latest version before amending.',
    CAPTURE_NOT_EDITABLE_AFTER_DELIVERY: 'This record has left staging and cannot be amended.',
    NO_AMENDMENT_CHANGES: 'Change at least one observation before saving an amendment.',
    METHODOLOGY_REQUIRED: 'Select an approved methodology for this road surface.',
    SIGNED_TMH19_REVIEW_EVIDENCE_REQUIRED: 'A detailed review note and engineer signoff reference are required.',
    ROAD_PHOTO_EVIDENCE_REQUIRED: 'Original stored photographic evidence is required for approval.',
    RESOLUTION_REQUIRED: 'Enter a resolution of at least 10 characters.',
    LAST_ADMIN_REQUIRED: 'The organisation must retain an active administrator.',
    PERMISSIONS_MANAGED_BY_ROLE: 'User permissions are assigned by role.',
    INVITATION_EMAIL_UNAVAILABLE: 'The activation email could not be confirmed. Check the account before resending.',
    INVALID_SCAN: 'Scan a supported asset tag, identifier or Asset V Roads QR code. External links are not opened.',
    REGISTER_OWNED_BY_RRAMS: 'This road is owned by RRAMS. Change its official register fields in the RRAMS workspace.',
    ASSET_TAG_EXISTS: 'An asset with this tag already exists. Search the register before retrying.',
    EMAIL_NOT_VERIFIED: 'Verify the email first, then paste its trusted verification callback link. Expired links need a new email.',
    INVITATION_NOT_PENDING: 'This invitation is no longer pending. Try signing in or ask your administrator.',
    ROLE_PREVIEW_READ_ONLY: 'Exit the read-only role preview before saving or sending data.',
    INVALID_CREDENTIALS: 'Email or password is incorrect.',
    UNAUTHENTICATED: 'Your session has expired. Please sign in again.',
    ACTIVATION_REQUIRED: 'Complete your account activation or password change on the website before using mobile.',
    FORBIDDEN: 'Your account does not have permission to view this information.',
    NOT_FOUND: 'This road is no longer available to your account.',
    NETWORK: 'Cannot reach the server. Check your internet connection and try again.',
    TIMEOUT: 'The server took too long to respond. Please try again.',
    INVALID_ROAD_SEARCH: 'Use 2-80 letters, numbers, spaces, dots, slashes, underscores or hyphens.',
    INVALID_EMAIL: 'Enter a valid email address.',
    PASSWORD_REQUIRED: 'Enter your password.',
    INVALID_RESPONSE: 'The server returned an unexpected response. Please try again.',
    CONFIGURATION: 'The server connection is not configured correctly.',
    REVISION_CONFLICT: 'This road changed on the server. Reload it before submitting again.',
    HASH_MISMATCH: 'The uploaded file did not match its original hash. It was not accepted.',
    EVIDENCE_REQUIRED: 'Attach original evidence before submitting.',
    CURRENT_PASSWORD_INVALID: 'Your current password is incorrect.',
    PASSWORD_TOO_SHORT: 'Choose a new password of 12-128 characters.',
    UPLOAD_FAILED: 'Evidence upload could not be confirmed. Retry the existing upload before submitting.',
  };
  return messages[error.code] ?? (error.status === 403 ? messages.FORBIDDEN : 'The request could not be completed. Please try again.');
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ApiError('INVALID_RESPONSE');
  return value as Record<string, unknown>;
}
function string(value: unknown): string {
  if (typeof value !== 'string') throw new ApiError('INVALID_RESPONSE');
  return value;
}
function optionalString(value: unknown): string | null { return value == null ? null : string(value); }
function records(value: unknown): AssetRecord[] {
  if (!Array.isArray(value)) throw new ApiError('INVALID_RESPONSE');
  return value.map(object);
}
function user(value: unknown): User {
  const v = object(value);
  if (!Array.isArray(v.permissions) || !v.permissions.every(p => typeof p === 'string') || typeof v.mustChangePassword !== 'boolean') throw new ApiError('INVALID_RESPONSE');
  return { id: string(v.id), email: string(v.email), displayName: string(v.displayName), role: string(v.role), permissions: v.permissions, mustChangePassword: v.mustChangePassword };
}
function nullableNumber(value: unknown): number | null {
  if (value == null) return null;
  const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(number)) throw new ApiError('INVALID_RESPONSE');
  return number;
}
function road(value: unknown): Road {
  const v = object(value);
  if (!['road-linear', 'civil-structure'].includes(string(v.capture_profile))) throw new ApiError('INVALID_RESPONSE');
  return {
    id: string(v.id), asset_tag: string(v.asset_tag), name: string(v.name), capture_profile: string(v.capture_profile),
    condition: string(v.condition), status: string(v.status), verification_status: string(v.verification_status),
    verification_confidence: nullableNumber(v.verification_confidence), revision: nullableNumber(v.revision),
    domain_metadata: object(v.domain_metadata),
    serial_number:optionalString(v.serial_number),current_custodian_name:optionalString(v.current_custodian_name),carrying_value:nullableNumber(v.carrying_value),risk_score:nullableNumber(v.risk_score),risk_band:optionalString(v.risk_band),last_latitude:nullableNumber(v.last_latitude),last_longitude:nullableNumber(v.last_longitude),
    asset_class_id: optionalString(v.asset_class_id), department_id: optionalString(v.department_id), location_id: optionalString(v.location_id),
    asset_class_name: optionalString(v.asset_class_name), department_name: optionalString(v.department_name), current_location_name: optionalString(v.current_location_name),
  };
}
function assignment(value: unknown): Assignment {
  const v = object(value);
  if (!assignmentStatuses.includes(v.status as AssignmentStatus)) throw new ApiError('INVALID_RESPONSE');
  return { id: string(v.id), asset_id: string(v.asset_id), assignee_id: string(v.assignee_id), assigned_by: string(v.assigned_by), status: v.status as AssignmentStatus,
    due_at: optionalString(v.due_at), notes: optionalString(v.notes), created_at: string(v.created_at), updated_at: string(v.updated_at),
    roadTag: optionalString(v.roadTag), roadName: optionalString(v.roadName), assigneeName: optionalString(v.assigneeName) };
}
export function validateSearch(query: string): string {
  const value = query.trim();
  if (value && (value.length < 2 || !/^[\w .\/-]{1,80}$/.test(value))) throw new ApiError('INVALID_ROAD_SEARCH');
  return value;
}

export function createApi(config: { baseUrl: string; publicKey: string }, fetcher: typeof fetch = fetch) {
  const base = config.baseUrl.replace(/\/$/, '');
  const applicationRequests=new Map<string,Promise<unknown>>();
  async function request(path: string, token?: string, body?: unknown, signal?: AbortSignal, method?: 'PATCH' | 'PUT'): Promise<unknown> {
    if(path==='/api/app'&&token&&body===undefined&&!method){
      const existing=applicationRequests.get(token);
      if(existing)return existing.then(value=>{if(signal?.aborted)throw new Error('Request cancelled');return value;});
      const pending:Promise<unknown>=performRequest(path,token,body,signal,method).finally(()=>{if(applicationRequests.get(token)===pending)applicationRequests.delete(token);});
      applicationRequests.set(token,pending);return pending;
    }
    return performRequest(path,token,body,signal,method);
  }
  async function performRequest(path: string, token?: string, body?: unknown, signal?: AbortSignal, method?: 'PATCH' | 'PUT'): Promise<unknown> {
    if(mutationsBlocked()&&(body!==undefined||method)&&path!=='/api/auth/logout')throw new ApiError('ROLE_PREVIEW_READ_ONLY',403);
    if (!base.startsWith('https://') || !config.publicKey) throw new ApiError('CONFIGURATION');
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) controller.abort();
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 25000);
    try {
      const headers: Record<string, string> = { apikey: config.publicKey, Accept: 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetcher(base + path, { method: method ?? (body === undefined ? 'GET' : 'POST'), headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal, cache: 'no-store', redirect: 'error' });
      let value: unknown;
      try { value = await response.json(); } catch { throw new ApiError('INVALID_RESPONSE', response.status); }
      if (!response.ok) {
        const code = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>).error : undefined;
        throw new ApiError(response.status === 401 && token ? 'UNAUTHENTICATED' : typeof code === 'string' ? code : 'REQUEST_FAILED', response.status);
      }
      if(body!==undefined||method)invalidateRemoteCache();
      return value;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (signal?.aborted) throw error;
      throw new ApiError(timedOut ? 'TIMEOUT' : 'NETWORK');
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  }
  return {
    ...workspaceApi(request),
    ...createSpatialApi(config, fetcher),
    async login(email: string, password: string): Promise<Session> {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) || email.trim().length > 254) throw new ApiError('INVALID_EMAIL');
      if (!password) throw new ApiError('PASSWORD_REQUIRED');
      const value = object(await request('/api/auth/login', undefined, { email: email.trim().toLowerCase(), password }));
      const sessionToken = string(value.sessionToken);
      if (!sessionToken) throw new ApiError('INVALID_RESPONSE');
      return { sessionToken, user: user(value.user) };
    },
    async assignments(token: string, offset = 0, status: AssignmentStatus | '' = '', signal?: AbortSignal, mine=true) {
      if (!Number.isInteger(offset) || offset < 0 || (status && !assignmentStatuses.includes(status))) throw new ApiError('INVALID_ASSIGNMENT_STATUS');
      const query = new URLSearchParams({ mine: mine?'1':'0', limit: String(PAGE_SIZE), offset: String(offset) });
      if (status) query.set('status', status);
      const result = object(await request('/api/road-field-assignments?' + query, token, undefined, signal));
      if (!Array.isArray(result.items) || !Number.isInteger(result.total) || Number(result.total) < 0 || result.offset !== offset || result.limit !== PAGE_SIZE || result.items.length > PAGE_SIZE) throw new ApiError('INVALID_RESPONSE');
      return { items: result.items.map(assignment), total: Number(result.total) };
    },
    async updateAssignment(token: string, id: string, status: AssignmentStatus, signal?: AbortSignal) {
      if (!/^[0-9a-f-]{36}$/i.test(id) || !assignmentStatuses.includes(status)) throw new ApiError('INVALID_ASSIGNMENT_STATUS');
      const result = assignment(object(await request('/api/road-field-assignments/' + id, token, { status }, signal, 'PATCH')).assignment);
      if (result.id !== id || result.status !== status) throw new ApiError('INVALID_RESPONSE');
      return result;
    },
    async saveAssessment(token: string, input: {assetId:string;captureProfile:string;captureType:string;payload:Record<string,unknown>;evidenceIds:string[];idempotencyKey:string}, signal?:AbortSignal) {
      if (!['TMH9_VISUAL_DRAFT','TRAFFIC_COUNT','ROAD_SIGN','TMH19_STRUCTURE_INSPECTION','ROAD_STATUS_REASSESSMENT','ROAD_SURFACE_REASSESSMENT'].includes(input.captureType)) throw new ApiError('INVALID_RESPONSE');
      const value=object(await request('/api/domain-captures',token,{...input,assetNature:'Immovable',schemaVersion:input.captureType==='TMH9_VISUAL_DRAFT'?'riskgrid-tmh9-draft-v1':'assetv-field-v1',queueDelivery:false},signal));
      const capture=object(value.capture);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(string(capture.id)) || capture.asset_id!==input.assetId || capture.capture_type!==input.captureType || capture.idempotency_key!==input.idempotencyKey || (input.captureType==='ROAD_SURFACE_REASSESSMENT'?capture.status!=='Delivered'||!value.rramsSync||typeof value.rramsSync!=='object':capture.status!=='Staged') || value.delivery!=null) throw new ApiError('INVALID_RESPONSE');
      return {id:string(capture.id),status:string(capture.status)};
    },
    async evidenceDownload(token:string,id:string,assetId:string,signal?:AbortSignal){
      if(!/^[0-9a-f-]{36}$/i.test(id)||!/^[0-9a-f-]{36}$/i.test(assetId))throw new ApiError('INVALID_RESPONSE');
      const result=object(await request('/api/evidence/'+id+'/download-ticket',token,undefined,signal));
      let target:URL;try{target=new URL(string(result.url));}catch{throw new ApiError('INVALID_RESPONSE');}
      if(target.protocol!=='https:'||target.origin!==new URL(base).origin||target.username||target.password||!target.pathname.startsWith('/storage/v1/object/sign/')||result.evidenceId!==id||result.assetId!==assetId||!Number.isSafeInteger(result.sizeBytes)||Number(result.sizeBytes)<1||Number(result.sizeBytes)>50*1024*1024||!/^[a-f0-9]{64}$/.test(string(result.sha256)))throw new ApiError('INVALID_RESPONSE');
      const controller=new AbortController();const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();const timer=setTimeout(abort,120000);
      try{const response=await fetcher(target.href,{method:'GET',signal:controller.signal,redirect:'error',cache:'no-store'});if(!response.ok)throw new ApiError('DOWNLOAD_FAILED',response.status===401?0:response.status);const bytes=await response.arrayBuffer();if(bytes.byteLength!==result.sizeBytes)throw new ApiError('HASH_MISMATCH');return {bytes,sha256:string(result.sha256),filename:string(result.filename),contentType:string(result.contentType)};}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
    },
    async requestInvitation(email:string){if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()))throw new ApiError('INVALID_EMAIL',400);const result=object(await request('/api/auth/request-user-invite',undefined,{email:email.trim().toLowerCase()}));if(result.ok!==true)throw new ApiError('INVALID_RESPONSE');},
    async activateInvitation(emailAccessToken:string,password:string):Promise<Session>{if(emailAccessToken.length<30||emailAccessToken.length>4096)throw new ApiError('EMAIL_NOT_VERIFIED',400);if(password.length<12||password.length>128)throw new ApiError('PASSWORD_TOO_SHORT',400);const result=object(await request('/api/auth/activate-invited-user',undefined,{emailAccessToken,password}));const sessionToken=string(result.sessionToken);if(!sessionToken)throw new ApiError('INVALID_RESPONSE');return {sessionToken,user:user(object(await request('/api/auth/me',sessionToken)).user)};},
    async me(token: string) { return user(object(await request('/api/auth/me', token)).user); },
    async logout(token: string) { await request('/api/auth/logout', token, {}); },
    async changePassword(token: string, currentPassword: string, newPassword: string) {
      if (!currentPassword || newPassword.length < 12 || newPassword.length > 128) throw new ApiError('PASSWORD_TOO_SHORT');
      const result = object(await request('/api/auth/change-password', token, { currentPassword, newPassword }));
      if (result.ok !== true) throw new ApiError('INVALID_RESPONSE');
    },
    async verificationPolicy(token: string, signal?: AbortSignal): Promise<VerificationPolicy> {
      const policy = object(object(await request('/api/app', token, undefined, signal)).verificationPolicy);
      const maximum = nullableNumber(policy.gpsAccuracyMaxM);
      if (maximum == null || maximum <= 0 || maximum > 5000 || typeof policy.evidenceRequired !== 'boolean' || typeof policy.offlineAllowed !== 'boolean') throw new ApiError('INVALID_RESPONSE');
      return { gpsAccuracyMaxM: maximum, evidenceRequired: policy.evidenceRequired, offlineAllowed: policy.offlineAllowed };
    },
    async workspace(token: string, signal?: AbortSignal) {
      const entity = object(object(await request('/api/app', token, undefined, signal)).entity);
      return { id: string(entity.id), name: string(entity.name) };
    },
    async verify(token: string, draft: VerificationDraft, signal?: AbortSignal) {
      if (!draft.evidenceIds.length || !draft.evidenceIds.every(value => /^[0-9a-f-]{36}$/i.test(value))) throw new ApiError('EVIDENCE_REQUIRED');
      if (!Number.isSafeInteger(draft.revision) || draft.revision < 1 || !/^[0-9a-f-]{36}$/i.test(draft.assetId) || !/^[0-9a-f-]{36}$/i.test(draft.idempotencyKey)) throw new ApiError('REVISION_CONFLICT');
      const receipt = object(await request('/api/verifications', token, draft, signal));
      if (typeof receipt.id !== 'string' || receipt.asset_id !== draft.assetId) throw new ApiError('INVALID_RESPONSE');
      return receipt;
    },
    async capturePosition(token: string, assetId: string, revision: number, position: PositionObservation, idempotencyKey: string, signal?: AbortSignal) {
      if (!/^[0-9a-f-]{36}$/i.test(assetId) || !Number.isSafeInteger(revision) || revision < 1) throw new ApiError('REVISION_CONFLICT');
      const value = object(await request('/api/sync/batch', token, { events: [{ type: 'LOCATION_CAPTURE', assetId, baseRevision: revision, capturedAt: position.capturedAt, idempotencyKey, payload: { ...position, observationId: idempotencyKey } }] }, signal));
      if (!Array.isArray(value.results) || value.results.length !== 1) throw new ApiError('INVALID_RESPONSE');
      const receipt = object(value.results[0]);
      if (receipt.state === 'conflict') throw new ApiError('REVISION_CONFLICT', 409);
      if (receipt.state !== 'synced' || receipt.assetId !== assetId) throw new ApiError(typeof receipt.error === 'string' ? receipt.error : 'INVALID_RESPONSE');
      return receipt;
    },
    async evidenceTicket(token: string, assetId: string, file: EvidenceFile, signal?: AbortSignal): Promise<UploadTicket> {
      if (!/^[a-f0-9]{64}$/i.test(file.sha256) || file.bytes.byteLength < 1 || file.bytes.byteLength > 50 * 1024 * 1024) throw new ApiError('INVALID_OR_OVERSIZED_EVIDENCE');
      const ticket = object(await request('/api/evidence/presign', token, { assetId, kind: file.kind, originalFilename: file.originalFilename, contentType: file.contentType, sizeBytes: file.bytes.byteLength, sha256: file.sha256 }, signal));
      const uploadUrl = string(ticket.uploadUrl);
      const url = new URL(uploadUrl);
      if (url.protocol !== 'https:' || url.origin !== new URL(base).origin || !url.pathname.startsWith('/storage/v1/object/upload/sign/')) throw new ApiError('INVALID_RESPONSE');
      return { evidenceId: string(ticket.evidenceId), uploadUrl };
    },
    async uploadEvidence(token: string, ticket: UploadTicket, file: EvidenceFile, signal?: AbortSignal) {
      const url = new URL(ticket.uploadUrl);
      if (url.protocol !== 'https:' || url.origin !== new URL(base).origin || !url.pathname.startsWith('/storage/v1/object/upload/sign/')) throw new ApiError('INVALID_RESPONSE');
      const controller = new AbortController();
      const abort = () => controller.abort();
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) controller.abort();
      const timeout = setTimeout(abort, 120000);
      try {
        const uploaded = await fetcher(ticket.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.contentType, 'x-upsert': 'false' }, body: file.bytes, signal: controller.signal, redirect: 'error' });
        // A lost upload response can leave the original bytes in storage. Finalisation verifies the hash.
        if (!uploaded.ok && uploaded.status !== 409) throw new ApiError('UPLOAD_FAILED');
      } catch (error) { if (error instanceof ApiError) throw error; throw new ApiError('UPLOAD_FAILED'); }
      finally { clearTimeout(timeout); signal?.removeEventListener('abort', abort); }
      const stored = object(await request('/api/evidence/finalize', token, { evidenceId: ticket.evidenceId }, signal));
      if (stored.status !== 'Stored' || stored.id !== ticket.evidenceId || stored.sha256 !== file.sha256) throw new ApiError('INVALID_RESPONSE');
      return stored;
    },
    async finalizeEvidence(token: string, ticket: UploadTicket, file: EvidenceFile, signal?: AbortSignal) {
      const stored = object(await request('/api/evidence/finalize', token, { evidenceId: ticket.evidenceId }, signal));
      if (stored.status !== 'Stored' || stored.id !== ticket.evidenceId || stored.sha256 !== file.sha256) throw new ApiError('INVALID_RESPONSE');
      return stored;
    },
    async renewEvidenceTicket(token: string, evidenceId: string, signal?: AbortSignal): Promise<UploadTicket> {
      const value = object(await request('/api/evidence/renew-upload', token, { evidenceId }, signal));
      const uploadUrl = string(value.uploadUrl), url = new URL(uploadUrl);
      if (value.evidenceId !== evidenceId || url.protocol !== 'https:' || url.origin !== new URL(base).origin || !url.pathname.startsWith('/storage/v1/object/upload/sign/')) throw new ApiError('INVALID_RESPONSE');
      return { evidenceId, uploadUrl };
    },
    async auditPack(token: string, assetId: string, signal?: AbortSignal): Promise<AuditPack> {
      if (!/^[0-9a-f-]{36}$/i.test(assetId)) throw new ApiError('NOT_FOUND');
      const value = object(await request('/api/audit-pack', token, { assetIds: [assetId] }, signal));
      const assets = records(value.assets), events = records(value.events);
      if (assets.length !== 1 || assets[0].id !== assetId || !/^[a-f0-9]{64}$/i.test(string(value.checksum))) throw new ApiError('INVALID_RESPONSE');
      return { generatedAt: string(value.generatedAt), generatedBy: string(value.generatedBy), entityId: string(value.entityId), assets, events, checksum: string(value.checksum), scope: value.scope };
    },
    async auditChain(token: string, signal?: AbortSignal) {
      const value = object(await request('/api/audit/verify-chain', token, undefined, signal));
      if (typeof value.valid !== 'boolean') throw new ApiError('INVALID_RESPONSE');
      return value as AssetRecord & { valid: boolean };
    },
    async maintenance(token: string, assetId: string, payload: AssetRecord, idempotencyKey: string, signal?: AbortSignal) {
      const receipt = object(await request('/api/maintenance', token, { ...payload, assetId, idempotencyKey }, signal));
      if (typeof receipt.id !== 'string' || receipt.asset_id !== assetId) throw new ApiError('INVALID_RESPONSE');
      return receipt;
    },
    async incident(token: string, assetId: string, details: AssetRecord, idempotencyKey: string, signal?: AbortSignal) {
      const receipt = object(await request('/api/exceptions', token, { assetId, type: 'Potential loss / theft', severity: 'High', details: { ...details, source: 'Asset 360' }, idempotencyKey }, signal));
      if (typeof receipt.id !== 'string' || receipt.asset_id !== assetId) throw new ApiError('INVALID_RESPONSE');
      return receipt;
    },
    async requestApproval(token: string, assetId: string, type: 'Transfer' | 'Disposal', reason: string, payload: AssetRecord, idempotencyKey: string, signal?: AbortSignal) {
      const receipt = object(await request('/api/approvals', token, { assetId, type, reason, payload, idempotencyKey }, signal));
      if (typeof receipt.id !== 'string' || receipt.asset_id !== assetId || receipt.status !== 'Pending') throw new ApiError('INVALID_RESPONSE');
      return receipt;
    },
    async roads(token: string, query: string, offset: number, signal?: AbortSignal, filters: {profile?:string;municipality?:string;ward?:string;surface?:string;subtype?:string;verification?:string} = {},pageSize:25|100=PAGE_SIZE): Promise<RoadPage> {
      const q = validateSearch(query);
      if (![25,100].includes(pageSize)||!Number.isSafeInteger(offset) || offset < 0) throw new ApiError('INVALID_ROAD_SEARCH');
      const params = new URLSearchParams({ q, limit: String(pageSize), offset: String(offset) });
      applyRegisterFilters(params,filters);
      const value = object(await request('/api/assets?' + params, token, undefined, signal));
      if (!Array.isArray(value.items) || value.items.length > pageSize || !Number.isSafeInteger(value.total) || Number(value.total) < 0 || value.limit !== pageSize || value.offset !== offset) throw new ApiError('INVALID_RESPONSE');
      return { items: value.items.map(road), total: Number(value.total), limit: pageSize, offset };
    },
    async road(token: string, id: string, signal?: AbortSignal) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ApiError('NOT_FOUND', 404);
      return road(await request('/api/assets/' + encodeURIComponent(id), token, undefined, signal));
    },
    async asset360(token: string, id: string, signal?: AbortSignal): Promise<Asset360> {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ApiError('NOT_FOUND', 404);
      const value = object(await request('/api/assets/' + encodeURIComponent(id), token, undefined, signal));
      if (value.id !== id) throw new ApiError('INVALID_RESPONSE');
      return {
        ...road(value), serial_number: optionalString(value.serial_number), current_custodian_name: optionalString(value.current_custodian_name),
        carrying_value: nullableNumber(value.carrying_value), acquisition_cost: nullableNumber(value.acquisition_cost), acquisition_date: optionalString(value.acquisition_date),
        useful_life_months: nullableNumber(value.useful_life_months), residual_value: nullableNumber(value.residual_value),
        accumulated_depreciation: nullableNumber(value.accumulated_depreciation), impairment_value: nullableNumber(value.impairment_value),
        financial_match_state: optionalString(value.financial_match_state), risk_score: nullableNumber(value.risk_score), risk_band: optionalString(value.risk_band),
        events: records(value.events), verifications: records(value.verifications),
      };
    },
    async assetRecords(token: string, id: string, section: 'documents' | 'custody' | 'maintenance' | 'financial', signal?: AbortSignal): Promise<AssetRecord[]> {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ApiError('NOT_FOUND', 404);
      const paths = { documents: '/api/documents/', custody: '/api/custody/', maintenance: '/api/maintenance/', financial: '/api/assets/' };
      const value = object(await request(paths[section] + encodeURIComponent(id) + (section === 'financial' ? '/financial' : ''), token, undefined, signal));
      const items = records(section === 'financial' ? value.depreciation : value.items);
      if (items.some(item => item.asset_id != null && item.asset_id !== id)) throw new ApiError('INVALID_RESPONSE');
      return items;
    },
  };
}
