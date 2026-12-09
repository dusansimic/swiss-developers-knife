import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BaseConverterTool } from '@/pages/tools/base-converter'
import { renderWithProviders } from '@/test/render'

describe('BaseConverterTool', () => {
  it('renders the heading and four empty fields', () => {
    renderWithProviders(<BaseConverterTool />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Base Converter' }),
    ).toBeInTheDocument()
    for (const name of ['Binary', 'Octal', 'Decimal', 'Hexadecimal']) {
      expect(screen.getByLabelText(name)).toHaveValue('')
    }
  })

  it('converts decimal 255 to the other bases (32-bit)', async () => {
    const { user } = renderWithProviders(<BaseConverterTool />)
    await user.type(screen.getByLabelText('Decimal'), '255')
    expect(screen.getByLabelText('Hexadecimal')).toHaveValue('FF')
    expect(screen.getByLabelText('Octal')).toHaveValue('377')
    expect(screen.getByLabelText('Binary')).toHaveValue(
      '00000000000000000000000011111111',
    )
  })

  it('converts hex to decimal and shows signed/unsigned views', async () => {
    const { user } = renderWithProviders(<BaseConverterTool />)
    await user.click(screen.getByLabelText('Bit width'))
    await user.click(screen.getByRole('option', { name: '8-bit' }))
    await user.type(screen.getByLabelText('Hexadecimal'), 'FF')
    expect(screen.getByLabelText('Decimal')).toHaveValue('-1')
    expect(screen.getByLabelText('Binary')).toHaveValue('11111111')
    expect(
      screen.getByText('As unsigned integer').nextSibling,
    ).toHaveTextContent('255')
    expect(screen.getByText(/As signed integer/).nextSibling).toHaveTextContent(
      '-1',
    )
  })

  it('shows an error for invalid digits', async () => {
    const { user } = renderWithProviders(<BaseConverterTool />)
    const bin = screen.getByLabelText('Binary')
    await user.type(bin, '12')
    expect(screen.getByText('Invalid bin digits.')).toBeInTheDocument()
    expect(bin).toHaveAttribute('aria-invalid', 'true')
  })

  it('rejects values that do not fit the width', async () => {
    const { user } = renderWithProviders(<BaseConverterTool />)
    await user.click(screen.getByLabelText('Bit width'))
    await user.click(screen.getByRole('option', { name: '8-bit' }))
    await user.type(screen.getByLabelText('Decimal'), '300')
    expect(
      screen.getByText('Value does not fit in 8 bits.'),
    ).toBeInTheDocument()
  })

  it('truncates the stored pattern when the width shrinks', async () => {
    const { user } = renderWithProviders(<BaseConverterTool />)
    await user.type(screen.getByLabelText('Hexadecimal'), '1FF')
    await user.click(screen.getByLabelText('Bit width'))
    await user.click(screen.getByRole('option', { name: '8-bit' }))
    expect(screen.getByLabelText('Hexadecimal')).toHaveValue('FF')
    expect(screen.getByLabelText('Decimal')).toHaveValue('-1')
  })

  it('clears every field when the edited field is emptied', async () => {
    const { user } = renderWithProviders(<BaseConverterTool />)
    const dec = screen.getByLabelText('Decimal')
    await user.type(dec, '10')
    await user.clear(dec)
    expect(screen.getByLabelText('Hexadecimal')).toHaveValue('')
    expect(screen.queryByText('As unsigned integer')).not.toBeInTheDocument()
  })

  it('copies a field value', async () => {
    const { user } = renderWithProviders(<BaseConverterTool />)
    // user-event replaces navigator.clipboard, so spy after render.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.type(screen.getByLabelText('Decimal'), '255')
    // Copy buttons follow the field order: bin, oct, dec, hex.
    const copyButtons = screen.getAllByRole('button', { name: 'Copy' })
    await user.click(copyButtons[3] as HTMLElement)
    expect(writeText).toHaveBeenLastCalledWith('FF')
    await user.click(copyButtons[1] as HTMLElement)
    expect(writeText).toHaveBeenLastCalledWith('377')
  })
})
