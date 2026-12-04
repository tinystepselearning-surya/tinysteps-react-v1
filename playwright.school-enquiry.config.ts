import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Production routing, isolated synthetic transport; never use a live project.
if (process.env.VITE_OWNED_SCHOOL_ENQUIRY_ENABLED !== 'true' ||
    process.env.VITE_FIREBASE_PROJECT_ID !== 'demo-tinysteps-owned-school' ||
    process.env.VITE_USE_AUTH_EMULATOR !== 'true' ||
    process.env.VITE_USE_FIRESTORE_EMULATOR !== 'true' ||
    process.env.VITE_USE_FUNCTIONS_EMULATOR !== 'true') {
  throw new Error('School enquiry browser acceptance requires the isolated demo configuration');
}

export default defineConfig({
  ...base,
  testMatch: '**/school-enquiry-submission.spec.ts',
  use: {
    ...base.use,
    baseURL: 'http://127.0.0.1:4173',
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'npx vite preview --outDir dist-school-enquiry-ci --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
