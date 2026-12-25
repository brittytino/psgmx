import { defineConfig, devices } from '@playwright/test'

// These tests need a freshly started, empty installation; see tests/e2e/README.md.
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:8080',
    trace: 'retain-on-failure',
    // Set CHROMIUM_PATH to use a browser that is installed already.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
})
