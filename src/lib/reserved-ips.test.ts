import { describe, expect, it } from 'vitest'
import { parseIpv4 } from '@/lib/ipv4'
import { parseIpv6 } from '@/lib/ipv6'
import {
  findReservedOverlapsV4,
  findReservedOverlapsV6,
  overlapsPublicV4,
  overlapsPublicV6,
  RESERVED_IPV4,
  RESERVED_IPV6,
} from '@/lib/reserved-ips'

/** CIDRs of reserved IPv4 ranges containing a single address. */
function v4(ip: string): string[] {
  const n = parseIpv4(ip)
  return findReservedOverlapsV4(n, n).map((r) => r.cidr)
}

function v6(ip: string): string[] {
  const n = parseIpv6(ip)
  return findReservedOverlapsV6(n, n).map((r) => r.cidr)
}

describe('reserved range tables', () => {
  it('derives IPv4 bounds from the CIDR (RFC 6890 / RFC 1918 values)', () => {
    const bounds = (cidr: string) => {
      const r = RESERVED_IPV4.find((x) => x.cidr === cidr)
      return r && [r.start, r.end]
    }
    expect(bounds('10.0.0.0/8')).toEqual([
      parseIpv4('10.0.0.0'),
      parseIpv4('10.255.255.255'),
    ])
    expect(bounds('172.16.0.0/12')).toEqual([
      parseIpv4('172.16.0.0'),
      parseIpv4('172.31.255.255'),
    ])
    expect(bounds('100.64.0.0/10')).toEqual([
      parseIpv4('100.64.0.0'),
      parseIpv4('100.127.255.255'),
    ])
    expect(bounds('198.18.0.0/15')).toEqual([
      parseIpv4('198.18.0.0'),
      parseIpv4('198.19.255.255'),
    ])
    expect(bounds('255.255.255.255/32')).toEqual([4294967295, 4294967295])
    expect(bounds('240.0.0.0/4')).toEqual([
      parseIpv4('240.0.0.0'),
      parseIpv4('255.255.255.255'),
    ])
  })

  it('derives IPv6 bounds from the CIDR', () => {
    const ula = RESERVED_IPV6.find((r) => r.cidr === 'fc00::/7')
    expect(ula?.start).toBe(parseIpv6('fc00::'))
    expect(ula?.end).toBe(parseIpv6('fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'))
    const lo = RESERVED_IPV6.find((r) => r.cidr === '::1/128')
    expect(lo?.start).toBe(1n)
    expect(lo?.end).toBe(1n)
  })

  it('has well-formed rows: start <= end, aligned, described', () => {
    for (const r of RESERVED_IPV4) {
      expect(r.start).toBeLessThanOrEqual(r.end)
      expect(r.description).not.toBe('')
      const prefix = Number(r.cidr.split('/')[1])
      expect(r.end - r.start + 1).toBe(2 ** (32 - prefix))
    }
    for (const r of RESERVED_IPV6) {
      expect(r.start).toBeLessThanOrEqual(r.end)
      expect(r.description).not.toBe('')
      const prefix = Number(r.cidr.split('/')[1])
      expect(r.end - r.start + 1n).toBe(1n << BigInt(128 - prefix))
    }
  })
})

