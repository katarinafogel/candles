import { existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { appUrl, authFile, e2eUser } from './creds'
import { expect, test } from './chrome'
import { field } from './fields'

const missing = 'Не заданы E2E_EMAIL и E2E_PASSWORD. Заведи в Supabase отдельного мастера для тестов ' +
  '(Authentication → Users → Add user) и запиши его почту и слово-ключ в .env.local — под своим входом ' +
  'тесты напишут настоящие замесы в рабочий журнал.'

/**
 * Signs in once and keeps the browser state in .auth/user.json. supabase-js persists the session
 * in localStorage, so the saved state carries it and every test starts inside the app.
 */
test('представиться мастерской для тестов', async ({ page }) => {
  test.skip(existsSync(authFile), 'сессия уже сохранена')
  if (!e2eUser.email || !e2eUser.password) throw new Error(missing)

  await page.goto(appUrl('/'))
  await page.locator('input[autocomplete="username"]').fill(e2eUser.email)
  await page.locator('input[type="password"]').fill(e2eUser.password)
  await page.getByRole('button', { name: 'Представиться' }).click()

  // The round trip to the auth server takes seconds here, and the session has to be in storage
  // before any further load: navigating away too early shows the login screen again.
  await expect(page.locator('input[type="password"]')).toHaveCount(0, { timeout: 45_000 })

  // A first login has no profile yet, and the gate then asks for name, QR address and gender.
  const onboarding = page.getByRole('heading', { name: 'Как вас называть' })
  if (await onboarding.isVisible({ timeout: 5000 }).catch(() => false)) {
    await field(page, 'Имя мастера или мастерской').fill(e2eUser.name)
    await field(page, 'Адрес в ссылках QR').fill(e2eUser.slug)
    // The slug is checked against the server, and the button waits for that answer.
    await expect(page.getByRole('button', { name: 'Продолжить' })).toBeEnabled({ timeout: 30_000 })
    await page.getByRole('button', { name: 'женский' }).click()
    await page.getByRole('button', { name: 'Продолжить' }).click()
    await expect(onboarding).toHaveCount(0, { timeout: 30_000 })
  }

  mkdirSync(dirname(authFile), { recursive: true })
  await page.context().storageState({ path: authFile })

  // Past the gate: the forms page loads as its own document and is not the login screen.
  await page.goto(appUrl('/molds'))
  await expect(page.getByRole('heading', { name: 'Силиконовые формы' })).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('input[type="password"]')).toHaveCount(0)
})
