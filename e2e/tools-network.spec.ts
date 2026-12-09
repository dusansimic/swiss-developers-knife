import { expect, test } from '@playwright/test'
import { resultValue, selectOption } from './helpers.ts'

test.describe('IPv4 subnet', () => {
  test('192.168.1.0/24 has 254 usable hosts', async ({ page }) => {
    await page.goto('/tools/ipv4-subnet')
    await page.getByLabel('IP address').fill('192.168.1.0')
    await page.getByLabel('Prefix (/0-32)').fill('24')

    await expect(resultValue(page, 'Usable hosts')).toHaveText('254')
    await expect(resultValue(page, 'Network address')).toHaveText('192.168.1.0')
    await expect(resultValue(page, 'Netmask')).toHaveText('255.255.255.0')
    await expect(resultValue(page, 'Start address')).toHaveText('192.168.1.1')
    await expect(resultValue(page, 'End address')).toHaveText('192.168.1.254')
    await expect(resultValue(page, 'Broadcast address')).toHaveText(
      '192.168.1.255',
    )
  })

  test('default example is computed on load', async ({ page }) => {
    await page.goto('/tools/ipv4-subnet')
    await expect(resultValue(page, 'Network address')).toHaveText('192.168.1.0')
    await expect(resultValue(page, 'Usable hosts')).toHaveText('254')
  })

  test('10.1.2.200/26 aligns to the 64-address block', async ({ page }) => {
    await page.goto('/tools/ipv4-subnet')
    await page.getByLabel('IP address').fill('10.1.2.200')
    await page.getByLabel('Prefix (/0-32)').fill('26')

    await expect(resultValue(page, 'Network address')).toHaveText('10.1.2.192')
    await expect(resultValue(page, 'Netmask')).toHaveText('255.255.255.192')
    await expect(resultValue(page, 'Broadcast address')).toHaveText(
      '10.1.2.255',
    )
    await expect(resultValue(page, 'Usable hosts')).toHaveText('62')
  })

  test('picks a prefix from the dropdown list', async ({ page }) => {
    await page.goto('/tools/ipv4-subnet')
    // The list is filtered by the current value, so clear it to see every prefix.
    await page.getByLabel('Prefix (/0-32)').fill('')
    await expect(
      page.getByRole('button', { name: /255\.255\.255\.252/ }),
    ).toBeVisible()
    await page.getByRole('button', { name: /255\.255\.255\.252/ }).click()
    await expect(resultValue(page, 'Usable hosts')).toHaveText('2')
  })

  test('shows an error for an invalid address', async ({ page }) => {
    await page.goto('/tools/ipv4-subnet')
    await page.getByLabel('IP address').fill('300.1.1.1')
    await expect(resultValue(page, 'Network address')).toHaveCount(0)
    await expect(page.getByText(/out of range/)).toBeVisible()
  })

  test('copy button copies a result', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/tools/ipv4-subnet')
    await page.getByRole('button', { name: 'Copy Netmask' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      '255.255.255.0',
    )
  })
})

test.describe('IPv6 subnet', () => {
  test('computes the default /64', async ({ page }) => {
    await page.goto('/tools/ipv6-subnet')
    await expect(resultValue(page, 'Network address')).toHaveText(
      '2001:db8:abcd:12::',
    )
    await expect(resultValue(page, 'Netmask')).toHaveText(
      'ffff:ffff:ffff:ffff::',
    )
    await expect(resultValue(page, 'Start address')).toHaveText(
      '2001:db8:abcd:12::',
    )
    await expect(resultValue(page, 'End address')).toHaveText(
      '2001:db8:abcd:12:ffff:ffff:ffff:ffff',
    )
  })

  test('full representation expands every group', async ({ page }) => {
    await page.goto('/tools/ipv6-subnet')
    await selectOption(page, 'Address representation', /^Full/)
    await expect(resultValue(page, 'Network address')).toHaveText(
      '2001:0db8:abcd:0012:0000:0000:0000:0000',
    )
  })

  test('2001:db8::1/32 network is 2001:db8::', async ({ page }) => {
    await page.goto('/tools/ipv6-subnet')
    await page.getByLabel('IPv6 address').fill('2001:db8::1')
    await page.getByLabel('Prefix (/0-128)').fill('32')
    await expect(resultValue(page, 'Network address')).toHaveText('2001:db8::')
    await expect(resultValue(page, 'End address')).toHaveText(
      '2001:db8:ffff:ffff:ffff:ffff:ffff:ffff',
    )
  })

  test('shows an error for an invalid address', async ({ page }) => {
    await page.goto('/tools/ipv6-subnet')
    await page.getByLabel('IPv6 address').fill('not-an-ip')
    await expect(resultValue(page, 'Network address')).toHaveCount(0)
    await expect(page.getByText(/Invalid group|8 groups/)).toBeVisible()
  })
})

