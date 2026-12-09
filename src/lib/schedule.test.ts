import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expandField,
  fieldSingle,
  formatCron,
  formatSystemd,
  hasDowDomConflict,
  parseCron,
  parseSystemd,
  type Schedule,
  withField,
  withValues,
} from '@/lib/schedule'

afterEach(() => {
  vi.useRealTimers()
})

const WILD = { wildcard: true } as const
const val = (value: number) =>
  ({ wildcard: false, parts: [{ kind: 'value', value }] }) as const

describe('parseCron', () => {
  it('parses a simple expression', () => {
    expect(parseCron('30 4 * * *')).toEqual({
      minute: val(30),
      hour: val(4),
      dom: WILD,
      month: WILD,
      dow: WILD,
    })
  })

  it('parses lists, ranges and steps', () => {
    const s = parseCron('*/15 8-17 1,15 jan-mar 1-5/2')
    expect(s.minute).toEqual({
      wildcard: false,
      parts: [{ kind: 'step', from: null, to: null, step: 15 }],
    })
    expect(s.hour).toEqual({
      wildcard: false,
      parts: [{ kind: 'range', from: 8, to: 17 }],
    })
    expect(s.dom).toEqual({
      wildcard: false,
      parts: [
        { kind: 'value', value: 1 },
        { kind: 'value', value: 15 },
      ],
    })
    expect(s.month).toEqual({
      wildcard: false,
      parts: [{ kind: 'range', from: 1, to: 3 }],
    })
    expect(s.dow).toEqual({
      wildcard: false,
      parts: [{ kind: 'step', from: 1, to: 5, step: 2 }],
    })
  })

  it('supports weekday names and 7 as Sunday', () => {
    expect(parseCron('0 0 * * Mon').dow).toEqual(val(1))
    expect(parseCron('0 0 * * 7').dow).toEqual(val(7))
  })

  it('expands macros', () => {
    expect(parseCron('@daily')).toEqual(parseCron('0 0 * * *'))
    expect(parseCron('@hourly')).toEqual(parseCron('0 * * * *'))
    expect(parseCron('@weekly')).toEqual(parseCron('0 0 * * 0'))
    expect(parseCron('@monthly')).toEqual(parseCron('0 0 1 * *'))
    expect(parseCron('@yearly')).toEqual(parseCron('0 0 1 1 *'))
    expect(parseCron('@ANNUALLY')).toEqual(parseCron('0 0 1 1 *'))
  })

  it('tolerates extra whitespace', () => {
    expect(parseCron('  0   0  * *  * ')).toEqual(parseCron('0 0 * * *'))
  })

  it('rejects wrong field counts', () => {
    expect(() => parseCron('* * * *')).toThrow(/5 fields/)
    expect(() => parseCron('* * * * * *')).toThrow(/5 fields/)
    expect(() => parseCron('')).toThrow()
  })

  it('rejects out-of-range values', () => {
    expect(() => parseCron('60 * * * *')).toThrow(/out of range/)
    expect(() => parseCron('* 24 * * *')).toThrow(/out of range/)
    expect(() => parseCron('* * 0 * *')).toThrow(/out of range/)
    expect(() => parseCron('* * 32 * *')).toThrow(/out of range/)
    expect(() => parseCron('* * * 13 *')).toThrow(/out of range/)
    expect(() => parseCron('* * * * 8')).toThrow(/out of range/)
  })

  it('rejects bad tokens and steps', () => {
    expect(() => parseCron('a * * * *')).toThrow(/Invalid value/)
    expect(() => parseCron('*/0 * * * *')).toThrow(/Invalid step/)
    expect(() => parseCron('*/x * * * *')).toThrow(/Invalid step/)
    expect(() => parseCron('1/2/3 * * * *')).toThrow(/Invalid field/)
    expect(() => parseCron('5- * * * *')).toThrow()
    expect(() => parseCron('0 0 * * foo')).toThrow()
    expect(() => parseCron('1,,2 * * * *')).toThrow()
  })

  it('accepts boundary values', () => {
    expect(() => parseCron('0 0 1 1 0')).not.toThrow()
    expect(() => parseCron('59 23 31 12 7')).not.toThrow()
  })
})

