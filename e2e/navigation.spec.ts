import { expect, test } from '@playwright/test'
import { trackErrors } from './helpers.ts'
import { tools } from './tools.ts'

test.describe('navigation', () => {
  test('home page lists every tool', async ({ page }) => {
    const errors = trackErrors(page)
    await page.goto('/')
    await expect(
      page.getByRole('heading', { name: 'Swiss Developers Knife', level: 1 }),
    ).toBeVisible()
    const main = page.getByRole('main')
    for (const tool of tools) {
      await expect(
        main.getByRole('link', { name: tool.name }).first(),
      ).toHaveAttribute('href', tool.path)
    }
    expect(errors).toEqual([])
  })

  test('sidebar links navigate to every tool', async ({ page }) => {
    const errors = trackErrors(page)
    await page.goto('/')
    const nav = page.getByRole('navigation')
    for (const tool of tools) {
      await nav.getByRole('link', { name: tool.name, exact: true }).click()
      await expect(page).toHaveURL(tool.path)
      await expect(
        page.getByRole('heading', { name: tool.heading, level: 1 }),
      ).toBeVisible()
      await expect(
        nav.getByRole('link', { name: tool.name, exact: true }),
      ).toHaveAttribute('aria-current', 'page')
    }
    expect(errors).toEqual([])
  })

  for (const tool of tools) {
    test(`deep link ${tool.path} loads`, async ({ page }) => {
      const errors = trackErrors(page)
      const response = await page.goto(tool.path)
      expect(response?.status()).toBe(200)
      await expect(
        page.getByRole('heading', { name: tool.heading, level: 1 }),
      ).toBeVisible()
      await page.reload()
      await expect(
        page.getByRole('heading', { name: tool.heading, level: 1 }),
      ).toBeVisible()
      expect(errors).toEqual([])
    })
  }

  test('browser back and forward work', async ({ page }) => {
    const [first, second] = tools
    if (!first || !second) throw new Error('Need at least two tools')
    await page.goto('/')
    const nav = page.getByRole('navigation')
    await nav.getByRole('link', { name: first.name, exact: true }).click()
    await expect(page).toHaveURL(first.path)
    await nav.getByRole('link', { name: second.name, exact: true }).click()
    await expect(page).toHaveURL(second.path)

    await page.goBack()
    await expect(page).toHaveURL(first.path)
    await expect(
      page.getByRole('heading', { name: first.heading, level: 1 }),
    ).toBeVisible()

    await page.goBack()
    await expect(page).toHaveURL('/')
    await expect(
      page.getByRole('heading', { name: 'Swiss Developers Knife', level: 1 }),
    ).toBeVisible()

    await page.goForward()
    await expect(page).toHaveURL(first.path)
    await page.goForward()
    await expect(page).toHaveURL(second.path)
    await expect(
      page.getByRole('heading', { name: second.heading, level: 1 }),
    ).toBeVisible()
  })

  test('home tool card opens the tool', async ({ page }) => {
    await page.goto('/')
    await page
      .getByRole('main')
      .getByRole('link', { name: 'Hashing' })
      .first()
      .click()
    await expect(page).toHaveURL('/tools/hashing')
  })

  test('sidebar logo link returns home', async ({ page }) => {
    await page.goto('/tools/base64')
    await page.getByRole('link', { name: /Swiss Developers/ }).click()
    await expect(page).toHaveURL('/')
  })

  test.describe('mobile viewport', () => {
    test.use({ viewport: { width: 375, height: 800 } })

    test('sidebar is hidden and opens as a drawer', async ({ page }) => {
      const errors = trackErrors(page)
      await page.goto('/')
      await expect(
        page.getByRole('navigation').getByRole('link', { name: 'Base64' }),
      ).toBeHidden()

      await page.getByRole('button', { name: 'Open menu' }).click()
      const drawer = page.getByRole('dialog')
      await expect(drawer).toBeVisible()
      await drawer.getByRole('link', { name: 'Hashing', exact: true }).click()

      await expect(page).toHaveURL('/tools/hashing')
      await expect(drawer).toBeHidden()
      await expect(
        page.getByRole('heading', { name: 'Hashing', level: 1 }),
      ).toBeVisible()
      expect(errors).toEqual([])
    })

    test('drawer closes with Escape', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('button', { name: 'Open menu' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
    })
  })
})
