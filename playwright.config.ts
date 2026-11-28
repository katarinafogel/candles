import { defineConfig, devices } from '@playwright/test'
import { lookup } from 'node:dns/promises'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * On this machine the browser's own resolver picks an address for the Supabase host that the
 * network resets, while the system resolver (what curl and the app's Node tooling use) picks one
 * that answers. Handing Chromium the system answer is what makes the app able to sign in at all,
 * so the mapping is resolved per run instead of being hardcoded.
 */
const envValue = (name: string, fallback = '') =>
  process.env[name] ??
  (() => {
    const file = resolve(process.cwd(), '.env.local')
    try {
      const line = readFileSync(file, 'utf8')
        .split('\n')
        .find((l) => l.trimStart().startsWith(`${name}=`))
      return line ? line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '') : fallback
    } catch {
      return fallback
    }
  })()

const apiHost = (envValue('VITE_SUPABASE_URL') || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '')
const args: string[] = []
if (apiHost) {
  try {
    args.push(`--host-resolver-rules=MAP ${apiHost} ${await lookup(apiHost)}`)
  } catch {
    console.warn(`e2e: не удалось разрешить ${apiHost} — браузер, возможно, не достанет Supabase`)
  }
}


export default defineConfig({
  testDir: './e2e',
  // One master account and one database behind it: parallel workers would fight over the same
  // molds and mixes, so the suite runs as a single serialized lane.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { args },
  },
  projects: [
    // The login page holds the word-key in a field, and a failure screenshot or trace would write
    // it to disk in plain text — so this project records neither.
    { name: 'login', testMatch: '**/auth.setup.ts', use: { screenshot: 'off', trace: 'off' } },
    {
      name: 'chromium',
      dependencies: ['login'],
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
