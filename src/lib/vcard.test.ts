import { describe, expect, it } from 'vitest'
import { buildVcard, vcardFilename } from '@/lib/vcard'

describe('buildVcard', () => {
  it('returns empty string for blank names', () => {
    expect(buildVcard({ name: '' })).toBe('')
    expect(buildVcard({ name: '   ' })).toBe('')
  })

  it('builds a minimal 3.0 card with CRLF line endings', () => {
    expect(buildVcard({ name: 'Ada Lovelace' })).toBe(
      'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada;;;\r\nFN:Ada Lovelace\r\nEND:VCARD\r\n',
    )
  })

  it('has no bare LF line breaks', () => {
    const out = buildVcard({ name: 'A B', phone: '1', email: 'a@b.c' })
    expect(out.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  })

  it('adds phone and email', () => {
    const out = buildVcard({
      name: 'Ada Lovelace',
      phone: ' +381 11 123 ',
      email: ' ada@example.com ',
    })
    expect(out).toContain('\r\nTEL;TYPE=CELL:+381 11 123\r\n')
    expect(out).toContain('\r\nEMAIL;TYPE=INTERNET:ada@example.com\r\n')
    expect(out.endsWith('END:VCARD\r\n')).toBe(true)
  })

  it('omits blank phone and email', () => {
    const out = buildVcard({ name: 'Ada', phone: '  ', email: '' })
    expect(out).not.toContain('TEL')
    expect(out).not.toContain('EMAIL')
  })

  it('handles single and multi-word names', () => {
    expect(buildVcard({ name: 'Madonna' })).toContain('N:;Madonna;;;')
    expect(buildVcard({ name: 'Ludwig van Beethoven' })).toContain(
      'N:van Beethoven;Ludwig;;;',
    )
    expect(buildVcard({ name: '  Ada   Lovelace ' })).toContain(
      'FN:Ada   Lovelace',
    )
  })

  it('escapes backslash, comma and semicolon per RFC 6350', () => {
    const out = buildVcard({ name: 'Doe, Jr; X\\Y' })
    expect(out).toContain('FN:Doe\\, Jr\\; X\\\\Y')
  })

  it('escapes newlines as \\n', () => {
    const out = buildVcard({ name: 'A B', phone: '1\n2' })
    expect(out).toContain('TEL;TYPE=CELL:1\\n2')
  })

  it('escapes backslashes before other characters (no double escaping)', () => {
    expect(buildVcard({ name: 'a,b c' })).toContain('N:c;a\\,b;;;')
  })

  it('keeps non-ASCII characters', () => {
    expect(buildVcard({ name: 'Dušan Simić' })).toContain('FN:Dušan Simić')
  })

  it('does not fold long lines (not implemented)', () => {
    const out = buildVcard({ name: `A ${'b'.repeat(200)}` })
    expect(out).toContain(`N:${'b'.repeat(200)};A;;;`)
  })
})

describe('vcardFilename', () => {
  it('replaces unsafe characters with underscores', () => {
    expect(vcardFilename('Ada Lovelace')).toBe('Ada_Lovelace.vcf')
    expect(vcardFilename('a/b\\c:d')).toBe('a_b_c_d.vcf')
  })

  it('trims leading and trailing separators', () => {
    expect(vcardFilename('  -Ada-  ')).toBe('-Ada-.vcf')
    expect(vcardFilename('!!Ada!!')).toBe('Ada.vcf')
  })

  it('falls back to "contact"', () => {
    expect(vcardFilename('')).toBe('contact.vcf')
    expect(vcardFilename('???')).toBe('contact.vcf')
  })
})
