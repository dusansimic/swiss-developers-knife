import { describe, expect, it } from 'vitest'
import { CATEGORIES, convertUnit, formatResult, type Unit } from '@/lib/units'

function unit(category: string, id: string): Unit {
  const found = CATEGORIES.find((c) => c.id === category)?.units.find(
    (u) => u.id === id,
  )
  if (!found) throw new Error(`Unknown unit ${category}/${id}`)
  return found
}

function conv(category: string, value: number, from: string, to: string) {
  return convertUnit(value, unit(category, from), unit(category, to))
}

describe('CATEGORIES', () => {
  it('has the expected categories with unique ids', () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual([
      'length',
      'weight',
      'temperature',
      'speed',
      'area',
      'volume',
    ])
    for (const c of CATEGORIES) {
      const ids = c.units.map((u) => u.id)
      expect(new Set(ids).size).toBe(ids.length)
      expect(c.units.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('round-trips every pair of units within each category', () => {
    for (const c of CATEGORIES) {
      for (const a of c.units) {
        for (const b of c.units) {
          const there = convertUnit(123.456, a, b)
          const back = convertUnit(there, b, a)
          expect(back).toBeCloseTo(123.456, 6)
        }
      }
    }
  })

  it('converting a unit to itself is the identity', () => {
    for (const c of CATEGORIES) {
      for (const u of c.units) {
        expect(convertUnit(42, u, u)).toBeCloseTo(42, 9)
      }
    }
  })

  it('linear units scale through zero and negatives', () => {
    expect(conv('length', 0, 'km', 'mi')).toBe(0)
    expect(conv('length', -1, 'mi', 'm')).toBeCloseTo(-1609.344, 9)
  })
})

describe('convertUnit: length', () => {
  it('uses exact international definitions', () => {
    expect(conv('length', 1, 'in', 'mm')).toBeCloseTo(25.4, 10)
    expect(conv('length', 1, 'ft', 'in')).toBeCloseTo(12, 10)
    expect(conv('length', 1, 'yd', 'ft')).toBeCloseTo(3, 10)
    expect(conv('length', 1, 'mi', 'ft')).toBeCloseTo(5280, 8)
    expect(conv('length', 1, 'mi', 'm')).toBeCloseTo(1609.344, 10)
    expect(conv('length', 1, 'nmi', 'm')).toBe(1852)
  })

  it('converts metric units', () => {
    expect(conv('length', 1, 'km', 'm')).toBe(1000)
    expect(conv('length', 250, 'cm', 'm')).toBeCloseTo(2.5, 12)
    expect(conv('length', 1, 'm', 'mm')).toBeCloseTo(1000, 9)
    // Marathon: 42.195 km = 26.2188 mi (to 4 dp)
    expect(conv('length', 42.195, 'km', 'mi')).toBeCloseTo(26.2188, 4)
  })
})

describe('convertUnit: weight', () => {
  it('uses exact definitions', () => {
    expect(conv('weight', 1, 'lb', 'kg')).toBeCloseTo(0.45359237, 12)
    expect(conv('weight', 1, 'lb', 'oz')).toBeCloseTo(16, 9)
    expect(conv('weight', 1, 'st', 'lb')).toBeCloseTo(14, 8)
    expect(conv('weight', 1, 't', 'kg')).toBe(1000)
    expect(conv('weight', 1, 'kg', 'g')).toBeCloseTo(1000, 9)
    expect(conv('weight', 1, 'g', 'mg')).toBeCloseTo(1000, 9)
    expect(conv('weight', 1, 'oz', 'g')).toBeCloseTo(28.349523125, 9)
  })
})

describe('convertUnit: temperature', () => {
  it.each([
    // Freezing and boiling points of water.
    ['c', 0, 'f', 32],
    ['c', 100, 'f', 212],
    ['c', 0, 'k', 273.15],
    ['c', 100, 'k', 373.15],
    // Absolute zero.
    ['k', 0, 'c', -273.15],
    ['k', 0, 'f', -459.67],
    // The scales cross at -40.
    ['c', -40, 'f', -40],
    ['f', -40, 'c', -40],
    // Body temperature 98.6 F = 37 C.
    ['f', 98.6, 'c', 37],
    // 0 F = -160/9 C.
    ['f', 0, 'c', -160 / 9],
    ['k', 300, 'c', 26.85],
    ['f', 212, 'k', 373.15],
    ['c', 37, 'c', 37],
  ])('%s %d -> %s = %d', (from, value, to, expected) => {
    expect(conv('temperature', value, from, to)).toBeCloseTo(expected, 9)
  })

  it('treats a 1 degree step as 9/5 in Fahrenheit and 1 in Kelvin', () => {
    const f1 = conv('temperature', 1, 'c', 'f')
    const f0 = conv('temperature', 0, 'c', 'f')
    expect(f1 - f0).toBeCloseTo(1.8, 12)
    const k1 = conv('temperature', 1, 'c', 'k')
    const k0 = conv('temperature', 0, 'c', 'k')
    expect(k1 - k0).toBeCloseTo(1, 12)
  })

  it('does not scale temperature by a factor (0 does not map to 0)', () => {
    expect(conv('temperature', 0, 'c', 'f')).not.toBe(0)
    expect(conv('temperature', 0, 'k', 'c')).not.toBe(0)
  })
})

describe('convertUnit: speed', () => {
  it('converts common speeds', () => {
    expect(conv('speed', 36, 'kmh', 'mps')).toBeCloseTo(10, 12)
    expect(conv('speed', 1, 'mps', 'kmh')).toBeCloseTo(3.6, 12)
    expect(conv('speed', 1, 'mph', 'mps')).toBeCloseTo(0.44704, 12)
    // 100 km/h = 62.1371192 mph
    expect(conv('speed', 100, 'kmh', 'mph')).toBeCloseTo(62.1371192, 6)
    // 1 knot = 1.852 km/h exactly
    expect(conv('speed', 1, 'kn', 'kmh')).toBeCloseTo(1.852, 12)
    // 60 mph = 88 ft/s
    expect(conv('speed', 60, 'mph', 'fps')).toBeCloseTo(88, 9)
  })
})

describe('convertUnit: area', () => {
  it('converts metric and imperial areas', () => {
    expect(conv('area', 1, 'ha', 'm2')).toBe(10000)
    expect(conv('area', 1, 'km2', 'ha')).toBeCloseTo(100, 9)
    expect(conv('area', 1, 'm2', 'cm2')).toBeCloseTo(10000, 8)
    expect(conv('area', 1, 'cm2', 'mm2')).toBeCloseTo(100, 9)
    expect(conv('area', 1, 'ft2', 'in2')).toBeCloseTo(144, 8)
    // 1 mi^2 = 640 acres
    expect(conv('area', 1, 'mi2', 'acre')).toBeCloseTo(640, 6)
    // 1 acre = 43 560 ft^2
    expect(conv('area', 1, 'acre', 'ft2')).toBeCloseTo(43560, 4)
    expect(conv('area', 1, 'acre', 'm2')).toBeCloseTo(4046.8564224, 9)
  })
})

describe('convertUnit: volume', () => {
  it('converts metric volumes', () => {
    expect(conv('volume', 1, 'm3', 'l')).toBe(1000)
    expect(conv('volume', 1, 'l', 'ml')).toBeCloseTo(1000, 9)
  })

  it('follows the US customary ratios', () => {
    expect(conv('volume', 1, 'tbsp', 'tsp')).toBeCloseTo(3, 9)
    expect(conv('volume', 1, 'floz', 'tbsp')).toBeCloseTo(2, 9)
    expect(conv('volume', 1, 'cup', 'floz')).toBeCloseTo(8, 9)
    expect(conv('volume', 1, 'pt', 'cup')).toBeCloseTo(2, 9)
    expect(conv('volume', 1, 'qt', 'pt')).toBeCloseTo(2, 9)
    expect(conv('volume', 1, 'gal', 'qt')).toBeCloseTo(4, 9)
    expect(conv('volume', 1, 'gal', 'floz')).toBeCloseTo(128, 8)
    expect(conv('volume', 1, 'gal', 'l')).toBeCloseTo(3.785411784, 9)
    expect(conv('volume', 1, 'ft3', 'in3')).toBeCloseTo(1728, 6)
  })
})

describe('convertUnit: bad input', () => {
  it('propagates NaN and Infinity', () => {
    expect(conv('length', Number.NaN, 'm', 'km')).toBeNaN()
    expect(conv('length', Number.POSITIVE_INFINITY, 'm', 'km')).toBe(
      Number.POSITIVE_INFINITY,
    )
  })

  it('leaves unknown unit and category ids undefined in lookups', () => {
    // The module exposes no lookup by id; callers use CATEGORIES.find, which
    // yields undefined for an unknown unit.
    const length = CATEGORIES.find((c) => c.id === 'length')
    expect(length?.units.find((u) => u.id === 'parsec')).toBeUndefined()
    expect(CATEGORIES.find((c) => c.id === 'nope')).toBeUndefined()
  })
})

describe('formatResult', () => {
  it.each([
    [0, '0'],
    [-0, '0'],
    [1, '1'],
    [1234.5, '1234.5'],
    [-2.5, '-2.5'],
    [0.1 + 0.2, '0.3'],
    [1 / 3, '0.3333333333'],
    [2 / 3, '0.6666666667'],
    [1e-7, '1e-7'],
    [1e21, '1e+21'],
    [123456789012, '123456789000'],
  ])('%s -> %j', (value, expected) => {
    expect(formatResult(value)).toBe(expected)
  })

  it('returns an empty string for non-finite values', () => {
    expect(formatResult(Number.NaN)).toBe('')
    expect(formatResult(Number.POSITIVE_INFINITY)).toBe('')
    expect(formatResult(Number.NEGATIVE_INFINITY)).toBe('')
  })

  it('hides float noise from conversions', () => {
    expect(formatResult(conv('temperature', 98.6, 'f', 'c'))).toBe('37')
    expect(formatResult(conv('length', 1, 'in', 'mm'))).toBe('25.4')
  })
})
