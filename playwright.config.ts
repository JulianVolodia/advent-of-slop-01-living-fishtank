import { defineConfig, devices } from '@playwright/test';

// UI tests run against the built page, served by `vite preview`.
// They use the Chrome installed on this machine (channel 'chrome'), so no browser download is needed.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173/',
    channel: 'chrome',
    viewport: { width: 1200, height: 630 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1200, height: 630 } } }],
  webServer: {
    command: 'pnpm build && pnpm preview --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
