import { expect, test } from '@playwright/test'
import { appUrl } from './creds'
import { addMold, archiveMold, row, rowY, searchBox } from './fields'

const tag = Date.now().toString(36).slice(-5)
const kit = `E2E Кит ${tag}`
const book = `E2E Книжка ${tag}`
const kitVolume = 150

/**
 * The bug: a picked form used to stay in the list whatever the search said, so the picks made
 * a minute ago pushed the search results out of view. They are hidden now — and must stay in
 * the mix anyway.
 */
test('поиск по формам скрывает выбранные, но не выбрасывает их из замеса', async ({ page }) => {
  test.setTimeout(120_000)
  await addMold(page, kit, kitVolume)
  await addMold(page, book, 90)

  await page.goto(appUrl('/mixes/new'))
  await expect(row(page, kit)).toBeVisible()
  await expect(row(page, book)).toBeVisible()

  await row(page, kit).click()
  const volume = page.getByText(/Объём по воде/)
  await expect(volume).toContainText(String(kitVolume))

  // «ниж» is only in Книжка: the picked Кит has to leave the rows.
  await searchBox(page).fill('ниж')
  await expect(row(page, kit)).toHaveCount(0)
  await expect(row(page, book)).toBeVisible()
  await expect(page.getByText('Скрыто поиском выбранных форм: 1')).toBeVisible()

  // Hidden, but still in the mix: neither the water volume nor the save button lost it.
  await expect(volume).toContainText(String(kitVolume))
  await expect(page.getByRole('button', { name: /Сохранить · 1/ })).toBeEnabled()

  await searchBox(page).fill('')
  await expect(row(page, kit)).toBeVisible()
  // Without a search the picked form sits above the untouched one.
  expect(await rowY(page, kit)).toBeLessThan(await rowY(page, book))
})

test.afterEach(async ({ page }) => {
  await archiveMold(page, kit).catch(() => {})
  await archiveMold(page, book).catch(() => {})
})
