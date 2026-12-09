import { describe, expect, it } from 'vitest'
import { tools } from '@/lib/tools'

describe('tools registry', () => {
  it('is not empty', () => {
    expect(tools.length).toBeGreaterThan(0)
  })

  it('has unique ids, paths and names', () => {
    for (const key of ['id', 'path', 'name'] as const) {
      const values = tools.map((t) => t[key])
      expect(new Set(values).size, key).toBe(values.length)
    }
  })

  it('uses /tools/<id> as path', () => {
    for (const t of tools) expect(t.path).toBe(`/tools/${t.id}`)
  })

  it('uses kebab-case ids', () => {
    for (const t of tools) expect(t.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it('has every field filled', () => {
    for (const t of tools) {
      expect(t.name.trim().length, t.id).toBeGreaterThan(0)
      expect(t.description.trim().length, t.id).toBeGreaterThan(0)
      expect(t.icon, t.id).toBeTruthy()
      expect(t.component, t.id).toBeTruthy()
    }
  })

  it('has lazy components', () => {
    for (const t of tools) {
      expect((t.component as unknown as { $$typeof: symbol }).$$typeof).toBe(
        Symbol.for('react.lazy'),
      )
    }
  })
})
