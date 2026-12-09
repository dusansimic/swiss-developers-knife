import { describe, expect, it } from 'vitest'
import {
  calculateIpv6,
  DEFAULT_IPV6_FORMAT,
  formatIpv6,
  ipv6Netmask,
  ipv6PrefixOptions,
  parseIpv6,
} from '@/lib/ipv6'

const MAX_128 = (1n << 128n) - 1n

describe('parseIpv6', () => {
  it('parses the unspecified and loopback addresses', () => {
    expect(parseIpv6('::')).toBe(0n)
    expect(parseIpv6('::1')).toBe(1n)
    expect(parseIpv6('0:0:0:0:0:0:0:1')).toBe(1n)
  })

  it('parses a full address', () => {
    expect(parseIpv6('2001:0db8:0000:0000:0000:0000:0000:0001')).toBe(
      (0x2001_0db8n << 96n) | 1n,
    )
  })

  it('expands :: in the middle, at the start and at the end', () => {
    expect(parseIpv6('2001:db8::1')).toBe((0x2001_0db8n << 96n) | 1n)
    expect(parseIpv6('fe80::')).toBe(0xfe80n << 112n)
    expect(parseIpv6('1::')).toBe(1n << 112n)
    expect(parseIpv6('::ffff')).toBe(0xffffn)
  })

  it('is case-insensitive', () => {
    expect(parseIpv6('2001:DB8::ABCD')).toBe(parseIpv6('2001:db8::abcd'))
  })

  it('allows :: to replace a single group', () => {
    // RFC 4291 permits "one or more groups"; 7 explicit groups + :: = 8.
    expect(parseIpv6('1:2:3:4:5:6:7::')).toBe(parseIpv6('1:2:3:4:5:6:7:0'))
    expect(parseIpv6('::2:3:4:5:6:7:8')).toBe(parseIpv6('0:2:3:4:5:6:7:8'))
  })

  it('parses an embedded IPv4 tail (RFC 4291 2.2 form 3)', () => {
    // ::ffff:192.0.2.1 -> 192.0.2.1 = 0xc0000201
    expect(parseIpv6('::ffff:192.0.2.1')).toBe(0xffff_c000_0201n)
    expect(parseIpv6('::1.2.3.4')).toBe(0x0102_0304n)
    expect(parseIpv6('64:ff9b::192.0.2.33')).toBe(
      (0x0064_ff9bn << 96n) | 0xc000_0221n,
    )
    expect(parseIpv6('0:0:0:0:0:0:13.1.68.3')).toBe(0x0d01_4403n)
  })

  it('trims whitespace', () => {
    expect(parseIpv6('  ::1 ')).toBe(1n)
  })

  it('parses the all-ones address', () => {
    expect(parseIpv6('ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')).toBe(MAX_128)
  })

  it.each([
    [''],
    ['   '],
    [':'],
    [':::'],
    ['1::2::3'],
    ['12345::'],
    ['g::1'],
    ['1:2:3:4:5:6:7'],
    ['1:2:3:4:5:6:7:8:9'],
    [':1:2:3:4:5:6:7'],
    ['1:2:3:4:5:6:7:'],
    ['1:2:3:4:5:6:7::8'],
    ['1:2:3:4:5:6:7:8::'],
    ['fe80::1%eth0'],
    ['::1.2.3'],
    ['::1.2.3.256'],
    ['::1.2.3.4.5'],
    ['1.2.3.4'],
    ['2001:db8::/32'],
  ])('throws on %j', (input) => {
    expect(() => parseIpv6(input)).toThrow()
  })
})

