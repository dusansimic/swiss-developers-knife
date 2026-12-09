import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VotingTool } from '@/pages/tools/voting'
import { renderWithProviders } from '@/test/render'

function setBallots(value: string) {
  fireEvent.change(screen.getByLabelText('Ballots'), { target: { value } })
}

describe('VotingTool', () => {
  it('renders the heading and no result without input', () => {
    renderWithProviders(<VotingTool />)
    expect(
      screen.getByRole('heading', { name: 'Preferential Voting', level: 1 }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Result' }),
    ).not.toBeInTheDocument()
  })

  it('declares a majority winner in one round', () => {
    renderWithProviders(<VotingTool />)
    setBallots('v1 a b\nv2 a b\nv3 b a')
    expect(
      screen.getByText(/3 ballots · 2 candidates · 1 round$/),
    ).toBeVisible()
    expect(screen.getByText('Winner:')).toHaveTextContent('Winner: a')
    expect(screen.getByText('a wins with a majority')).toBeInTheDocument()
    expect(screen.getByText(/Majority needs 2 of 3 continuing/)).toBeVisible()
  })

  it('transfers votes over rounds (hand-computed IRV)', () => {
    renderWithProviders(<VotingTool />)
    // Round 1: a=2, b=2, c=1 -> threshold 3, c eliminated.
    // Round 2: c's ballot goes to b -> b=3 wins.
    setBallots('v1 a b c\nv2 a c b\nv3 b a c\nv4 b c a\nv5 c b a')
    expect(
      screen.getByText(/5 ballots · 3 candidates · 2 rounds$/),
    ).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Round 1' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Round 2' })).toBeInTheDocument()
    expect(screen.getByText('Eliminated: c')).toBeInTheDocument()
    expect(screen.getByText('Winner:')).toHaveTextContent('Winner: b')
  })

  it('reports an unbreakable tie', () => {
    renderWithProviders(<VotingTool />)
    setBallots('v1 a b\nv2 b a')
    expect(screen.getByText('Tie between: a, b')).toBeInTheDocument()
    expect(
      screen.getByText('No candidate can reach a majority.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Winner:/)).not.toBeInTheDocument()
  })

  it('lowercases input', () => {
    renderWithProviders(<VotingTool />)
    setBallots('V1 Apple\nV2 APPLE')
    expect(screen.getByText('Winner:')).toHaveTextContent('Winner: apple')
  })

  it('warns about a voter with no preferences and says nothing to count', () => {
    renderWithProviders(<VotingTool />)
    setBallots('lonely')
    expect(screen.getByText('1 warning')).toBeInTheDocument()
    expect(
      screen.getByText('Line 1: voter "lonely" has no preferences — skipped.'),
    ).toBeInTheDocument()
    expect(screen.getByText('No valid ballots to count.')).toBeInTheDocument()
  })

  it('warns about duplicates in a ballot and repeated voters', () => {
    renderWithProviders(<VotingTool />)
    setBallots('v1 a a b\nv1 b')
    expect(screen.getByText('2 warnings')).toBeInTheDocument()
    expect(
      screen.getByText('Line 1: duplicate preference "a" for "v1" — ignored.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Voter id "v1" appears more than once — counted as separate ballots.',
      ),
    ).toBeInTheDocument()
  })

  it('loads the example and disables the button afterwards', async () => {
    const { user } = renderWithProviders(<VotingTool />)
    await user.click(screen.getByRole('button', { name: 'Load example' }))
    expect(
      (screen.getByLabelText('Ballots') as HTMLTextAreaElement).value,
    ).toContain('alice   pizza  sushi  tacos')
    expect(screen.getByRole('button', { name: 'Load example' })).toBeDisabled()
    // 7 ballots: pizza 3, sushi 2, tacos 2 -> sushi and tacos tie for last and
    // both go; then pizza is the only candidate and wins.
    expect(screen.getByText(/7 ballots · 3 candidates/)).toBeVisible()
    expect(screen.getByText('Winner:')).toHaveTextContent('Winner: pizza')
    const round1 = screen.getByRole('heading', { name: 'Round 1' })
    expect(round1).toBeInTheDocument()
    expect(
      within(round1.closest('div.space-y-3') as HTMLElement).getByText(
        /Majority needs 4 of 7 continuing/,
      ),
    ).toBeInTheDocument()
  })
})
