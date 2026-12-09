import { expect, test } from '@playwright/test'
import { selectOption } from './helpers.ts'

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

test.describe('Base64', () => {
  test('encodes and decodes both ways', async ({ page }) => {
    await page.goto('/tools/base64')
    const text = page.getByLabel('Text', { exact: true })
    const encoded = page.getByLabel('Base64', { exact: true })

    await text.fill('hello')
    await expect(encoded).toHaveValue('aGVsbG8=')

    await encoded.fill('SGVsbG8sIFdvcmxkIQ==')
    await expect(text).toHaveValue('Hello, World!')
  })

  test('is UTF-8 safe', async ({ page }) => {
    await page.goto('/tools/base64')
    await page.getByLabel('Text', { exact: true }).fill('Ćevapi')
    await expect(page.getByLabel('Base64', { exact: true })).toHaveValue(
      'xIZldmFwaQ==',
    )
  })

  test('shows an error for invalid Base64', async ({ page }) => {
    await page.goto('/tools/base64')
    const encoded = page.getByLabel('Base64', { exact: true })
    await encoded.fill('@@@')
    await expect(encoded).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByText(/Invalid Base64/)).toBeVisible()
  })

  test('URL-safe variant uses - and _ and no padding', async ({ page }) => {
    await page.goto('/tools/base64')
    // UTF-8 bytes C3 BF C3 BE encode to "w7/Dvg==" (standard), "w7_Dvg" (URL).
    await page.getByLabel('Text', { exact: true }).fill('ÿþ')
    const encoded = page.getByLabel('Base64', { exact: true })
    const standard = await encoded.inputValue()
    await selectOption(page, 'Variant', /^URL & Filename Safe/)
    const urlSafe = await encoded.inputValue()
    expect(urlSafe).not.toMatch(/[+/=]/)
    expect(standard.replace(/\+/g, '-').replace(/\//g, '_')).toContain(urlSafe)
  })

  test('copy button puts the value on the clipboard', async ({ page }) => {
    await page.goto('/tools/base64')
    await page.getByLabel('Text', { exact: true }).fill('hello')
    await page.getByRole('button', { name: 'Copy' }).nth(1).click()
    await expect(page.getByText('Base64 copied to clipboard')).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'aGVsbG8=',
    )
  })
})

test.describe('Base62', () => {
  test('round-trips text through Base62', async ({ page }) => {
    await page.goto('/tools/base62')
    const text = page.getByLabel('Text', { exact: true })
    const encoded = page.getByLabel('Base62', { exact: true })

    await text.fill('hello world')
    await expect(encoded).toHaveValue(/^[0-9A-Za-z]+$/)
    const value = await encoded.inputValue()

    await text.fill('')
    await expect(encoded).toHaveValue('')
    await encoded.fill(value)
    await expect(text).toHaveValue('hello world')
  })

  test('shows an error for invalid Base62', async ({ page }) => {
    await page.goto('/tools/base62')
    await page.getByLabel('Base62', { exact: true }).fill('not base62!')
    await expect(page.getByText(/Invalid Base62/)).toBeVisible()
  })
})

