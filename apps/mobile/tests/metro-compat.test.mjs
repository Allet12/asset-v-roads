import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { createProbeResolver, withSentryRouterCompat } = require('../scripts/sentry-router-compat.cjs');
const root = path.resolve(import.meta.dirname, '..');
const origin = path.join(root, 'node_modules/@sentry/react-native/dist/js/tracing/expoRouterStore.js');
const shim = path.join(root, 'src/compat/sentry-expo-router-store.cjs');
const legacy = 'expo-router/build/global-state/router-store';
test('only the missing Sentry store probe receives its null fallback on each platform', () => {
  const resolver = createProbeResolver(() => { throw Error('Unexpected fallback'); }, origin, shim);
  for (const platform of ['web', 'android', 'ios']) {
    const result = resolver({ originModulePath: origin }, legacy, platform);
    assert.deepEqual(result, { type: 'sourceFile', filePath: shim });
    assert.equal(require(result.filePath).store, null);
  }
});
test('actual navigation and other callers retain the previous resolver', () => {
  const calls = [];
  const original = (...args) => { calls.push(args); return { type: 'empty' }; };
  const resolver = createProbeResolver(original, origin, shim);
  const userContext = { originModulePath: path.join(root, 'app/_layout.tsx') };
  assert.deepEqual(resolver(userContext, legacy, 'ios'), { type: 'empty' });
  assert.deepEqual(calls[0], [userContext, legacy, 'ios']);
  const sentryContext = { originModulePath: origin };
  resolver(sentryContext, 'expo-router', 'web');
  assert.deepEqual(calls[1], [sentryContext, 'expo-router', 'web']);
});
test('installed compatibility preserves unrelated Metro and Sentry settings', () => {
  const config = { transformer: { sentinel: true }, resolver: { unstable_enablePackageExports: true } };
  const result = withSentryRouterCompat(config, root);
  assert.equal(result.transformer.sentinel, true);
  assert.equal(result.resolver.unstable_enablePackageExports, true);
  const resolution = result.resolver.resolveRequest({ originModulePath: origin }, legacy, 'web');
  assert.equal(resolution.filePath, shim);
});
