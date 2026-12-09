import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { HashingTool } from '@/pages/tools/hashing'
import { renderWithProviders } from '@/test/render'

// Reference vectors for "abc" (FIPS 180-4, FIPS 202, RFC 1321, RFC 3174).
const ABC = {
  md5: '900150983cd24fb0d6963f7d28e17f72',
  sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
  sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  sha3256: '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532',
}
// Empty string vectors.
const EMPTY_SHA256 =
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const EMPTY_MD5 = 'd41d8cd98f00b204e9800998ecf8427e'

describe('HashingTool', () => {
  it('renders the heading and the empty-input digests', async () => {
    renderWithProviders(<HashingTool />)
    expect(
      screen.getByRole('heading', { name: 'Hashing', level: 1 }),
    ).toBeInTheDocument()
    expect(await screen.findByText(EMPTY_SHA256)).toBeInTheDocument()
    expect(screen.getByText(EMPTY_MD5)).toBeInTheDocument()
  })

  it('hashes typed text with known vectors', async () => {
    const { user } = renderWithProviders(<HashingTool />)
    await user.type(screen.getByRole('textbox', { name: 'Text' }), 'abc')
    expect(await screen.findByText(ABC.sha256)).toBeInTheDocument()
    expect(screen.getByText(ABC.md5)).toBeInTheDocument()
    expect(screen.getByText(ABC.sha1)).toBeInTheDocument()
    expect(screen.getByText(ABC.sha3256)).toBeInTheDocument()
  })

  it('switches the output to uppercase hex and Base64', async () => {
    const { user } = renderWithProviders(<HashingTool />)
    await user.type(screen.getByRole('textbox', { name: 'Text' }), 'abc')
    await screen.findByText(ABC.md5)

    await user.click(screen.getByLabelText('Output format'))
    await user.click(
      await screen.findByRole('option', { name: 'Hex (uppercase)' }),
    )
    expect(screen.getByText(ABC.md5.toUpperCase())).toBeInTheDocument()

    await user.click(screen.getByLabelText('Output format'))
    await user.click(await screen.findByRole('option', { name: 'Base64' }))
    // MD5("abc") = 900150983cd24fb0d6963f7d28e17f72 -> base64 kAFQmDzST7DWlj99KOF/cg==
    expect(screen.getByText('kAFQmDzST7DWlj99KOF/cg==')).toBeInTheDocument()
  })

  it('copies a digest', async () => {
    const { user } = renderWithProviders(<HashingTool />)
    await user.type(screen.getByRole('textbox', { name: 'Text' }), 'abc')
    await screen.findByText(ABC.sha256)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy SHA-256' }))
    expect(writeText).toHaveBeenCalledWith(ABC.sha256)
    expect(
      await screen.findByText('SHA-256 copied to clipboard'),
    ).toBeInTheDocument()
  })

  it('hashes a chosen file in the File tab', async () => {
    const { user, container } = renderWithProviders(<HashingTool />)
    await user.click(screen.getByRole('tab', { name: 'File' }))
    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) throw new Error('file input missing')
    await user.upload(input, new File(['abc'], 'abc.txt'))
    expect(await screen.findByText('abc.txt · 3 B')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByText(ABC.sha256)).toBeInTheDocument(),
    )
    expect(screen.getByText(ABC.md5)).toBeInTheDocument()
  })
})
