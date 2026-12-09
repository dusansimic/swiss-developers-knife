import { describe, expect, it } from 'vitest'
import {
  base62ToBytes,
  bytesToBase62,
  decodeText,
  encodeText,
} from '@/lib/base62'

describe('bytesToBase62', () => {
  it('encodes empty input as empty string', () => {
    expect(bytesToBase62(new Uint8Array())).toBe('')
  })
  it('encodes small values (hand computed)', () => {
    // 97 = 1*62 + 35 -> "1" "Z"
    expect(bytesToBase62(Uint8Array.of(97))).toBe('1Z')
    // 255 = 4*62 + 7
    expect(bytesToBase62(Uint8Array.of(255))).toBe('47')
    // 256 = 4*62 + 8
    expect(bytesToBase62(Uint8Array.of(1, 0))).toBe('48')
    // 61 -> last symbol 'z', 10 -> 'A', 36 -> 'a'
    expect(bytesToBase62(Uint8Array.of(61))).toBe('z')
    expect(bytesToBase62(Uint8Array.of(10))).toBe('A')
    expect(bytesToBase62(Uint8Array.of(36))).toBe('a')
  })
  it('keeps leading zero bytes as leading 0 symbols', () => {
    expect(bytesToBase62(Uint8Array.of(0))).toBe('0')
    expect(bytesToBase62(Uint8Array.of(0, 0, 1))).toBe('001')
  })
})

describe('base62ToBytes', () => {
  it('decodes known values', () => {
    expect(base62ToBytes('1Z')).toEqual(Uint8Array.of(97))
    expect(base62ToBytes('001')).toEqual(Uint8Array.of(0, 0, 1))
    expect(base62ToBytes('')).toEqual(new Uint8Array())
    expect(base62ToBytes('0')).toEqual(Uint8Array.of(0))
  })
  it('trims surrounding whitespace', () => {
    expect(base62ToBytes('  1Z\n')).toEqual(Uint8Array.of(97))
  })
  it('throws on invalid characters', () => {
    expect(() => base62ToBytes('1_Z')).toThrow('Invalid Base62 character "_".')
    expect(() => base62ToBytes('a b')).toThrow(/Invalid Base62/)
  })
})

describe('round trips', () => {
  it('round-trips assorted byte arrays', () => {
    const cases = [
      Uint8Array.of(0, 0, 0),
      Uint8Array.of(0, 255, 0),
      Uint8Array.of(255, 255, 255, 255),
      Uint8Array.from({ length: 256 }, (_, i) => i),
      Uint8Array.from({ length: 100 }, (_, i) => (i === 0 ? 0 : 255 - i)),
    ]
    for (const bytes of cases) {
      expect(base62ToBytes(bytesToBase62(bytes))).toEqual(bytes)
    }
  })
  it('round-trips text including unicode', () => {
    for (const s of ['', 'a', 'Hello, World!', 'héllo €', '日本語 🚀']) {
      expect(decodeText(encodeText(s))).toBe(s)
    }
  })
  it('decodeText throws for non UTF-8 bytes', () => {
    // 0xFF alone is invalid UTF-8; "47" encodes 255.
    expect(() => decodeText('47')).toThrow()
  })
})
