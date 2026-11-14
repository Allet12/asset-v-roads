import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, createApi, errorMessage, PAGE_SIZE, validateSearch } from '../src/api.ts';
import { identity, money, newest, observedPosition, text } from '../src/asset360-format.ts';

const config = { baseUrl: 'https://example.invalid/functions/v1/asset-v-api', publicKey: 'public-test-key' };
const id = '11111111-1111-4111-8111-111111111111';
const account = { id, email: 'field@example.invalid', displayName: 'Field Worker', role: 'Field Verifier', permissions: ['assets.read'], mustChangePassword: false };
const road = { id, asset_tag: 'TEST-001', name: 'Test road', capture_profile: 'road-linear', condition: 'Unknown', status: 'Active', verification_status: 'Unverified', verification_confidence: 0, revision: 1, domain_metadata: { startKm: 0 } };
const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });

test('login uses the existing custom API and keeps credentials out of the URL', async () => {
  const api = createApi(config, async (url, options) => {
    assert.equal(url, config.baseUrl + '/api/auth/login');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.apikey, config.publicKey);
    assert.equal(options.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(options.body), { email: account.email, password: 'a private test password' });
    assert.equal(options.cache, 'no-store');
    assert.equal(options.redirect, 'error');
    return json({ sessionToken: 'opaque-session-token', user: account });
  });
  assert.deepEqual(await api.login(' FIELD@example.invalid ', 'a private test password'), { sessionToken: 'opaque-session-token', user: account });
});

test('rejects invalid credentials locally without making a request', async () => {
  const api = createApi(config, async () => { assert.fail('must not fetch'); });
  await assert.rejects(api.login('not an email', 'password'), { code: 'INVALID_EMAIL' });
  await assert.rejects(api.login(account.email, ''), { code: 'PASSWORD_REQUIRED' });
});

test('requests bounded server-side search pages with session identity, not client tenant selection', async () => {
  const api = createApi(config, async (url, options) => {
    const parsed = new URL(url);
    assert.equal(parsed.pathname, '/functions/v1/asset-v-api/api/assets');
    assert.deepEqual(Object.fromEntries(parsed.searchParams), { q: 'D123 / Link', limit: '25', offset: '25' });
    assert.equal(options.headers.Authorization, 'Bearer session');
    return json({ items: [road], total: 26, limit: PAGE_SIZE, offset: 25 });
  });
  const page = await api.roads('session', ' D123 / Link ', 25);
  assert.equal(page.total, 26);
  assert.equal(page.items[0].verification_confidence, 0);
  assert.equal(page.items[0].domain_metadata.startKm, 0);
});

test('search validation matches the backend literal-search restrictions', () => {
  for (const value of ['a', 'road%', 'road,name', 'road(name)', 'x'.repeat(81)]) assert.throws(() => validateSearch(value), { code: 'INVALID_ROAD_SEARCH' });
  assert.equal(validateSearch('  '), '');
  assert.equal(validateSearch('D123-4/A_1'), 'D123-4/A_1');
});

test('an expired authenticated request is distinguishable from an incorrect login', async () => {
  const api = createApi(config, async () => json({ error: 'INVALID_CREDENTIALS' }, 401));
  await assert.rejects(api.me('expired-token'), { code: 'UNAUTHENTICATED', status: 401 });
  await assert.rejects(api.login(account.email, 'password'), { code: 'INVALID_CREDENTIALS', status: 401 });
});

test('bad or out-of-scope server responses never become empty success pages', async () => {
  for (const value of [{}, { items: [road], total: '1', limit: PAGE_SIZE, offset: 0 }, { items: [{ ...road, capture_profile: 'movable-general' }], total: 1, limit: PAGE_SIZE, offset: 0 }]) {
    const api = createApi(config, async () => json(value));
    await assert.rejects(api.roads('session', '', 0), { code: 'INVALID_RESPONSE' });
  }
});

test('authentication failures retain their status even with an unexpected error body', async () => {
  const api = createApi(config, async () => json(null, 401));
  await assert.rejects(api.me('expired-token'), { code: 'UNAUTHENTICATED', status: 401 });
});

test('road detail uses the verified endpoint and discards unrelated audit/verification payloads', async () => {
  const api = createApi(config, async (url) => {
    assert.equal(url, config.baseUrl + '/api/assets/' + id);
    return json({ ...road, events: [{ private: 'not shown' }], verifications: [] });
  });
  assert.equal((await api.road('session', id)).asset_tag, road.asset_tag);
  assert.equal('events' in await api.road('session', id), false);
  await assert.rejects(api.road('session', '../users'), { code: 'NOT_FOUND' });
});

