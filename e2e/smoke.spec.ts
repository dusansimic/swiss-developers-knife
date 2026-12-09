import { expect, test } from '@playwright/test'
import { tools } from './tools.ts'

test('home page loads', async ({ page }) => {
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'Swiss Developers Knife' }),
  ).toBeVisible()
})

test('every tool route is listed in the sidebar', async ({ page }) => {
  await page.goto('/')
  for (const tool of tools) {
    await expect(
      page.getByRole('navigation').getByRole('link', { name: tool.name }),
    ).toHaveAttribute('href', tool.path)
  }
})
