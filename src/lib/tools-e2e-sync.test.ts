import { describe, expect, it } from 'vitest'
import { tools } from '@/lib/tools'
import { tools as e2eTools } from '../../e2e/tools.ts'

type Summary = { id: string; name: string; path: string }

const summarise = (list: readonly Summary[]): Summary[] =>
  list
    .map(({ id, name, path }) => ({ id, name, path }))
    .sort((a, b) => a.id.localeCompare(b.id))

describe('e2e/tools.ts mirror', () => {
  it('matches the {id, name, path} set of src/lib/tools.ts', () => {
    expect(summarise(e2eTools)).toEqual(summarise(tools))
  })

  it('has the same number of tools and no duplicate ids', () => {
    expect(e2eTools).toHaveLength(tools.length)
    expect(new Set(e2eTools.map((t) => t.id)).size).toBe(e2eTools.length)
  })
})
