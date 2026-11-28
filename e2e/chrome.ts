import { chromium, test as base, type Browser } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * On this machine the VPN only routes a browser it recognises as the real app: Chrome started by
 * Playwright (a child of the terminal process tree) gets every request to the Supabase host reset,
 * while Chrome launched through `open` — which hands it to the window server — reaches it fine.
 * So the suite drives a normally launched Chrome over its debugging port instead of spawning one.
 */
const port = 9333
const endpoint = `http://127.0.0.1:${port}`
const profileDir = join(tmpdir(), 'katarinafogel-e2e-chrome')

const up = async () => {
  try {
    const r = await fetch(`${endpoint}/json/version`, { signal: AbortSignal.timeout(2000) })
    return r.ok
  } catch {
    return false
  }
}

async function ensureChrome(): Promise<void> {
  if (await up()) return
  // A separate --user-data-dir keeps this instance away from the master's own windows and profile.
  const start = (headless: boolean) =>
    spawnSync('/usr/bin/open', [
      '-na',
      'Google Chrome',
      '--args',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      ...(headless ? ['--headless=new'] : []),
      'about:blank',
    ])
  for (const headless of [true, false]) {
    start(headless)
    for (let i = 0; i < 20; i++) {
      if (await up()) return
      await new Promise((r) => setTimeout(r, 500))
    }
  }
  throw new Error(`Не удалось поднять Chrome на ${endpoint} — закрой другие его окна с этим профилем и повтори`)
}

// Overriding the worker-scoped `browser` lets the built-in context/page fixtures keep handling
// storageState, screenshots and tracing as usual.
export const test = base.extend<{}, { browser: Browser }>({
  browser: [
    async ({}, use) => {
      await ensureChrome()
      const browser = await chromium.connectOverCDP(endpoint)
      await use(browser)
      // Closes the connection, not the browser: Playwright must not kill an app it did not own.
      await browser.close()
    },
    { scope: 'worker' },
  ],
})

export { expect } from '@playwright/test'