test.describe('RF channel plan', () => {
  test('default plan has 16 channels at 12.5 kHz', async ({ page }) => {
    await page.goto('/tools/rf-channel')
    await expect(page.getByText('16 channels · 12.5 kHz spacing')).toBeVisible()
    const rows = page.getByRole('main').getByRole('listitem')
    await expect(rows).toHaveCount(16)
    await expect(rows.nth(0)).toContainText('Ch 1')
    await expect(rows.nth(0)).toContainText('145 MHz')
    await expect(rows.nth(1)).toContainText('145.0125 MHz')
    await expect(rows.nth(15)).toContainText('145.1875 MHz')
  })

  test('custom frequency, step and count', async ({ page }) => {
    await page.goto('/tools/rf-channel')
    await page.getByLabel('Frequency (MHz)').fill('446.00625')
    await selectOption(page, 'Step', '6.25 kHz')
    await page.getByLabel('Channels').fill('3')

    const rows = page.getByRole('main').getByRole('listitem')
    await expect(rows).toHaveCount(3)
    await expect(rows.nth(0)).toContainText('446.00625 MHz')
    await expect(rows.nth(1)).toContainText('446.0125 MHz')
    await expect(rows.nth(2)).toContainText('446.01875 MHz')
  })

  test('custom step input appears for Custom…', async ({ page }) => {
    await page.goto('/tools/rf-channel')
    await selectOption(page, 'Step', 'Custom…')
    await page.getByLabel('Custom step (kHz)').fill('100')
    await page.getByLabel('Channels').fill('2')
    await expect(page.getByText('2 channels · 100 kHz spacing')).toBeVisible()
    await expect(
      page.getByRole('main').getByRole('listitem').nth(1),
    ).toContainText('145.1 MHz')
  })

  test('rejects invalid input', async ({ page }) => {
    await page.goto('/tools/rf-channel')
    await page.getByLabel('Frequency (MHz)').fill('0')
    await expect(page.getByText(/greater than 0/)).toBeVisible()
  })

  test('copy all copies every frequency', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/tools/rf-channel')
    await page.getByLabel('Channels').fill('3')
    await page.getByRole('button', { name: 'Copy all' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      '145\n145.0125\n145.025',
    )
  })
})

test.describe('Cron / systemd', () => {
  test('initial cron and systemd agree', async ({ page }) => {
    await page.goto('/tools/schedule')
    await expect(page.getByLabel(/^Cron/)).toHaveValue('0 9 * * 1-5')
    await expect(page.getByLabel('systemd OnCalendar')).toHaveValue(
      'Mon..Fri *-*-* 09:00:00',
    )
  })

  test('editing cron updates systemd', async ({ page }) => {
    await page.goto('/tools/schedule')
    await page.getByLabel(/^Cron/).fill('30 14 * * 1')
    await expect(page.getByLabel('systemd OnCalendar')).toHaveValue(
      'Mon *-*-* 14:30:00',
    )
  })

  test('editing systemd updates cron', async ({ page }) => {
    await page.goto('/tools/schedule')
    await page.getByLabel('systemd OnCalendar').fill('Sat *-*-* 06:15:00')
    await expect(page.getByLabel(/^Cron/)).toHaveValue('15 6 * * 6')
  })

  test('shows an error for an invalid cron expression', async ({ page }) => {
    await page.goto('/tools/schedule')
    const cron = page.getByLabel(/^Cron/)
    await cron.fill('garbage')
    await expect(cron).toHaveAttribute('aria-invalid', 'true')
  })

  test('weekday buttons and hour picker update both formats', async ({
    page,
  }) => {
    await page.goto('/tools/schedule')
    // Default is Mon-Fri; toggling Mon off leaves Tue-Fri.
    await page.getByRole('button', { name: 'Mon', exact: true }).click()
    await expect(page.getByLabel(/^Cron/)).toHaveValue('0 9 * * 2,3,4,5')

    await selectOption(page, 'Hour', /^14$/)
    await expect(page.getByLabel(/^Cron/)).toHaveValue('0 14 * * 2,3,4,5')
    await expect(page.getByLabel('systemd OnCalendar')).toHaveValue(
      'Tue,Wed,Thu,Fri *-*-* 14:00:00',
    )
  })

  test('warns when day-of-month and weekday are both set', async ({ page }) => {
    await page.goto('/tools/schedule')
    await page.getByLabel(/^Cron/).fill('0 9 15 * 1')
    await expect(
      page.getByText(/Both day-of-month and weekday are set/),
    ).toBeVisible()
  })
})