describe('formatIpv6', () => {
  const addr = (s: string) => parseIpv6(s)

  describe('compressed (RFC 5952)', () => {
    it.each([
      // RFC 5952 section 4.1: strip leading zeros.
      ['2001:0db8:0000:0000:0000:0000:0000:0001', '2001:db8::1'],
      // RFC 5952 section 4.2.1: shorten as much as possible.
      ['2001:db8:0:0:0:0:2:1', '2001:db8::2:1'],
      // RFC 5952 section 4.2.2: never compress a single zero group.
      ['2001:db8:0:1:1:1:1:1', '2001:db8:0:1:1:1:1:1'],
      // RFC 5952 section 4.2.3: longest run wins ...
      ['2001:0:0:1:0:0:0:1', '2001:0:0:1::1'],
      ['2001:db8:0:0:1:0:0:0', '2001:db8:0:0:1::'],
      // ... and on a tie the first run wins.
      ['2001:db8:0:0:1:0:0:1', '2001:db8::1:0:0:1'],
      // Edge placements.
      ['0:0:0:0:0:0:0:0', '::'],
      ['0:0:0:0:0:0:0:1', '::1'],
      ['1:0:0:0:0:0:0:0', '1::'],
      ['1:0:0:0:0:0:0:1', '1::1'],
      ['0:0:1:0:0:0:0:0', '0:0:1::'],
      // No zero groups at all.
      ['1:2:3:4:5:6:7:8', '1:2:3:4:5:6:7:8'],
      // Two-zero run is compressed (length >= 2).
      ['1:0:0:2:3:4:5:6', '1::2:3:4:5:6'],
    ])('%s -> %s', (input, expected) => {
      expect(formatIpv6(addr(input), 'compressed')).toBe(expected)
    })

    it('uses lowercase hex (RFC 5952 section 4.3)', () => {
      expect(formatIpv6(addr('2001:DB8:ABCD::EF'), 'compressed')).toBe(
        '2001:db8:abcd::ef',
      )
    })

    it('is the default format', () => {
      expect(DEFAULT_IPV6_FORMAT).toBe('compressed')
    })

    it('formats the extremes', () => {
      expect(formatIpv6(0n, 'compressed')).toBe('::')
      expect(formatIpv6(MAX_128, 'compressed')).toBe(
        'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
      )
    })
  })

  it('noLeadingZero keeps all groups, drops leading zeros', () => {
    expect(formatIpv6(addr('2001:db8::1'), 'noLeadingZero')).toBe(
      '2001:db8:0:0:0:0:0:1',
    )
    expect(formatIpv6(0n, 'noLeadingZero')).toBe('0:0:0:0:0:0:0:0')
  })

  it('full pads every group to four digits', () => {
    expect(formatIpv6(addr('2001:db8::1'), 'full')).toBe(
      '2001:0db8:0000:0000:0000:0000:0000:0001',
    )
    expect(formatIpv6(0n, 'full')).toBe(
      '0000:0000:0000:0000:0000:0000:0000:0000',
    )
  })

  it('round-trips through parseIpv6 in every format', () => {
    const samples = [
      '::',
      '::1',
      '2001:db8::1',
      'fe80::1ff:fe23:4567:890a',
      'ff02::1:ff00:0',
      '1:0:0:2:0:0:0:3',
      'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
    ]
    for (const s of samples) {
      for (const f of ['compressed', 'noLeadingZero', 'full'] as const) {
        expect(parseIpv6(formatIpv6(parseIpv6(s), f))).toBe(parseIpv6(s))
      }
    }
  })
})

