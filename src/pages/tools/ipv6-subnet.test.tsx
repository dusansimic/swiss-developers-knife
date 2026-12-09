import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Ipv6SubnetTool } from '@/pages/tools/ipv6-subnet'
import { renderWithProviders } from '@/test/render'

function resultValue(label: string): string {
  return screen.getByText(label).nextElementSibling?.textContent ?? ''
}

describe('Ipv6SubnetTool', () => {
  it('renders the heading and the default calculation', () => {
    renderWithProviders(<Ipv6SubnetTool />)
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'IPv6 Subnet Calculator',
      }),
    ).toBeInTheDocument()
    expect(resultValue('Network address')).toBe('2001:db8:abcd:12::')
    expect(resultValue('Netmask')).toBe('ffff:ffff:ffff:ffff::')
    expect(resultValue('Start address')).toBe('2001:db8:abcd:12::')
    expect(resultValue('End address')).toBe(
      '2001:db8:abcd:12:ffff:ffff:ffff:ffff',
    )
  })

  it('recalculates for another address and prefix', async () => {
    const { user } = renderWithProviders(<Ipv6SubnetTool />)
    const address = screen.getByLabelText('IPv6 address')
    await user.clear(address)
    await user.type(address, 'fe80::1234')
    const prefix = screen.getByLabelText(/^Prefix/)
    await user.clear(prefix)
    await user.type(prefix, '10')
    expect(resultValue('Network address')).toBe('fe80::')
    expect(resultValue('End address')).toBe(
      'febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
    )
  })

  it('changes the address representation', async () => {
    const { user } = renderWithProviders(<Ipv6SubnetTool />)
    await user.click(screen.getByLabelText('Address representation'))
    await user.click(screen.getByRole('option', { name: /^Full/ }))
    expect(resultValue('Network address')).toBe(
      '2001:0db8:abcd:0012:0000:0000:0000:0000',
    )
  })

  it('picks a prefix from the dropdown', async () => {
    const { user } = renderWithProviders(<Ipv6SubnetTool />)
    // The list is filtered by the typed value, so empty the field first.
    await user.clear(screen.getByLabelText(/^Prefix/))
    await user.click(screen.getByRole('button', { name: /^\/48/ }))
    expect(screen.getByLabelText(/^Prefix/)).toHaveValue('48')
    expect(resultValue('Network address')).toBe('2001:db8:abcd::')
  })

  it('shows an error for an invalid address', async () => {
    const { user } = renderWithProviders(<Ipv6SubnetTool />)
    const address = screen.getByLabelText('IPv6 address')
    await user.clear(address)
    await user.type(address, 'not-an-ip')
    expect(document.querySelector('p.text-destructive')).not.toBeNull()
    expect(screen.queryByText('Network address')).not.toBeInTheDocument()
  })

  it('shows an error for an invalid prefix', async () => {
    const { user } = renderWithProviders(<Ipv6SubnetTool />)
    const prefix = screen.getByLabelText(/^Prefix/)
    await user.clear(prefix)
    await user.type(prefix, '129')
    expect(document.querySelector('p.text-destructive')).not.toBeNull()
  })

  it('lists reserved ranges for documentation space', () => {
    renderWithProviders(<Ipv6SubnetTool />)
    expect(screen.getByText('2001:db8::/32')).toBeInTheDocument()
  })

  it('copies a result value', async () => {
    const { user } = renderWithProviders(<Ipv6SubnetTool />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy Netmask' }))
    expect(writeText).toHaveBeenCalledWith('ffff:ffff:ffff:ffff::')
  })
})
