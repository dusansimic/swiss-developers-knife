import { describe, expect, it } from 'vitest'
import { fillLicense, LICENSES } from '@/lib/licenses'

describe('LICENSES', () => {
  it('has unique ids and non-empty names and texts', () => {
    expect(new Set(LICENSES.map((l) => l.id)).size).toBe(LICENSES.length)
    for (const l of LICENSES) {
      expect(l.id).toMatch(/^[a-z0-9.-]+$/)
      expect(l.name.length).toBeGreaterThan(0)
      expect(l.text.length).toBeGreaterThan(500)
    }
  })

  it('contains the expected ids', () => {
    expect(LICENSES.map((l) => l.id).sort()).toEqual([
      'bsd-2-clause',
      'bsd-3-clause',
      'gpl-2.0',
      'lgpl-2.1',
    ])
  })

  it('texts identify themselves', () => {
    const byId = Object.fromEntries(LICENSES.map((l) => [l.id, l.text]))
    expect(byId['gpl-2.0']).toContain('GNU GENERAL PUBLIC LICENSE')
    expect(byId['lgpl-2.1']).toContain('GNU LESSER GENERAL PUBLIC LICENSE')
    expect(byId['bsd-2-clause']).toContain('Redistribution and use')
    expect(byId['bsd-3-clause']).toContain('Neither the name')
  })

  it('every license has a fillable placeholder', () => {
    for (const l of LICENSES) {
      expect(l.text).toMatch(/<year>/)
      expect(l.text).toMatch(/<owner>|<name of author>/)
    }
  })
})

describe('fillLicense', () => {
  it('fills owner and year in every license', () => {
    for (const l of LICENSES) {
      const out = fillLicense(l.text, 'Ada Lovelace', 2026)
      expect(out).toContain('2026')
      expect(out).toContain('Ada Lovelace')
      expect(out).not.toContain('<year>')
      expect(out).not.toContain('<owner>')
      expect(out).not.toContain('<name of author>')
    }
  })

  it('fills the BSD copyright line exactly', () => {
    const bsd = LICENSES.find((l) => l.id === 'bsd-2-clause')
    const first = fillLicense(bsd?.text ?? '', 'Ada', 1999).split('\n')[0]
    expect(first).toBe('Copyright (c) 1999 Ada')
  })

  it('replaces every occurrence', () => {
    expect(fillLicense('<year> <year> <owner> <owner>', 'X', 2000)).toBe(
      '2000 2000 X X',
    )
  })

  it('trims the name', () => {
    expect(fillLicense('<owner>', '  Ada  ', 2000)).toBe('Ada')
  })

  it('keeps a <name> placeholder for an empty name', () => {
    expect(fillLicense('<owner>', '', 2000)).toBe('<name>')
    expect(fillLicense('<name of author>', '   ', 2000)).toBe('<name>')
  })

  // Regression: a string replacement would expand `$&`, `$'` and `` $` ``.
  it('does not interpret $ patterns in the name', () => {
    expect(fillLicense('<owner>', "$& $1 $'", 2000)).toBe("$& $1 $'")
  })

  it('leaves text without placeholders unchanged', () => {
    expect(fillLicense('hello', 'Ada', 2000)).toBe('hello')
  })
})
