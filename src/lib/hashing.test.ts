import { describe, expect, it } from 'vitest'
import {
  formatDigest,
  HASH_ALGORITHMS,
  hashFile,
  hashText,
} from '@/lib/hashing'

// Vectors from NIST / RFC 1321 / RFC 3174; cross-checked with Python hashlib.
const VECTORS: Record<string, { empty: string; abc: string }> = {
  md5: {
    empty: 'd41d8cd98f00b204e9800998ecf8427e',
    abc: '900150983cd24fb0d6963f7d28e17f72',
  },
  sha1: {
    empty: 'da39a3ee5e6b4b0d3255bfef95601890afd80709',
    abc: 'a9993e364706816aba3e25717850c26c9cd0d89d',
  },
  sha224: {
    empty: 'd14a028c2a3a2bc9476102bb288234c415a2b01f828ea62ac5b3e42f',
    abc: '23097d223405d8228642a477bda255b32aadbce4bda0b3f7e36c9da7',
  },
  sha256: {
    empty: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    abc: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  },
  sha384: {
    empty:
      '38b060a751ac96384cd9327eb1b1e36a21fdb71114be07434c0cc7bf63f6e1da274edebfe76f65fbd51ad2f14898b95b',
    abc: 'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
  },
  sha512: {
    empty:
      'cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e',
    abc: 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
  },
  'sha3-256': {
    empty: 'a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a',
    abc: '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532',
  },
  'sha3-512': {
    empty:
      'a69f73cca23a9ac5c8b567dc185a756e97c982164fe25859e0d1dcc1475c80a615b2123af1f5f94c11e3e9402c3ac558f500199d95b6d3e301758586281dcd26',
    abc: 'b751850b1a57168a5693cd924b6b096e08f621827444f70d884f5d0240d2712e10e116e9192af3c91a7ec57647e3934057340b4cf408d5a56592f8274eec53f0',
  },
}

describe('HASH_ALGORITHMS', () => {
  it('covers every vector set', () => {
    expect(HASH_ALGORITHMS.map((a) => a.id).sort()).toEqual(
      Object.keys(VECTORS).sort(),
    )
  })
  it.each(Object.entries(VECTORS))('%s one-shot vectors', async (id, v) => {
    const algo = HASH_ALGORITHMS.find((a) => a.id === id)
    expect(algo).toBeDefined()
    expect(await algo?.hashText('')).toBe(v.empty)
    expect(await algo?.hashText('abc')).toBe(v.abc)
  })
  it.each(Object.entries(VECTORS))('%s streaming vectors', async (id, v) => {
    const algo = HASH_ALGORITHMS.find((a) => a.id === id)
    const hasher = await algo?.createHasher()
    hasher?.init()
    hasher?.update(new TextEncoder().encode('a'))
    hasher?.update(new TextEncoder().encode('bc'))
    expect(hasher?.digest('hex')).toBe(v.abc)
    hasher?.init()
    expect(hasher?.digest('hex')).toBe(v.empty)
  })
})

describe('hashText', () => {
  it('returns every algorithm', async () => {
    const res = await hashText('abc')
    for (const [id, v] of Object.entries(VECTORS)) {
      expect(res[id]).toBe(v.abc)
    }
  })
  it('hashes unicode as UTF-8', async () => {
    // SHA-256 of "é" (C3 A9), computed with Python hashlib.
    const res = await hashText('é')
    expect(res.sha256).toBe(
      '4a99557e4033c3539de2eb65472017cad5f9557f7a0625a09f1c3f6e2ba69c4c',
    )
  })
})

describe('hashFile', () => {
  it('hashes empty and small files', async () => {
    const empty = await hashFile(new File([], 'e.bin'))
    const abc = await hashFile(new File(['abc'], 'a.txt'))
    for (const [id, v] of Object.entries(VECTORS)) {
      expect(empty[id]).toBe(v.empty)
      expect(abc[id]).toBe(v.abc)
    }
  })
  it('matches hashText for the same content', async () => {
    const text = 'The quick brown fox jumps over the lazy dog'
    expect(await hashFile(new File([text], 'f.txt'))).toEqual(
      await hashText(text),
    )
  })
})

describe('formatDigest', () => {
  const hex = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  it('keeps lowercase hex', () => {
    expect(formatDigest(hex, 'hex')).toBe(hex)
  })
  it('uppercases hex', () => {
    expect(formatDigest(hex, 'HEX')).toBe(hex.toUpperCase())
  })
  it('converts to base64', () => {
    // MD5("") in base64 (Python base64 of the digest).
    expect(formatDigest('d41d8cd98f00b204e9800998ecf8427e', 'base64')).toBe(
      '1B2M2Y8AsgTpgAmY7PhCfg==',
    )
    expect(formatDigest('', 'base64')).toBe('')
  })
})
