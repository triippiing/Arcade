// End-to-end checks for the Arcade home page. Serves the repo root the same
// way serve.sh does, so relative paths behave as they do on GitHub Pages.
import { defineConfig, devices } from '@playwright/test';

const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } };
const phone = { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const noWebgl = { launchOptions: { args: ['--disable-webgl', '--disable-3d-apis'] } };

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  reporter: 'list',
  // python3 -m http.server listens with a backlog of 5: parallel workers loading
  // covers overflow it and get ERR_CONNECTION_RESET. One worker keeps it clean.
  workers: 1,
  use: { baseURL: 'http://localhost:8123/' },
  webServer: {
    command: 'python3 -m http.server 8123',
    cwd: '../..',
    port: 8123,
    reuseExistingServer: !process.env.CI,
  },
  // fallback.spec.mjs runs only where WebGL is off; desktop and phone are for
  // specs that need the 3D scene. cabinet.spec.mjs (a model test page) runs on
  // desktop only.
  projects: [
    { name: 'desktop', use: desktop, testIgnore: ['fallback.spec.mjs', 'capture.spec.mjs'] },
    { name: 'phone', use: phone, testIgnore: ['fallback.spec.mjs', 'vendor.spec.mjs', 'cabinet.spec.mjs', 'capture.spec.mjs'] },
    { name: 'no-webgl', use: { ...desktop, ...noWebgl }, testMatch: 'fallback.spec.mjs' },
    { name: 'phone-no-webgl', use: { ...phone, ...noWebgl }, testMatch: 'fallback.spec.mjs' },
    // Review stills and the IBM previs clip. Left out of the default run:
    // CAPTURE=1 npx playwright test --project=capture
    ...(process.env.CAPTURE ? [{ name: 'capture', use: desktop, testMatch: 'capture.spec.mjs' }] : []),
  ],
});
