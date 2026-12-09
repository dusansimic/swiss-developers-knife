import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Sidebar, SidebarContent } from '@/components/layout/sidebar'
import { tools } from '@/lib/tools'
import { renderWithProviders } from '@/test/render'

describe('Sidebar', () => {
  it('links every tool to its path', () => {
    renderWithProviders(<Sidebar />)
    for (const tool of tools) {
      const link = screen.getByRole('link', { name: tool.name })
      expect(link).toHaveAttribute('href', tool.path)
    }
  })

  it('links the brand to home and the repo on GitHub', () => {
    renderWithProviders(<Sidebar />)
    expect(
      screen.getByRole('link', { name: /Swiss Developers\s*Knife/ }),
    ).toHaveAttribute('href', '/')
    const gh = screen.getByRole('link', { name: 'GitHub repository' })
    expect(gh).toHaveAttribute(
      'href',
      'https://github.com/dusansimic/swiss-developers-knife',
    )
    expect(gh).toHaveAttribute('target', '_blank')
  })

  it('marks only the current tool as active', () => {
    renderWithProviders(<Sidebar />, { route: '/tools/uuid' })
    const nav = screen.getByRole('navigation')
    const active = within(nav)
      .getAllByRole('link')
      .filter((l) => l.getAttribute('aria-current') === 'page')
    expect(active).toHaveLength(1)
    expect(active[0]).toHaveAccessibleName('UUID')
    expect(active[0]).toHaveClass('bg-sidebar-primary')
  })

  it('has no active tool on the home route', () => {
    renderWithProviders(<Sidebar />, { route: '/' })
    const nav = screen.getByRole('navigation')
    for (const link of within(nav).getAllByRole('link')) {
      expect(link).not.toHaveAttribute('aria-current')
    }
  })

  it('contains the theme toggle', () => {
    renderWithProviders(<Sidebar />)
    expect(
      screen.getByRole('button', { name: 'Toggle theme' }),
    ).toBeInTheDocument()
  })
})

describe('SidebarContent', () => {
  it('calls onNavigate when a link is clicked', async () => {
    const onNavigate = vi.fn()
    const { user } = renderWithProviders(
      <SidebarContent onNavigate={onNavigate} />,
    )
    await user.click(screen.getByRole('link', { name: 'Base64' }))
    expect(onNavigate).toHaveBeenCalledOnce()
  })
})
