import { describe, expect, it } from 'vitest'
import {
  DAYS_PER_PERIOD,
  EPS_TARIFF,
  effectivePrice,
  energyPerPeriod,
  formatKWh,
  formatRSD,
  TARIFFS,
  toKW,
  ZONES,
} from '@/lib/electricity'

// Price rule (from the source):
//   effective = (energy + renewables fee + efficiency fee) * (1 + excise) * (1 + VAT)
// with renewables = 0.801, efficiency = 0.015 (sum 0.816 RSD/kWh),
// excise = 7.5 % -> 1.075, VAT = 20 % -> 1.2, combined multiplier
// 1.075 * 1.2 = 1.29.

describe('EPS_TARIFF constants', () => {
  it('has the documented zone limits and rates', () => {
    expect(EPS_TARIFF.zoneLimitsKWh).toEqual({ green: 350, blue: 1200 })
    expect(EPS_TARIFF.feesPerKWh).toEqual({
      renewables: 0.801,
      efficiency: 0.015,
    })
    expect(EPS_TARIFF.exciseRate).toBe(0.075)
    expect(EPS_TARIFF.vatRate).toBe(0.2)
  })

  it('keeps ZONES hints in step with the zone limits', () => {
    const { green, blue } = EPS_TARIFF.zoneLimitsKWh
    expect(ZONES.map((z) => z.id)).toEqual(['green', 'blue', 'red'])
    expect(ZONES[0]?.hint).toContain(String(green))
    // Blue starts one kWh above the green limit and ends at the blue limit.
    expect(ZONES[1]?.hint).toContain(String(green + 1))
    expect(ZONES[1]?.hint).toContain(String(blue))
    expect(ZONES[2]?.hint).toContain(String(blue))
  })

  it('lists all three tariffs', () => {
    expect(TARIFFS.map((t) => t.id)).toEqual(['single', 'day', 'night'])
  })

  it('has zone prices rising green < blue < red for every tariff', () => {
    for (const t of ['single', 'day', 'night'] as const) {
      expect(EPS_TARIFF.energy.green[t]).toBeLessThan(EPS_TARIFF.energy.blue[t])
      expect(EPS_TARIFF.energy.blue[t]).toBeLessThan(EPS_TARIFF.energy.red[t])
    }
  })

  it('has night cheaper than single, single cheaper than day (per zone)', () => {
    for (const z of ['green', 'blue', 'red'] as const) {
      const e = EPS_TARIFF.energy[z]
      expect(e.night).toBeLessThan(e.single)
      expect(e.single).toBeLessThan(e.day)
    }
  })

  it('has blue = 1.5 x green and red = 3 x green (regulated ratios)', () => {
    // Published prices are rounded to 4 decimals, so compare to ~1e-3.
    for (const t of ['single', 'day', 'night'] as const) {
      expect(
        EPS_TARIFF.energy.blue[t] / EPS_TARIFF.energy.green[t],
      ).toBeCloseTo(1.5, 3)
      expect(EPS_TARIFF.energy.red[t] / EPS_TARIFF.energy.green[t]).toBeCloseTo(
        3,
        3,
      )
    }
  })

  it('has night price = day price / 4 in the green zone', () => {
    expect(EPS_TARIFF.energy.green.night).toBeCloseTo(
      EPS_TARIFF.energy.green.day / 4,
      4,
    )
  })
})

describe('effectivePrice', () => {
  // Hand arithmetic (RSD/kWh), 6 decimals:
  it.each([
    // green single: (8.4119 + 0.816) = 9.2279; * 1.29 = 11.903991
    ['green', 'single', 11.903991],
    // green day: (9.6136 + 0.816) = 10.4296; * 1.29 = 13.454184
    ['green', 'day', 13.454184],
    // green night: (2.4034 + 0.816) = 3.2194; * 1.29 = 4.153026
    ['green', 'night', 4.153026],
    // blue single: (12.6178 + 0.816) = 13.4338; * 1.29 = 17.329602
    ['blue', 'single', 17.329602],
    // red single: (25.2356 + 0.816) = 26.0516; * 1.29 = 33.606564
    ['red', 'single', 33.606564],
    // red day: (28.8407 + 0.816) = 29.6567; * 1.29 = 38.257143
    ['red', 'day', 38.257143],
    // red night: (7.2102 + 0.816) = 8.0262; * 1.29 = 10.353798
    ['red', 'night', 10.353798],
  ] as const)('%s / %s = %d RSD/kWh', (zone, tariff, expected) => {
    expect(effectivePrice(zone, tariff)).toBeCloseTo(expected, 5)
  })

  it('applies VAT on top of excise, not VAT alone', () => {
    const base = 8.4119 + 0.801 + 0.015
    expect(effectivePrice('green', 'single')).toBeGreaterThan(base * 1.2)
    expect(effectivePrice('green', 'single')).toBeCloseTo(base * 1.075 * 1.2, 9)
  })

  it('is strictly increasing with zone for each tariff', () => {
    for (const t of ['single', 'day', 'night'] as const) {
      expect(effectivePrice('green', t)).toBeLessThan(effectivePrice('blue', t))
      expect(effectivePrice('blue', t)).toBeLessThan(effectivePrice('red', t))
    }
  })
})

describe('energyPerPeriod', () => {
  it('uses 7, 365/12 and 365 days', () => {
    expect(DAYS_PER_PERIOD.week).toBe(7)
    expect(DAYS_PER_PERIOD.month).toBeCloseTo(30.416667, 6)
    expect(DAYS_PER_PERIOD.year).toBe(365)
  })

  it('multiplies power by hours and days', () => {
    // 2 kW * 3 h = 6 kWh/day -> week 42, month 6 * 365/12 = 182.5, year 2190.
    const e = energyPerPeriod(2, 3)
    expect(e.week).toBeCloseTo(42, 10)
    expect(e.month).toBeCloseTo(182.5, 10)
    expect(e.year).toBeCloseTo(2190, 10)
  })

  it('handles a 24/7 100 W device (0.1 kW, 24 h)', () => {
    // 2.4 kWh/day: week 16.8, year 876.
    const e = energyPerPeriod(0.1, 24)
    expect(e.week).toBeCloseTo(16.8, 10)
    expect(e.year).toBeCloseTo(876, 10)
  })

  it('returns zeros for zero power or zero hours', () => {
    expect(energyPerPeriod(0, 5)).toEqual({ week: 0, month: 0, year: 0 })
    expect(energyPerPeriod(5, 0)).toEqual({ week: 0, month: 0, year: 0 })
  })
})

describe('toKW', () => {
  it('converts watts to kilowatts and passes kW through', () => {
    expect(toKW(1500, 'W')).toBe(1.5)
    expect(toKW(1500, 'kW')).toBe(1500)
    expect(toKW(0, 'W')).toBe(0)
    expect(toKW(60, 'W')).toBeCloseTo(0.06, 12)
  })
})

describe('formatKWh / formatRSD', () => {
  it('uses Serbian separators with two decimals', () => {
    expect(formatRSD(1234.5)).toBe('1.234,50')
    expect(formatKWh(1234567.891)).toBe('1.234.567,89')
    expect(formatRSD(0)).toBe('0,00')
    expect(formatRSD(7)).toBe('7,00')
    expect(formatRSD(0.5)).toBe('0,50')
    expect(formatRSD(-12.3)).toBe('-12,30')
  })

  it('rounds to two decimals', () => {
    // 11.903991 RSD/kWh (green single) -> 11,90
    expect(formatRSD(effectivePrice('green', 'single'))).toBe('11,90')
    expect(formatRSD(2.006)).toBe('2,01')
  })
})
