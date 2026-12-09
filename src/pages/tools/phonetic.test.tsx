import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PhoneticTool } from '@/pages/tools/phonetic'
import { renderWithProviders } from '@/test/render'

describe('PhoneticTool', () => {
  it('renders the heading, tabs and NATO alphabet', () => {
    renderWithProviders(<PhoneticTool />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Phonetic Alphabet' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'NATO' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('tab', { name: 'Serbian' })).toBeInTheDocument()
    expect(screen.getByText('Alfa')).toBeInTheDocument()
  })

  it('spells NATO text letter by letter', async () => {
    const { user } = renderWithProviders(<PhoneticTool />)
    await user.type(screen.getByLabelText('Text'), 'ab')
    const output = screen.getByLabelText('Phonetic spelling')
    expect(output).toHaveValue('Alfa Bravo')
  })

  it('sanitizes NATO input to letters and digits', async () => {
    const { user } = renderWithProviders(<PhoneticTool />)
    const input = screen.getByLabelText('Text')
    await user.type(input, 'a-!b')
    expect(input).toHaveValue('ab')
  })

  it('copies the phonetic spelling', async () => {
    const { user } = renderWithProviders(<PhoneticTool />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    const copy = screen.getByRole('button', { name: 'Copy' })
    expect(copy).toBeDisabled()
    await user.type(screen.getByLabelText('Text'), 'ab')
    await user.click(copy)
    const output = (
      screen.getByLabelText('Phonetic spelling') as HTMLTextAreaElement
    ).value
    expect(writeText).toHaveBeenCalledWith(output)
    expect(output).toContain('Alfa')
  })

  it('switches to the Serbian alphabet', async () => {
    const { user } = renderWithProviders(<PhoneticTool />)
    await user.click(screen.getByRole('tab', { name: 'Serbian' }))
    expect(screen.getByRole('tab', { name: 'Serbian' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    const input = screen.getByLabelText('Text')
    await user.type(input, 'a')
    const output = screen.getByLabelText('Phonetic spelling')
    expect((output as HTMLTextAreaElement).value).not.toBe('')
    expect((output as HTMLTextAreaElement).value).not.toContain('Alfa')
  })
})
