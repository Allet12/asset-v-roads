import * as Sentry from '@sentry/react-native';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
if (dsn && !__DEV__) {
 Sentry.init({
  dsn,
  environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT || 'preview',
  sendDefaultPii: false,
  tracesSampleRate: 0,
  enableAutoPerformanceTracing: false,
  enableAutoSessionTracking: false,
  maxBreadcrumbs: 0,
  beforeSend(event) {
   // Field observations, credentials and request content do not belong in reports.
   delete event.user;
   delete event.request;
   delete event.extra;
   delete event.breadcrumbs;
   return event;
  },
 });
}
