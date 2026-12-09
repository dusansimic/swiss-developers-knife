import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ResultField } from '@/components/result-field'
import { renderWithProviders } from '@/test/render'

describe('ResultField', () => {
  it('shows label and value', () => {
    renderWithProviders(<ResultField label="Network" value="10.0.0.0" />)
    expect(screen.getByText('Network')).toBeInTheDocument()
    expect(screen.getByText('10.0.0.0')).toBeInTheDocument()
  })

  it('copies the value and shows a toast', async () => {
    const { user } = renderWithProviders(
      <ResultField label="Network" value="10.0.0.0" />,
    )
    // user-event installs its own clipboard stub, so spy after render.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy Network' }))
    expect(writeText).toHaveBeenCalledWith('10.0.0.0')
    await waitFor(() =>
      expect(
        screen.getByText('Network copied to clipboard'),
      ).toBeInTheDocument(),
    )
  })

  it('shows a dash and disables copy for an empty value', () => {
    renderWithProviders(<ResultField label="Network" value="" />)
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy Network' })).toBeDisabled()
  })

  it('disables copy when the value is a dash', () => {
    renderWithProviders(<ResultField label="Network" value="—" />)
    expect(screen.getByRole('button', { name: 'Copy Network' })).toBeDisabled()
  })
})
