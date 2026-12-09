import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ModeToggle } from '@/components/mode-toggle'
import { renderWithProviders } from '@/test/render'

describe('ModeToggle', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('light', 'dark')
  })

  async function pick(
    user: ReturnType<typeof renderWithProviders>['user'],
    name: string,
  ) {
    await user.click(screen.getByRole('button', { name: 'Toggle theme' }))
    await user.click(await screen.findByRole('menuitem', { name }))
  }

  it('starts with the default dark theme class', () => {
    renderWithProviders(<ModeToggle />)
    expect(document.documentElement).toHaveClass('dark')
  })

  it('switches to light and persists it', async () => {
    const { user } = renderWithProviders(<ModeToggle />)
    await pick(user, 'Light')
    expect(document.documentElement).toHaveClass('light')
    expect(document.documentElement).not.toHaveClass('dark')
    expect(localStorage.getItem('sdk-theme')).toBe('light')
  })

  it('switches back to dark', async () => {
    const { user } = renderWithProviders(<ModeToggle />)
    await pick(user, 'Light')
    await pick(user, 'Dark')
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('sdk-theme')).toBe('dark')
  })

  it('follows the system preference for the system theme', async () => {
    const spy = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: true,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    )
    const { user } = renderWithProviders(<ModeToggle />)
    await pick(user, 'Light')
    await pick(user, 'System')
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('sdk-theme')).toBe('system')
    spy.mockRestore()
  })

  it('restores a stored theme', () => {
    localStorage.setItem('sdk-theme', 'light')
    renderWithProviders(<ModeToggle />)
    expect(document.documentElement).toHaveClass('light')
  })
})
