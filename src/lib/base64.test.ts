import { describe, expect, it } from 'vitest'
import {
  BASE64_VARIANTS,
  base64ToBytes,
  bytesToBase64,
  decodeText,
  encodeText,
  getVariant,
} from '@/lib/base64'

const std = getVariant('standard')
const url = getVariant('url')

const RFC4648: [string, string][] = [
  ['', ''],
  ['f', 'Zg=='],
  ['fo', 'Zm8='],
  ['foo', 'Zm9v'],
  ['foob', 'Zm9vYg=='],
  ['fooba', 'Zm9vYmE='],
  ['foobar', 'Zm9vYmFy'],
]

describe('getVariant', () => {
  it('finds variants by id', () => {
    expect(getVariant('url').id).toBe('url')
  })
  it('falls back to standard', () => {
    expect(getVariant('nope').id).toBe('standard')
  })
  it('every alphabet has 64 unique characters', () => {
    for (const v of BASE64_VARIANTS) {
      expect(v.alphabet).toHaveLength(64)
      expect(new Set(v.alphabet).size).toBe(64)
    }
  })
})

describe('standard variant (RFC 4648 §10)', () => {
  it.each(RFC4648)('encodes %j', (plain, encoded) => {
    expect(encodeText(plain, std)).toBe(encoded)
  })
  it.each(RFC4648)('decodes %j', (plain, encoded) => {
    expect(decodeText(encoded, std)).toBe(plain)
  })
  it('uses + and / for indexes 62 and 63', () => {
    expect(bytesToBase64(Uint8Array.of(0xfb, 0xff, 0xfe), std)).toBe('+//+')
  })
  it('round-trips all byte values', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i)
    expect(base64ToBytes(bytesToBase64(bytes, std), std)).toEqual(bytes)
  })
  it('encodes unicode as UTF-8', () => {
    expect(encodeText('héllo €', std)).toBe('aMOpbGxvIOKCrA==')
    expect(decodeText('aMOpbGxvIOKCrA==', std)).toBe('héllo €')
  })
  it('accepts input without padding and with whitespace', () => {
    expect(decodeText('Zm9vYg', std)).toBe('foob')
    expect(decodeText('Zm9v\nYg==\r\n', std)).toBe('foob')
  })
})

describe('url variant (RFC 4648 §5)', () => {
  it('uses - and _ and omits padding', () => {
    expect(bytesToBase64(Uint8Array.of(0xfb, 0xff, 0xfe), url)).toBe('-__-')
    expect(encodeText('f', url)).toBe('Zg')
    expect(encodeText('fo', url)).toBe('Zm8')
  })
  it('decodes with or without padding', () => {
    expect(decodeText('Zg', url)).toBe('f')
    expect(decodeText('Zg==', url)).toBe('f')
  })
  it('rejects standard-only characters', () => {
    expect(() => base64ToBytes('+//+', url)).toThrow(/Invalid character/)
  })
})

describe('line wrapping variants', () => {
  const sixty = new Uint8Array(60).fill(0x61)
  const expected =
    'YWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFh'
  it('MIME wraps at 76 with CRLF', () => {
    const out = bytesToBase64(sixty, getVariant('mime'))
    expect(out).toBe(`${expected.slice(0, 76)}\r\n${expected.slice(76)}`)
  })
  it('PEM wraps at 64 with CRLF', () => {
    const out = bytesToBase64(sixty, getVariant('pem'))
    expect(out).toBe(`${expected.slice(0, 64)}\r\n${expected.slice(64)}`)
  })
  it('PKIX wraps at 64 with LF', () => {
    const out = bytesToBase64(sixty, getVariant('pkix'))
    expect(out).toBe(`${expected.slice(0, 64)}\n${expected.slice(64)}`)
  })
  it('wrapped output decodes back', () => {
    for (const id of ['mime', 'pem', 'pkix']) {
      const v = getVariant(id)
      expect(base64ToBytes(bytesToBase64(sixty, v), v)).toEqual(sixty)
    }
  })
  it('MIME ignores unknown characters', () => {
    expect(decodeText('Zm9v!!YmFy', getVariant('mime'))).toBe('foobar')
  })
})

describe('other variants', () => {
  it('UTF-7 has no padding', () => {
    expect(encodeText('f', getVariant('utf7'))).toBe('Zg')
  })
  it('IMAP uses , for index 63', () => {
    expect(
      bytesToBase64(Uint8Array.of(0xfb, 0xff, 0xfe), getVariant('imap')),
    ).toBe('+,,+')
  })
  it('Y64 uses . _ and - padding', () => {
    expect(encodeText('f', getVariant('y64'))).toBe('Zg--')
    expect(
      bytesToBase64(Uint8Array.of(0xfb, 0xff, 0xfe), getVariant('y64')),
    ).toBe('._' + '_.')
  })
  it('crypt alphabet starts with ./0-9A-Z', () => {
    const v = getVariant('crypt')
    // value 0 -> '.', 1 -> '/', 2 -> '0', 12 -> 'A'
    expect(v.alphabet.slice(0, 3)).toBe('./0')
    expect(v.alphabet[12]).toBe('A')
    expect(bytesToBase64(Uint8Array.of(0, 0, 0), v)).toBe('....')
  })
  it('bcrypt alphabet puts digits last', () => {
    const v = getVariant('bcrypt')
    expect(v.alphabet.slice(0, 3)).toBe('./A')
    expect(v.alphabet.slice(-10)).toBe('0123456789')
  })
  it.each([
    'utf7',
    'imap',
    'crypt',
    'bcrypt',
    'y64',
  ])('%s round-trips', (id) => {
    const v = getVariant(id)
    for (let n = 0; n < 8; n++) {
      const bytes = Uint8Array.from({ length: n }, (_, i) => i * 37 + 5)
      expect(base64ToBytes(bytesToBase64(bytes, v), v)).toEqual(bytes)
    }
  })
})

describe('openpgp radix-64', () => {
  const v = getVariant('openpgp')
  it('appends CRC-24 line (independent CRC of "foobar" is czTe)', () => {
    expect(encodeText('foobar', v)).toBe('Zm9vYmFy\n=czTe')
  })
  it('strips checksum on decode', () => {
    expect(decodeText('Zm9vYmFy\n=czTe', v)).toBe('foobar')
  })
})

describe('invalid input', () => {
  it('throws on characters outside the alphabet', () => {
    expect(() => base64ToBytes('Zm9v*', std)).toThrow(/Invalid character "\*"/)
  })
  it('throws on impossible length', () => {
    expect(() => base64ToBytes('Z', std)).toThrow('Invalid Base64 length.')
    expect(() => base64ToBytes('Zm9vY', std)).toThrow('Invalid Base64 length.')
  })
  it('throws when bytes are not valid UTF-8', () => {
    expect(() => decodeText('/w==', std)).toThrow()
  })
})
