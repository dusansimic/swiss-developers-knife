import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Ipv4SubnetTool } from '@/pages/tools/ipv4-subnet'
import { renderWithProviders } from '@/test/render'

/** Value text rendered next to a ResultField label. */
function resultValue(label: string): string {
  return screen.getByText(label).nextElementSibling?.textContent ?? ''
}

describe('Ipv4SubnetTool', () => {
  it('renders the heading and the default calculation', () => {
    renderWithProviders(<Ipv4SubnetTool />)
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'IPv4 Subnet Calculator',
      }),
    ).toBeInTheDocument()
    expect(resultValue('Network address')).toBe('192.168.1.0')
    expect(resultValue('Netmask')).toBe('255.255.255.0')
    // Start and end are the first and last usable hosts.
    expect(resultValue('Start address')).toBe('192.168.1.1')
    expect(resultValue('End address')).toBe('192.168.1.254')
    expect(resultValue('Broadcast address')).toBe('192.168.1.255')
    expect(resultValue('Usable hosts')).toBe('254')
  })

  it('recalculates when the address changes', async () => {
    const { user } = renderWithProviders(<Ipv4SubnetTool />)
    const address = screen.getByLabelText('IP address')
    await user.clear(address)
    await user.type(address, '10.1.2.3')
    await user.clear(screen.getByLabelText(/^Prefix/))
    await user.type(screen.getByLabelText(/^Prefix/), '8')
    expect(resultValue('Network address')).toBe('10.0.0.0')
    expect(resultValue('Netmask')).toBe('255.0.0.0')
    expect(resultValue('Broadcast address')).toBe('10.255.255.255')
    expect(resultValue('Usable hosts')).toBe((2 ** 24 - 2).toLocaleString())
  })

  it('picks a prefix from the dropdown', async () => {
    const { user } = renderWithProviders(<Ipv4SubnetTool />)
    // The list is filtered by the typed value, so empty the field first.
    await user.clear(screen.getByLabelText(/^Prefix/))
    await user.click(screen.getByRole('button', { name: /^\/16/ }))
    expect(screen.getByLabelText(/^Prefix/)).toHaveValue('16')
    expect(resultValue('Network address')).toBe('192.168.0.0')
    expect(resultValue('Netmask')).toBe('255.255.0.0')
    expect(resultValue('End address')).toBe('192.168.255.254')
  })

  it('has no broadcast address for a /32', async () => {
    const { user } = renderWithProviders(<Ipv4SubnetTool />)
    const prefix = screen.getByLabelText(/^Prefix/)
    await user.clear(prefix)
    await user.type(prefix, '32')
    expect(resultValue('Broadcast address')).toBe('—')
    expect(resultValue('Usable hosts')).toBe('1')
    expect(
      screen.getByRole('button', { name: 'Copy Broadcast address' }),
    ).toBeDisabled()
  })

  it('shows an error and hides results for an invalid address', async () => {
    const { user } = renderWithProviders(<Ipv4SubnetTool />)
    const address = screen.getByLabelText('IP address')
    await user.clear(address)
    await user.type(address, '300.1.1.1')
    expect(screen.getByText(/out of range/)).toBeInTheDocument()
    expect(screen.queryByText('Network address')).not.toBeInTheDocument()
  })

  it('shows an error for an invalid prefix', async () => {
    const { user } = renderWithProviders(<Ipv4SubnetTool />)
    const prefix = screen.getByLabelText(/^Prefix/)
    await user.clear(prefix)
    await user.type(prefix, '33')
    expect(
      screen.getByText('Prefix must be an integer between 0 and 32.'),
    ).toBeInTheDocument()
  })

  it('warns about public address space', async () => {
    const { user } = renderWithProviders(<Ipv4SubnetTool />)
    const address = screen.getByLabelText('IP address')
    await user.clear(address)
    await user.type(address, '8.8.8.8')
    expect(
      screen.getByText('Includes public internet address space.'),
    ).toBeInTheDocument()
  })

  it('lists reserved ranges for private space', () => {
    renderWithProviders(<Ipv4SubnetTool />)
    expect(screen.getByText(/Overlaps \d+ reserved range/)).toBeInTheDocument()
    expect(screen.getByText('192.168.0.0/16')).toBeInTheDocument()
    expect(
      screen.queryByText('Includes public internet address space.'),
    ).not.toBeInTheDocument()
  })

  it('copies a result value', async () => {
    const { user } = renderWithProviders(<Ipv4SubnetTool />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy Netmask' }))
    expect(writeText).toHaveBeenCalledWith('255.255.255.0')
  })
})
