import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveFile } from '@/lib/file-io'
import { VcardTool } from '@/pages/tools/vcard'
import { renderWithProviders } from '@/test/render'

vi.mock('@/lib/file-io', () => ({
  saveFile: vi.fn(() => Promise.resolve(true)),
}))

describe('VcardTool', () => {
  beforeEach(() => {
    vi.mocked(saveFile).mockClear()
    vi.mocked(saveFile).mockResolvedValue(true)
  })

  it('renders heading with a disabled download and no QR code', () => {
    const { container } = renderWithProviders(<VcardTool />)
    expect(
      screen.getByRole('heading', { name: 'vCard Generator', level: 1 }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Download vCard/ }),
    ).toBeDisabled()
    expect(
      screen.getByText('Enter a name to generate a QR code'),
    ).toBeInTheDocument()
    expect(container.querySelector('svg[role="img"], svg path')).not.toBeNull()
    expect(screen.queryByText('Scan to add contact')).not.toBeInTheDocument()
  })

  it('shows a QR code once a name is entered', async () => {
    const { user } = renderWithProviders(<VcardTool />)
    await user.type(screen.getByLabelText('Name'), 'Jane Doe')
    expect(screen.getByText('Scan to add contact')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Download vCard/ })).toBeEnabled()
    expect(
      screen.queryByText('Enter a name to generate a QR code'),
    ).not.toBeInTheDocument()
  })

  it('does not enable download for a whitespace-only name', async () => {
    const { user } = renderWithProviders(<VcardTool />)
    await user.type(screen.getByLabelText('Name'), '   ')
    expect(
      screen.getByRole('button', { name: /Download vCard/ }),
    ).toBeDisabled()
  })

  it('saves a vCard 3.0 file with all fields', async () => {
    const { user } = renderWithProviders(<VcardTool />)
    await user.type(screen.getByLabelText('Name'), 'Jane Doe')
    await user.type(screen.getByLabelText('Phone (optional)'), '+1 555 123')
    await user.type(
      screen.getByLabelText('Email (optional)'),
      'jane@example.com',
    )
    await user.click(screen.getByRole('button', { name: /Download vCard/ }))
    expect(saveFile).toHaveBeenCalledWith(
      [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:Doe;Jane;;;',
        'FN:Jane Doe',
        'TEL;TYPE=CELL:+1 555 123',
        'EMAIL;TYPE=INTERNET:jane@example.com',
        'END:VCARD',
        '',
      ].join('\r\n'),
      'Jane_Doe.vcf',
      'text/vcard',
    )
    expect(await screen.findByText('vCard downloaded')).toBeInTheDocument()
  })

  it('omits optional fields when empty', async () => {
    const { user } = renderWithProviders(<VcardTool />)
    await user.type(screen.getByLabelText('Name'), 'Madonna')
    await user.click(screen.getByRole('button', { name: /Download vCard/ }))
    const [data] = vi.mocked(saveFile).mock.calls[0] ?? []
    expect(String(data)).not.toContain('TEL')
    expect(String(data)).not.toContain('EMAIL')
    expect(String(data)).toContain('N:;Madonna;;;')
  })

  it('shows no toast when the save is cancelled', async () => {
    vi.mocked(saveFile).mockResolvedValue(false)
    const { user } = renderWithProviders(<VcardTool />)
    await user.type(screen.getByLabelText('Name'), 'Jane Doe')
    await user.click(screen.getByRole('button', { name: /Download vCard/ }))
    expect(saveFile).toHaveBeenCalledOnce()
    expect(screen.queryByText('vCard downloaded')).not.toBeInTheDocument()
  })
})
