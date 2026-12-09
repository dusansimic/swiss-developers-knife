import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormatConverterTool } from '@/pages/tools/format-converter'
import { renderWithProviders } from '@/test/render'

function setInput(value: string) {
  // fireEvent avoids user-event treating braces as key descriptors.
  fireEvent.change(screen.getByLabelText('Input'), { target: { value } })
}

describe('FormatConverterTool', () => {
  it('renders heading and converts the default JSON to YAML', () => {
    renderWithProviders(<FormatConverterTool />)
    expect(
      screen.getByRole('heading', { name: 'Format Converter', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Output')).toHaveValue(
      'name: example\ncount: 3\n',
    )
  })

  it('converts custom JSON to YAML live', () => {
    renderWithProviders(<FormatConverterTool />)
    setInput('{"a": [1, 2], "b": {"c": true}}')
    expect(screen.getByLabelText('Output')).toHaveValue(
      'a:\n  - 1\n  - 2\nb:\n  c: true\n',
    )
  })

  it('shows an error for invalid JSON and clears output', () => {
    renderWithProviders(<FormatConverterTool />)
    setInput('{"a": ')
    expect(screen.getByLabelText('Output')).toHaveValue('')
    expect(screen.getByLabelText('Input')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.getByText(/Unexpected end of JSON input/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Copy/ })).toBeDisabled()
  })

  it('returns empty output for empty input without error', () => {
    renderWithProviders(<FormatConverterTool />)
    setInput('')
    expect(screen.getByLabelText('Output')).toHaveValue('')
    expect(screen.getByLabelText('Input')).toHaveAttribute(
      'aria-invalid',
      'false',
    )
  })

  it('changes the target format to TOML', async () => {
    const { user } = renderWithProviders(<FormatConverterTool />)
    await user.click(screen.getByLabelText('To'))
    await user.click(await screen.findByRole('option', { name: 'TOML' }))
    expect(screen.getByLabelText('Output')).toHaveValue(
      'name = "example"\ncount = 3\n',
    )
  })

  it('shows a TOML serialisation error for a top-level array', async () => {
    const { user } = renderWithProviders(<FormatConverterTool />)
    await user.click(screen.getByLabelText('To'))
    await user.click(await screen.findByRole('option', { name: 'TOML' }))
    setInput('[1, 2]')
    expect(screen.getByLabelText('Output')).toHaveValue('')
    expect(screen.getByLabelText('Input')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
  })

  it('swaps formats and moves the output into the input', async () => {
    const { user } = renderWithProviders(<FormatConverterTool />)
    await user.click(screen.getByRole('button', { name: 'Swap formats' }))
    expect(screen.getByLabelText('Input')).toHaveValue(
      'name: example\ncount: 3\n',
    )
    // Now YAML -> JSON.
    expect(
      JSON.parse(
        (screen.getByLabelText('Output') as HTMLTextAreaElement).value,
      ),
    ).toEqual({
      name: 'example',
      count: 3,
    })
  })

  it('copies the output', async () => {
    const { user } = renderWithProviders(<FormatConverterTool />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: /Copy/ }))
    expect(writeText).toHaveBeenCalledWith('name: example\ncount: 3\n')
    expect(
      await screen.findByText('Output copied to clipboard'),
    ).toBeInTheDocument()
  })
})
