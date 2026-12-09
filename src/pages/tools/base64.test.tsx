import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Base64Tool } from '@/pages/tools/base64'
import { renderWithProviders } from '@/test/render'

describe('Base64Tool', () => {
  it('renders the heading', () => {
    renderWithProviders(<Base64Tool />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Base64' }),
    ).toBeInTheDocument()
  })

  it('encodes text to Base64 live', async () => {
    const { user } = renderWithProviders(<Base64Tool />)
    await user.type(screen.getByLabelText('Text'), 'Hello')
    expect(screen.getByLabelText('Base64')).toHaveValue('SGVsbG8=')
  })

  it('decodes Base64 to text', async () => {
    const { user } = renderWithProviders(<Base64Tool />)
    await user.type(screen.getByLabelText('Base64'), 'SGVsbG8=')
    expect(screen.getByLabelText('Text')).toHaveValue('Hello')
  })

  it('handles UTF-8 text', async () => {
    const { user } = renderWithProviders(<Base64Tool />)
    await user.type(screen.getByLabelText('Text'), 'é')
    // U+00E9 is C3 A9 in UTF-8 -> "w6k=".
    expect(screen.getByLabelText('Base64')).toHaveValue('w6k=')
  })

  it('shows an error for invalid Base64 and clears it on valid input', async () => {
    const { user } = renderWithProviders(<Base64Tool />)
    const field = screen.getByLabelText('Base64')
    await user.type(field, '!!!')
    expect(screen.getByText(/Invalid Base64/)).toBeInTheDocument()
    expect(field).toHaveAttribute('aria-invalid', 'true')

    await user.clear(field)
    expect(screen.queryByText(/Invalid Base64/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Text')).toHaveValue('')
  })

  it('re-encodes the text when the variant changes', async () => {
    const { user } = renderWithProviders(<Base64Tool />)
    // 0x3F 0x3F 0x3E -> "Pz8+" (standard) and "Pz8-" (URL-safe).
    await user.type(screen.getByLabelText('Text'), '??>')
    expect(screen.getByLabelText('Base64')).toHaveValue('Pz8+')

    await user.click(screen.getByLabelText('Variant'))
    await user.click(screen.getByRole('option', { name: /base64url/ }))
    expect(screen.getByLabelText('Base64')).toHaveValue('Pz8-')
  })

  it('copies text and Base64 values', async () => {
    const { user } = renderWithProviders(<Base64Tool />)
    // user-event replaces navigator.clipboard, so spy after render.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    const copyButtons = screen.getAllByRole('button', { name: 'Copy' })
    expect(copyButtons[0]).toBeDisabled()
    expect(copyButtons[1]).toBeDisabled()

    await user.type(screen.getByLabelText('Text'), 'Hello')
    await user.click(copyButtons[0] as HTMLElement)
    expect(writeText).toHaveBeenLastCalledWith('Hello')
    await user.click(copyButtons[1] as HTMLElement)
    expect(writeText).toHaveBeenLastCalledWith('SGVsbG8=')
  })
})
