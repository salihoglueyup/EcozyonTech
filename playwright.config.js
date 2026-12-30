import { defineConfig, devices } from '@playwright/test';

// E2E config. Tests run against the production build served by `vite preview`
// (real client routing, lazy chunks, service worker, View Transitions) — the
// behaviour jsdom unit tests can't cover. CI builds first, then runs these.
const PORT = 4173;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Lazy route + Three.js chunks can take a while when every worker loads them
  // at once on a small runner.
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
