import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FileConverter } from '@/components/file-converter'
import { saveFile } from '@/lib/file-io'
import { renderWithProviders } from '@/test/render'

vi.mock('@/lib/file-io', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/file-io')>()
  return { ...actual, saveFile: vi.fn(() => Promise.resolve(true)) }
})

const encodeBytes = (b: Uint8Array) => Array.from(b).join(',')
const decodeBytes = (t: string) => {
  if (!/^[0-9,]*$/.test(t)) throw new Error('bad')
  return Uint8Array.from(t === '' ? [] : t.split(',').map(Number))
}

function setup() {
  const result = renderWithProviders(
    <FileConverter
      label="Dec"
      encodedExt="dec"
      encodeBytes={encodeBytes}
      decodeBytes={decodeBytes}
    />,
  )
  const inputs =
    result.container.querySelectorAll<HTMLInputElement>('input[type="file"]')
  return { ...result, encodeInput: inputs[0], decodeInput: inputs[1] }
}

describe('FileConverter', () => {
  beforeEach(() => {
    vi.mocked(saveFile).mockClear()
    vi.mocked(saveFile).mockResolvedValue(true)
  })

  it('renders both action buttons', () => {
    setup()
    expect(screen.getByRole('heading', { name: 'Files' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Encode a file/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Decode a file/ })).toBeEnabled()
  })

  it('opens the file picker from the buttons', async () => {
    const { user, encodeInput, decodeInput } = setup()
    const encodeClick = vi.spyOn(encodeInput, 'click')
    const decodeClick = vi.spyOn(decodeInput, 'click')
    await user.click(screen.getByRole('button', { name: /Encode a file/ }))
    expect(encodeClick).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: /Decode a file/ }))
    expect(decodeClick).toHaveBeenCalledOnce()
  })

  it('encodes a chosen file and saves it', async () => {
    const { user, encodeInput } = setup()
    const file = new File([Uint8Array.from([1, 2, 3])], 'photo.png')
    await user.upload(encodeInput, file)
    await waitFor(() =>
      expect(saveFile).toHaveBeenCalledWith(
        '1,2,3',
        'photo.png.dec.txt',
        'text/plain',
      ),
    )
    expect(
      await screen.findByText('Encoded photo.png to Dec.'),
    ).toBeInTheDocument()
  })

  it('decodes a chosen file and strips the extensions', async () => {
    const { user, decodeInput } = setup()
    const file = new File(['4,5,6'], 'photo.png.dec.txt')
    await user.upload(decodeInput, file)
    await waitFor(() => expect(saveFile).toHaveBeenCalledOnce())
    const [data, name, mime] = vi.mocked(saveFile).mock.calls[0]
    expect(Array.from(data as Uint8Array)).toEqual([4, 5, 6])
    expect(name).toBe('photo.png')
    expect(mime).toBe('application/octet-stream')
    expect(
      await screen.findByText('Decoded photo.png.dec.txt from Dec.'),
    ).toBeInTheDocument()
  })

  it('shows an error toast for an undecodable file', async () => {
    const { user, decodeInput } = setup()
    await user.upload(decodeInput, new File(['not valid!'], 'x.txt'))
    expect(
      await screen.findByText('Invalid Dec file — cannot decode x.txt.'),
    ).toBeInTheDocument()
    expect(saveFile).not.toHaveBeenCalled()
  })

  it('shows no success toast when the save dialog is cancelled', async () => {
    vi.mocked(saveFile).mockResolvedValue(false)
    const { user, encodeInput } = setup()
    await user.upload(encodeInput, new File(['a'], 'a.bin'))
    await waitFor(() => expect(saveFile).toHaveBeenCalledOnce())
    expect(screen.queryByText(/Encoded a.bin/)).not.toBeInTheDocument()
  })
})
