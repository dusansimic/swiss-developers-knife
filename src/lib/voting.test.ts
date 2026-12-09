import { describe, expect, it } from 'vitest'
import { type ParsedVotes, parseVotes, runIRV } from '@/lib/voting'

/** Build ballots text: `count` voters each ranking `prefs`. */
function block(prefix: string, count: number, prefs: string): string {
  return Array.from({ length: count }, (_, i) => `${prefix}${i} ${prefs}`).join(
    '\n',
  )
}

describe('parseVotes', () => {
  it('parses voter ids and preferences', () => {
    const p = parseVotes('v1 a b c\nv2 b a')
    expect(p.ballots).toEqual([
      { voter: 'v1', preferences: ['a', 'b', 'c'] },
      { voter: 'v2', preferences: ['b', 'a'] },
    ])
    expect(p.candidates).toEqual(['a', 'b', 'c'])
    expect(p.warnings).toEqual([])
  })

  it('lowercases everything and sorts candidates', () => {
    const p = parseVotes('V1 Zed ALPHA\nv2 alpha')
    expect(p.ballots[0]).toEqual({ voter: 'v1', preferences: ['zed', 'alpha'] })
    expect(p.candidates).toEqual(['alpha', 'zed'])
  })

  it('handles CRLF, blank lines and extra whitespace', () => {
    const p = parseVotes('\r\n  v1   a \t b  \r\n\r\n\nv2 b\r\n')
    expect(p.ballots).toHaveLength(2)
    expect(p.ballots[0]?.preferences).toEqual(['a', 'b'])
    expect(p.warnings).toEqual([])
  })

  it('returns empty results for empty or blank input', () => {
    for (const text of ['', '   ', '\n\n', '\r\n']) {
      expect(parseVotes(text)).toEqual({
        ballots: [],
        candidates: [],
        warnings: [],
      })
    }
  })

  it('skips voters without preferences and warns with the line number', () => {
    const p = parseVotes('v1 a\n\nv2\nv3 b')
    expect(p.ballots.map((b) => b.voter)).toEqual(['v1', 'v3'])
    expect(p.warnings).toEqual([
      'Line 3: voter "v2" has no preferences — skipped.',
    ])
  })

  it('drops duplicate preferences within a ballot and warns', () => {
    const p = parseVotes('v1 a b a c b')
    expect(p.ballots[0]?.preferences).toEqual(['a', 'b', 'c'])
    expect(p.warnings).toHaveLength(2)
    expect(p.warnings[0]).toContain('duplicate preference "a"')
    expect(p.warnings[1]).toContain('duplicate preference "b"')
  })

  it('warns about a repeated voter id but keeps both ballots', () => {
    const p = parseVotes('v1 a\nv1 b')
    expect(p.ballots).toHaveLength(2)
    expect(p.warnings).toEqual([
      'Voter id "v1" appears more than once — counted as separate ballots.',
    ])
  })

  it('treats repeated voter ids case-insensitively', () => {
    expect(parseVotes('V1 a\nv1 b').warnings).toHaveLength(1)
  })
})