describe('findReservedOverlapsV4', () => {
  it.each([
    // RFC 1918 private ranges (edges and just outside).
    ['10.0.0.0', '10.0.0.0/8'],
    ['10.255.255.255', '10.0.0.0/8'],
    ['172.16.0.0', '172.16.0.0/12'],
    ['172.31.255.255', '172.16.0.0/12'],
    ['192.168.0.0', '192.168.0.0/16'],
    ['192.168.255.255', '192.168.0.0/16'],
    // RFC 1122 this-network, RFC 1122 loopback, RFC 3927 link-local.
    ['0.0.0.0', '0.0.0.0/8'],
    ['127.0.0.1', '127.0.0.0/8'],
    ['127.255.255.255', '127.0.0.0/8'],
    ['169.254.1.1', '169.254.0.0/16'],
    // RFC 6598 carrier-grade NAT.
    ['100.64.0.0', '100.64.0.0/10'],
    ['100.127.255.255', '100.64.0.0/10'],
    // RFC 5737 documentation ranges.
    ['192.0.2.1', '192.0.2.0/24'],
    ['198.51.100.200', '198.51.100.0/24'],
    ['203.0.113.9', '203.0.113.0/24'],
    // RFC 2544 benchmarking.
    ['198.18.0.1', '198.18.0.0/15'],
    ['198.19.255.255', '198.18.0.0/15'],
    // RFC 6890 IETF protocol assignments.
    ['192.0.0.8', '192.0.0.0/24'],
    // Multicast, MCAST-TEST-NET (RFC 5771 / 6676 era).
    ['224.0.0.1', '224.0.0.0/4'],
    ['239.255.255.250', '224.0.0.0/4'],
    ['233.252.0.1', '233.252.0.0/24'],
    ['240.0.0.1', '240.0.0.0/4'],
    ['255.255.255.255', '255.255.255.255/32'],
  ])('%s is in %s', (ip, cidr) => {
    expect(v4(ip)).toContain(cidr)
  })

  it.each([
    '9.255.255.255',
    '11.0.0.0',
    '172.15.255.255',
    '172.32.0.0',
    '192.167.255.255',
    '192.169.0.0',
    '100.63.255.255',
    '100.128.0.0',
    '198.17.255.255',
    '198.20.0.0',
    '169.253.255.255',
    '169.255.0.0',
    '192.0.1.0',
    '192.0.3.0',
    '1.1.1.1',
    '8.8.8.8',
    '223.255.255.255',
  ])('%s is public (not reserved)', (ip) => {
    expect(v4(ip)).toEqual([])
  })

  it('reports both the 240/4 block and limited broadcast for 255.255.255.255', () => {
    expect(v4('255.255.255.255')).toEqual(['240.0.0.0/4', '255.255.255.255/32'])
  })

  it('reports the more specific MCAST-TEST-NET inside multicast', () => {
    expect(v4('233.252.0.5')).toEqual(['224.0.0.0/4', '233.252.0.0/24'])
  })

  it('returns only cidr and description', () => {
    const [first] = findReservedOverlapsV4(
      parseIpv4('10.0.0.1'),
      parseIpv4('10.0.0.1'),
    )
    expect(Object.keys(first ?? {}).sort()).toEqual(['cidr', 'description'])
    expect(first?.description).toBe('Private network')
  })

  it('matches a block that only partially overlaps', () => {
    // 192.168.1.0/24 sits inside one /16.
    expect(
      findReservedOverlapsV4(
        parseIpv4('192.168.1.0'),
        parseIpv4('192.168.1.255'),
      ).map((r) => r.cidr),
    ).toEqual(['192.168.0.0/16'])
    // 9.255.255.255 - 10.0.0.0 straddles the edge of 10/8.
    expect(
      findReservedOverlapsV4(parseIpv4('9.255.255.255'), parseIpv4('10.0.0.0')),
    ).toHaveLength(1)
  })

  it('returns every range for the whole space', () => {
    expect(findReservedOverlapsV4(0, 4294967295)).toHaveLength(
      RESERVED_IPV4.length,
    )
  })

  it('is inclusive at both ends', () => {
    expect(
      findReservedOverlapsV4(parseIpv4('9.0.0.0'), parseIpv4('10.0.0.0')),
    ).toHaveLength(1)
    expect(
      findReservedOverlapsV4(
        parseIpv4('10.255.255.255'),
        parseIpv4('12.0.0.0'),
      ),
    ).toHaveLength(1)
    expect(
      findReservedOverlapsV4(parseIpv4('9.0.0.0'), parseIpv4('9.255.255.255')),
    ).toHaveLength(0)
  })
})

