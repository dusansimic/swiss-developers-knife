import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdjectiveAnimalTool } from '@/pages/tools/adjective-animal'
import { renderWithProviders } from '@/test/render'

function names(): string[] {
  return screen
    .getAllByRole('listitem')
    .map((li) => li.querySelector('span')?.textContent ?? '')
}

describe('AdjectiveAnimalTool', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the heading and five lowercase English names', () => {
    renderWithProviders(<AdjectiveAnimalTool />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Adjective Animal' }),
    ).toBeInTheDocument()
    const list = names()
    expect(list).toHaveLength(5)
    for (const name of list) expect(name).toMatch(/^[a-z]+ [a-z]+$/)
    expect(new Set(list).size).toBe(5)
    expect(screen.getByText(/combinations/)).toBeInTheDocument()
  })

  it('regenerates on click', async () => {
    const { user } = renderWithProviders(<AdjectiveAnimalTool />)
    const spy = vi.spyOn(crypto, 'getRandomValues')
    const before = names()
    await user.click(screen.getByRole('button', { name: /Regenerate/ }))
    expect(spy).toHaveBeenCalled()
    expect(names()).toHaveLength(5)
    expect(names()).not.toEqual(before)
  })

  it('changes the number of names', async () => {
    const { user } = renderWithProviders(<AdjectiveAnimalTool />)
    const count = screen.getByLabelText('Count')
    await user.clear(count)
    await user.type(count, '8')
    expect(names()).toHaveLength(8)
  })

  it.each(['0', '51'])('rejects a count of %s', async (value) => {
    const { user } = renderWithProviders(<AdjectiveAnimalTool />)
    const count = screen.getByLabelText('Count')
    await user.clear(count)
    await user.type(count, value)
    expect(
      screen.getByText('Enter a whole number between 1 and 50.'),
    ).toBeInTheDocument()
    expect(count).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: /Regenerate/ })).toBeDisabled()
  })

  it('applies separator and casing to the same picks', async () => {
    const { user } = renderWithProviders(<AdjectiveAnimalTool />)
    const before = names()

    await user.click(screen.getByLabelText('Separator'))
    await user.click(screen.getByRole('option', { name: /Hyphen/ }))
    expect(names()).toEqual(before.map((n) => n.replace(' ', '-')))

    await user.click(screen.getByLabelText('Case'))
    await user.click(screen.getByRole('option', { name: 'UPPER CASE' }))
    expect(names()).toEqual(
      before.map((n) => n.replace(' ', '-').toUpperCase()),
    )

    await user.click(screen.getByLabelText('Separator'))
    await user.click(screen.getByRole('option', { name: 'None' }))
    await user.click(screen.getByLabelText('Case'))
    await user.click(screen.getByRole('option', { name: 'Title Case' }))
    // Title case without separator is PascalCase.
    for (const name of names()) expect(name).toMatch(/^[A-Z][a-z]+[A-Z][a-z]+$/)
  })

  it('switches to Serbian and offers script and letter options', async () => {
    const { user } = renderWithProviders(<AdjectiveAnimalTool />)
    expect(screen.queryByText('Script')).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Srpski' }))
    expect(screen.getByText('Script')).toBeInTheDocument()
    expect(names()).toHaveLength(5)
    for (const name of names()) expect(name).toMatch(/^\S+ \S+$/)

    await user.click(screen.getByRole('tab', { name: 'Ћирилица' }))
    for (const name of names()) expect(name).toMatch(/^[Ѐ-ӿ]+ [Ѐ-ӿ]+$/)
    // Letters option applies to Latin only.
    expect(screen.queryByLabelText('Letters')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Latinica' }))
    await user.click(screen.getByLabelText('Letters'))
    await user.click(screen.getByRole('option', { name: 'ASCII only' }))
    for (const name of names()) expect(name).toMatch(/^[a-z]+ [a-z]+$/)
  })

  it('copies one name and all names', async () => {
    const { user } = renderWithProviders(<AdjectiveAnimalTool />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    const list = names()

    const first = screen.getAllByRole('listitem')[0] as HTMLElement
    await user.click(within(first).getByRole('button'))
    expect(writeText).toHaveBeenLastCalledWith(list[0])

    await user.click(screen.getByRole('button', { name: 'Copy all' }))
    expect(writeText).toHaveBeenLastCalledWith(list.join('\n'))
  })
})
