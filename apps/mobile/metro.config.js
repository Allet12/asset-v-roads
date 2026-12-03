const { getSentryExpoConfig } = require('@sentry/react-native/metro');
const { withSentryRouterCompat } = require('./scripts/sentry-router-compat.cjs');
module.exports = withSentryRouterCompat(getSentryExpoConfig(__dirname), __dirname);
