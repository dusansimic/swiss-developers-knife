import { describe, expect, it } from 'vitest'
import {
  NATO_ALPHABET,
  NATO_ENTRIES,
  sanitizeNatoInput,
  toNatoPhonetic,
  toNatoWords,
} from '@/lib/nato'

describe('NATO alphabet', () => {
  it('has 26 letters and 10 digits', () => {
    expect(NATO_ENTRIES).toHaveLength(36)
  })

  it('uses official ICAO spellings', () => {
    expect(NATO_ALPHABET.A).toBe('Alfa')
    expect(NATO_ALPHABET.J).toBe('Juliett')
    expect(NATO_ALPHABET.X).toBe('X-ray')
    expect(NATO_ALPHABET.W).toBe('Whiskey')
  })

  it('has unique keys and words', () => {
    expect(new Set(NATO_ENTRIES.map((e) => e.letter)).size).toBe(36)
    expect(new Set(NATO_ENTRIES.map((e) => e.word)).size).toBe(36)
  })

  it('maps digits to English number words', () => {
    const words = '0123456789'.split('').map((d) => NATO_ALPHABET[d])
    expect(words).toEqual([
      'Zero',
      'One',
      'Two',
      'Three',
      'Four',
      'Five',
      'Six',
      'Seven',
      'Eight',
      'Nine',
    ])
  })
})

describe('sanitizeNatoInput', () => {
  it('removes everything except ASCII letters and digits', () => {
    expect(sanitizeNatoInput('a b-c_1!2 č')).toBe('abc12')
    expect(sanitizeNatoInput('')).toBe('')
    expect(sanitizeNatoInput(' \n\t')).toBe('')
  })
})

describe('toNatoWords', () => {
  it('returns one pair per character', () => {
    expect(toNatoWords('aB1')).toEqual([
      { char: 'a', word: 'Alfa' },
      { char: 'B', word: 'Bravo' },
      { char: '1', word: 'One' },
    ])
  })

  it('passes unknown characters through unchanged', () => {
    expect(toNatoWords('č')).toEqual([{ char: 'č', word: 'č' }])
  })

  it('returns an empty list for empty input', () => {
    expect(toNatoWords('')).toEqual([])
  })
})

describe('toNatoPhonetic', () => {
  it('joins words with single spaces', () => {
    expect(toNatoPhonetic('SOS')).toBe('Sierra Oscar Sierra')
    expect(toNatoPhonetic('a1')).toBe('Alfa One')
  })

  it('is case-insensitive', () => {
    expect(toNatoPhonetic('abc')).toBe(toNatoPhonetic('ABC'))
  })

  it('returns empty string for empty input', () => {
    expect(toNatoPhonetic('')).toBe('')
  })
})
