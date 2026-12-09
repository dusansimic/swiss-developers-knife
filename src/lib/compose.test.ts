import { describe, expect, it } from 'vitest'
import { type ComposeGraph, parseCompose } from '@/lib/compose'

function graphOf(yaml: string): ComposeGraph {
  const res = parseCompose(yaml)
  if (!res.ok) throw new Error(res.error)
  return res.graph
}

describe('parseCompose errors', () => {
  it('rejects empty input', () => {
    const res = parseCompose('  \n')
    expect(res.ok).toBe(false)
  })

  it('rejects invalid YAML', () => {
    const res = parseCompose('services:\n  web: [unclosed')
    expect(res).toMatchObject({ ok: false })
    if (!res.ok) expect(res.error).toMatch(/^Invalid YAML/)
  })

  it('rejects non-mapping documents', () => {
    for (const text of ['- a\n- b', 'just a string', '42']) {
      const res = parseCompose(text)
      expect(res).toMatchObject({ ok: false })
      if (!res.ok) expect(res.error).toMatch(/mapping/)
    }
  })

  it('rejects documents without services', () => {
    for (const text of ['version: "3"', 'services:\n', 'services: [a]']) {
      const res = parseCompose(text)
      expect(res).toMatchObject({ ok: false })
      if (!res.ok) expect(res.error).toMatch(/services/)
    }
  })
})

describe('parseCompose services', () => {
  it('parses basic service fields', () => {
    const g = graphOf(`
services:
  web:
    image: nginx:1.27
    container_name: my-web
    command: ["nginx", "-g", "daemon off;"]
    restart: always
    profiles: [dev, test]
    environment:
      A: "1"
      B: 2
      C:
`)
    const web = g.services[0]
    expect(web?.name).toBe('web')
    expect(web?.image).toBe('nginx:1.27')
    expect(web?.containerName).toBe('my-web')
    expect(web?.command).toBe('nginx -g daemon off;')
    expect(web?.restart).toBe('always')
    expect(web?.profiles).toEqual(['dev', 'test'])
    expect(web?.environment).toEqual({ A: '1', B: '2', C: '' })
    expect(web?.raw.image).toBe('nginx:1.27')
  })

  it('parses list-form environment', () => {
    const g = graphOf(`
services:
  a:
    image: x
    environment:
      - FOO=bar=baz
      - EMPTY
`)
    expect(g.services[0]?.environment).toEqual({ FOO: 'bar=baz', EMPTY: '' })
  })

  it('parses build as string and as object', () => {
    const g = graphOf(`
services:
  a:
    build: ./a
  b:
    build:
      context: ./b
  c:
    build:
      dockerfile: Dockerfile
`)
    expect(g.services.map((s) => s.build)).toEqual(['./a', './b', '(build)'])
  })

  it('tolerates a null service body', () => {
    const g = graphOf('services:\n  a:\n')
    expect(g.services).toHaveLength(1)
    expect(g.services[0]?.networks).toEqual(['default'])
    expect(g.services[0]?.ports).toEqual([])
  })

  it('keeps service order', () => {
    const g = graphOf('services:\n  z: {}\n  a: {}\n  m: {}\n')
    expect(g.services.map((s) => s.name)).toEqual(['z', 'a', 'm'])
  })
})

describe('parseCompose ports', () => {
  it('parses short and long syntax', () => {
    const g = graphOf(`
services:
  a:
    ports:
      - "8080:80"
      - "127.0.0.1:5432:5432/udp"
      - 3000
      - target: 443
        published: 8443
        protocol: tcp
`)
    const ports = g.services[0]?.ports
    expect(ports?.[0]).toMatchObject({ published: '8080', target: '80' })
    expect(ports?.[1]).toMatchObject({
      published: '5432',
      target: '5432',
      protocol: 'udp',
    })
    expect(ports?.[2]).toMatchObject({ target: '3000', published: undefined })
    expect(ports?.[3]).toMatchObject({
      published: '8443',
      target: '443',
      protocol: 'tcp',
      raw: '8443:443/tcp',
    })
  })
})

