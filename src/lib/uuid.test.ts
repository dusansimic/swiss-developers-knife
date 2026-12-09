import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  generateV1,
  generateV4,
  generateV5,
  generateV7,
  MAX_UUID,
  NAMESPACES,
  NIL_UUID,
  parseMac,
} from '@/lib/uuid'

const FORMAT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

afterEach(() => {
  vi.useRealTimers()
})

describe('constants', () => {
  it('has NIL and MAX', () => {
    expect(NIL_UUID).toBe('00000000-0000-0000-0000-000000000000')
    expect(MAX_UUID).toBe('ffffffff-ffff-ffff-ffff-ffffffffffff')
  })
  it('has RFC 9562 Appendix C namespaces', () => {
    expect(NAMESPACES.DNS).toBe('6ba7b810-9dad-11d1-80b4-00c04fd430c8')
    expect(NAMESPACES.URL).toBe('6ba7b811-9dad-11d1-80b4-00c04fd430c8')
    expect(NAMESPACES.OID).toBe('6ba7b812-9dad-11d1-80b4-00c04fd430c8')
    expect(NAMESPACES.X500).toBe('6ba7b814-9dad-11d1-80b4-00c04fd430c8')
  })
})

describe('parseMac', () => {
  it('parses colon and dash forms', () => {
    const expected = Uint8Array.of(0x00, 0x1a, 0x2b, 0x3c, 0x4d, 0x5e)
    expect(parseMac('00:1a:2b:3c:4d:5e')).toEqual(expected)
    expect(parseMac('00-1A-2B-3C-4D-5E')).toEqual(expected)
    expect(parseMac('  00:1a:2b:3c:4d:5e ')).toEqual(expected)
  })
  it.each([
    '',
    '00:1a:2b:3c:4d',
    '00:1a:2b:3c:4d:5e:6f',
    '00:1a-2b:3c:4d:5e',
    '00:1a:2b:3c:4d:zz',
    '001a2b3c4d5e',
  ])('rejects %j', (bad) => {
    expect(() => parseMac(bad)).toThrow(/Invalid MAC address/)
  })
})

describe('generateV4', () => {
  it('has version 4 and RFC variant', () => {
    for (let i = 0; i < 50; i++) {
      const id = generateV4()
      expect(id).toMatch(FORMAT)
      expect(id[14]).toBe('4')
      expect('89ab').toContain(id[19] as string)
    }
  })
  it('is unique', () => {
    expect(generateV4()).not.toBe(generateV4())
  })
})

describe('generateV7', () => {
  it('has version 7, variant bits and the current time in the first 48 bits', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2024-01-02T03:04:05.678Z'))
    const id = generateV7()
    expect(id).toMatch(FORMAT)
    expect(id[14]).toBe('7')
    expect('89ab').toContain(id[19] as string)
    const ms = Number.parseInt(id.replace('-', '').slice(0, 12), 16)
    expect(ms).toBe(Date.parse('2024-01-02T03:04:05.678Z'))
  })
  it('is sortable by creation time', () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_700_000_000_000)
    const a = generateV7()
    vi.setSystemTime(1_700_000_001_000)
    const b = generateV7()
    expect(a < b).toBe(true)
  })
})

describe('generateV1', () => {
  it('has version 1 and RFC variant', () => {
    const id = generateV1()
    expect(id).toMatch(FORMAT)
    expect(id[14]).toBe('1')
    expect('89ab').toContain(id[19] as string)
  })
  it('uses the supplied MAC as node', () => {
    expect(generateV1('00:1a:2b:3c:4d:5e').endsWith('-001a2b3c4d5e')).toBe(true)
  })
  it('treats blank MAC as unset', () => {
    expect(generateV1('  ')).toMatch(FORMAT)
  })
  it('throws on invalid MAC', () => {
    expect(() => generateV1('nope')).toThrow(/Invalid MAC/)
  })
})

describe('generateV5', () => {
  it('matches known vectors (verified with Python uuid5)', () => {
    expect(generateV5('www.example.com', NAMESPACES.DNS)).toBe(
      '2ed6657d-e927-568b-95e1-2665a8aea6a2',
    )
    expect(generateV5('https://example.com', NAMESPACES.URL)).toBe(
      '4fd35a71-71ef-5a55-a9d9-aa75c889a6d0',
    )
  })
  it('is deterministic with version 5', () => {
    const a = generateV5('x', NAMESPACES.DNS)
    expect(a).toBe(generateV5('x', NAMESPACES.DNS))
    expect(a[14]).toBe('5')
    expect('89ab').toContain(a[19] as string)
  })
  it('trims the namespace', () => {
    expect(generateV5('www.example.com', ` ${NAMESPACES.DNS} `)).toBe(
      '2ed6657d-e927-568b-95e1-2665a8aea6a2',
    )
  })
  it('rejects invalid namespace', () => {
    expect(() => generateV5('x', 'not-a-uuid')).toThrow(
      'Namespace must be a valid UUID.',
    )
    expect(() => generateV5('x', '')).toThrow(/valid UUID/)
  })
})
