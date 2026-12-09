import { describe, expect, it } from 'vitest'
import {
  SERBIAN_ALPHABET,
  toSerbianPhonetic,
  toSerbianPhoneticString,
} from '@/lib/serbian-phonetic'

describe('SERBIAN_ALPHABET', () => {
  it('has 30 letters, Q/W/X/Y and 10 digits', () => {
    expect(SERBIAN_ALPHABET).toHaveLength(30 + 4 + 10)
  })

  it('has unique letters and non-empty words', () => {
    const letters = SERBIAN_ALPHABET.map((e) => e.letter.toUpperCase())
    expect(new Set(letters).size).toBe(letters.length)
    for (const e of SERBIAN_ALPHABET) expect(e.word.length).toBeGreaterThan(0)
  })
})

describe('toSerbianPhonetic', () => {
  it('maps Latin letters and digits', () => {
    expect(toSerbianPhoneticString('Niš 2')).toBe('Niš Igalo Šabac Dva')
  })

  it('is case-insensitive', () => {
    expect(toSerbianPhoneticString('abc')).toBe(toSerbianPhoneticString('ABC'))
    expect(toSerbianPhoneticString('abc')).toBe('Avala Beograd Cetinje')
  })

  it('reads Latin digraphs as one unit', () => {
    expect(toSerbianPhonetic('lj')).toEqual([{ char: 'lj', word: 'Ljubovija' }])
    expect(toSerbianPhonetic('Nj')).toEqual([{ char: 'Nj', word: 'Njegoš' }])
    expect(toSerbianPhonetic('DŽ')).toEqual([{ char: 'DŽ', word: 'Džep' }])
  })

  it('reads precomposed digraph codepoints', () => {
    for (const ch of ['ǅ', 'ǆ', 'Ǆ']) {
      expect(toSerbianPhonetic(ch)).toEqual([{ char: ch, word: 'Džep' }])
    }
    expect(toSerbianPhonetic('ǈ')[0]?.word).toBe('Ljubovija')
    expect(toSerbianPhonetic('ǋ')[0]?.word).toBe('Njegoš')
  })

  it('reads Cyrillic input, including digraph letters', () => {
    expect(toSerbianPhoneticString('Љ њ џ')).toBe('Ljubovija Njegoš Džep')
    expect(toSerbianPhoneticString('Ниш')).toBe('Niš Igalo Šabac')
  })

  it('gives the same words for Latin and Cyrillic spelling', () => {
    expect(toSerbianPhoneticString('Београд')).toBe(
      toSerbianPhoneticString('Beograd'),
    )
  })

  it('does not merge l and j that are not adjacent', () => {
    expect(toSerbianPhonetic('l j').map((u) => u.word)).toEqual([
      'Lovćen',
      'Jadran',
    ])
  })

  it('skips spaces and unknown characters', () => {
    expect(toSerbianPhonetic(' -.! ')).toEqual([])
    expect(toSerbianPhoneticString('')).toBe('')
    expect(toSerbianPhoneticString('a-b')).toBe('Avala Beograd')
  })
})
