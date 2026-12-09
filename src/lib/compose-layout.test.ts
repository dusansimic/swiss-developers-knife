import { describe, expect, it } from 'vitest'
import { parseCompose } from '@/lib/compose'
import { layoutGraph, type NodeBox } from '@/lib/compose-layout'

function boxesFor(ids: string[], width = 200, height = 80) {
  return new Map<string, NodeBox>(ids.map((id) => [id, { id, width, height }]))
}

const YAML = `
services:
  web:
    networks: [front]
    depends_on: [api]
  api:
    networks: [front, back]
    depends_on: [db]
    volumes: [cache:/cache]
  db:
    networks: [back]
    volumes: [pgdata:/data]
volumes:
  pgdata:
`

function setup() {
  const res = parseCompose(YAML)
  if (!res.ok) throw new Error(res.error)
  const g = res.graph
  const ids = [
    ...g.services.map((s) => s.name),
    ...g.networks.map((n) => `net:${n.name}`),
    ...g.volumes.map((v) => `vol:${v.name}`),
  ]
  return { g, ids }
}

describe('layoutGraph', () => {
  it('returns finite positions for every node', () => {
    const { g, ids } = setup()
    const pos = layoutGraph(g, boxesFor(ids))
    expect(pos.size).toBe(ids.length)
    for (const id of ids) {
      const p = pos.get(id)
      expect(p).toBeDefined()
      expect(Number.isFinite(p?.x)).toBe(true)
      expect(Number.isFinite(p?.y)).toBe(true)
    }
  })

  it('lays out left to right following edges', () => {
    const { g, ids } = setup()
    const pos = layoutGraph(g, boxesFor(ids))
    const x = (id: string) => pos.get(id)?.x ?? Number.NaN
    expect(x('web')).toBeLessThan(x('api'))
    expect(x('api')).toBeLessThan(x('db'))
    expect(x('db')).toBeLessThan(x('vol:pgdata'))
  })

  it('does not overlap nodes in the same rank', () => {
    const { g, ids } = setup()
    const pos = layoutGraph(g, boxesFor(ids, 200, 80))
    const list = ids.map((id) => ({
      id,
      ...(pos.get(id) as { x: number; y: number }),
    }))
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i] as (typeof list)[number]
        const b = list[j] as (typeof list)[number]
        const overlap = Math.abs(a.x - b.x) < 200 && Math.abs(a.y - b.y) < 80
        expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false)
      }
    }
  })

  it('returns top-left corners (margin respected)', () => {
    const { g, ids } = setup()
    const pos = layoutGraph(g, boxesFor(ids))
    for (const p of pos.values()) {
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.y).toBeGreaterThanOrEqual(0)
    }
  })

  it('handles an empty graph', () => {
    const pos = layoutGraph(
      { services: [], networks: [], volumes: [], edges: [] },
      new Map(),
    )
    expect(pos.size).toBe(0)
  })

  it('ignores edges whose endpoints have no box', () => {
    const { g } = setup()
    const pos = layoutGraph(g, boxesFor(['web']))
    expect(pos.size).toBe(1)
    expect(Number.isFinite(pos.get('web')?.x)).toBe(true)
  })

  it('is deterministic', () => {
    const { g, ids } = setup()
    const a = layoutGraph(g, boxesFor(ids))
    const b = layoutGraph(g, boxesFor(ids))
    expect([...a]).toEqual([...b])
  })
})
