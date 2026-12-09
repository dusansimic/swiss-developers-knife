import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ScheduleTool } from '@/pages/tools/schedule'
import { renderWithProviders } from '@/test/render'

const cron = () => screen.getByLabelText(/^Cron/) as HTMLInputElement
const systemd = () =>
  screen.getByLabelText('systemd OnCalendar') as HTMLInputElement

function type(el: HTMLElement, value: string) {
  fireEvent.change(el, { target: { value } })
}

describe('ScheduleTool', () => {
  it('renders heading and the initial weekday schedule in both syntaxes', () => {
    renderWithProviders(<ScheduleTool />)
    expect(
      screen.getByRole('heading', { name: 'Schedule Converter', level: 1 }),
    ).toBeInTheDocument()
    expect(cron()).toHaveValue('0 9 * * 1-5')
    expect(systemd()).toHaveValue('Mon..Fri *-*-* 09:00:00')
    expect(screen.getByLabelText('Hour')).toHaveTextContent('09')
    expect(screen.getByLabelText('Minute')).toHaveTextContent('00')
    expect(screen.getByText('Runs on the selected weekdays.')).toBeVisible()
  })

  it('converts cron to systemd', () => {
    renderWithProviders(<ScheduleTool />)
    type(cron(), '30 14 * * *')
    expect(systemd()).toHaveValue('*-*-* 14:30:00')
    expect(screen.getByLabelText('Hour')).toHaveTextContent('14')
    expect(screen.getByLabelText('Minute')).toHaveTextContent('30')
  })

  it('converts systemd to cron', () => {
    renderWithProviders(<ScheduleTool />)
    type(systemd(), 'Mon,Wed *-*-* 03:15:00')
    expect(cron()).toHaveValue('15 3 * * 1,3')
  })

  it('accepts the cron @daily macro', () => {
    renderWithProviders(<ScheduleTool />)
    type(cron(), '@daily')
    expect(systemd()).toHaveValue('*-*-* 00:00:00')
  })

  it('shows an error for a cron expression with the wrong field count', () => {
    renderWithProviders(<ScheduleTool />)
    type(cron(), '* * *')
    expect(
      screen.getByText('Cron needs 5 fields: minute hour day month weekday.'),
    ).toBeInTheDocument()
    expect(cron()).toHaveAttribute('aria-invalid', 'true')
    // The other field keeps its last valid value.
    expect(systemd()).toHaveValue('Mon..Fri *-*-* 09:00:00')
  })

  it('shows an error for an out-of-range cron value', () => {
    renderWithProviders(<ScheduleTool />)
    type(cron(), '99 9 * * *')
    expect(screen.getByText(/out of range/)).toBeInTheDocument()
  })

  it('shows an error for an invalid systemd expression and clears it on fix', () => {
    renderWithProviders(<ScheduleTool />)
    type(systemd(), '')
    expect(screen.getByText('Empty expression.')).toBeInTheDocument()
    type(systemd(), '*-*-* 10:00:00')
    expect(screen.queryByText('Empty expression.')).not.toBeInTheDocument()
    expect(cron()).toHaveValue('0 10 * * *')
  })

  it('toggles weekday buttons', async () => {
    const { user } = renderWithProviders(<ScheduleTool />)
    await user.click(screen.getByRole('button', { name: 'Sat' }))
    expect(cron()).toHaveValue('0 9 * * 1,2,3,4,5,6')
    await user.click(screen.getByRole('button', { name: 'Mon' }))
    expect(cron()).toHaveValue('0 9 * * 2,3,4,5,6')
  })

  it('resets the weekday field', async () => {
    const { user } = renderWithProviders(<ScheduleTool />)
    const resets = screen.getAllByRole('button', { name: 'Reset' })
    // Day of month reset is disabled (wildcard), weekday reset is enabled.
    expect(resets[0]).toBeDisabled()
    await user.click(resets[1])
    expect(cron()).toHaveValue('0 9 * * *')
    expect(screen.getByText('Every day of the week (*).')).toBeVisible()
  })

  it('changes hour and minute with the selects', async () => {
    const { user } = renderWithProviders(<ScheduleTool />)
    await user.click(screen.getByLabelText('Hour'))
    await user.click(await screen.findByRole('option', { name: '17' }))
    await user.click(screen.getByLabelText('Minute'))
    await user.click(await screen.findByRole('option', { name: '45' }))
    expect(cron()).toHaveValue('45 17 * * 1-5')
    expect(systemd()).toHaveValue('Mon..Fri *-*-* 17:45:00')
  })

  it('maps Any hour to a wildcard', async () => {
    const { user } = renderWithProviders(<ScheduleTool />)
    await user.click(screen.getByLabelText('Hour'))
    await user.click(await screen.findByRole('option', { name: 'Any hour' }))
    expect(cron()).toHaveValue('0 * * * 1-5')
  })

  it('picks days of the month and shows the dom/dow conflict warning', async () => {
    const { user } = renderWithProviders(<ScheduleTool />)
    await user.click(screen.getByRole('button', { name: /March 15th, 2021/ }))
    expect(cron()).toHaveValue('0 9 15 * 1-5')
    expect(
      screen.getByText(/Both day-of-month and weekday are set/),
    ).toBeVisible()
    expect(screen.getByText('Runs on the selected days.')).toBeVisible()
  })
})
