import { describe, expect, it } from 'vitest'
import {
  BASES,
  BIT_WIDTHS,
  formatValue,
  maskFor,
  parseValue,
  toSigned,
} from '@/lib/radix'

describe('maskFor', () => {
  it('returns all-ones masks', () => {
    expect(maskFor(8)).toBe(0xffn)
    expect(maskFor(16)).toBe(0xffffn)
    expect(maskFor(32)).toBe(0xffff_ffffn)
    expect(maskFor(64)).toBe(0xffff_ffff_ffff_ffffn)
  })
})

describe('toSigned', () => {
  it('interprets two-complement', () => {
    expect(toSigned(0x7fn, 8)).toBe(127n)
    expect(toSigned(0x80n, 8)).toBe(-128n)
    expect(toSigned(0xffn, 8)).toBe(-1n)
    expect(toSigned(0x8000_0000n, 32)).toBe(-2147483648n)
    expect(toSigned(0xffff_ffff_ffff_ffffn, 64)).toBe(-1n)
    expect(toSigned(0n, 16)).toBe(0n)
  })
})

describe('parseValue', () => {
  it('parses each base', () => {
    expect(parseValue('1010', 'bin', 8)).toBe(10n)
    expect(parseValue('17', 'oct', 8)).toBe(15n)
    expect(parseValue('255', 'dec', 8)).toBe(255n)
    expect(parseValue('ff', 'hex', 8)).toBe(255n)
  })
  it('is case-insensitive for hex and tolerates separators and whitespace', () => {
    expect(parseValue(' DE_AD be ef ', 'hex', 32)).toBe(0xdeadbeefn)
    expect(parseValue('1111_0000', 'bin', 8)).toBe(0xf0n)
  })
  it('maps negative decimals to two-complement patterns', () => {
    expect(parseValue('-1', 'dec', 8)).toBe(0xffn)
    expect(parseValue('-128', 'dec', 8)).toBe(0x80n)
    expect(parseValue('-1', 'dec', 64)).toBe(0xffff_ffff_ffff_ffffn)
    expect(parseValue('+5', 'dec', 8)).toBe(5n)
  })
  it('handles 64-bit extremes exactly', () => {
    expect(parseValue('18446744073709551615', 'dec', 64)).toBe(
      0xffff_ffff_ffff_ffffn,
    )
    expect(parseValue('-9223372036854775808', 'dec', 64)).toBe(
      0x8000_0000_0000_0000n,
    )
    expect(parseValue('ffffffffffffffff', 'hex', 64)).toBe(
      0xffff_ffff_ffff_ffffn,
    )
  })
  it('rejects out-of-range values', () => {
    expect(() => parseValue('256', 'dec', 8)).toThrow(/does not fit in 8 bits/)
    expect(() => parseValue('-129', 'dec', 8)).toThrow(/does not fit/)
    expect(() => parseValue('100', 'hex', 8)).toThrow(/does not fit/)
    expect(() => parseValue('1'.repeat(9), 'bin', 8)).toThrow(/does not fit/)
    expect(() => parseValue('18446744073709551616', 'dec', 64)).toThrow(
      /does not fit/,
    )
  })
  it('rejects invalid digits', () => {
    expect(() => parseValue('102', 'bin', 8)).toThrow('Invalid bin digits.')
    expect(() => parseValue('8', 'oct', 8)).toThrow('Invalid oct digits.')
    expect(() => parseValue('12a', 'dec', 8)).toThrow('Invalid dec digits.')
    expect(() => parseValue('xyz', 'hex', 8)).toThrow('Invalid hex digits.')
    expect(() => parseValue('-1', 'hex', 8)).toThrow('Invalid hex digits.')
  })
  it('rejects empty input', () => {
    expect(() => parseValue('', 'dec', 8)).toThrow('Empty input.')
    expect(() => parseValue(' _ ', 'hex', 8)).toThrow('Empty input.')
  })
})

describe('formatValue', () => {
  it('formats in each base', () => {
    expect(formatValue(10n, 'bin', 8)).toBe('00001010')
    expect(formatValue(8n, 'oct', 8)).toBe('10')
    expect(formatValue(255n, 'hex', 8)).toBe('FF')
    expect(formatValue(255n, 'dec', 8)).toBe('-1')
    expect(formatValue(127n, 'dec', 8)).toBe('127')
    expect(formatValue(0n, 'bin', 16)).toBe('0000000000000000')
  })
  it('formats 64-bit values', () => {
    expect(formatValue(0xffff_ffff_ffff_ffffn, 'hex', 64)).toBe(
      'FFFFFFFFFFFFFFFF',
    )
    expect(formatValue(0x8000_0000_0000_0000n, 'dec', 64)).toBe(
      '-9223372036854775808',
    )
  })
})

describe('round trips', () => {
  it('parse(format(x)) = x for all bases and widths', () => {
    const samples = [0n, 1n, 0x7fn, 0x80n, 0xffn]
    for (const width of BIT_WIDTHS) {
      for (const base of BASES) {
        for (const bits of [
          ...samples,
          maskFor(width),
          1n << BigInt(width - 1),
        ]) {
          const text = formatValue(bits, base, width)
          expect(parseValue(text, base, width)).toBe(bits)
        }
      }
    }
  })
})
