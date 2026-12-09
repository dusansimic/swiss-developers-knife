import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LicensesTool } from '@/pages/tools/licenses'
import { renderWithProviders } from '@/test/render'

describe('LicensesTool', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders heading and the first license with a placeholder name', () => {
    renderWithProviders(<LicensesTool />)
    expect(
      screen.getByRole('heading', { name: 'Licenses', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('License')).toHaveTextContent('BSD 2-Clause')
    expect(screen.getByText(/Copyright \(c\) \d{4} <name>/)).toBeInTheDocument()
  })

  it('fills the copyright holder', async () => {
    const { user, container } = renderWithProviders(<LicensesTool />)
    await user.type(screen.getByLabelText('Copyright holder'), 'Jane Doe')
    const pre = container.querySelector('pre')
    expect(pre).toHaveTextContent(/Copyright \(c\) \d{4} Jane Doe/)
    expect(pre).not.toHaveTextContent('<name>')
  })

  it('switches to the GPL 2.0 text', async () => {
    const { user } = renderWithProviders(<LicensesTool />)
    await user.click(screen.getByLabelText('License'))
    await user.click(await screen.findByRole('option', { name: 'GPL 2.0' }))
    expect(screen.getByLabelText('License')).toHaveTextContent('GPL 2.0')
    expect(screen.getByText(/GNU GENERAL PUBLIC LICENSE/)).toBeInTheDocument()
  })

  it('switches to BSD 3-Clause (has a third clause)', async () => {
    const { user } = renderWithProviders(<LicensesTool />)
    await user.click(screen.getByLabelText('License'))
    await user.click(
      await screen.findByRole('option', { name: 'BSD 3-Clause' }),
    )
    expect(screen.getByText(/Neither the name of/)).toBeInTheDocument()
  })

  it('copies the full license text', async () => {
    const { user } = renderWithProviders(<LicensesTool />)
    await user.type(screen.getByLabelText('Copyright holder'), 'Jane Doe')
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(writeText).toHaveBeenCalledOnce()
    const copied = String(writeText.mock.calls[0]?.[0])
    expect(copied).toContain('Jane Doe')
    expect(copied).toContain('Redistribution and use in source and binary')
    expect(
      await screen.findByText('BSD 2-Clause copied to clipboard'),
    ).toBeInTheDocument()
  })
})