test.describe('Base converter', () => {
  test('converts decimal to every other base', async ({ page }) => {
    await page.goto('/tools/base-converter')
    await page.getByLabel('Decimal', { exact: true }).fill('255')
    await expect(page.getByLabel('Hexadecimal', { exact: true })).toHaveValue(
      'FF',
    )
    await expect(page.getByLabel('Octal', { exact: true })).toHaveValue('377')
    await expect(page.getByLabel('Binary', { exact: true })).toHaveValue(
      '00000000000000000000000011111111',
    )
  })

  test("negative numbers use two's complement", async ({ page }) => {
    await page.goto('/tools/base-converter')
    await page.getByLabel('Decimal', { exact: true }).fill('-1')
    await expect(page.getByLabel('Hexadecimal', { exact: true })).toHaveValue(
      'FFFFFFFF',
    )
    await expect(page.getByText('4294967295')).toBeVisible()
  })

  test('hex input updates decimal, and width change truncates', async ({
    page,
  }) => {
    await page.goto('/tools/base-converter')
    await page.getByLabel('Hexadecimal', { exact: true }).fill('DEAD')
    await expect(page.getByLabel('Decimal', { exact: true })).toHaveValue(
      '57005',
    )

    await selectOption(page, 'Bit width', '8-bit')
    // 0xDEAD truncated to 8 bits is 0xAD = 173 unsigned = -83 signed.
    await expect(page.getByLabel('Hexadecimal', { exact: true })).toHaveValue(
      'AD',
    )
    await expect(page.getByLabel('Decimal', { exact: true })).toHaveValue('-83')
  })

  test('rejects invalid digits', async ({ page }) => {
    await page.goto('/tools/base-converter')
    const bin = page.getByLabel('Binary', { exact: true })
    await bin.fill('1012')
    await expect(bin).toHaveAttribute('aria-invalid', 'true')
  })
})

test.describe('Float converter', () => {
  test('1.0 as 32-bit float', async ({ page }) => {
    await page.goto('/tools/float-converter')
    await page.getByLabel('Decimal value').fill('1')
    await expect(page.getByLabel('Hexadecimal', { exact: true })).toHaveValue(
      '3F800000',
    )
    await expect(page.getByLabel('Binary', { exact: true })).toHaveValue(
      '00111111100000000000000000000000',
    )
    await expect(page.getByText('Normal', { exact: true })).toBeVisible()
  })

  test('3.14 as 32-bit float is 0x4048F5C3', async ({ page }) => {
    await page.goto('/tools/float-converter')
    await page.getByLabel('Decimal value').fill('3.14')
    await expect(page.getByLabel('Hexadecimal', { exact: true })).toHaveValue(
      '4048F5C3',
    )
  })

  test('hex input decodes back to a decimal value', async ({ page }) => {
    await page.goto('/tools/float-converter')
    await page.getByLabel('Hexadecimal', { exact: true }).fill('40490FDB')
    await expect(page.getByLabel('Decimal value')).toHaveValue(/^3\.14159274/)
  })

  test('double precision encodes 1.0 as 0x3FF0000000000000', async ({
    page,
  }) => {
    await page.goto('/tools/float-converter')
    await selectOption(page, 'Precision', 'Double (64-bit)')
    await page.getByLabel('Decimal value').fill('1')
    await expect(page.getByLabel('Hexadecimal', { exact: true })).toHaveValue(
      '3FF0000000000000',
    )
  })

  test('special values are classified', async ({ page }) => {
    await page.goto('/tools/float-converter')
    await page.getByLabel('Decimal value').fill('Infinity')
    await expect(page.getByLabel('Hexadecimal', { exact: true })).toHaveValue(
      '7F800000',
    )
    await expect(
      page.getByText('Infinity', { exact: true }).last(),
    ).toBeVisible()
  })
})

