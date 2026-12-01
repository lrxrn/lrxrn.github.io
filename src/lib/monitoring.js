// Errors, performance and feedback go to our own Rustrak. Keep privacy/index.html in sync with what this sends.
import * as Sentry from '@sentry/browser';

Sentry.init({
  dsn: 'https://254900d8b94549a6be4087cebc92c57f@debug.lrxrn.dev/6',
  enabled: import.meta.env.PROD,
  dataCollection: { userInfo: false, cookies: false, httpBodies: [], urlQueryParams: false },
  tracesSampleRate: 0.2,
  traceLifecycle: 'static', // whole transactions, which Rustrak's performance pages read
  integrations: (defaults) => [
    ...defaults.filter((i) => i.name !== 'BrowserSession'), // no visit counting here
    Sentry.browserTracingIntegration(),
  ],
});
