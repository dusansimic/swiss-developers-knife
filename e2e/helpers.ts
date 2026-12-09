import type { Locator, Page } from '@playwright/test'

/** Collect console errors and uncaught page errors for later assertion. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`)
  })
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`)
  })
  return errors
}

/**
 * The value text of a ResultField card. The label and value are sibling
 * paragraphs, so the value is the paragraph after the label.
 */
export function resultValue(page: Page, label: string): Locator {
  return page
    .getByText(label, { exact: true })
    .locator('xpath=following-sibling::p')
}

/** Open a Radix select by its label and pick an option by name. */
export async function selectOption(
  page: Page,
  label: string,
  option: string | RegExp,
): Promise<void> {
  await page.getByLabel(label, { exact: true }).click()
  await page.getByRole('option', { name: option }).click()
}