describe('formatCron', () => {
  it.each([
    '30 4 * * *',
    '*/15 8-17 1,15 1-3 1-5/2',
    '0 0 * * 7',
    '5/10 * * * *',
    '* * * * *',
  ])('round-trips %s', (expr) => {
    expect(formatCron(parseCron(expr))).toBe(expr)
  })

  it('normalises names to numbers', () => {
    expect(formatCron(parseCron('0 0 * jan Mon'))).toBe('0 0 * 1 1')
  })
})

describe('parseSystemd', () => {
  it('parses a full expression', () => {
    expect(parseSystemd('*-*-* 04:30:00')).toEqual(parseCron('30 4 * * *'))
  })

  it('parses weekday prefixes and ranges', () => {
    const s = parseSystemd('Mon..Fri *-*-* 09:00:00')
    expect(s.dow).toEqual({
      wildcard: false,
      parts: [{ kind: 'range', from: 1, to: 5 }],
    })
    expect(parseSystemd('Sat,Sun *-*-* 00:00:00').dow).toEqual({
      wildcard: false,
      parts: [
        { kind: 'value', value: 6 },
        { kind: 'value', value: 0 },
      ],
    })
  })

  it('parses steps and ranges in time and date fields', () => {
    const s = parseSystemd('*-*-1..15 */2:00/10:00')
    expect(s.dom).toEqual({
      wildcard: false,
      parts: [{ kind: 'range', from: 1, to: 15 }],
    })
    expect(s.hour).toEqual({
      wildcard: false,
      parts: [{ kind: 'step', from: null, to: null, step: 2 }],
    })
    expect(s.minute).toEqual({
      wildcard: false,
      parts: [{ kind: 'step', from: 0, to: null, step: 10 }],
    })
  })

  it('accepts Month-Day dates', () => {
    const s = parseSystemd('12-25 08:00')
    expect(s.month).toEqual(val(12))
    expect(s.dom).toEqual(val(25))
  })

  it('expands shorthand aliases', () => {
    expect(parseSystemd('daily')).toEqual(parseCron('0 0 * * *'))
    expect(parseSystemd('hourly')).toEqual(parseCron('0 * * * *'))
    expect(parseSystemd('minutely')).toEqual(parseCron('* * * * *'))
    expect(parseSystemd('weekly')).toEqual(parseCron('0 0 * * 1'))
    expect(parseSystemd('monthly')).toEqual(parseCron('0 0 1 * *'))
    expect(parseSystemd('yearly')).toEqual(parseCron('0 0 1 1 *'))
    expect(parseSystemd('quarterly')).toEqual(parseCron('0 0 1 1,4,7,10 *'))
    expect(parseSystemd('semiannually')).toEqual(parseCron('0 0 1 1,7 *'))
    expect(parseSystemd('DAILY')).toEqual(parseCron('0 0 * * *'))
  })

  it('rejects empty and invalid input', () => {
    expect(() => parseSystemd('')).toThrow(/Empty/)
    expect(() => parseSystemd('   ')).toThrow(/Empty/)
    expect(() => parseSystemd('*-*-* 25:00:00')).toThrow(/out of range/)
    expect(() => parseSystemd('*-*-* 00:61:00')).toThrow(/out of range/)
    expect(() => parseSystemd('*-*-32 00:00')).toThrow(/out of range/)
    expect(() => parseSystemd('1-2-3-4 00:00')).toThrow(/Invalid date/)
    expect(() => parseSystemd('2025')).toThrow(/Invalid date/)
    expect(() => parseSystemd('Foo *-*-* 00:00')).toThrow()
  })
})

