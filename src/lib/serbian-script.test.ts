import { describe, expect, it } from 'vitest'
import { asciiFold, CYRILLIC_TO_LATIN, toCyrillic } from '@/lib/serbian-script'

describe('toCyrillic', () => {
  it('converts the full lowercase Latin alphabet', () => {
    expect(toCyrillic('abvgdđežzijklljmnnjoprstćufhcčdžš')).toBe(
      'абвгдђежзијклљмнњопрстћуфхцчџш',
    )
  })

  it('keeps case for single letters', () => {
    expect(toCyrillic('Beograd')).toBe('Београд')
    expect(toCyrillic('NIŠ')).toBe('НИШ')
  })

  it('handles digraphs in every case form', () => {
    expect(toCyrillic('lj')).toBe('љ')
    expect(toCyrillic('Lj')).toBe('Љ')
    expect(toCyrillic('LJ')).toBe('Љ')
    expect(toCyrillic('nj')).toBe('њ')
    expect(toCyrillic('Nj')).toBe('Њ')
    expect(toCyrillic('NJ')).toBe('Њ')
    expect(toCyrillic('dž')).toBe('џ')
    expect(toCyrillic('Dž')).toBe('Џ')
    expect(toCyrillic('DŽ')).toBe('Џ')
  })

  it('reads digraphs inside words', () => {
    expect(toCyrillic('ljubav')).toBe('љубав')
    expect(toCyrillic('Njegoš')).toBe('Његош')
    expect(toCyrillic('džep')).toBe('џеп')
  })

  it('does not treat lowercase d + uppercase Ž specially wrong', () => {
    expect(toCyrillic('dĐ')).toBe('дЂ')
  })

  it('leaves non-Serbian characters untouched', () => {
    expect(toCyrillic('123 !? q w x y 日本')).toBe('123 !? q w x y 日本')
    expect(toCyrillic('')).toBe('')
  })
})

describe('Cyrillic to Latin map', () => {
  it('has all 30 letters', () => {
    expect(Object.keys(CYRILLIC_TO_LATIN)).toHaveLength(30)
  })

  it('round-trips every letter through toCyrillic', () => {
    for (const [cyr, lat] of Object.entries(CYRILLIC_TO_LATIN)) {
      expect(toCyrillic(lat)).toBe(cyr)
      expect(toCyrillic(lat.toLowerCase())).toBe(cyr.toLowerCase())
    }
  })

  it('maps the digraph letters to two-letter tokens', () => {
    expect(CYRILLIC_TO_LATIN['Љ']).toBe('LJ')
    expect(CYRILLIC_TO_LATIN['Њ']).toBe('NJ')
    expect(CYRILLIC_TO_LATIN['Џ']).toBe('DŽ')
  })
})

describe('asciiFold', () => {
  it('folds diacritics', () => {
    expect(asciiFold('čćšž')).toBe('ccsz')
    expect(asciiFold('đ')).toBe('dj')
  })

  it('folds uppercase forms', () => {
    expect(asciiFold('ČĆŠŽ')).toBe('CCSZ')
    expect(asciiFold('Đorđe')).toBe('Djordje')
  })

  it('leaves other text alone', () => {
    expect(asciiFold('plain text 123')).toBe('plain text 123')
    expect(asciiFold('')).toBe('')
  })
})