describe('findReservedOverlapsV6', () => {
  it.each([
    ['::', '::/128'],
    ['::1', '::1/128'],
    ['::ffff:192.0.2.1', '::ffff:0:0/96'],
    ['64:ff9b::1.2.3.4', '64:ff9b::/96'],
    ['64:ff9b:1::1', '64:ff9b:1::/48'],
    ['100::1', '100::/64'],
    ['2001::1', '2001::/32'],
    ['2001:20::1', '2001:20::/28'],
    ['2001:2f:ffff::1', '2001:20::/28'],
    ['2001:db8::1', '2001:db8::/32'],
    ['2001:db8:ffff:ffff:ffff:ffff:ffff:ffff', '2001:db8::/32'],
    ['2002::1', '2002::/16'],
    ['3fff::1', '3fff::/20'],
    ['3fff:fff:ffff::1', '3fff::/20'],
    ['5f00::1', '5f00::/16'],
    // RFC 4193 unique local addresses.
    ['fc00::1', 'fc00::/7'],
    ['fd12:3456:789a::1', 'fc00::/7'],
    ['fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', 'fc00::/7'],
    // RFC 4291 link-local fe80::/10.
    ['fe80::1', 'fe80::/10'],
    ['febf:ffff::1', 'fe80::/10'],
    ['ff02::1', 'ff00::/8'],
  ])('%s is in %s', (ip, cidr) => {
    expect(v6(ip)).toContain(cidr)
  })

  it.each([
    '2001:1::1',
    '2001:30::1',
    '2001:db7::1',
    '2001:db9::1',
    '2003::1',
    '3ffe::1',
    '4000::1',
    'fbff::1',
    'fe00::1',
    'fec0::1',
    '2606:4700:4700::1111',
    '2001:4860:4860::8888',
    '2a00:1450::1',
    '::2',
  ])('%s is public (not reserved)', (ip) => {
    expect(v6(ip)).toEqual([])
  })

  it('returns every range for the whole space', () => {
    expect(findReservedOverlapsV6(0n, (1n << 128n) - 1n)).toHaveLength(
      RESERVED_IPV6.length,
    )
  })
})

describe('overlapsPublicV4', () => {
  const block = (a: string, b: string) =>
    overlapsPublicV4(parseIpv4(a), parseIpv4(b))

  it('is false for blocks fully inside one reserved range', () => {
    expect(block('10.0.0.0', '10.255.255.255')).toBe(false)
    expect(block('192.168.1.0', '192.168.1.255')).toBe(false)
    expect(block('127.0.0.1', '127.0.0.1')).toBe(false)
    expect(block('172.16.0.0', '172.31.255.255')).toBe(false)
  })

  it('is true for ordinary public space', () => {
    expect(block('8.8.8.0', '8.8.8.255')).toBe(true)
    expect(block('1.1.1.1', '1.1.1.1')).toBe(true)
  })

  it('is true for the whole space', () => {
    expect(overlapsPublicV4(0, 4294967295)).toBe(true)
  })

  it('is true when a reserved block has a public head or tail', () => {
    expect(block('9.255.255.255', '10.0.0.0')).toBe(true)
    expect(block('10.255.255.255', '11.0.0.0')).toBe(true)
    expect(block('172.15.255.255', '172.16.0.1')).toBe(true)
  })

  it('is false when adjacent reserved ranges cover the block together', () => {
    // 224.0.0.0/4 (224-239) + 240.0.0.0/4 (240-255) cover 224.0.0.0 - top.
    expect(block('224.0.0.0', '255.255.255.255')).toBe(false)
    // 0.0.0.0/8 then 10.0.0.0/8 are not adjacent: gap in between.
    expect(block('0.0.0.0', '10.0.0.0')).toBe(true)
  })

  it('is false across overlapping reserved ranges (multicast + test net)', () => {
    expect(block('233.252.0.0', '233.252.0.255')).toBe(false)
  })

  it('is true when a gap sits between two reserved ranges', () => {
    // 192.0.2.0/24 and 192.88.99.0/24 are far apart.
    expect(block('192.0.2.0', '192.88.99.255')).toBe(true)
  })
})

describe('overlapsPublicV6', () => {
  const block = (a: string, b: string) =>
    overlapsPublicV6(parseIpv6(a), parseIpv6(b))

  it('is false for blocks inside reserved ranges', () => {
    expect(block('fe80::', 'febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff')).toBe(
      false,
    )
    expect(block('fd00::', 'fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')).toBe(
      false,
    )
    expect(block('2001:db8::', '2001:db8:ffff:ffff:ffff:ffff:ffff:ffff')).toBe(
      false,
    )
    expect(block('::1', '::1')).toBe(false)
  })

  it('is false when two adjacent reserved ranges cover the block', () => {
    // ::/128 and ::1/128 together cover 0..1.
    expect(block('::', '::1')).toBe(false)
  })

  it('is true when the block extends past reserved space', () => {
    expect(block('::', '::2')).toBe(true)
    expect(block('2001:db8::', '2001:db9::')).toBe(true)
    expect(
      block('2606:4700::', '2606:4700:ffff:ffff:ffff:ffff:ffff:ffff'),
    ).toBe(true)
  })

  it('is true for the whole space', () => {
    expect(overlapsPublicV6(0n, (1n << 128n) - 1n)).toBe(true)
  })

  it('is false for the very top of the space (ff00::/8 multicast)', () => {
    expect(block('ff00::', 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')).toBe(
      false,
    )
  })
})