describe('ipv6Netmask', () => {
  it.each([
    [0, '::'],
    [1, '8000::'],
    [4, 'f000::'],
    [16, 'ffff::'],
    [48, 'ffff:ffff:ffff::'],
    [64, 'ffff:ffff:ffff:ffff::'],
    [127, 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:fffe'],
    [128, 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'],
  ])('/%i is %s', (prefix, mask) => {
    expect(ipv6Netmask(prefix, 'compressed')).toBe(mask)
  })

  it('honours the format', () => {
    expect(ipv6Netmask(64, 'full')).toBe(
      'ffff:ffff:ffff:ffff:0000:0000:0000:0000',
    )
  })
})

describe('ipv6PrefixOptions', () => {
  it('lists /0 to /128', () => {
    const options = ipv6PrefixOptions('compressed')
    expect(options).toHaveLength(129)
    expect(options[0]).toEqual({ prefix: 0, netmask: '::' })
    expect(options[128]?.netmask).toBe(
      'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
    )
  })

  it('has masks with exactly `prefix` leading one bits', () => {
    for (const { prefix, netmask } of ipv6PrefixOptions('full')) {
      const bits = parseIpv6(netmask).toString(2).padStart(128, '0')
      expect(bits).toBe('1'.repeat(prefix) + '0'.repeat(128 - prefix))
    }
  })
})

describe('calculateIpv6', () => {
  it('computes a /64', () => {
    const r = calculateIpv6('2001:db8:abcd:12::1', 64, 'compressed')
    expect(r.networkAddress).toBe('2001:db8:abcd:12::')
    expect(r.startAddress).toBe('2001:db8:abcd:12::')
    expect(r.endAddress).toBe('2001:db8:abcd:12:ffff:ffff:ffff:ffff')
    expect(r.netmask).toBe('ffff:ffff:ffff:ffff::')
    expect(r.prefix).toBe(64)
  })

  it('computes a /48 from a host address', () => {
    const r = calculateIpv6('2001:db8:1:2:3:4:5:6', 48, 'compressed')
    expect(r.networkAddress).toBe('2001:db8:1::')
    expect(r.endAddress).toBe('2001:db8:1:ffff:ffff:ffff:ffff:ffff')
  })

  it('computes a non-nibble-aligned prefix (/61)', () => {
    // 2001:db8:0:7::/61: 4th group is 0x0007, keep top 13 bits of 16 ->
    // mask 0xfff8, network group 0x0000, last group 0x0007.
    const r = calculateIpv6('2001:db8:0:7::1', 61, 'compressed')
    expect(r.networkAddress).toBe('2001:db8::')
    expect(r.endAddress).toBe('2001:db8:0:7:ffff:ffff:ffff:ffff')
    expect(r.netmask).toBe('ffff:ffff:ffff:fff8::')
  })

  it('handles /128 as a single address', () => {
    const r = calculateIpv6('2001:db8::dead:beef', 128, 'compressed')
    expect(r.networkAddress).toBe('2001:db8::dead:beef')
    expect(r.startAddress).toBe(r.endAddress)
    expect(r.rangeStart).toBe(r.rangeEnd)
    expect(r.netmask).toBe('ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')
  })

  it('handles /0 as the whole space', () => {
    const r = calculateIpv6('2001:db8::1', 0, 'compressed')
    expect(r.networkAddress).toBe('::')
    expect(r.netmask).toBe('::')
    expect(r.endAddress).toBe('ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')
    expect(r.rangeStart).toBe(0n)
    expect(r.rangeEnd).toBe(MAX_128)
  })

  it('range size equals 2^(128-prefix) for every prefix', () => {
    for (let p = 0; p <= 128; p++) {
      const r = calculateIpv6(
        '2001:db8:1234:5678:9abc:def0:1234:5678',
        p,
        'full',
      )
      expect(r.rangeEnd - r.rangeStart + 1n).toBe(1n << BigInt(128 - p))
      expect(r.rangeStart % (1n << BigInt(128 - p))).toBe(0n)
    }
  })

  it('formats results in the requested format', () => {
    const r = calculateIpv6('2001:db8::1', 32, 'full')
    expect(r.networkAddress).toBe('2001:0db8:0000:0000:0000:0000:0000:0000')
    expect(r.endAddress).toBe('2001:0db8:ffff:ffff:ffff:ffff:ffff:ffff')
    const n = calculateIpv6('2001:db8::1', 32, 'noLeadingZero')
    expect(n.networkAddress).toBe('2001:db8:0:0:0:0:0:0')
  })

  it('throws on a bad prefix', () => {
    for (const p of [-1, 129, 1.5, Number.NaN]) {
      expect(() => calculateIpv6('::1', p, 'compressed')).toThrow(/Prefix/)
    }
  })

  it('throws on a bad address', () => {
    expect(() => calculateIpv6('nope', 64, 'compressed')).toThrow()
    expect(() => calculateIpv6('', 64, 'compressed')).toThrow()
  })
})
