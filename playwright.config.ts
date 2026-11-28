import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  // One master account and one database behind it: parallel workers would fight over the same
  // molds and mixes, so the suite runs as a single serialized lane.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // The auth round trip over this link takes several seconds, and the login project waits for it.
  timeout: 120_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // The login page holds the word-key in a field, and a failure snapshot or trace would write
    // it to disk in plain text — so this project records neither.
    { name: 'login', testMatch: '**/auth.setup.ts', use: { screenshot: 'off', trace: 'off' } },
    {
      name: 'chrome',
      dependencies: ['login'],
      // The browser itself is a normally launched Chrome attached over CDP — see e2e/chrome.ts.
      use: { ...devices['Desktop Chrome'], storageState: '.auth/user.json' },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173/workshop/',
    // Reuse the dev server the master already has open.
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: 'ignore',
  },
})
