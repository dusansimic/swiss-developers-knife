import { describe, expect, it } from 'vitest'
import {
  calculateIpv4,
  ipv4Netmask,
  ipv4PrefixOptions,
  parseIpv4,
  toIpv4,
} from '@/lib/ipv4'

describe('parseIpv4', () => {
  it('parses boundary and ordinary addresses to unsigned ints', () => {
    expect(parseIpv4('0.0.0.0')).toBe(0)
    expect(parseIpv4('255.255.255.255')).toBe(4294967295)
    // 1*2^24 + 2*2^16 + 3*2^8 + 4 = 0x01020304
    expect(parseIpv4('1.2.3.4')).toBe(0x01020304)
    // 192*2^24 + 168*2^16 + 1 = 3232235521
    expect(parseIpv4('192.168.0.1')).toBe(3232235521)
    // High bit set must stay unsigned (not negative).
    expect(parseIpv4('128.0.0.0')).toBe(2147483648)
  })

  it('trims surrounding whitespace', () => {
    expect(parseIpv4('  10.0.0.1\n')).toBe(0x0a000001)
  })

  it('accepts leading zeros and reads them as decimal, not octal', () => {
    expect(parseIpv4('001.002.003.004')).toBe(0x01020304)
    expect(parseIpv4('010.0.0.1')).toBe(0x0a000001)
  })

  it.each([
    ['', 'empty'],
    ['1.2.3', 'too few octets'],
    ['1.2.3.4.5', 'too many octets'],
    ['256.0.0.1', 'octet above 255'],
    ['1.2.3.999', 'octet far above 255'],
    ['1..2.3', 'empty octet'],
    ['a.b.c.d', 'letters'],
    ['1.2.3.-4', 'negative'],
    ['1.2.3.+4', 'plus sign'],
    ['1.2.3.0004', 'four digit octet'],
    ['1.2.3.4/24', 'CIDR suffix'],
    ['1.2. 3.4', 'inner space'],
    ['0x1.2.3.4', 'hex'],
  ])('throws on %j (%s)', (input) => {
    expect(() => parseIpv4(input)).toThrow()
  })
})

describe('toIpv4', () => {
  it('formats ints as dotted quads', () => {
    expect(toIpv4(0)).toBe('0.0.0.0')
    expect(toIpv4(4294967295)).toBe('255.255.255.255')
    expect(toIpv4(0x01020304)).toBe('1.2.3.4')
    expect(toIpv4(3232235521)).toBe('192.168.0.1')
  })

  it('round-trips with parseIpv4', () => {
    for (const ip of ['0.0.0.0', '10.20.30.40', '127.0.0.1', '255.0.255.0']) {
      expect(toIpv4(parseIpv4(ip))).toBe(ip)
    }
  })
})

describe('ipv4Netmask', () => {
  it.each([
    [0, '0.0.0.0'],
    [1, '128.0.0.0'],
    [8, '255.0.0.0'],
    [16, '255.255.0.0'],
    [20, '255.255.240.0'],
    [24, '255.255.255.0'],
    [25, '255.255.255.128'],
    [30, '255.255.255.252'],
    [31, '255.255.255.254'],
    [32, '255.255.255.255'],
  ])('/%i is %s', (prefix, mask) => {
    expect(ipv4Netmask(prefix)).toBe(mask)
  })
})

describe('ipv4PrefixOptions', () => {
  it('lists /0 to /32 with matching masks', () => {
    const options = ipv4PrefixOptions()
    expect(options).toHaveLength(33)
    expect(options[0]).toEqual({ prefix: 0, netmask: '0.0.0.0' })
    expect(options[32]).toEqual({ prefix: 32, netmask: '255.255.255.255' })
    options.forEach((o, i) => {
      expect(o.prefix).toBe(i)
      expect(o.netmask).toBe(ipv4Netmask(i))
    })
  })

  it('has masks with exactly `prefix` leading one bits', () => {
    for (const { prefix, netmask } of ipv4PrefixOptions()) {
      const bits = parseIpv4(netmask).toString(2).padStart(32, '0')
      expect(bits).toBe('1'.repeat(prefix) + '0'.repeat(32 - prefix))
    }
  })
})

