import { fireEvent, screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CHECK_COMMAND,
  resetCommands,
  setCommands,
  toggleCommand,
} from '@/lib/charge-limit'
import { ChargeLimitTool } from '@/pages/tools/charge-limit'
import { renderWithProviders } from '@/test/render'

const NAME_ERROR = 'Use only letters, digits, "-" and "_" in the battery name.'
const TABS = ['Set levels', 'Limit on', 'Limit off', 'Restore default']

function change(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

/** The command block of the open tab, without the check command of step 1. */
function commandBlock(): string | null {
  return screen.getByRole('tabpanel').querySelector('pre')?.textContent ?? null
}

async function openTab(user: UserEvent, name: string) {
  await user.click(screen.getByRole('tab', { name }))
}

async function selectStopOnly(user: UserEvent) {
  await user.click(screen.getByLabelText('Levels'))
  await user.click(await screen.findByRole('option', { name: 'Stop only' }))
}

describe('ChargeLimitTool', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the heading and the commands for 75 and 80', () => {
    renderWithProviders(<ChargeLimitTool />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Charge Limit' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Battery')).toHaveValue('BAT0')
    expect(screen.getByLabelText('Start below (%)')).toHaveValue(75)
    expect(screen.getByLabelText('Stop at (%)')).toHaveValue(80)
    expect(commandBlock()).toBe(setCommands('BAT0', { start: 75, stop: 80 }))
    expect(screen.getByText(/The last two lines show/)).toBeInTheDocument()
  })

  it('uses the changed levels', () => {
    renderWithProviders(<ChargeLimitTool />)
    change('Start below (%)', '60')
    change('Stop at (%)', '85')
    expect(commandBlock()).toContain('CHARGE_LIMIT=60,85')
  })

  it('hides the start field for "Stop only"', async () => {
    const { user } = renderWithProviders(<ChargeLimitTool />)
    await selectStopOnly(user)
    expect(screen.queryByLabelText('Start below (%)')).not.toBeInTheDocument()
    expect(commandBlock()).toContain('CHARGE_LIMIT=_,80')
    expect(screen.getByText(/The last line shows/)).toBeInTheDocument()
    expect(screen.queryByText(/The last two lines/)).not.toBeInTheDocument()
  })

  it('shows the commands of each tab', async () => {
    const { user } = renderWithProviders(<ChargeLimitTool />)
    await openTab(user, 'Limit on')
    expect(commandBlock()).toBe(toggleCommand('BAT0', true))
    expect(
      screen.queryByText(/lines? shows? the level/),
    ).not.toBeInTheDocument()
    await openTab(user, 'Limit off')
    expect(commandBlock()).toBe(toggleCommand('BAT0', false))
    await openTab(user, 'Restore default')
    expect(commandBlock()).toBe(resetCommands('BAT0'))
    await openTab(user, 'Set levels')
    expect(commandBlock()).toBe(setCommands('BAT0', { start: 75, stop: 80 }))
  })

  it('shows the name error and no commands on every tab', async () => {
    const { user } = renderWithProviders(<ChargeLimitTool />)
    change('Battery', 'BAT0; rm -rf /')
    const input = screen.getByLabelText('Battery')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(NAME_ERROR)
    for (const tab of TABS) {
      await openTab(user, tab)
      expect(commandBlock()).toBeNull()
    }
    expect(
      screen.queryByRole('button', { name: 'Copy commands' }),
    ).not.toBeInTheDocument()
  })

  it.each([
    ['Stop at (%)', '39', 'Stop level must be between 40 and 100.'],
    ['Stop at (%)', '', 'Stop level must be between 40 and 100.'],
    ['Start below (%)', '76', 'Start level must be between 0 and 75.'],
    ['Start below (%)', '', 'Start level must be between 0 and 75.'],
  ])('rejects %s = "%s" on "Set levels" only', async (label, value, error) => {
    const { user } = renderWithProviders(<ChargeLimitTool />)
    change(label, value)
    const input = screen.getByLabelText(label)
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(error)
    const other = label === 'Stop at (%)' ? 'Start below (%)' : 'Stop at (%)'
    expect(screen.getByLabelText(other)).toHaveAttribute(
      'aria-invalid',
      'false',
    )
    expect(commandBlock()).toBeNull()

    for (const tab of TABS.slice(1)) {
      await openTab(user, tab)
      expect(commandBlock()).not.toBeNull()
    }
  })

  it('copies the check command', async () => {
    const { user } = renderWithProviders(<ChargeLimitTool />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy check command' }))
    expect(writeText).toHaveBeenCalledExactlyOnceWith(CHECK_COMMAND)
    expect(await screen.findByText('Copied to clipboard')).toBeInTheDocument()
  })

  it('copies the open command block', async () => {
    const { user } = renderWithProviders(<ChargeLimitTool />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy commands' }))
    expect(writeText).toHaveBeenLastCalledWith(
      setCommands('BAT0', { start: 75, stop: 80 }),
    )
    await openTab(user, 'Restore default')
    await user.click(screen.getByRole('button', { name: 'Copy commands' }))
    expect(writeText).toHaveBeenLastCalledWith(resetCommands('BAT0'))
  })
})
