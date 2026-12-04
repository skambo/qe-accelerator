import { defineConfig } from '@playwright/test';

// Standalone configuration: the single `integration` project, preserved from the original repository's
// playwright.config.ts. Other projects of the original (live-site e2e, rates, monitoring) are not part of
// this repository, so neither are the baseURL and dotenv settings that served them.
const isCI = !!process.env.CI;

export default defineConfig({
  forbidOnly: isCI,
  fullyParallel: true,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  projects: [
    {
      // SIMULATED PMS, channel manager and OTA availability checks. API level, localhost only. The simulator
      // is started by a worker fixture in tests/integration/fixtures.ts, not by webServer, so no other project
      // starts it. SIM_PROFILE=broken (npm run test:integration:broken) fails on purpose and is not run in CI.
      name: 'integration',
      testDir: './tests/integration',
      testMatch: '**/*.spec.ts',
      // Drafts written by the accelerator are only run by its verification gate, never by the normal suite.
      testIgnore: ['**/generated/**', '**/_gate_run/**'],
    },
  ],
});