describe('formatSystemd', () => {
  it('formats a plain schedule', () => {
    expect(formatSystemd(parseCron('30 4 * * *'))).toBe('*-*-* 04:30:00')
  })

  it('prefixes weekdays by name', () => {
    expect(formatSystemd(parseCron('0 9 * * 1-5'))).toBe(
      'Mon..Fri *-*-* 09:00:00',
    )
    expect(formatSystemd(parseCron('0 0 * * 7'))).toBe('Sun *-*-* 00:00:00')
    expect(formatSystemd(parseCron('0 0 * * 0,6'))).toBe(
      'Sun,Sat *-*-* 00:00:00',
    )
  })

  it('formats steps', () => {
    expect(formatSystemd(parseCron('*/15 * * * *'))).toBe('*-*-* *:*/15:00')
  })

  it('round-trips through parseSystemd', () => {
    for (const expr of [
      '*-*-* 04:30:00',
      'Mon..Fri *-*-* 09:00:00',
      '*-12-25 08:00:00',
      '*-*-01,15 *:00/10:00',
    ]) {
      expect(formatSystemd(parseSystemd(expr))).toBe(expr)
    }
  })

  it('agrees with cron on conversion', () => {
    const expr = '0 */6 1 1,7 *'
    const s = parseCron(expr)
    expect(formatCron(parseSystemd(formatSystemd(s)))).toBe(expr)
  })
})

describe('picker helpers', () => {
  const s = parseCron('30 4 * * *')

  it('fieldSingle returns single values only', () => {
    expect(fieldSingle(s.minute)).toBe(30)
    expect(fieldSingle(s.dom)).toBeNull()
    expect(fieldSingle(parseCron('1,2 * * * *').minute)).toBeNull()
    expect(fieldSingle(parseCron('1-2 * * * *').minute)).toBeNull()
  })

  it('withField sets or clears a field without mutating', () => {
    const next = withField(s, 'minute', 5)
    expect(fieldSingle(next.minute)).toBe(5)
    expect(fieldSingle(s.minute)).toBe(30)
    expect(withField(s, 'minute', null).minute).toEqual(WILD)
  })

  it('withValues dedupes and sorts', () => {
    const next = withValues(s, 'hour', [5, 1, 5, 3])
    expect(formatCron(next)).toBe('30 1,3,5 * * *')
    expect(withValues(s, 'hour', []).hour).toEqual(WILD)
  })

  it('expandField expands parts within bounds', () => {
    expect(expandField(WILD, 0, 59)).toBeNull()
    expect(expandField(parseCron('*/15 * * * *').minute, 0, 59)).toEqual([
      0, 15, 30, 45,
    ])
    expect(expandField(parseCron('10-20/5 * * * *').minute, 0, 59)).toEqual([
      10, 15, 20,
    ])
    expect(expandField(parseCron('5/20 * * * *').minute, 0, 59)).toEqual([
      5, 25, 45,
    ])
    expect(expandField(parseCron('1,3-5 * * * *').minute, 0, 59)).toEqual([
      1, 3, 4, 5,
    ])
  })

  it('expandField filters values outside the window', () => {
    expect(expandField(parseCron('0-10 * * * *').minute, 5, 8)).toEqual([
      5, 6, 7, 8,
    ])
  })

  it('hasDowDomConflict needs both restricted', () => {
    expect(hasDowDomConflict(parseCron('0 0 1 * 1'))).toBe(true)
    expect(hasDowDomConflict(parseCron('0 0 1 * *'))).toBe(false)
    expect(hasDowDomConflict(parseCron('0 0 * * 1'))).toBe(false)
  })
})

describe('time independence', () => {
  it('parsing does not depend on the system clock', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2024-02-29T23:59:59Z'))
    const a: Schedule = parseCron('0 0 29 2 *')
    vi.setSystemTime(new Date('2031-12-31T00:00:00Z'))
    expect(parseCron('0 0 29 2 *')).toEqual(a)
  })
})