test('network errors are actionable and never expose a raw request or token', async () => {
  const api = createApi(config, async () => { throw new Error('raw diagnostics with secret'); });
  await assert.rejects(api.me('private-token'), { code: 'NETWORK' });
  assert.equal(errorMessage(new ApiError('NETWORK')).includes('secret'), false);
});

test('logout revokes the session through the server contract', async () => {
  const api = createApi(config, async (url, options) => {
    assert.equal(url, config.baseUrl + '/api/auth/logout');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer session');
    return json({ ok: true });
  });
  await api.logout('session');
});

test('client cancellation is forwarded to fetch and is not labelled a network failure', async () => {
  const controller = new AbortController();
  const api = createApi(config, async (_url, options) => {
    controller.abort();
    assert.equal(options.signal.aborted, true);
    throw new DOMException('Aborted', 'AbortError');
  });
  await assert.rejects(api.roads('session', '', 0, controller.signal), { name: 'AbortError' });
});

test('Asset360 keeps server financial, risk, audit and verification data without inventing missing values', async () => {
  const api = createApi(config, async () => json({ ...road, carrying_value: '0', risk_score: 0, events: [{ event_type: 'ASSET_CREATED' }], verifications: [], serial_number: null }));
  const asset = await api.asset360('session', id);
  assert.equal(asset.carrying_value, 0);
  assert.equal(asset.risk_score, 0);
  assert.equal(asset.acquisition_cost, null);
  assert.equal(asset.events[0].event_type, 'ASSET_CREATED');
  assert.deepEqual(asset.verifications, []);
  assert.equal(text(0), '0');
  assert.equal(money(null), 'Not recorded');
  assert.match(money(0), /0/);
  assert.notEqual(money(0), 'Not recorded');
});

test('Asset360 rejects a detail response for a different road', async () => {
  const api = createApi(config, async () => json({ ...road, id: 'different-road', events: [], verifications: [] }));
  await assert.rejects(api.asset360('session', id), { code: 'INVALID_RESPONSE' });
});

test('Asset360 record sections use asset-scoped existing GET endpoints', async () => {
  const paths = { documents: '/api/documents/', custody: '/api/custody/', maintenance: '/api/maintenance/', financial: '/api/assets/' };
  for (const section of Object.keys(paths)) {
    const api = createApi(config, async (url, options) => {
      assert.equal(url, config.baseUrl + paths[section] + id + (section === 'financial' ? '/financial' : ''));
      assert.equal(options.method, 'GET');
      assert.equal(options.headers.Authorization, 'Bearer session');
      return json(section === 'financial' ? { depreciation: [] } : { items: [] });
    });
    assert.deepEqual(await api.assetRecords('session', id, section), []);
  }
});

test('Asset360 record failures remain errors and cross-asset records are rejected', async () => {
  const wrong = createApi(config, async () => json({ items: [{ asset_id: 'another-road' }] }));
  await assert.rejects(wrong.assetRecords('session', id, 'maintenance'), { code: 'INVALID_RESPONSE' });
  const unavailable = createApi(config, async () => json({ error: 'FORBIDDEN' }, 403));
  await assert.rejects(unavailable.assetRecords('session', id, 'documents'), { status: 403 });
});

test('Asset360 only reuses labels for the same selected asset and revision', () => {
  const asset = { ...road, asset_class_id: 'class-a', department_id: null, location_id: null };
  const summary = { ...asset, asset_class_name: 'Road', department_name: null, current_location_name: null };
  assert.equal(identity(asset, summary).classification, 'Road');
  assert.equal(identity(asset, { ...summary, id: 'another-road' }).classification, 'Class name not loaded');
  assert.equal(identity(asset, { ...summary, revision: 2 }).classification, 'Class name not loaded');
  assert.equal(identity({ ...asset, domain_metadata: { municipality: 'LIM351', ward: '18' } }, null).location, 'LIM351 · Ward 18');
});

test('field GPS remains separate from geometry and retains zero coordinates and accuracy', () => {
  const asset = { ...road, domain_metadata: { geometry: { type: 'LineString', coordinates: [[10, 20], [11, 21]] } }, verifications: [] };
  assert.equal(observedPosition(asset), null);
  const readings = [
    { captured_at: '2026-11-10', latitude: 10, longitude: 20 },
    { captured_at: '2026-11-11', latitude: 0, longitude: 0, accuracy_m: 0 },
    { captured_at: '2026-11-12', latitude: 999, longitude: 20 },
  ];
  assert.deepEqual(observedPosition({ ...asset, verifications: readings }), { latitude: 0, longitude: 0, accuracy: 0, capturedAt: '2026-11-11' });
  assert.equal(newest(readings)[0].captured_at, '2026-11-12');
  assert.equal(readings[0].captured_at, '2026-11-10');
});
