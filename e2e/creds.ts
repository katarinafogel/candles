import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * E2E runs as its own master, never as the real one: the workshop writes to Supabase as soon
 * as it is signed in, so a test run under a real account would land fake mixes and molds in
 * the production journal. Credentials live in .env.local (gitignored) beside the Supabase ones:
 *
 *   E2E_EMAIL=e2e@example.com
 *   E2E_PASSWORD=...
 *   E2E_SLUG=e2e-test        # optional, the public QR address; pick it once, it cannot change
 */
export function envValue(name: string, fallback = ''): string {
  const fromProcess = process.env[name]
  if (fromProcess) return fromProcess
  const file = resolve(process.cwd(), '.env.local')
  if (!existsSync(file)) return fallback
  const line = readFileSync(file, 'utf8')
    .split('\n')
    .find((l) => l.trimStart().startsWith(`${name}=`))
  if (!line) return fallback
  return line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '') || fallback
}

export const e2eUser = {
  email: envValue('E2E_EMAIL'),
  password: envValue('E2E_PASSWORD'),
  slug: envValue('E2E_SLUG', 'e2e-test'),
  name: 'Э2Е мастерская',
}

/** Signed-in browser state, so the login runs once instead of in every test. */
export const authFile = resolve(process.cwd(), '.auth/user.json')

/** Routing is path-based: BrowserRouter with basename `/workshop` (src/boot.tsx), not a hash. */
export const appUrl = (route: string) => `/workshop${route}`
