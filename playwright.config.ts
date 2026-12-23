// Production-build E2E for the 2D client. Uses the pre-built `dist/` (run
// `npm run build` first) served by scripts/serve-static.mjs over plain HTTP on
// 127.0.0.1: a secure context, so the service worker registers (it refuses the
// self-signed certificate `vite preview` uses), and the server behaves like the
// static production host (route fallback, content types).
import { defineConfig, devices } from '@playwright/test';

const PORT = 4180;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'off',
    // Chromium only draws WebGL without a GPU when asked to (3D objects, ADR 0021).
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'tablet-touch', use: { ...devices['Galaxy Tab S9'] } },
  ],
  webServer: {
    command: `node scripts/serve-static.mjs dist ${PORT} 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