describe('runIRV', () => {
  it('returns an empty result for no ballots', () => {
    expect(runIRV(parseVotes(''))).toEqual({
      rounds: [],
      winner: null,
      tie: [],
      ballotCount: 0,
      candidateCount: 0,
    })
  })

  it('returns an empty result when parsed input has no candidates', () => {
    const empty: ParsedVotes = { ballots: [], candidates: [], warnings: [] }
    expect(runIRV(empty).winner).toBeNull()
  })

  it('declares a first-round majority winner', () => {
    // 3 of 5 votes for a: threshold floor(5/2)+1 = 3.
    const r = runIRV(parseVotes('1 a b\n2 a b\n3 a c\n4 b a\n5 c b'))
    expect(r.winner).toBe('a')
    expect(r.rounds).toHaveLength(1)
    expect(r.rounds[0]).toMatchObject({
      index: 1,
      continuing: 5,
      exhausted: 0,
      threshold: 3,
      winner: 'a',
      eliminated: [],
    })
    expect(r.rounds[0]?.tallies).toEqual([
      { candidate: 'a', votes: 3 },
      { candidate: 'b', votes: 1 },
      { candidate: 'c', votes: 1 },
    ])
    expect(r.ballotCount).toBe(5)
    expect(r.candidateCount).toBe(3)
  })

  it('needs a STRICT majority: exactly half is not enough', () => {
    // 2 of 4 for a: threshold floor(4/2)+1 = 3, so no first-round win.
    const r = runIRV(parseVotes('1 a\n2 a\n3 b\n4 b c'))
    expect(r.rounds[0]?.threshold).toBe(3)
    expect(r.rounds[0]?.winner).toBeNull()
  })

  it('solves the Tennessee capital example (Wikipedia IRV article)', () => {
    // 100 voters: Memphis 42, Nashville 26, Chattanooga 15, Knoxville 17.
    // Round 1: M42 N26 K17 C15, threshold 51 -> C eliminated.
    // Round 2: C's voters prefer K next -> K32; N26 is lowest -> eliminated.
    // Round 3: N's voters go C (out) then K -> K58, M42. Knoxville wins.
    const text = [
      block('m', 42, 'memphis nashville chattanooga knoxville'),
      block('n', 26, 'nashville chattanooga knoxville memphis'),
      block('c', 15, 'chattanooga knoxville nashville memphis'),
      block('k', 17, 'knoxville chattanooga nashville memphis'),
    ].join('\n')
    const r = runIRV(parseVotes(text))

    expect(r.winner).toBe('knoxville')
    expect(r.tie).toEqual([])
    expect(r.rounds).toHaveLength(3)

    expect(r.rounds[0]?.tallies).toEqual([
      { candidate: 'memphis', votes: 42 },
      { candidate: 'nashville', votes: 26 },
      { candidate: 'knoxville', votes: 17 },
      { candidate: 'chattanooga', votes: 15 },
    ])
    expect(r.rounds[0]).toMatchObject({
      threshold: 51,
      continuing: 100,
      exhausted: 0,
      eliminated: ['chattanooga'],
      winner: null,
    })

    expect(r.rounds[1]?.tallies).toEqual([
      { candidate: 'memphis', votes: 42 },
      { candidate: 'knoxville', votes: 32 },
      { candidate: 'nashville', votes: 26 },
    ])
    expect(r.rounds[1]?.eliminated).toEqual(['nashville'])

    expect(r.rounds[2]?.tallies).toEqual([
      { candidate: 'knoxville', votes: 58 },
      { candidate: 'memphis', votes: 42 },
    ])
    expect(r.rounds[2]).toMatchObject({ winner: 'knoxville', eliminated: [] })
  })

  it('eliminates all candidates tied for last place at once', () => {
    // Round 1: a2 b2 c1 d1 (6 ballots, threshold 4). c and d both out.
    // d's voter moves to a, c's voter is exhausted.
    // Round 2: a3 b2, continuing 5, exhausted 1, threshold 3 -> a wins.
    const r = runIRV(parseVotes('1 a\n2 a\n3 b\n4 b\n5 c\n6 d a'))
    expect(r.rounds[0]?.eliminated).toEqual(['c', 'd'])
    expect(r.rounds[1]).toMatchObject({
      exhausted: 1,
      continuing: 5,
      threshold: 3,
      winner: 'a',
    })
    expect(r.winner).toBe('a')
  })

  it('bases the majority on continuing (non-exhausted) ballots', () => {
    // Round 1: a3 b2 c2 (7 ballots, threshold 4): no winner. b and c tie for
    // last (2 each) and are both eliminated. Their 4 ballots are exhausted, so
    // round 2 has 3 continuing ballots and a is the last candidate left.
    const r = runIRV(parseVotes('1 a\n2 a\n3 a\n4 b\n5 b\n6 c\n7 c'))
    expect(r.rounds[0]?.eliminated).toEqual(['b', 'c'])
    expect(r.winner).toBe('a')
    expect(r.rounds[1]).toMatchObject({ exhausted: 4, continuing: 3 })
    expect(r.rounds[1]?.winner).toBe('a')
  })

  it('declares a tie when every remaining candidate has equal votes', () => {
    const r = runIRV(parseVotes('1 a\n2 b'))
    expect(r.winner).toBeNull()
    expect(r.tie).toEqual(['a', 'b'])
    expect(r.rounds).toHaveLength(1)
    expect(r.rounds[0]).toMatchObject({ winner: null, eliminated: [] })
  })

  it('reports a three-way tie with all candidates', () => {
    const r = runIRV(parseVotes('1 c\n2 b\n3 a'))
    expect(r.tie).toEqual(['a', 'b', 'c'])
  })

  it('reaches a tie after redistribution', () => {
    // Round 1: a2 b2 c1 (5 ballots, threshold 3). c is out and voter 5 has no
    // further choice (exhausted), so round 2 is a2 b2 of 4: a tie.
    const r = runIRV(parseVotes('1 a\n2 a\n3 b\n4 b\n5 c'))
    expect(r.rounds[0]?.eliminated).toEqual(['c'])
    expect(r.rounds[1]).toMatchObject({
      exhausted: 1,
      continuing: 4,
      threshold: 3,
      winner: null,
    })
    expect(r.winner).toBeNull()
    expect(r.tie).toEqual(['a', 'b'])
  })

  it('handles a single candidate', () => {
    const r = runIRV(parseVotes('1 a\n2 a\n3 a'))
    expect(r.winner).toBe('a')
    expect(r.rounds).toHaveLength(1)
  })

  it('handles a single ballot', () => {
    const r = runIRV(parseVotes('1 x y z'))
    expect(r.winner).toBe('x')
    expect(r.rounds[0]).toMatchObject({ threshold: 1, continuing: 1 })
  })

  it('counts partial ballots only until they are exhausted', () => {
    // 1 a | 2 a | 3 b c | 4 b c | 5 c : round 1 a2 b2 c1 (threshold 3).
    // c out; its voter exhausted. Round 2: a2 b2 of 4 -> tie.
    const r = runIRV(parseVotes('1 a\n2 a\n3 b c\n4 b c\n5 c'))
    expect(r.tie).toEqual(['a', 'b'])
  })

  it('sorts tallies by votes then name for ties within a round', () => {
    const r = runIRV(parseVotes('1 b\n2 a\n3 c\n4 c'))
    expect(r.rounds[0]?.tallies.map((t) => t.candidate)).toEqual([
      'c',
      'a',
      'b',
    ])
  })

  it('treats case differences as the same candidate', () => {
    const r = runIRV(parseVotes('1 Alice\n2 ALICE\n3 bob'))
    expect(r.winner).toBe('alice')
    expect(r.candidateCount).toBe(2)
  })

  it('moves a ballot to its next choice and can still end in a tie', () => {
    // Round 1: a3 b2 c1 (6 ballots, threshold 4). c is out, voter 6 moves to
    // b: a3 b3 of 6, threshold 4, nobody wins -> tie.
    const r = runIRV(parseVotes('1 a\n2 a\n3 a\n4 b\n5 b\n6 c b'))
    expect(r.rounds[0]?.eliminated).toEqual(['c'])
    expect(r.tie).toEqual(['a', 'b'])
  })

  it('finds a winner via transfers when one candidate pulls ahead', () => {
    // a3 b2 c1, c's voter prefers a: a4 b2, threshold 4 -> a wins round 2.
    const r = runIRV(parseVotes('1 a\n2 a\n3 a\n4 b\n5 b\n6 c a'))
    expect(r.winner).toBe('a')
    expect(r.rounds).toHaveLength(2)
    expect(r.rounds[1]?.tallies).toEqual([
      { candidate: 'a', votes: 4 },
      { candidate: 'b', votes: 2 },
    ])
  })
})