describe('calculateIpv4', () => {
  it('computes a /24', () => {
    // 10.1.2.3/24: block 10.1.2.0 - 10.1.2.255, 256 - 2 = 254 hosts.
    expect(calculateIpv4('10.1.2.3', 24)).toEqual({
      prefix: 24,
      networkAddress: '10.1.2.0',
      netmask: '255.255.255.0',
      broadcastAddress: '10.1.2.255',
      startAddress: '10.1.2.1',
      endAddress: '10.1.2.254',
      usableHosts: 254,
      rangeStart: parseIpv4('10.1.2.0'),
      rangeEnd: parseIpv4('10.1.2.255'),
    })
  })

  it('computes a /26 from a host address inside the block', () => {
    // 192.168.1.130/26: block size 64, 130 = 2*64 + 2 -> network .128.
    // Broadcast .191, hosts .129-.190, 64 - 2 = 62.
    const r = calculateIpv4('192.168.1.130', 26)
    expect(r.networkAddress).toBe('192.168.1.128')
    expect(r.netmask).toBe('255.255.255.192')
    expect(r.broadcastAddress).toBe('192.168.1.191')
    expect(r.startAddress).toBe('192.168.1.129')
    expect(r.endAddress).toBe('192.168.1.190')
    expect(r.usableHosts).toBe(62)
  })

  it('computes a /30 with two usable hosts', () => {
    const r = calculateIpv4('203.0.113.5', 30)
    expect(r.networkAddress).toBe('203.0.113.4')
    expect(r.broadcastAddress).toBe('203.0.113.7')
    expect(r.startAddress).toBe('203.0.113.5')
    expect(r.endAddress).toBe('203.0.113.6')
    expect(r.usableHosts).toBe(2)
  })

  it('computes a /8 and a /16', () => {
    const a = calculateIpv4('10.200.3.4', 8)
    expect(a.networkAddress).toBe('10.0.0.0')
    expect(a.broadcastAddress).toBe('10.255.255.255')
    expect(a.usableHosts).toBe(2 ** 24 - 2)
    const b = calculateIpv4('172.16.99.1', 16)
    expect(b.networkAddress).toBe('172.16.0.0')
    expect(b.broadcastAddress).toBe('172.16.255.255')
    expect(b.usableHosts).toBe(65534)
  })

  it('handles /31 as RFC 3021 point-to-point: no broadcast, 2 hosts', () => {
    const r = calculateIpv4('192.0.2.5', 31)
    expect(r.networkAddress).toBe('192.0.2.4')
    expect(r.startAddress).toBe('192.0.2.4')
    expect(r.endAddress).toBe('192.0.2.5')
    expect(r.broadcastAddress).toBe('—')
    expect(r.usableHosts).toBe(2)
    expect(r.rangeEnd - r.rangeStart).toBe(1)
  })

  it('handles /32 as a single host', () => {
    const r = calculateIpv4('192.0.2.77', 32)
    expect(r.networkAddress).toBe('192.0.2.77')
    expect(r.startAddress).toBe('192.0.2.77')
    expect(r.endAddress).toBe('192.0.2.77')
    expect(r.broadcastAddress).toBe('—')
    expect(r.netmask).toBe('255.255.255.255')
    expect(r.usableHosts).toBe(1)
    expect(r.rangeStart).toBe(r.rangeEnd)
  })

  it('handles /0 as the whole address space', () => {
    const r = calculateIpv4('8.8.8.8', 0)
    expect(r.networkAddress).toBe('0.0.0.0')
    expect(r.netmask).toBe('0.0.0.0')
    expect(r.broadcastAddress).toBe('255.255.255.255')
    expect(r.startAddress).toBe('0.0.0.1')
    expect(r.endAddress).toBe('255.255.255.254')
    // 2^32 - 2
    expect(r.usableHosts).toBe(4294967294)
    expect(r.rangeStart).toBe(0)
    expect(r.rangeEnd).toBe(4294967295)
  })

  it('keeps a block at the top of the space unsigned', () => {
    const r = calculateIpv4('255.255.255.255', 24)
    expect(r.networkAddress).toBe('255.255.255.0')
    expect(r.broadcastAddress).toBe('255.255.255.255')
    expect(r.rangeEnd).toBe(4294967295)
  })

  it('range size equals 2^(32-prefix) for every prefix', () => {
    for (let p = 0; p <= 32; p++) {
      const r = calculateIpv4('172.31.45.67', p)
      expect(r.rangeEnd - r.rangeStart + 1).toBe(2 ** (32 - p))
      // Network address is aligned to the block size.
      expect(r.rangeStart % 2 ** (32 - p)).toBe(0)
    }
  })

  it('throws on a bad prefix', () => {
    for (const p of [-1, 33, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => calculateIpv4('10.0.0.1', p)).toThrow(/Prefix/)
    }
  })

  it('throws on a bad address', () => {
    expect(() => calculateIpv4('10.0.0.256', 8)).toThrow()
    expect(() => calculateIpv4('', 8)).toThrow()
  })
})
