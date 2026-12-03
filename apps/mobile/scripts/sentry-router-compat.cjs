const fs = require('node:fs');
const path = require('node:path');

// Preserve Sentry's normal null fallback for the private API removed in SDK58.
// Do not disable package exports or substitute the actual navigation store.
function createProbeResolver(previous, probePath, shimPath) {
  const normalise = value => path.resolve(value).replaceAll('\\', '/');
  const expectedOrigin = normalise(probePath);
  return (context, moduleName, platform) => {
    if (moduleName === 'expo-router/build/global-state/router-store' &&
        typeof context.originModulePath === 'string' &&
        normalise(context.originModulePath) === expectedOrigin) {
      return { type: 'sourceFile', filePath: shimPath };
    }
    return previous ? previous(context, moduleName, platform) : context.resolveRequest(context, moduleName, platform);
  };
}
function withSentryRouterCompat(config, root) {
  const routerPackage = require.resolve('expo-router/package.json', { paths: [root] });
  const routerRoot = path.dirname(routerPackage);
  const version = JSON.parse(fs.readFileSync(routerPackage, 'utf8')).version;
  const legacy = path.join(routerRoot, 'build/global-state/router-store');
  const exists = ['.js', '.native.js', '.ios.js', '.android.js', '.web.js', '/index.js']
    .some(suffix => fs.existsSync(legacy + suffix));
  if (!version.startsWith('58.') || exists) return config;
  const sentryRoot = path.dirname(require.resolve('@sentry/react-native/package.json', { paths: [root] }));
  const probe = path.join(sentryRoot, 'dist/js/tracing/expoRouterStore.js');
  if (!fs.existsSync(probe)) return config;
  config.resolver = { ...config.resolver,
    resolveRequest: createProbeResolver(config.resolver?.resolveRequest, probe,
      path.join(__dirname, '../src/compat/sentry-expo-router-store.cjs')),
  };
  return config;
}
module.exports = { withSentryRouterCompat, createProbeResolver };