test.describe('Hashing', () => {
  test('hashes text with known vectors', async ({ page }) => {
    await page.goto('/tools/hashing')
    await page.getByRole('textbox', { name: 'Text', exact: true }).fill('abc')
    const row = (name: string) =>
      page.getByRole('listitem').filter({ hasText: name })

    await expect(row('MD5')).toContainText('900150983cd24fb0d6963f7d28e17f72')
    await expect(row('SHA-1')).toContainText(
      'a9993e364706816aba3e25717850c26c9cd0d89d',
    )
    await expect(row('SHA-256')).toContainText(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })

  test('empty input shows the empty-string digests', async ({ page }) => {
    await page.goto('/tools/hashing')
    await expect(
      page.getByRole('listitem').filter({ hasText: 'MD5' }),
    ).toContainText('d41d8cd98f00b204e9800998ecf8427e')
  })

  test('uppercase output format', async ({ page }) => {
    await page.goto('/tools/hashing')
    await page.getByRole('textbox', { name: 'Text', exact: true }).fill('abc')
    await selectOption(page, 'Output format', 'Hex (uppercase)')
    await expect(
      page.getByRole('listitem').filter({ hasText: 'MD5' }),
    ).toContainText('900150983CD24FB0D6963F7D28E17F72')
  })

  test('hashes an uploaded file', async ({ page }) => {
    await page.goto('/tools/hashing')
    await page.getByRole('tab', { name: 'File' }).click()
    await page.locator('input[type="file"]').setInputFiles({
      name: 'abc.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('abc'),
    })
    await expect(page.getByText('abc.txt · 3 B')).toBeVisible()
    await expect(
      page.getByRole('listitem').filter({ hasText: 'SHA-256' }),
    ).toContainText(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })

  test('copy button copies a digest', async ({ page }) => {
    await page.goto('/tools/hashing')
    await page.getByRole('textbox', { name: 'Text', exact: true }).fill('abc')
    await page.getByRole('button', { name: 'Copy MD5' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      '900150983cd24fb0d6963f7d28e17f72',
    )
  })
})

test.describe('JSON / YAML / TOML', () => {
  test('converts the default JSON to YAML', async ({ page }) => {
    await page.goto('/tools/format-converter')
    await expect(page.getByLabel('Output')).toHaveValue(
      /name: example\s+count: 3/,
    )
  })

  test('converts custom JSON to TOML', async ({ page }) => {
    await page.goto('/tools/format-converter')
    await selectOption(page, 'To', 'TOML')
    await page.getByLabel('Input').fill('{"title": "x", "n": 5}')
    await expect(page.getByLabel('Output')).toHaveValue(/title = "x"/)
    await expect(page.getByLabel('Output')).toHaveValue(/n = 5/)
  })

  test('swap moves output into input', async ({ page }) => {
    await page.goto('/tools/format-converter')
    await page.getByRole('button', { name: 'Swap formats' }).click()
    await expect(page.getByLabel('Input')).toHaveValue(/name: example/)
    await expect(page.getByLabel('Output')).toHaveValue(/"name":\s*"example"/)
  })

  test('shows an error for invalid input', async ({ page }) => {
    await page.goto('/tools/format-converter')
    await page.getByLabel('Input').fill('{ not json')
    await expect(page.getByLabel('Input')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    await expect(page.getByLabel('Output')).toHaveValue('')
  })
})

test.describe('Random bytes', () => {
  test('default output is 32 bytes of hex', async ({ page }) => {
    await page.goto('/tools/random-bytes')
    await expect(page.getByLabel('Output')).toHaveValue(/^[0-9a-f]{64}$/)
    await expect(page.getByText('$ openssl rand -hex 32')).toBeVisible()
  })

  test('byte count and formats', async ({ page }) => {
    await page.goto('/tools/random-bytes')
    const output = page.getByLabel('Output')
    await page.getByLabel('Bytes').fill('16')
    await expect(output).toHaveValue(/^[0-9a-f]{32}$/)

    await selectOption(page, 'Format', 'Base64')
    await expect(output).toHaveValue(/^[A-Za-z0-9+/]{22}==$/)
    await expect(page.getByText('$ openssl rand -base64 16')).toBeVisible()

    await selectOption(page, 'Format', 'Base62')
    await expect(output).toHaveValue(/^[0-9A-Za-z]+$/)
  })

  test('regenerate produces a new value', async ({ page }) => {
    await page.goto('/tools/random-bytes')
    const output = page.getByLabel('Output')
    const before = await output.inputValue()
    await page.getByRole('button', { name: 'Regenerate' }).click()
    await expect(output).not.toHaveValue(before)
  })

  test('rejects an out-of-range count', async ({ page }) => {
    await page.goto('/tools/random-bytes')
    await page.getByLabel('Bytes').fill('0')
    await expect(page.getByText(/between 1 and 4096/)).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Regenerate' }),
    ).toBeDisabled()
  })
})
