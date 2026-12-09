import { describe, expect, it } from 'vitest'
import {
  bitsToFloat,
  decompose,
  FLOAT_FORMATS,
  floatToBits,
  formatFloat,
  parseFloatInput,
} from '@/lib/ieee754'

const f32 = FLOAT_FORMATS.f32
const f64 = FLOAT_FORMATS.f64

describe('floatToBits f32', () => {
  it.each([
    [0, 0x0000_0000n],
    [-0, 0x8000_0000n],
    [1, 0x3f80_0000n],
    [-2, 0xc000_0000n],
    [0.5, 0x3f00_0000n],
    [Number.POSITIVE_INFINITY, 0x7f80_0000n],
    [Number.NEGATIVE_INFINITY, 0xff80_0000n],
    [Number.NaN, 0x7fc0_0000n],
    [3.4028234663852886e38, 0x7f7f_ffffn],
    [1.401298464324817e-45, 0x0000_0001n],
    [0.1, 0x3dcc_cccdn],
  ])('%s -> %s', (value, bits) => {
    expect(floatToBits(value, f32)).toBe(bits)
  })
})

describe('floatToBits f64', () => {
  it.each([
    [0, 0n],
    [-0, 0x8000_0000_0000_0000n],
    [1, 0x3ff0_0000_0000_0000n],
    [-2, 0xc000_0000_0000_0000n],
    [Number.POSITIVE_INFINITY, 0x7ff0_0000_0000_0000n],
    [Number.NEGATIVE_INFINITY, 0xfff0_0000_0000_0000n],
    [Number.NaN, 0x7ff8_0000_0000_0000n],
    [Number.MAX_VALUE, 0x7fef_ffff_ffff_ffffn],
    [Number.MIN_VALUE, 1n],
    [0.1, 0x3fb9_9999_9999_999an],
  ])('%s -> %s', (value, bits) => {
    expect(floatToBits(value, f64)).toBe(bits)
  })
})

describe('bitsToFloat', () => {
  it('decodes f32', () => {
    expect(bitsToFloat(0x3f80_0000n, f32)).toBe(1)
    expect(Object.is(bitsToFloat(0x8000_0000n, f32), -0)).toBe(true)
    expect(bitsToFloat(0x7f80_0000n, f32)).toBe(Number.POSITIVE_INFINITY)
    expect(bitsToFloat(0x7fc0_0000n, f32)).toBeNaN()
    expect(bitsToFloat(0x7f7f_ffffn, f32)).toBe(3.4028234663852886e38)
    expect(bitsToFloat(1n, f32)).toBe(2 ** -149)
  })
  it('decodes f64', () => {
    expect(bitsToFloat(0x3ff0_0000_0000_0000n, f64)).toBe(1)
    expect(bitsToFloat(0xfff0_0000_0000_0000n, f64)).toBe(
      Number.NEGATIVE_INFINITY,
    )
    expect(bitsToFloat(0x7ff8_0000_0000_0000n, f64)).toBeNaN()
    expect(bitsToFloat(1n, f64)).toBe(Number.MIN_VALUE)
    expect(bitsToFloat(0x7fef_ffff_ffff_ffffn, f64)).toBe(Number.MAX_VALUE)
  })
  it('round-trips f64 patterns', () => {
    for (const bits of [0x4009_21fb_5444_2d18n, 0x0010_0000_0000_0000n]) {
      expect(floatToBits(bitsToFloat(bits, f64), f64)).toBe(bits)
    }
  })
  it('masks bits beyond the width', () => {
    expect(bitsToFloat(0x1_3f80_0000n, f32)).toBe(1)
  })
})

describe('parseFloatInput', () => {
  it('parses numbers', () => {
    expect(parseFloatInput('1.5')).toBe(1.5)
    expect(parseFloatInput(' -2e3 ')).toBe(-2000)
    expect(Object.is(parseFloatInput('-0'), -0)).toBe(true)
  })
  it('parses special values case-insensitively', () => {
    expect(parseFloatInput('inf')).toBe(Number.POSITIVE_INFINITY)
    expect(parseFloatInput('+Infinity')).toBe(Number.POSITIVE_INFINITY)
    expect(parseFloatInput('-INF')).toBe(Number.NEGATIVE_INFINITY)
    expect(parseFloatInput('NaN')).toBeNaN()
    expect(parseFloatInput('-nan')).toBeNaN()
  })
  it('throws on empty or invalid input', () => {
    expect(() => parseFloatInput('')).toThrow('Empty input.')
    expect(() => parseFloatInput('  ')).toThrow('Empty input.')
    expect(() => parseFloatInput('abc')).toThrow('Invalid number.')
    expect(() => parseFloatInput('1.2.3')).toThrow('Invalid number.')
  })
})

describe('formatFloat', () => {
  it('preserves negative zero', () => {
    expect(formatFloat(-0)).toBe('-0')
    expect(formatFloat(0)).toBe('0')
    expect(formatFloat(1.5)).toBe('1.5')
    expect(formatFloat(Number.NaN)).toBe('NaN')
    expect(formatFloat(Number.NEGATIVE_INFINITY)).toBe('-Infinity')
  })
})

describe('decompose', () => {
  it('splits 1.0 (f32)', () => {
    const p = decompose(0x3f80_0000n, f32)
    expect(p).toMatchObject({
      sign: 0,
      exponentRaw: 127n,
      exponentUnbiased: 0,
      mantissaRaw: 0n,
      category: 'normal',
      value: 1,
    })
  })
  it('splits -2.0 (f64)', () => {
    const p = decompose(0xc000_0000_0000_0000n, f64)
    expect(p).toMatchObject({
      sign: 1,
      exponentRaw: 1024n,
      exponentUnbiased: 1,
      mantissaRaw: 0n,
      category: 'normal',
    })
  })
  it('classifies zero and negative zero', () => {
    expect(decompose(0n, f32).category).toBe('zero')
    const nz = decompose(0x8000_0000n, f32)
    expect(nz.category).toBe('zero')
    expect(nz.sign).toBe(1)
    expect(Object.is(nz.value, -0)).toBe(true)
  })
  it('classifies subnormals with minimum exponent', () => {
    const a = decompose(1n, f32)
    expect(a.category).toBe('subnormal')
    expect(a.exponentUnbiased).toBe(-126)
    expect(a.mantissaRaw).toBe(1n)
    const b = decompose(1n, f64)
    expect(b.category).toBe('subnormal')
    expect(b.exponentUnbiased).toBe(-1022)
  })
  it('classifies infinity and NaN with null exponent', () => {
    const inf = decompose(0x7f80_0000n, f32)
    expect(inf.category).toBe('infinity')
    expect(inf.exponentUnbiased).toBeNull()
    const nan = decompose(0x7ff8_0000_0000_0000n, f64)
    expect(nan.category).toBe('nan')
    expect(nan.exponentUnbiased).toBeNull()
    expect(nan.mantissaRaw).toBe(1n << 51n)
    expect(decompose(0xfff0_0000_0000_0000n, f64).category).toBe('infinity')
  })
  it('handles max finite', () => {
    const p = decompose(0x7f7f_ffffn, f32)
    expect(p.category).toBe('normal')
    expect(p.exponentRaw).toBe(254n)
    expect(p.exponentUnbiased).toBe(127)
    expect(p.mantissaRaw).toBe(0x7f_ffffn)
  })
})
