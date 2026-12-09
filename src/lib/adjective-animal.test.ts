import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  combinationCount,
  type FormatOptions,
  formatPick,
  randomPicks,
} from '@/lib/adjective-animal'
import { EN_ADJECTIVES, EN_ANIMALS } from '@/lib/adjective-animal-en'
import { SR_ADJECTIVES, SR_ANIMALS } from '@/lib/adjective-animal-sr'

const base: FormatOptions = {
  script: 'latin',
  separator: 'space',
  casing: 'lower',
  asciiOnly: false,
}

afterEach(() => {
  vi.restoreAllMocks()
})

function mockRandom(values: number[]) {
  let i = 0
  return vi
    .spyOn(crypto, 'getRandomValues')
    .mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array) {
        array[0] = values[i++ % values.length] as number
      }
      return array
    })
}

describe('word lists', () => {
  it('EN lists are non-empty, lowercase and duplicate free', () => {
    for (const list of [EN_ADJECTIVES, EN_ANIMALS]) {
      expect(list.length).toBeGreaterThan(50)
      expect(new Set(list).size).toBe(list.length)
      for (const w of list) expect(w).toMatch(/^[a-z]+$/)
    }
  })

  it('SR adjectives have all three genders and no duplicates', () => {
    expect(SR_ADJECTIVES.length).toBeGreaterThan(20)
    for (const a of SR_ADJECTIVES) {
      expect(a.m.length).toBeGreaterThan(0)
      expect(a.f.length).toBeGreaterThan(0)
      expect(a.n.length).toBeGreaterThan(0)
    }
    const masc = SR_ADJECTIVES.map((a) => a.m)
    expect(new Set(masc).size).toBe(masc.length)
  })

  it('SR adjective endings match their gender', () => {
    for (const a of SR_ADJECTIVES) {
      expect(a.m).toMatch(/i$/)
      expect(a.f).toMatch(/a$/)
      expect(a.n).toMatch(/[oe]$/)
    }
  })

  it('SR animals have valid genders and no duplicates', () => {
    expect(SR_ANIMALS.length).toBeGreaterThan(50)
    for (const a of SR_ANIMALS) {
      expect(['m', 'f', 'n']).toContain(a.gender)
      expect(a.word).toMatch(/^\p{Ll}+$/u)
    }
    const words = SR_ANIMALS.map((a) => a.word)
    expect(new Set(words).size).toBe(words.length)
  })
})

describe('combinationCount', () => {
  it('multiplies list sizes', () => {
    expect(combinationCount('en')).toBe(
      EN_ADJECTIVES.length * EN_ANIMALS.length,
    )
    expect(combinationCount('sr')).toBe(
      SR_ADJECTIVES.length * SR_ANIMALS.length,
    )
  })
})

describe('randomPicks', () => {
  it('is deterministic with mocked randomness', () => {
    // Values below the rejection limit: index = value % n.
    mockRandom([3, 5, 7, 11])
    const picks = randomPicks('en', 2)
    expect(picks).toEqual([
      { adjective: 3 % EN_ADJECTIVES.length, animal: 5 % EN_ANIMALS.length },
      { adjective: 7 % EN_ADJECTIVES.length, animal: 11 % EN_ANIMALS.length },
    ])
  })

  it('skips duplicate pairs', () => {
    mockRandom([1, 2, 1, 2, 4, 5])
    const picks = randomPicks('en', 2)
    expect(picks).toHaveLength(2)
    expect(picks[1]).toEqual({
      adjective: 4 % EN_ADJECTIVES.length,
      animal: 5 % EN_ANIMALS.length,
    })
  })

  it('rejects values in the biased tail', () => {
    // 2**32 - 1 is >= limit for non power-of-two n, so it is discarded.
    const n = EN_ADJECTIVES.length
    expect(2 ** 32 % n).not.toBe(0)
    mockRandom([2 ** 32 - 1, 2, 3])
    const [pick] = randomPicks('en', 1)
    expect(pick).toEqual({ adjective: 2 % n, animal: 3 % EN_ANIMALS.length })
  })

  it('returns an empty list for count 0', () => {
    expect(randomPicks('sr', 0)).toEqual([])
  })

  it('returns distinct picks within list bounds for real randomness', () => {
    const picks = randomPicks('sr', 50)
    expect(picks).toHaveLength(50)
    const keys = new Set(picks.map((p) => `${p.adjective}:${p.animal}`))
    expect(keys.size).toBe(50)
    for (const p of picks) {
      expect(p.adjective).toBeLessThan(SR_ADJECTIVES.length)
      expect(p.animal).toBeLessThan(SR_ANIMALS.length)
    }
  })
})

