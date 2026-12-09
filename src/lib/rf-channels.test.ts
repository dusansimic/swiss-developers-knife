import { describe, expect, it } from 'vitest'
import {
  formatMHz,
  generateChannels,
  MAX_CHANNELS,
  STEP_PRESETS_KHZ,
} from '@/lib/rf-channels'

// Note: the module is a generic evenly-spaced channel plan generator, not an
// IEEE 802.11 channel table. The 802.11 cases below only check that evenly
// spaced plans reproduce the standard center frequencies.

describe('formatMHz', () => {
  it.each([
    [0, '0'],
    [100_000_000, '100'],
    [2_412_000_000, '2412'],
    [446_006_250, '446.00625'],
    [446_100_000, '446.1'],
    [1, '0.000001'],
    [5_955_000_000, '5955'],
  ])('%i Hz -> %s MHz', (hz, mhz) => {
    expect(formatMHz(hz)).toBe(mhz)
  })
})

describe('generateChannels', () => {
  it('numbers channels from 1 and returns hertz and MHz', () => {
    const ch = generateChannels(100, 25, 3)
    expect(ch).toEqual([
      { index: 1, hz: 100_000_000, mhz: '100' },
      { index: 2, hz: 100_025_000, mhz: '100.025' },
      { index: 3, hz: 100_050_000, mhz: '100.05' },
    ])
  })

  it('reproduces PMR446 12.5 kHz channels (ETSI EN 300 296)', () => {
    // PMR446 channel 1 = 446.00625 MHz, channel 8 = 446.09375 MHz.
    const ch = generateChannels(446.00625, 12.5, 8)
    expect(ch[0]).toMatchObject({ index: 1, hz: 446_006_250 })
    expect(ch[1]?.mhz).toBe('446.01875')
    expect(ch[7]).toMatchObject({ index: 8, hz: 446_093_750, mhz: '446.09375' })
  })

  it('reproduces the 802.11 2.4 GHz plan (5 MHz spacing, 2407 + 5n)', () => {
    // IEEE 802.11-2020 clause 17.3.8.4.2: fc = 2407 + 5 * n MHz, n = 1..13.
    const ch = generateChannels(2412, 5000, 13)
    ch.forEach((c, i) => {
      expect(c.hz).toBe((2407 + 5 * (i + 1)) * 1_000_000)
    })
    expect(ch[0]?.mhz).toBe('2412')
    expect(ch[5]?.mhz).toBe('2437')
    expect(ch[12]?.mhz).toBe('2472')
  })

  it('reproduces 5 GHz 20 MHz channels 36, 40, 44, 48 (5000 + 5n)', () => {
    const ch = generateChannels(5180, 20_000, 4)
    expect(ch.map((c) => c.mhz)).toEqual(['5180', '5200', '5220', '5240'])
    expect(ch.map((c) => (c.hz / 1e6 - 5000) / 5)).toEqual([36, 40, 44, 48])
  })

  it('reproduces 6 GHz 20 MHz channels 1, 5, 9 (5950 + 5n)', () => {
    const ch = generateChannels(5955, 20_000, 3)
    expect(ch.map((c) => c.mhz)).toEqual(['5955', '5975', '5995'])
  })

  it('does not drift with a 6.25 kHz step over many channels', () => {
    const ch = generateChannels(100, 6.25, MAX_CHANNELS)
    expect(ch).toHaveLength(1000)
    // 100 MHz + 999 * 6250 Hz = 106 243 750 Hz exactly.
    expect(ch[999]?.hz).toBe(106_243_750)
    for (const c of ch) {
      expect(Number.isInteger(c.hz)).toBe(true)
    }
    ch.forEach((c, i) => {
      expect(c.hz).toBe(100_000_000 + i * 6250)
    })
  })

  it('accepts every preset step', () => {
    for (const step of STEP_PRESETS_KHZ) {
      const ch = generateChannels(433.05, step, 2)
      expect(ch[1]?.hz).toBe(433_050_000 + step * 1000)
    }
  })

  it('accepts a single channel and the maximum count', () => {
    expect(generateChannels(1, 1, 1)).toHaveLength(1)
    expect(generateChannels(1, 1, MAX_CHANNELS)).toHaveLength(MAX_CHANNELS)
  })

  it.each([
    0,
    -5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ])('rejects start frequency %s', (start) => {
    expect(() => generateChannels(start, 25, 2)).toThrow(/frequency/)
  })

  it.each([
    0,
    -12.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ])('rejects step %s', (step) => {
    expect(() => generateChannels(100, step, 2)).toThrow(/Step/)
  })

  it.each([
    0,
    -1,
    1.5,
    MAX_CHANNELS + 1,
    Number.NaN,
  ])('rejects channel count %s', (count) => {
    expect(() => generateChannels(100, 25, count)).toThrow(/channels/)
  })
})
