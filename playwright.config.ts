// Production-build smoke tests for the 2D client (A01, A05, A17, A21 probes).
// Uses the pre-built `dist/` served by `vite preview`; run `npm run build` first.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4179;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: `https://127.0.0.1:${PORT}`,
    // vite preview reuses the IWSDK local development certificate.
    ignoreHTTPSErrors: true,
    trace: 'off',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'tablet-touch', use: { ...devices['Galaxy Tab S9'] } },
  ],
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `https://127.0.0.1:${PORT}`,
    ignoreHTTPSErrors: true,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
