import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RandomBytesTool } from '@/pages/tools/random-bytes'
import { renderWithProviders } from '@/test/render'

/** Make getRandomValues fill the buffer with 0, 1, 2, … */
function mockSequentialBytes() {
  return vi
    .spyOn(crypto, 'getRandomValues')
    .mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
      if (array) {
        const bytes = new Uint8Array(
          array.buffer,
          array.byteOffset,
          array.byteLength,
        )
        for (let i = 0; i < bytes.length; i++) bytes[i] = i
      }
      return array
    })
}

function output(): string {
  return (screen.getByLabelText('Output') as HTMLTextAreaElement).value
}

describe('RandomBytesTool', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the heading and 32 random bytes as hex by default', () => {
    renderWithProviders(<RandomBytesTool />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Random Bytes' }),
    ).toBeInTheDocument()
    expect(output()).toMatch(/^[0-9a-f]{64}$/)
    expect(screen.getByText('$ openssl rand -hex 32')).toBeInTheDocument()
  })

  it('regenerates on click', async () => {
    const { user } = renderWithProviders(<RandomBytesTool />)
    const before = output()
    await user.click(screen.getByRole('button', { name: /Regenerate/ }))
    expect(output()).toMatch(/^[0-9a-f]{64}$/)
    expect(output()).not.toBe(before)
  })

  it('encodes the bytes as hex and base64 deterministically', async () => {
    mockSequentialBytes()
    const { user } = renderWithProviders(<RandomBytesTool />)
    fireEvent.change(screen.getByLabelText('Bytes'), { target: { value: '3' } })
    expect(output()).toBe('000102')
    expect(screen.getByText('$ openssl rand -hex 3')).toBeInTheDocument()

    await user.click(screen.getByLabelText('Format'))
    await user.click(screen.getByRole('option', { name: 'Base64' }))
    // 00 01 02 -> 000000 000000 000100 000010 -> "AAEC".
    expect(output()).toBe('AAEC')
    expect(screen.getByText('$ openssl rand -base64 3')).toBeInTheDocument()
  })

  it('uses the selected Base64 variant and drops the openssl hint', async () => {
    const spy = mockSequentialBytes()
    spy.mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
      if (array) {
        // 0x3F 0x3F 0x3E -> "Pz8+" standard, "Pz8-" URL-safe.
        new Uint8Array(array.buffer, array.byteOffset, array.byteLength).set(
          [0x3f, 0x3f, 0x3e].slice(0, array.byteLength),
        )
      }
      return array
    })
    const { user } = renderWithProviders(<RandomBytesTool />)
    fireEvent.change(screen.getByLabelText('Bytes'), { target: { value: '3' } })
    await user.click(screen.getByLabelText('Format'))
    await user.click(screen.getByRole('option', { name: 'Base64' }))
    expect(output()).toBe('Pz8+')

    await user.click(screen.getByLabelText('Base64 variant'))
    await user.click(screen.getByRole('option', { name: /base64url/ }))
    expect(output()).toBe('Pz8-')
    expect(
      screen.queryByText(/openssl/, { selector: 'p' }),
    ).not.toBeInTheDocument()
  })

  it('encodes as Base62', async () => {
    const { user } = renderWithProviders(<RandomBytesTool />)
    await user.click(screen.getByLabelText('Format'))
    await user.click(screen.getByRole('option', { name: 'Base62' }))
    expect(output()).toMatch(/^[0-9A-Za-z]+$/)
    expect(screen.queryByText(/\$ openssl/)).not.toBeInTheDocument()
  })

  it.each(['0', '4097', '-1'])('rejects %s bytes', (value) => {
    renderWithProviders(<RandomBytesTool />)
    const input = screen.getByLabelText('Bytes')
    fireEvent.change(input, { target: { value } })
    expect(
      screen.getByText('Enter a whole number of bytes between 1 and 4096.'),
    ).toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: /Regenerate/ })).toBeDisabled()
  })

  it('copies the output', async () => {
    mockSequentialBytes()
    const { user } = renderWithProviders(<RandomBytesTool />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    fireEvent.change(screen.getByLabelText('Bytes'), { target: { value: '3' } })
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(writeText).toHaveBeenCalledWith('000102')
  })
})
