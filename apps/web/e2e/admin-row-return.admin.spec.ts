import { expect, test } from '@playwright/test'

// Runs in the "admin" project (playwright.config.ts). After the edit form on /admin/mappings
// closes, the row's Edit button is back where it was in the window, with focus (the form opens
// below the table and takes focus, so the browser scrolls down to it). A short window makes the
// page scroll.

test.use({ viewport: { width: 1000, height: 420 } })

test('the Edit button is back in place, with focus, after Cancel', async ({ page }) => {
  await page.goto('/admin/mappings')
  await page.getByLabel('State', { exact: true }).selectOption('Louisiana')
  const table = page.getByRole('table', { name: 'Categories of Louisiana' })
  await expect(table).toBeVisible()

  const edit = table.getByRole('button', { name: /^Edit / }).first()
  await edit.scrollIntoViewIfNeeded()
  const before = await edit.boundingBox()
  await edit.click()
  const form = page.getByRole('form', { name: /^Map / })
  await expect(form).toBeVisible()
  await form.getByRole('button', { name: 'Cancel' }).click()

  await expect(form).toBeHidden()
  await expect(edit).toBeFocused()
  const after = await edit.boundingBox()
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? -100))).toBeLessThanOrEqual(1)
})
