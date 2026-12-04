import { defineConfig } from '@playwright/test';

/**
 * Playwright config used ONLY by the accelerator gate. Everything variable comes from the environment the
 * gate sets, so a generated test cannot influence where it runs, which reporter is used or what it writes.
 */
export default defineConfig({
  testDir: process.env.GATE_TEST_DIR!,
  testMatch: '**/*.spec.ts',
  testIgnore: process.env.GATE_TEST_IGNORE ? process.env.GATE_TEST_IGNORE.split(',') : [],
  outputDir: process.env.GATE_OUTPUT_DIR,
  reporter: [['json', { outputFile: process.env.GATE_REPORT }]],
  workers: 1,
  retries: 0,
  timeout: 20_000,
  fullyParallel: false,
  forbidOnly: true,
  projects: [{ name: 'gate' }],
});
