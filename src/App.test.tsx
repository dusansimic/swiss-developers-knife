import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from '@/App'
import { tools } from '@/lib/tools'
import { renderWithProviders } from '@/test/render'

describe('App routing', () => {
  it('renders the home page at /', () => {
    renderWithProviders(<App />, { route: '/' })
    expect(
      screen.getByRole('heading', { name: 'Swiss Developers Knife' }),
    ).toBeInTheDocument()
    // One card link per tool in main, besides the sidebar link.
    for (const tool of tools) {
      expect(
        screen.getAllByRole('link', { name: new RegExp(tool.name) }),
      ).not.toHaveLength(0)
    }
  })

  it('lazy-loads a tool page at /tools/base64', async () => {
    renderWithProviders(<App />, { route: '/tools/base64' })
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Base64', level: 1 },
        {
          timeout: 5000,
        },
      ),
    ).toBeInTheDocument()
  })

  it('navigates from a home card to a tool', async () => {
    const { user } = renderWithProviders(<App />, { route: '/' })
    await user.click(
      screen.getByRole('link', { name: /Encode and decode Base64/ }),
    )
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Base64', level: 1 },
        {
          timeout: 5000,
        },
      ),
    ).toBeInTheDocument()
  })

  it('renders nothing in the outlet for an unknown route', () => {
    renderWithProviders(<App />, { route: '/nope' })
    // No route matches: React Router warns and renders nothing at all.
    expect(screen.queryByRole('main')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Swiss Developers Knife' }),
    ).not.toBeInTheDocument()
  })
})
