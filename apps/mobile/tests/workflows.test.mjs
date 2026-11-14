import test from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../src/api.ts';
import { can, canGeneratePack, validatePosition, verificationError, storedReceiptMatches, validateLifecycle } from '../src/workflows.ts';
import { buildGrantEvidencePdf } from '../src/vendor/grant-evidence-pdf.mjs';

const id = '11111111-1111-4111-8111-111111111111', evidenceId = '22222222-2222-4222-8222-222222222222';
const scope = '33333333-3333-4333-8333-333333333333';
const config = { baseUrl: 'https://example.invalid/functions/v1/asset-v-api', publicKey: 'public-key' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const account = (role, permissions) => ({ id, email: 'field@example.invalid', displayName: 'Field Worker', role, permissions, mustChangePassword: false });
const now = Date.parse('2026-11-13T12:00:00.000Z');
const gps = { latitude: -23.9, longitude: 29.1, accuracyM: 10, capturedAt: new Date(now).toISOString(), source: 'device-geolocation' };
const rules = { gpsAccuracyMaxM: 50, evidenceRequired: true, offlineAllowed: false };
const asset = { id, revision: 3 };
const draft = { assetId: id, revision: 3, evidenceIds: [evidenceId], serialMatched: false, custodianConfirmed: false, locationMatched: true, condition: 'Unknown', capturedAt: gps.capturedAt, idempotencyKey: scope, latitude: gps.latitude, longitude: gps.longitude, accuracyM: gps.accuracyM };
const documents = [{ id: evidenceId, status: 'Stored', content_type: 'image/jpeg' }];
const file = { originalFilename: 'original.jpg', contentType: 'image/jpeg', sha256: 'a'.repeat(64), bytes: new Uint8Array([1, 2, 3]).buffer, kind: 'photo' };
const ticket = { evidenceId, uploadUrl: 'https://example.invalid/storage/v1/object/upload/sign/asset-v-evidence/original.jpg?token=opaque' };

test('native field permissions recognise the server role definitions; Viewer cannot acquire write access', () => {
  assert.equal(can(account('Field Verifier', ['verification.capture', 'evidence.write']), 'verification.write'), true);
  assert.equal(can(account('Asset Manager', ['verification.manage']), 'verification.write'), true);
  assert.equal(can(account('Viewer', ['*']), 'verification.write'), false);
  assert.equal(can(account('Viewer', ['*']), 'admin.read'), false);
  assert.equal(canGeneratePack(account('Viewer', ['*'])), false);
  assert.equal(canGeneratePack(account('Internal Audit', ['audit.read', 'reports.read'])), true);
});

test('verification requires explicit tag/location checks, fresh precise GPS and scoped Stored original evidence', () => {
  assert.equal(verificationError(asset, rules, draft, true, documents, now), null);
  assert.match(verificationError(asset, rules, draft, false, documents, now), /Confirm/);
  assert.match(verificationError(asset, rules, { ...draft, evidenceIds: [] }, true, documents, now), /original/);
  assert.match(verificationError(asset, rules, draft, true, [{ ...documents[0], status: 'Pending' }], now), /Stored/);
  assert.match(verificationError(asset, rules, { ...draft, accuracyM: 100 }, true, documents, now), /accuracy/);
  assert.match(verificationError(asset, rules, draft, true, [{ ...documents[0], content_type: 'application/pdf' }], now), /photograph/);
  assert.match(verificationError({ ...asset, revision: 4 }, rules, draft, true, documents, now), /revision/);
});

test('position capture rejects stale, missing-accuracy and out-of-area readings; zero accuracy remains zero', () => {
  assert.equal(validatePosition({ ...gps, accuracyM: 0 }, now), null);
  assert.match(validatePosition({ ...gps, latitude: 0 }, now), /coverage/);
  assert.match(validatePosition({ ...gps, accuracyM: NaN }, now), /invalid/);
  assert.match(validatePosition({ ...gps, capturedAt: '2026-11-12T12:00:00.000Z' }, now), /fresh/);
});

test('GPS uses the existing audited observation contract without editing geometry or engineering approval', async () => {
  const api = createApi(config, async (url, options) => {
    assert.equal(url, config.baseUrl + '/api/sync/batch');
    const event = JSON.parse(options.body).events[0];
    assert.equal(event.type, 'LOCATION_CAPTURE'); assert.equal(event.assetId, id); assert.equal(event.baseRevision, 3);
    assert.equal(event.payload.source, 'device-geolocation'); assert.equal(event.payload.capturedAt, gps.capturedAt);
    assert.equal(event.payload.observationId, scope); assert.equal(event.payload.geometry, undefined);
    return json({ results: [{ state: 'synced', assetId: id }] });
  });
  assert.equal((await api.capturePosition('session', id, 3, gps, scope)).state, 'synced');
});

test('GPS conflicts and failed server results are not reported as saved', async () => {
  const conflict = createApi(config, async () => json({ results: [{ state: 'conflict' }] }));
  await assert.rejects(conflict.capturePosition('session', id, 3, gps, scope), { code: 'REVISION_CONFLICT' });
  const failed = createApi(config, async () => json({ results: [{ state: 'failed', error: 'ASSET_NOT_FOUND' }] }));
  await assert.rejects(failed.capturePosition('session', id, 3, gps, scope), { code: 'ASSET_NOT_FOUND' });
});

test('verification posts the current revision, selected evidence and stable idempotency reference only once', async () => {
  let calls = 0;
  const api = createApi(config, async (url, options) => {
    calls++; assert.equal(url, config.baseUrl + '/api/verifications');
    const body = JSON.parse(options.body);
    assert.deepEqual(body, draft); assert.equal(body.approved, undefined); assert.equal(body.queueDelivery, undefined);
    return json({ id: evidenceId, asset_id: id });
  });
  assert.equal((await api.verify('session', draft)).id, evidenceId); assert.equal(calls, 1);
});

test('evidence presign declares the actual original hash/size and uploads bytes without forwarding session headers', async () => {
  const stored = { id: evidenceId, asset_id: id, status: 'Stored', sha256: file.sha256 };
  const calls = [];
  const api = createApi(config, async (url, options) => {
    calls.push(url);
    if (url.endsWith('/api/evidence/presign')) {
      const body = JSON.parse(options.body); assert.equal(body.sha256, file.sha256); assert.equal(body.sizeBytes, file.bytes.byteLength); assert.equal(body.assetId, id);
      return json(ticket);
    }
    if (url === ticket.uploadUrl) {
      assert.equal(options.method, 'PUT'); assert.equal(options.body, file.bytes); assert.equal(options.headers.Authorization, undefined); assert.equal(options.headers.apikey, undefined); assert.equal(options.redirect, 'error');
      return new Response('', { status: 200 });
    }
    assert.equal(url, config.baseUrl + '/api/evidence/finalize'); return json(stored);
  });
  const reference = await api.evidenceTicket('session', id, file);
  assert.equal((await api.uploadEvidence('session', reference, file)).status, 'Stored'); assert.equal(calls.length, 3);
});

test('signed upload URLs cannot redirect originals to another host', async () => {
  const api = createApi(config, async () => json({ ...ticket, uploadUrl: 'https://untrusted.invalid/upload?token=opaque' }));
  await assert.rejects(api.evidenceTicket('session', id, file), { code: 'INVALID_RESPONSE' });
});

test('an expired storage upload URL does not falsely expire the application session', async () => {
  const api = createApi(config, async () => new Response('', { status: 401 }));
  await assert.rejects(api.uploadEvidence('session', ticket, file), { code: 'UPLOAD_FAILED', status: 0 });
});

test('ciphertext removal requires the matching asset, hash, ticket and Stored acknowledgement', () => {
  const record = { assetId: id, sha256: file.sha256, ticket };
  const receipt = { id: evidenceId, asset_id: id, sha256: file.sha256, status: 'Stored' };
  assert.equal(storedReceiptMatches(record, receipt), true);
  for (const change of [{ status: 'Pending' }, { asset_id: scope }, { sha256: 'b'.repeat(64) }, { id: scope }]) assert.equal(storedReceiptMatches(record, { ...receipt, ...change }), false);
});

test('audit packs use the selected asset and retain the server checksum', async () => {
  const manifest = { generatedAt: gps.capturedAt, generatedBy: 'auditor@example.invalid', entityId: scope, assets: [{ id, asset_tag: 'TEST-001', name: 'Test road' }], events: [], checksum: 'b'.repeat(64) };
  const api = createApi(config, async (url, options) => {
    assert.equal(url, config.baseUrl + '/api/audit-pack'); assert.deepEqual(JSON.parse(options.body), { assetIds: [id] }); return json(manifest);
  });
  const received = await api.auditPack('session', id); assert.equal(received.checksum, manifest.checksum);
  const bytes = buildGrantEvidencePdf(received, { selectedAsset: true, entityName: 'Test Municipality' });
  const pdf = new TextDecoder().decode(bytes);
  assert.ok(pdf.startsWith('%PDF-1.4')); assert.match(pdf, /TEST MUNICIPALITY/); assert.doesNotMatch(pdf, /CAPRICORN DISTRICT/);
  assert.match(pdf, /REVIEW REQUIRED/); assert.match(pdf, /NOT A GRANT APPROVAL/);
});

test('native password change uses the existing session endpoint, not a website redirect', async () => {
  const api = createApi(config, async (url, options) => {
    assert.equal(url, config.baseUrl + '/api/auth/change-password'); assert.equal(options.headers.Authorization, 'Bearer session');
    assert.deepEqual(JSON.parse(options.body), { currentPassword: 'current-private', newPassword: 'new-private-long-enough' }); return json({ ok: true });
  });
  await api.changePassword('session', 'current-private', 'new-private-long-enough');
});

test('maintenance dates and rand values are validated without silently turning blanks into zero', () => {
  const values = { kind: 'Service', serviceDate: '2026-11-13', provider: '', cost: '0', referenceNumber: '', notes: 'Recorded work' };
  assert.equal(validateLifecycle('maintenance', values).cost, 0);
  assert.equal(validateLifecycle('maintenance', { ...values, cost: '1234,50' }).cost, 1234.5);
  assert.throws(() => validateLifecycle('maintenance', { ...values, cost: '' }), /required/);
  assert.throws(() => validateLifecycle('maintenance', { ...values, cost: '1,250' }), /amount/);
  assert.throws(() => validateLifecycle('maintenance', { ...values, serviceDate: '2026-02-30' }), /real date/);
});

test('disposal creates a Pending proposal; native does not approve or dispose directly', async () => {
  const api = createApi(config, async (url, options) => {
    assert.equal(url, config.baseUrl + '/api/approvals'); const body = JSON.parse(options.body);
    assert.equal(body.type, 'Disposal'); assert.equal(body.payload.transactionKind, 'DISPOSAL_PROPOSED'); assert.equal(body.checkerId, undefined);
    return json({ id: evidenceId, asset_id: id, status: 'Pending' });
  });
  const receipt = await api.requestApproval('session', id, 'Disposal', 'Recorded reason', { transactionKind: 'DISPOSAL_PROPOSED' }, scope);
  assert.equal(receipt.status, 'Pending');
});