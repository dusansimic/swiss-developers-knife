import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FloatConverterTool } from '@/pages/tools/float-converter'
import { renderWithProviders } from '@/test/render'

describe('FloatConverterTool', () => {
  it('renders the heading and no bit layout initially', () => {
    renderWithProviders(<FloatConverterTool />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Float Converter' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Bit layout')).not.toBeInTheDocument()
  })

  it('converts 1 to float32 bits', async () => {
    const { user } = renderWithProviders(<FloatConverterTool />)
    await user.type(screen.getByLabelText('Decimal value'), '1')
    expect(screen.getByLabelText('Hexadecimal')).toHaveValue('3F800000')
    expect(screen.getByLabelText('Binary')).toHaveValue(
      '00111111100000000000000000000000',
    )
    expect(screen.getByText('Bit layout')).toBeInTheDocument()
    expect(screen.getByText('Normal')).toBeInTheDocument()
    // 1.0 = 2^0, exponent field 127.
    expect(screen.getByText('127')).toBeInTheDocument()
    expect(screen.getByText('0x0')).toBeInTheDocument()
  })

  it('converts hex bits back to a decimal value', async () => {
    const { user } = renderWithProviders(<FloatConverterTool />)
    // 0xC0000000 = -2.0 in float32.
    await user.type(screen.getByLabelText('Hexadecimal'), 'C0000000')
    expect(screen.getByLabelText('Decimal value')).toHaveValue('-2')
  })

  it('classifies infinity', async () => {
    const { user } = renderWithProviders(<FloatConverterTool />)
    await user.type(screen.getByLabelText('Decimal value'), 'Infinity')
    expect(screen.getByLabelText('Hexadecimal')).toHaveValue('7F800000')
  })

  it('shows an error for invalid input', async () => {
    const { user } = renderWithProviders(<FloatConverterTool />)
    const dec = screen.getByLabelText('Decimal value')
    await user.type(dec, 'abc')
    expect(dec).toHaveAttribute('aria-invalid', 'true')
    expect(dec.parentElement?.querySelector('.text-destructive')).not.toBeNull()
  })

  it('re-encodes into float64 when the precision changes', async () => {
    const { user } = renderWithProviders(<FloatConverterTool />)
    await user.type(screen.getByLabelText('Decimal value'), '1')
    await user.click(screen.getByLabelText('Precision'))
    await user.click(screen.getByRole('option', { name: /64/ }))
    expect(screen.getByLabelText('Hexadecimal')).toHaveValue('3FF0000000000000')
    expect(screen.getByLabelText('Decimal value')).toHaveValue('1')
  })

  it('copies the hex value', async () => {
    const { user } = renderWithProviders(<FloatConverterTool />)
    // user-event replaces navigator.clipboard, so spy after render.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.type(screen.getByLabelText('Decimal value'), '1')
    // Copy order: dec, hex, bin.
    const copyButtons = screen.getAllByRole('button', { name: 'Copy' })
    await user.click(copyButtons[1] as HTMLElement)
    expect(writeText).toHaveBeenLastCalledWith('3F800000')
  })
})
