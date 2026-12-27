import { expect, test } from '@playwright/test'
import { resultValue, selectOption } from './helpers.ts'

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

test.describe('Phonetic alphabet', () => {
  test('NATO spelling', async ({ page }) => {
    await page.goto('/tools/phonetic')
    await page.getByLabel('Text', { exact: true }).fill('AB1')
    await expect(page.getByLabel('Phonetic spelling')).toHaveValue(
      'Alfa Bravo One',
    )
  })

  test('NATO input drops unsupported characters', async ({ page }) => {
    await page.goto('/tools/phonetic')
    const input = page.getByLabel('Text', { exact: true })
    await input.fill('a-b!')
    await expect(input).toHaveValue(/^[A-Za-z0-9 ]*$/)
    await expect(page.getByLabel('Phonetic spelling')).toHaveValue('Alfa Bravo')
  })

  test('Serbian spelling', async ({ page }) => {
    await page.goto('/tools/phonetic')
    await page.getByRole('tab', { name: 'Serbian' }).click()
    await page.getByLabel('Text', { exact: true }).fill('SN')
    await expect(page.getByLabel('Phonetic spelling')).toHaveValue('Sava Niš')
  })

  test('copy puts the spelling on the clipboard', async ({ page }) => {
    await page.goto('/tools/phonetic')
    await page.getByLabel('Text', { exact: true }).fill('AB')
    await page.getByRole('button', { name: 'Copy' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'Alfa Bravo',
    )
  })
})

test.describe('UUID', () => {
  test('v4 is generated on load and regenerates', async ({ page }) => {
    await page.goto('/tools/uuid')
    const value = resultValue(page, 'UUID')
    await expect(value).toHaveText(UUID_RE)
    expect(((await value.textContent()) ?? '')[14]).toBe('4')

    const before = await value.textContent()
    await page.getByRole('button', { name: 'Generate' }).click()
    await expect(value).not.toHaveText(before ?? '')
    await expect(value).toHaveText(UUID_RE)
  })

  test('v7 has version nibble 7', async ({ page }) => {
    await page.goto('/tools/uuid')
    await page.getByRole('tab', { name: 'v7' }).click()
    await expect(resultValue(page, 'UUID')).toHaveText(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
  })

  test('v1 with a pinned MAC ends with that node', async ({ page }) => {
    await page.goto('/tools/uuid')
    await page.getByRole('tab', { name: 'v1' }).click()
    await page.getByLabel('MAC address (optional)').fill('00:1a:2b:3c:4d:5e')
    await page.getByRole('button', { name: 'Generate' }).click()
    await expect(resultValue(page, 'UUID')).toHaveText(
      /^[0-9a-f]{8}-[0-9a-f]{4}-1[0-9a-f]{3}-[89ab][0-9a-f]{3}-001a2b3c4d5e$/,
    )
  })

  test('v1 rejects an invalid MAC', async ({ page }) => {
    await page.goto('/tools/uuid')
    await page.getByRole('tab', { name: 'v1' }).click()
    await page.getByLabel('MAC address (optional)').fill('zz')
    await page.getByRole('button', { name: 'Generate' }).click()
    await expect(page.getByLabel('MAC address (optional)')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
  })

  test('v5 is deterministic (DNS, python.org)', async ({ page }) => {
    await page.goto('/tools/uuid')
    await page.getByRole('tab', { name: 'v5' }).click()
    await page.getByRole('textbox', { name: 'Name' }).fill('python.org')
    await page.getByRole('button', { name: 'Generate' }).click()
    // Reference value from the Python uuid module documentation.
    await expect(resultValue(page, 'UUID')).toHaveText(
      '886313e1-3b8a-5372-9b90-0c9aee199e5d',
    )
  })

  test('shows the nil and max constants', async ({ page }) => {
    await page.goto('/tools/uuid')
    await expect(resultValue(page, 'Nil UUID')).toHaveText(
      '00000000-0000-0000-0000-000000000000',
    )
    await expect(resultValue(page, 'Max UUID')).toHaveText(
      'ffffffff-ffff-ffff-ffff-ffffffffffff',
    )
  })

  test('copy button copies the UUID', async ({ page }) => {
    await page.goto('/tools/uuid')
    const value = (await resultValue(page, 'UUID').textContent()) ?? ''
    await page.getByRole('button', { name: 'Copy UUID', exact: true }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      value,
    )
  })
})

test.describe('Adjective Animal', () => {
  test('generates five names by default', async ({ page }) => {
    await page.goto('/tools/adjective-animal')
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(5)
  })

  test('count and separator options', async ({ page }) => {
    await page.goto('/tools/adjective-animal')
    await page.getByLabel('Count').fill('3')
    await selectOption(page, 'Separator', /Hyphen/)
    const names = page.getByRole('main').getByRole('listitem')
    await expect(names).toHaveCount(3)
    for (const text of await names.allTextContents()) {
      expect(text).toMatch(/^\S+-\S+$/)
    }
  })

  test('upper case option', async ({ page }) => {
    await page.goto('/tools/adjective-animal')
    await selectOption(page, 'Case', 'UPPER CASE')
    for (const text of await page
      .getByRole('main')
      .getByRole('listitem')
      .allTextContents()) {
      expect(text).toBe(text.toUpperCase())
    }
  })

  test('Serbian Cyrillic output', async ({ page }) => {
    await page.goto('/tools/adjective-animal')
    await page.getByRole('tab', { name: 'Srpski' }).click()
    await page.getByRole('tab', { name: 'Ћирилица' }).click()
    const names = page.getByRole('main').getByRole('listitem')
    await expect(names).toHaveCount(5)
    for (const text of await names.allTextContents()) {
      expect(text).toMatch(/^[Ѐ-ӿ\s]+$/)
    }
  })

  test('rejects an out-of-range count', async ({ page }) => {
    await page.goto('/tools/adjective-animal')
    await page.getByLabel('Count').fill('51')
    await expect(page.getByText(/between 1 and 50/)).toBeVisible()
  })

  test('copy all copies one name per line', async ({ page }) => {
    await page.goto('/tools/adjective-animal')
    await page.getByLabel('Count').fill('4')
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(4)
    await page.getByRole('button', { name: 'Copy all' }).click()
    const clip = await page.evaluate(() => navigator.clipboard.readText())
    expect(clip.split('\n')).toHaveLength(4)
  })
})

test.describe('Docker Compose', () => {
  test('renders the example and shows service details', async ({ page }) => {
    await page.goto('/tools/docker-compose')
    await page.getByRole('button', { name: 'Load example' }).click()
    await expect(
      page.getByRole('paragraph').filter({ hasText: 'nginx:1.27' }),
    ).toBeVisible()
    await expect(
      page.getByRole('paragraph').filter({ hasText: 'postgres:16' }),
    ).toBeVisible()

    await page.getByRole('paragraph').filter({ hasText: 'postgres:16' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: 'db' })).toBeVisible()
    await expect(dialog).toContainText('POSTGRES_PASSWORD')
    await expect(dialog).toContainText('pgdata:/var/lib/postgresql/data')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('shows an error for an invalid file', async ({ page }) => {
    await page.goto('/tools/docker-compose')
    await page
      .getByPlaceholder(/Paste your docker-compose/)
      .fill('services: [unclosed')
    await expect(
      page.getByRole('paragraph').filter({ hasText: 'nginx:1.27' }),
    ).toHaveCount(0)
    await expect(page.getByRole('main')).toContainText(/error|invalid|yaml/i)
  })
})

test.describe('Preferential voting', () => {
  test('majority winner in round one', async ({ page }) => {
    await page.goto('/tools/voting')
    await page.getByLabel('Ballots').fill('v1 x y\nv2 x y\nv3 y x')
    await expect(page.getByText('Winner:')).toContainText('x')
    await expect(
      page.getByText('3 ballots · 2 candidates · 1 round'),
    ).toBeVisible()
    await expect(page.getByText('x wins with a majority')).toBeVisible()
  })

  test('eliminated candidate transfers votes', async ({ page }) => {
    await page.goto('/tools/voting')
    // Round 1: a=2, b=2, c=1 (no majority of 5, needs 3). c is eliminated and
    // its ballot goes to b, so b wins round 2 with 3.
    await page
      .getByLabel('Ballots')
      .fill('v1 a b c\nv2 a c b\nv3 b a c\nv4 b c a\nv5 c b a')
    await expect(page.getByText('Winner:')).toContainText('b')
    await expect(page.getByText('Round 2')).toBeVisible()
    await expect(page.getByText('Eliminated: c')).toBeVisible()
  })

  test('example ballots produce a winner', async ({ page }) => {
    await page.goto('/tools/voting')
    await page.getByRole('button', { name: 'Load example' }).click()
    await expect(page.getByText('7 ballots · 3 candidates')).toBeVisible()
    await expect(page.getByText('Winner:')).toContainText('pizza')
  })

  test('reports a tie', async ({ page }) => {
    await page.goto('/tools/voting')
    await page.getByLabel('Ballots').fill('v1 a\nv2 b')
    await expect(page.getByText(/Tie between/)).toBeVisible()
  })
})

test.describe('Unit converter', () => {
  test('kilometers to meters and miles', async ({ page }) => {
    await page.goto('/tools/unit-converter')
    await page.getByLabel('Kilometer (km)', { exact: true }).fill('1')
    await expect(page.getByLabel('Meter (m)', { exact: true })).toHaveValue(
      '1000',
    )
    await expect(page.getByLabel('Mile (mi)', { exact: true })).toHaveValue(
      /^0\.62137/,
    )
  })

  test('temperature: 100 C is 212 F and 373.15 K', async ({ page }) => {
    await page.goto('/tools/unit-converter')
    await page.getByRole('tab', { name: 'Temperature' }).click()
    await page.getByLabel('Celsius (°C)', { exact: true }).fill('100')
    await expect(
      page.getByLabel('Fahrenheit (°F)', { exact: true }),
    ).toHaveValue('212')
    await expect(page.getByLabel('Kelvin (K)', { exact: true })).toHaveValue(
      '373.15',
    )
  })

  test('weight: 1 kg is 1000 g', async ({ page }) => {
    await page.goto('/tools/unit-converter')
    await page.getByRole('tab', { name: 'Weight' }).click()
    await page.getByLabel('Kilogram (kg)', { exact: true }).fill('1')
    await expect(page.getByLabel('Gram (g)', { exact: true })).toHaveValue(
      '1000',
    )
  })

  test('copy button copies a converted value', async ({ page }) => {
    await page.goto('/tools/unit-converter')
    await page.getByLabel('Kilometer (km)', { exact: true }).fill('2')
    await page.getByRole('button', { name: 'Copy Meter (m)' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      '2000',
    )
  })
})

test.describe('Licenses', () => {
  test('fills the copyright holder and year', async ({ page }) => {
    await page.goto('/tools/licenses')
    const year = new Date().getFullYear()
    await selectOption(page, 'License', 'BSD 2-Clause')
    await page.getByLabel('Copyright holder').fill('Jane Doe')
    const text = page.getByRole('main').locator('pre')
    await expect(text).toContainText(`Copyright (c) ${year} Jane Doe`)
    await expect(text).toContainText('Redistribution and use in source')
  })

  test('switching license changes the text', async ({ page }) => {
    await page.goto('/tools/licenses')
    await selectOption(page, 'License', 'GPL 2.0')
    await expect(page.getByRole('main').locator('pre')).toContainText(
      'GNU GENERAL PUBLIC LICENSE',
    )
  })

  test('copy puts the license on the clipboard', async ({ page }) => {
    await page.goto('/tools/licenses')
    await page.getByLabel('Copyright holder').fill('Jane Doe')
    await page.getByRole('button', { name: 'Copy' }).click()
    const clip = await page.evaluate(() => navigator.clipboard.readText())
    expect(clip).toContain('Jane Doe')
    expect(clip).not.toContain('<name>')
  })
})

test.describe('vCard', () => {
  test('requires a name before enabling download', async ({ page }) => {
    await page.goto('/tools/vcard')
    await expect(
      page.getByRole('button', { name: 'Download vCard' }),
    ).toBeDisabled()
    await expect(
      page.getByText('Enter a name to generate a QR code'),
    ).toBeVisible()
  })

  test('shows a QR code and downloads a .vcf', async ({ page }) => {
    // Force the anchor-download fallback instead of a native save dialog.
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, 'showSaveFilePicker')
    })
    await page.goto('/tools/vcard')
    await page.getByLabel('Name').fill('Jane Doe')
    await page.getByLabel('Phone (optional)').fill('+1 555 123 4567')
    await page.getByLabel('Email (optional)').fill('jane@example.com')
    await expect(page.getByText('Scan to add contact')).toBeVisible()
    await expect(page.getByRole('main').locator('svg').first()).toBeVisible()

    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download vCard' }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toBe('Jane_Doe.vcf')

    const stream = await download.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.from(chunk))
    const content = Buffer.concat(chunks).toString('utf8')
    expect(content).toContain('BEGIN:VCARD')
    expect(content).toContain('FN:Jane Doe')
    expect(content).toContain('EMAIL')
    expect(content).toContain('jane@example.com')
    expect(content).toContain('END:VCARD')
  })
})

test.describe('Electricity cost', () => {
  test('1 kW for 1 hour per day at the default green single price', async ({
    page,
  }) => {
    await page.goto('/tools/electricity-cost')
    await page.getByLabel('Power').fill('1000')
    await page.getByLabel('Hours per day').fill('1')
    // Effective price: (8.4119 + 0.801 + 0.015) * 1.075 * 1.2 = 11.90 RSD/kWh.
    await expect(page.getByLabel('Price per kWh (RSD)')).toHaveValue('11.90')

    const week = page.getByRole('row', { name: /^Week/ })
    await expect(week).toContainText('7,00')
    await expect(week).toContainText('83,30')
    const year = page.getByRole('row', { name: /^Year/ })
    await expect(year).toContainText('365,00')
  })

  test('kW unit and custom price', async ({ page }) => {
    await page.goto('/tools/electricity-cost')
    await selectOption(page, 'Unit', 'kW')
    await page.getByLabel('Power').fill('2')
    await page.getByLabel('Hours per day').fill('12')
    await page.getByLabel('Price per kWh (RSD)').fill('10')
    // 2 kW * 12 h = 24 kWh/day, so 168 kWh/week at 10 RSD = 1680.
    const week = page.getByRole('row', { name: /^Week/ })
    await expect(week).toContainText('168,00')
    await expect(week).toContainText('1.680,00')

    await page.getByRole('button', { name: 'Reset price' }).click()
    await expect(page.getByLabel('Price per kWh (RSD)')).toHaveValue('11.90')
  })

  test('zone and tariff change the preset price', async ({ page }) => {
    await page.goto('/tools/electricity-cost')
    await selectOption(page, 'Zone', /^Red/)
    // (25.2356 + 0.801 + 0.015) * 1.29 = 33.6066
    await expect(page.getByLabel('Price per kWh (RSD)')).toHaveValue('33.61')
  })

  test('validates inputs', async ({ page }) => {
    await page.goto('/tools/electricity-cost')
    await page.getByLabel('Hours per day').fill('25')
    await expect(page.getByText(/between 0 and 24/)).toBeVisible()
    await expect(page.getByRole('table')).toHaveCount(0)
  })

  test('remembers the selected zone after reload', async ({ page }) => {
    await page.goto('/tools/electricity-cost')
    await selectOption(page, 'Zone', /^Blue/)
    await page.reload()
    await expect(page.getByLabel('Zone')).toContainText('Blue')
  })
})

test.describe('Charge limit', () => {
  test('set levels and copy the commands', async ({ page }) => {
    await page.goto('/tools/charge-limit')
    await page.getByLabel('Start below (%)').fill('60')
    await page.getByLabel('Stop at (%)').fill('85')
    const commands = page.getByRole('tabpanel').locator('pre')
    await expect(commands).toContainText('CHARGE_LIMIT=60,85')
    await page.getByRole('button', { name: 'Copy commands' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      await commands.textContent(),
    )
  })

  test('stop only', async ({ page }) => {
    await page.goto('/tools/charge-limit')
    await selectOption(page, 'Levels', 'Stop only')
    await expect(page.getByLabel('Start below (%)')).toHaveCount(0)
    await expect(page.getByRole('tabpanel')).toContainText('CHARGE_LIMIT=_,80')
  })

  test('invalid name shows the error and no commands', async ({ page }) => {
    await page.goto('/tools/charge-limit')
    await page.getByLabel('Battery').fill('BAT0; rm -rf /')
    await expect(page.getByText(/in the battery name/)).toBeVisible()
    await expect(page.getByRole('tabpanel').locator('pre')).toHaveCount(0)
  })

  test('does not scroll sideways on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto('/tools/charge-limit')
    await expect(page.getByRole('tabpanel').locator('pre')).toBeVisible()
    const overflow = await page.evaluate(() =>
      [document.documentElement, document.querySelector('main')].map((el) =>
        el ? el.scrollWidth - el.clientWidth : 0,
      ),
    )
    expect(overflow).toEqual([0, 0])
  })
})
