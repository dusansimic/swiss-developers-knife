import { describe, expect, it } from 'vitest'
import { convert, FORMATS } from '@/lib/structured'

describe('FORMATS', () => {
  it('lists json, yaml, toml', () => {
    expect(FORMATS.map((f) => f.id)).toEqual(['json', 'yaml', 'toml'])
  })
})

describe('convert', () => {
  it('returns empty string for blank input', () => {
    expect(convert('', 'json', 'yaml')).toBe('')
    expect(convert('  \n ', 'yaml', 'toml')).toBe('')
  })

  it('json -> yaml', () => {
    expect(convert('{"a":1,"b":[true,"x"]}', 'json', 'yaml')).toBe(
      'a: 1\nb:\n  - true\n  - x\n',
    )
  })

  it('json -> toml', () => {
    expect(convert('{"a":1,"t":{"b":"x"}}', 'json', 'toml')).toBe(
      'a = 1\n\n[t]\nb = "x"\n',
    )
  })

  it('yaml -> json pretty prints with trailing newline', () => {
    expect(convert('a: 1\nb:\n  - x\n', 'yaml', 'json')).toBe(
      '{\n  "a": 1,\n  "b": [\n    "x"\n  ]\n}\n',
    )
  })

  it('toml -> json', () => {
    expect(
      JSON.parse(convert('a = 1\n[t]\nb = "x"\n', 'toml', 'json')),
    ).toEqual({ a: 1, t: { b: 'x' } })
  })

  it('json -> json reformats', () => {
    expect(convert('{"a":[1,2]}', 'json', 'json')).toBe(
      '{\n  "a": [\n    1,\n    2\n  ]\n}\n',
    )
  })

  it('round-trips an object across all formats', () => {
    const value = { name: 'x', n: 3, list: [1, 2], nested: { ok: true } }
    const json = JSON.stringify(value)
    const viaYaml = convert(convert(json, 'json', 'yaml'), 'yaml', 'json')
    const viaToml = convert(convert(json, 'json', 'toml'), 'toml', 'json')
    expect(JSON.parse(viaYaml)).toEqual(value)
    expect(JSON.parse(viaToml)).toEqual(value)
  })

  it('throws on invalid JSON', () => {
    expect(() => convert('{bad', 'json', 'yaml')).toThrow()
  })

  it('throws on invalid YAML', () => {
    expect(() => convert('a: [1, 2', 'yaml', 'json')).toThrow()
  })

  it('throws on invalid TOML', () => {
    expect(() => convert('a = ', 'toml', 'json')).toThrow()
  })

  it('throws when a top-level array is converted to TOML', () => {
    expect(() => convert('[1,2]', 'json', 'toml')).toThrow()
  })

  it('throws when a top-level scalar is converted to TOML', () => {
    expect(() => convert('5', 'json', 'toml')).toThrow()
  })

  it('drops null keys when converting to TOML (TOML has no null)', () => {
    expect(convert('{"a":null,"b":1}', 'json', 'toml')).toBe('b = 1\n')
  })
})
