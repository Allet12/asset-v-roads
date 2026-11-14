import test from 'node:test';
import assert from 'node:assert/strict';
import { rramsNavigation, parseRramsMessage, rramsInjectedScript } from '../src/rrams-bridge.ts';
const origin = 'https://rrams.riskgrid.co.za';
test('RRAMS navigation only trusts configured HTTPS origins', () => {
 const nav = rramsNavigation(origin, ['https://login.microsoftonline.com']);
 assert.equal(nav.allowed(origin + '/reports'), true);
 assert.equal(nav.allowed('https://login.microsoftonline.com/tenant'), true);
 for (const url of ['http://rrams.riskgrid.co.za', 'https://rrams.riskgrid.co.za.evil.test', 'javascript:alert(1)', 'https://user@rrams.riskgrid.co.za']) assert.equal(nav.allowed(url), false);
 assert.throws(() => rramsNavigation('http://example.com'));
});
test('export messages require the workspace origin and safe file metadata', () => {
 const raw = JSON.stringify({kind:'rrams-download',name:'../../report.csv',mime:'text/csv',base64:'YQ=='});
 assert.equal(parseRramsMessage(raw, 'https://login.microsoftonline.com', origin), null);
 const result = parseRramsMessage(raw, origin + '/reports', origin);
 assert.equal(result.kind, 'download'); assert.equal(result.name.includes('/'), false);
 assert.throws(() => parseRramsMessage(JSON.stringify({kind:'rrams-download',base64:'invalid'}), origin, origin));
});
test('printing requires a report page and injection is valid JavaScript', () => {
 const raw = JSON.stringify({kind:'rrams-print',html:'<html>Report</html>'});
 assert.equal(parseRramsMessage(raw, origin + '/reports', origin).kind, 'print');
 assert.throws(() => parseRramsMessage(raw, origin + '/auth/login', origin));
 assert.doesNotThrow(() => new Function(rramsInjectedScript(origin)));
});
