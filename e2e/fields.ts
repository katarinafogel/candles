import { expect, type Locator, type Page } from '@playwright/test'
import { appUrl } from './creds'

/** The shared `Field` wires its Chakra label to the control (verified on the running app),
 * so fields are reached by their Russian caption. */
export const field = (scope: Page | Locator, label: string): Locator => scope.getByLabel(label, { exact: true })

/** A picker/list row, addressed by its exact name — used both for presence and for the order. */
export const row = (page: Page, name: string): Locator => page.getByText(name, { exact: true })

/** Vertical position of a row; these lists are plain columns, so y is the visible order. */
export async function rowY(page: Page, name: string): Promise<number> {
  const box = await row(page, name).boundingBox()
  if (!box) throw new Error(`Строка «${name}» не видна`)
  return box.y
}

export const searchBox = (page: Page): Locator => page.getByPlaceholder('Поиск по названию')

/** A blank mold has 0 ml of water, which would make a mix volume meaningless — so it is set here. */
export async function addMold(page: Page, name: string, waterVolumeMl: number): Promise<void> {
  await page.goto(appUrl('/molds'))
  await page.getByRole('button', { name: 'Форма', exact: true }).click()
  await field(page, 'Название').fill(name)
  await field(page, 'Объём по воде').fill(String(waterVolumeMl))
  await page.getByRole('button', { name: 'Сохранить' }).click()
  await expect(row(page, name)).toBeVisible()
}

/** Archives a mold afterwards. The unique name narrows the list to one row, so the button is unambiguous. */
export async function archiveMold(page: Page, name: string): Promise<void> {
  await page.goto(appUrl('/molds'))
  await searchBox(page).fill(name)
  if (!(await row(page, name).isVisible().catch(() => false))) return
  await page.getByRole('button', { name: 'В архив' }).first().click()
}
