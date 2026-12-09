import { expect, test } from '@playwright/test'

test.describe('theme', () => {
  test('defaults to dark', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveClass(/dark/)
  })

  test('toggle switches theme and persists after reload', async ({ page }) => {
    await page.goto('/')
    const html = page.locator('html')
    const toggle = page.getByRole('button', { name: 'Toggle theme' })

    await toggle.click()
    await page.getByRole('menuitem', { name: 'Light' }).click()
    await expect(html).toHaveClass(/light/)
    await expect(html).not.toHaveClass(/dark/)

    await page.reload()
    await expect(html).toHaveClass(/light/)

    await toggle.click()
    await page.getByRole('menuitem', { name: 'Dark' }).click()
    await expect(html).toHaveClass(/dark/)

    await page.reload()
    await expect(html).toHaveClass(/dark/)
    await expect(html).not.toHaveClass(/light/)
  })

  test('system theme follows the browser preference', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    await page.getByRole('button', { name: 'Toggle theme' }).click()
    await page.getByRole('menuitem', { name: 'System' }).click()
    await expect(page.locator('html')).toHaveClass(/light/)

    await page.reload()
    await expect(page.locator('html')).toHaveClass(/light/)
  })

  test('theme persists across client-side navigation', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Toggle theme' }).click()
    await page.getByRole('menuitem', { name: 'Light' }).click()
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Hashing', exact: true })
      .click()
    await expect(page).toHaveURL('/tools/hashing')
    await expect(page.locator('html')).toHaveClass(/light/)
  })
})
