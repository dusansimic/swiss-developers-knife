import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RfChannelTool } from '@/pages/tools/rf-channel'
import { renderWithProviders } from '@/test/render'

describe('RfChannelTool', () => {
  it('renders the heading and the default plan', () => {
    renderWithProviders(<RfChannelTool />)
    expect(
      screen.getByRole('heading', { name: 'RF Channel Plan', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByText('16 channels · 12.5 kHz spacing')).toBeVisible()
    expect(screen.getByText('145 MHz')).toBeInTheDocument()
    expect(screen.getByText('145.0125 MHz')).toBeInTheDocument()
    // 145.000 + 15 * 0.0125 = 145.1875
    expect(screen.getByText('145.1875 MHz')).toBeInTheDocument()
  })

  it('recalculates when frequency and count change', async () => {
    const { user } = renderWithProviders(<RfChannelTool />)
    const freq = screen.getByLabelText('Frequency (MHz)')
    await user.clear(freq)
    await user.type(freq, '433.075')
    const count = screen.getByLabelText('Channels')
    await user.clear(count)
    await user.type(count, '3')
    expect(screen.getByText('3 channels · 12.5 kHz spacing')).toBeVisible()
    expect(screen.getByText('433.075 MHz')).toBeInTheDocument()
    expect(screen.getByText('433.0875 MHz')).toBeInTheDocument()
    expect(screen.getByText('433.1 MHz')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('changes the step from the select', async () => {
    const { user } = renderWithProviders(<RfChannelTool />)
    await user.click(screen.getByLabelText('Step'))
    await user.click(await screen.findByRole('option', { name: '25 kHz' }))
    expect(screen.getByText('16 channels · 25 kHz spacing')).toBeVisible()
    expect(screen.getByText('145.025 MHz')).toBeInTheDocument()
  })

  it('supports a custom step', async () => {
    const { user } = renderWithProviders(<RfChannelTool />)
    await user.click(screen.getByLabelText('Step'))
    await user.click(await screen.findByRole('option', { name: 'Custom…' }))
    const custom = screen.getByLabelText('Custom step (kHz)')
    await user.clear(custom)
    await user.type(custom, '10')
    expect(screen.getByText('16 channels · 10 kHz spacing')).toBeVisible()
    expect(screen.getByText('145.01 MHz')).toBeInTheDocument()
  })

  it.each([
    ['0', 'Enter a frequency in MHz greater than 0.'],
    ['abc', 'Enter a frequency in MHz greater than 0.'],
  ])('shows an error for frequency %s', async (value, message) => {
    const { user } = renderWithProviders(<RfChannelTool />)
    const freq = screen.getByLabelText('Frequency (MHz)')
    await user.clear(freq)
    await user.type(freq, value)
    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('shows an error for a too large channel count', async () => {
    const { user } = renderWithProviders(<RfChannelTool />)
    const count = screen.getByLabelText('Channels')
    await user.clear(count)
    await user.type(count, '1001')
    expect(
      screen.getByText('Number of channels must be between 1 and 1000.'),
    ).toBeInTheDocument()
  })

  it('copies one channel', async () => {
    const { user } = renderWithProviders(<RfChannelTool />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy channel 2' }))
    expect(writeText).toHaveBeenCalledWith('145.0125')
    expect(await screen.findByText('145.0125 MHz copied')).toBeInTheDocument()
  })

  it('copies all channels, one per line', async () => {
    const { user } = renderWithProviders(<RfChannelTool />)
    const count = screen.getByLabelText('Channels')
    await user.clear(count)
    await user.type(count, '3')
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy all' }))
    expect(writeText).toHaveBeenCalledWith('145\n145.0125\n145.025')
    expect(await screen.findByText('3 frequencies copied')).toBeInTheDocument()
    expect(
      within(screen.getAllByRole('listitem')[0]).getByText('Ch 1'),
    ).toBeInTheDocument()
  })
})