describe('formatPick (en)', () => {
  const pick = { adjective: 0, animal: 0 }
  const adj = EN_ADJECTIVES[0] as string
  const animal = EN_ANIMALS[0] as string

  it('applies separators', () => {
    expect(formatPick('en', pick, base)).toBe(`${adj} ${animal}`)
    expect(formatPick('en', pick, { ...base, separator: 'hyphen' })).toBe(
      `${adj}-${animal}`,
    )
    expect(formatPick('en', pick, { ...base, separator: 'underscore' })).toBe(
      `${adj}_${animal}`,
    )
    expect(formatPick('en', pick, { ...base, separator: 'none' })).toBe(
      `${adj}${animal}`,
    )
  })

  it('applies casing', () => {
    const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
    expect(formatPick('en', pick, { ...base, casing: 'upper' })).toBe(
      `${adj} ${animal}`.toUpperCase(),
    )
    expect(
      formatPick('en', pick, { ...base, casing: 'title', separator: 'none' }),
    ).toBe(`${cap(adj)}${cap(animal)}`)
  })
})

describe('formatPick (sr)', () => {
  const idx = (word: string) => SR_ANIMALS.findIndex((a) => a.word === word)
  const adjIdx = SR_ADJECTIVES.findIndex((a) => a.m === 'brzi')

  it('agrees adjective gender with animal gender', () => {
    expect(
      formatPick('sr', { adjective: adjIdx, animal: idx('vuk') }, base),
    ).toBe('brzi vuk')
    expect(
      formatPick('sr', { adjective: adjIdx, animal: idx('lisica') }, base),
    ).toBe('brza lisica')
    expect(
      formatPick('sr', { adjective: adjIdx, animal: idx('pile') }, base),
    ).toBe('brzo pile')
  })

  it('transliterates to Cyrillic', () => {
    expect(
      formatPick(
        'sr',
        { adjective: adjIdx, animal: idx('vuk') },
        { ...base, script: 'cyrillic' },
      ),
    ).toBe('брзи вук')
  })

  it('folds diacritics in ASCII mode and ignores it for Cyrillic', () => {
    const animal = idx('ajkula')
    const adj = SR_ADJECTIVES.findIndex((a) => a.f === 'nežna')
    expect(
      formatPick(
        'sr',
        { adjective: adj, animal },
        { ...base, asciiOnly: true },
      ),
    ).toBe('nezna ajkula')
    expect(
      formatPick(
        'sr',
        { adjective: adj, animal },
        { ...base, asciiOnly: true, script: 'cyrillic' },
      ),
    ).toBe('нежна ајкула')
  })

  it('title-cases digraph start as Lj not LJ', () => {
    const adj = SR_ADJECTIVES.findIndex((a) => a.m === 'ljubazni')
    const out = formatPick(
      'sr',
      { adjective: adj, animal: idx('vuk') },
      { ...base, casing: 'title', separator: 'none' },
    )
    expect(out).toBe('LjubazniVuk')
  })

  it('returns empty words for out-of-range picks', () => {
    expect(formatPick('sr', { adjective: 9999, animal: 9999 }, base)).toBe(' ')
  })
})
