import { screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppLayout } from '@/components/layout/app-layout'
import { tools } from '@/lib/tools'
import { renderWithProviders } from '@/test/render'

function Layout() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<p>home outlet</p>} />
        <Route path="/tools/base64" element={<p>base64 outlet</p>} />
      </Route>
    </Routes>
  )
}

describe('AppLayout', () => {
  it('renders the routed child inside main', () => {
    renderWithProviders(<Layout />)
    expect(
      within(screen.getByRole('main')).getByText('home outlet'),
    ).toBeVisible()
  })

  it('renders the child for another route', () => {
    renderWithProviders(<Layout />, { route: '/tools/base64' })
    expect(screen.getByText('base64 outlet')).toBeInTheDocument()
  })

  it('shows the desktop sidebar with all tools', () => {
    renderWithProviders(<Layout />)
    const aside = screen.getByRole('complementary')
    for (const tool of tools) {
      expect(
        within(aside).getByRole('link', { name: tool.name }),
      ).toBeInTheDocument()
    }
  })

  it('opens the mobile drawer, navigates and closes it', async () => {
    const { user } = renderWithProviders(<Layout />)
    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Navigation')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('link', { name: 'Base64' }))
    expect(await screen.findByText('base64 outlet')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
