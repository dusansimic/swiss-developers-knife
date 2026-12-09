import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ElectricityCostTool } from '@/pages/tools/electricity-cost'
import { renderWithProviders } from '@/test/render'

function row(period: string): HTMLElement {
  const cell = screen.getByRole('cell', { name: period })
  const tr = cell.closest('tr')
  if (!tr) throw new Error('row missing')
  return tr
}

describe('ElectricityCostTool', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders heading and defaults (green, single, 11.90 RSD/kWh)', () => {
    renderWithProviders(<ElectricityCostTool />)
    expect(
      screen.getByRole('heading', { name: 'Electricity Cost', level: 1 }),
    ).toBeInTheDocument()
    // (8.4119 + 0.801 + 0.015) * 1.075 * 1.2 = 11.904 -> 11.90
    expect(screen.getByLabelText('Price per kWh (RSD)')).toHaveValue(11.9)
    expect(screen.getByLabelText('Zone')).toHaveTextContent('Green')
    expect(screen.getByLabelText('Tariff')).toHaveTextContent('Single')
  })

  it('computes energy for 100 W x 24 h', () => {
    renderWithProviders(<ElectricityCostTool />)
    // 0.1 kW * 24 h = 2.4 kWh/day -> 16.80 / 73.00 / 876.00 kWh.
    expect(within(row('Week')).getByText('16,80')).toBeInTheDocument()
    expect(within(row('Month')).getByText('73,00')).toBeInTheDocument()
    expect(within(row('Year')).getByText('876,00')).toBeInTheDocument()
    // Cost at 11.90 RSD/kWh: 199.92 / 868.70 / 10424.40.
    expect(within(row('Week')).getByText('199,92')).toBeInTheDocument()
    expect(within(row('Month')).getByText('868,70')).toBeInTheDocument()
    expect(within(row('Year')).getByText('10.424,40')).toBeInTheDocument()
  })

  it('switches the power unit to kW', async () => {
    const { user } = renderWithProviders(<ElectricityCostTool />)
    await user.click(screen.getByLabelText('Unit'))
    await user.click(await screen.findByRole('option', { name: 'kW' }))
    // 100 kW x 24 h x 7 = 16800 kWh per week.
    expect(within(row('Week')).getByText('16.800,00')).toBeInTheDocument()
  })

  it('updates price when zone and tariff change', async () => {
    const { user } = renderWithProviders(<ElectricityCostTool />)
    await user.click(screen.getByLabelText('Zone'))
    await user.click(await screen.findByRole('option', { name: /Red/ }))
    // (25.2356 + 0.816) * 1.29 = 33.6066 -> 33.61
    expect(screen.getByLabelText('Price per kWh (RSD)')).toHaveValue(33.61)

    await user.click(screen.getByLabelText('Tariff'))
    await user.click(
      await screen.findByRole('option', { name: 'Dual – night (NT)' }),
    )
    // (7.2102 + 0.816) * 1.29 = 10.3535 -> 10.35
    expect(screen.getByLabelText('Price per kWh (RSD)')).toHaveValue(10.35)
  })

  it('uses a custom price and resets it', async () => {
    const { user } = renderWithProviders(<ElectricityCostTool />)
    const reset = screen.getByRole('button', { name: 'Reset price' })
    expect(reset).toBeDisabled()
    const price = screen.getByLabelText('Price per kWh (RSD)')
    await user.clear(price)
    await user.type(price, '10')
    expect(reset).toBeEnabled()
    // 16.8 kWh * 10 = 168.00
    expect(within(row('Week')).getByText('168,00')).toBeInTheDocument()
    await user.click(reset)
    expect(price).toHaveValue(11.9)
    expect(reset).toBeDisabled()
  })

  it('persists the selection in localStorage', async () => {
    const { user } = renderWithProviders(<ElectricityCostTool />)
    await user.click(screen.getByLabelText('Zone'))
    await user.click(await screen.findByRole('option', { name: /Blue/ }))
    expect(
      JSON.parse(localStorage.getItem('sdk:electricity-cost') ?? '{}'),
    ).toEqual({ zone: 'blue', tariff: 'single', price: null })
  })

  it('restores a stored selection', () => {
    localStorage.setItem(
      'sdk:electricity-cost',
      JSON.stringify({ zone: 'red', tariff: 'day', price: '5' }),
    )
    renderWithProviders(<ElectricityCostTool />)
    expect(screen.getByLabelText('Zone')).toHaveTextContent('Red')
    expect(screen.getByLabelText('Tariff')).toHaveTextContent('Dual – day (VT)')
    expect(screen.getByLabelText('Price per kWh (RSD)')).toHaveValue(5)
  })

  it('ignores corrupted stored data', () => {
    localStorage.setItem('sdk:electricity-cost', '{not json')
    renderWithProviders(<ElectricityCostTool />)
    expect(screen.getByLabelText('Zone')).toHaveTextContent('Green')
  })

  it('validates inputs', () => {
    renderWithProviders(<ElectricityCostTool />)
    fireEvent.change(screen.getByLabelText('Power'), {
      target: { value: '-5' },
    })
    expect(screen.getByText('Power must be 0 or more.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Hours per day'), {
      target: { value: '25' },
    })
    expect(
      screen.getByText('Hours per day must be between 0 and 24.'),
    ).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Price per kWh (RSD)'), {
      target: { value: '' },
    })
    expect(screen.getByText('Price must be 0 or more.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows the tariff note with source links and dates', () => {
    renderWithProviders(<ElectricityCostTool />)
    expect(screen.getByText(/01\.10\.2025/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'eps.rs' })).toHaveAttribute(
      'href',
      'https://www.eps.rs/lat/Stranice/Garantovano/Domacinstvo/cene.aspx',
    )
    expect(screen.getByText(/excise \(7.5 %\)/)).toBeInTheDocument()
  })
})
