// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { decodedFileName, saveFile } from '@/lib/file-io'

describe('decodedFileName', () => {
  it('strips .<ext>.txt', () => {
    expect(decodedFileName('photo.png.b64.txt', 'b64')).toBe('photo.png')
  })
  it('strips .<ext>', () => {
    expect(decodedFileName('photo.png.b64', 'b64')).toBe('photo.png')
  })
  it('strips plain .txt', () => {
    expect(decodedFileName('photo.png.txt', 'b64')).toBe('photo.png')
  })
  it('is case-insensitive', () => {
    expect(decodedFileName('A.BIN.B64.TXT', 'b64')).toBe('A.BIN')
  })
  it('appends .decoded when nothing is stripped', () => {
    expect(decodedFileName('data', 'b64')).toBe('data.decoded')
    expect(decodedFileName('data.bin', 'b64')).toBe('data.bin.decoded')
  })
})

describe('saveFile', () => {
  const createObjectURL = vi.fn(() => 'blob:test')
  const revokeObjectURL = vi.fn()
  let click: ReturnType<typeof vi.spyOn>
  let anchors: HTMLAnchorElement[]

  beforeEach(() => {
    anchors = []
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = revokeObjectURL
    click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        anchors.push(this)
      })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    createObjectURL.mockClear()
    revokeObjectURL.mockClear()
    Reflect.deleteProperty(window, 'showSaveFilePicker')
  })

  it('falls back to an anchor download', async () => {
    expect(await saveFile('hello', 'out.txt', 'text/plain')).toBe(true)
    expect(click).toHaveBeenCalledTimes(1)
    expect(anchors[0]?.download).toBe('out.txt')
    expect(anchors[0]?.href).toBe('blob:test')
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test')
    const blob = createObjectURL.mock.calls[0] as unknown as [Blob]
    expect(blob[0].type).toBe('text/plain')
    expect(blob[0].size).toBe(5)
  })

  it('accepts bytes', async () => {
    await saveFile(Uint8Array.of(1, 2, 3), 'b.bin', 'application/octet-stream')
    const blob = createObjectURL.mock.calls[0] as unknown as [Blob]
    expect(blob[0].size).toBe(3)
  })

  it('uses showSaveFilePicker when available', async () => {
    const write = vi.fn(async () => {})
    const close = vi.fn(async () => {})
    const picker = vi.fn(async () => ({
      createWritable: async () => ({ write, close }),
    }))
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: picker,
      configurable: true,
    })
    expect(await saveFile('x', 'a.txt', 'text/plain')).toBe(true)
    expect(picker).toHaveBeenCalledWith({ suggestedName: 'a.txt' })
    expect(write).toHaveBeenCalledTimes(1)
    expect(close).toHaveBeenCalledTimes(1)
    expect(click).not.toHaveBeenCalled()
  })

  it('returns false when the user cancels', async () => {
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: vi.fn(async () => {
        throw new DOMException('cancel', 'AbortError')
      }),
      configurable: true,
    })
    expect(await saveFile('x', 'a.txt', 'text/plain')).toBe(false)
    expect(click).not.toHaveBeenCalled()
  })

  it('falls back to download on other picker errors', async () => {
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: vi.fn(async () => {
        throw new Error('boom')
      }),
      configurable: true,
    })
    expect(await saveFile('x', 'a.txt', 'text/plain')).toBe(true)
    expect(click).toHaveBeenCalledTimes(1)
  })
})
