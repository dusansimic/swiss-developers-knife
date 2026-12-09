import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { UnitConverterTool } from '@/pages/tools/unit-converter'
import { renderWithProviders } from '@/test/render'

describe('UnitConverterTool', () => {
  it('renders heading, category tabs and the default length value', () => {
    renderWithProviders(<UnitConverterTool />)
    expect(
      screen.getByRole('heading', { name: 'Unit Converter', level: 1 }),
    ).toBeInTheDocument()
    for (const name of [
      'Length',
      'Weight',
      'Temperature',
      'Speed',
      'Area',
      'Volume',
    ]) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument()
    }
    expect(screen.getByLabelText('Millimeter (mm)')).toHaveValue('1')
    expect(screen.getByLabelText('Meter (m)')).toHaveValue('0.001')
  })

  it('converts miles to kilometers and feet', async () => {
    const { user } = renderWithProviders(<UnitConverterTool />)
    const mile = screen.getByLabelText('Mile (mi)')
    await user.clear(mile)
    await user.type(mile, '1')
    expect(screen.getByLabelText('Kilometer (km)')).toHaveValue('1.609344')
    expect(screen.getByLabelText('Foot (ft)')).toHaveValue('5280')
    expect(screen.getByLabelText('Yard (yd)')).toHaveValue('1760')
  })

  it('converts temperatures (100 C = 212 F = 373.15 K)', async () => {
    const { user } = renderWithProviders(<UnitConverterTool />)
    await user.click(screen.getByRole('tab', { name: 'Temperature' }))
    const c = screen.getByLabelText('Celsius (°C)')
    await user.clear(c)
    await user.type(c, '100')
    expect(screen.getByLabelText('Fahrenheit (°F)')).toHaveValue('212')
    expect(screen.getByLabelText('Kelvin (K)')).toHaveValue('373.15')
  })

  it('converts from Fahrenheit (-40 F = -40 C)', async () => {
    const { user } = renderWithProviders(<UnitConverterTool />)
    await user.click(screen.getByRole('tab', { name: 'Temperature' }))
    const f = screen.getByLabelText('Fahrenheit (°F)')
    await user.clear(f)
    await user.type(f, '-40')
    expect(screen.getByLabelText('Celsius (°C)')).toHaveValue('-40')
  })

  it('blanks other fields for invalid input and disables their copy', async () => {
    const { user } = renderWithProviders(<UnitConverterTool />)
    const m = screen.getByLabelText('Meter (m)')
    await user.clear(m)
    await user.type(m, 'abc')
    expect(screen.getByLabelText('Kilometer (km)')).toHaveValue('')
    expect(
      screen.getByRole('button', { name: 'Copy Kilometer (km)' }),
    ).toBeDisabled()
  })

  it('blanks other fields for empty input', async () => {
    const { user } = renderWithProviders(<UnitConverterTool />)
    await user.clear(screen.getByLabelText('Meter (m)'))
    expect(screen.getByLabelText('Foot (ft)')).toHaveValue('')
  })

  it('converts weight: 1 lb = 453.59237 g', async () => {
    const { user } = renderWithProviders(<UnitConverterTool />)
    await user.click(screen.getByRole('tab', { name: 'Weight' }))
    const lb = screen.getByLabelText('Pound (lb)')
    await user.clear(lb)
    await user.type(lb, '1')
    expect(screen.getByLabelText('Gram (g)')).toHaveValue('453.59237')
  })

  it('copies a converted value', async () => {
    const { user } = renderWithProviders(<UnitConverterTool />)
    const m = screen.getByLabelText('Meter (m)')
    await user.clear(m)
    await user.type(m, '1000')
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(
      screen.getByRole('button', { name: 'Copy Kilometer (km)' }),
    )
    expect(writeText).toHaveBeenCalledWith('1')
    expect(
      await screen.findByText('Kilometer (km) copied to clipboard'),
    ).toBeInTheDocument()
  })
})