describe('parseCompose mounts and volumes', () => {
  const g = graphOf(`
services:
  db:
    image: postgres
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./init:/docker-entrypoint-initdb.d:ro
      - /abs:/abs
      - /anon
      - type: volume
        source: cache
        target: /cache
        read_only: true
      - type: tmpfs
        target: /tmp
volumes:
  pgdata:
    driver: local
  ext:
    external: true
`)
  const mounts = g.services[0]?.mounts ?? []

  it('classifies mounts', () => {
    expect(mounts[0]).toMatchObject({
      kind: 'volume',
      source: 'pgdata',
      target: '/var/lib/postgresql/data',
      readOnly: false,
    })
    expect(mounts[1]).toMatchObject({ kind: 'bind', readOnly: true })
    expect(mounts[2]).toMatchObject({ kind: 'bind', readOnly: false })
    expect(mounts[3]).toMatchObject({ kind: 'volume', target: '/anon' })
    expect(mounts[3]?.source).toBeUndefined()
    expect(mounts[4]).toMatchObject({
      kind: 'volume',
      source: 'cache',
      readOnly: true,
    })
    expect(mounts[5]).toMatchObject({ kind: 'tmpfs', target: '/tmp' })
  })

  it('creates volume nodes for declared and referenced volumes', () => {
    expect(g.volumes.map((v) => v.name).sort()).toEqual([
      'cache',
      'ext',
      'pgdata',
    ])
    expect(g.volumes.find((v) => v.name === 'pgdata')?.driver).toBe('local')
    expect(g.volumes.find((v) => v.name === 'ext')?.external).toBe(true)
    expect(g.volumes.find((v) => v.name === 'cache')?.external).toBe(false)
  })

  it('creates volume edges only for named volumes', () => {
    const edges = g.edges.filter((e) => e.kind === 'volume')
    expect(edges).toEqual([
      { from: 'db', to: 'vol:pgdata', kind: 'volume' },
      { from: 'db', to: 'vol:cache', kind: 'volume' },
    ])
  })

  // Regression: splitting on ':' first gave source 'C' (a named volume).
  it('treats windows drive paths as bind mounts', () => {
    const win = graphOf(
      "services:\n  a:\n    volumes:\n      - 'C:\\data:/data'\n",
    )
    expect(win.services[0]?.mounts[0]).toMatchObject({
      kind: 'bind',
      source: 'C:\\data',
      target: '/data',
    })
    expect(win.volumes).toEqual([])
  })
})

describe('parseCompose networks', () => {
  it('adds the implicit default network', () => {
    const g = graphOf('services:\n  a:\n    image: x\n')
    expect(g.networks).toEqual([
      { name: 'default', driver: undefined, external: false, implicit: true },
    ])
    expect(g.edges).toEqual([{ from: 'a', to: 'net:default', kind: 'network' }])
  })

  it('handles list and map network syntax', () => {
    const g = graphOf(`
services:
  a:
    networks: [front, back]
  b:
    networks:
      back:
        aliases: [x]
networks:
  front:
    driver: bridge
  back:
    external: true
  unused: {}
`)
    expect(g.services[0]?.networks).toEqual(['front', 'back'])
    expect(g.services[1]?.networks).toEqual(['back'])
    const byName = Object.fromEntries(g.networks.map((n) => [n.name, n]))
    expect(Object.keys(byName).sort()).toEqual(['back', 'front', 'unused'])
    expect(byName.front).toMatchObject({ driver: 'bridge', implicit: false })
    expect(byName.back).toMatchObject({ external: true, implicit: false })
    expect(g.edges.filter((e) => e.kind === 'network')).toHaveLength(3)
  })

  it('marks referenced but undeclared networks implicit', () => {
    const g = graphOf('services:\n  a:\n    networks: [ghost]\n')
    expect(g.networks[0]).toMatchObject({ name: 'ghost', implicit: true })
  })
})

describe('parseCompose depends_on', () => {
  it('supports short (list) syntax', () => {
    const g = graphOf(`
services:
  web:
    depends_on: [db, cache]
  db: {}
  cache: {}
`)
    expect(g.services[0]?.dependsOn).toEqual(['db', 'cache'])
    expect(g.edges.filter((e) => e.kind === 'depends_on')).toEqual([
      { from: 'web', to: 'db', kind: 'depends_on' },
      { from: 'web', to: 'cache', kind: 'depends_on' },
    ])
  })

  it('supports long (map) syntax', () => {
    const g = graphOf(`
services:
  web:
    depends_on:
      db:
        condition: service_healthy
      cache:
        condition: service_started
  db: {}
  cache: {}
`)
    expect(g.services[0]?.dependsOn).toEqual(['db', 'cache'])
    expect(g.edges.filter((e) => e.kind === 'depends_on')).toHaveLength(2)
  })

  it('drops edges to unknown services but keeps the name', () => {
    const g = graphOf('services:\n  web:\n    depends_on: [missing]\n')
    expect(g.services[0]?.dependsOn).toEqual(['missing'])
    expect(g.edges.some((e) => e.kind === 'depends_on')).toBe(false)
  })
})
