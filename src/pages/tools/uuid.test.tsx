import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { UuidTool } from '@/pages/tools/uuid'
import { renderWithProviders } from '@/test/render'

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

/** All UUID values shown next to a "UUID" result label. */
function shownUuid(): string {
  const panel = screen.getByRole('tabpanel')
  return within(panel).getByText('UUID').nextElementSibling?.textContent ?? ''
}

describe('UuidTool', () => {
  it('renders the heading, tabs and constants', () => {
    renderWithProviders(<UuidTool />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'UUID Generator' }),
    ).toBeInTheDocument()
    for (const name of ['v4', 'v7', 'v1', 'v5']) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument()
    }
    expect(
      screen.getByText('00000000-0000-0000-0000-000000000000'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('ffffffff-ffff-ffff-ffff-ffffffffffff'),
    ).toBeInTheDocument()
  })

  it('generates a v4 UUID on mount and regenerates on click', async () => {
    const { user } = renderWithProviders(<UuidTool />)
    const first = shownUuid()
    expect(first).toMatch(UUID_RE)
    expect(first[14]).toBe('4')

    await user.click(screen.getByRole('button', { name: /Generate/ }))
    const second = shownUuid()
    expect(second).toMatch(UUID_RE)
    expect(second[14]).toBe('4')
    expect(second).not.toBe(first)
  })

  it('generates a v7 UUID', async () => {
    const { user } = renderWithProviders(<UuidTool />)
    await user.click(screen.getByRole('tab', { name: 'v7' }))
    const value = shownUuid()
    expect(value).toMatch(UUID_RE)
    expect(value[14]).toBe('7')
  })

  it('generates a v1 UUID with a pinned MAC node', async () => {
    const { user } = renderWithProviders(<UuidTool />)
    await user.click(screen.getByRole('tab', { name: 'v1' }))
    expect(screen.queryByText('UUID')).not.toBeInTheDocument()

    await user.type(
      screen.getByLabelText('MAC address (optional)'),
      '00:1a:2b:3c:4d:5e',
    )
    await user.click(screen.getByRole('button', { name: /Generate/ }))
    const value = shownUuid()
    expect(value).toMatch(UUID_RE)
    expect(value[14]).toBe('1')
    expect(value.endsWith('-001a2b3c4d5e')).toBe(true)
  })

  it('shows an error for an invalid MAC in v1', async () => {
    const { user } = renderWithProviders(<UuidTool />)
    await user.click(screen.getByRole('tab', { name: 'v1' }))
    const mac = screen.getByLabelText('MAC address (optional)')
    await user.type(mac, 'zz')
    await user.click(screen.getByRole('button', { name: /Generate/ }))
    expect(mac).toHaveAttribute('aria-invalid', 'true')
    expect(document.querySelector('p.text-destructive')).not.toBeNull()
  })

  it('generates the RFC 4122 v5 DNS UUID for python.org', async () => {
    const { user } = renderWithProviders(<UuidTool />)
    await user.click(screen.getByRole('tab', { name: 'v5' }))
    await user.type(screen.getByLabelText('Name'), 'python.org')
    await user.click(screen.getByRole('button', { name: /Generate/ }))
    // Well-known value from the Python uuid module docs.
    expect(shownUuid()).toBe('886313e1-3b8a-5372-9b90-0c9aee199e5d')
  })

  it('changes the v5 namespace', async () => {
    const { user } = renderWithProviders(<UuidTool />)
    await user.click(screen.getByRole('tab', { name: 'v5' }))
    await user.type(screen.getByLabelText('Name'), 'python.org')
    await user.click(screen.getByLabelText('Namespace'))
    await user.click(screen.getByRole('option', { name: /^URL/ }))
    await user.click(screen.getByRole('button', { name: /Generate/ }))
    const value = shownUuid()
    expect(value).toMatch(UUID_RE)
    expect(value[14]).toBe('5')
    expect(value).not.toBe('886313e1-3b8a-5372-9b90-0c9aee199e5d')
  })

  it('copies the generated UUID and the constants', async () => {
    const { user } = renderWithProviders(<UuidTool />)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(
      screen.getAllByRole('button', { name: 'Copy UUID' })[0] as HTMLElement,
    )
    expect(writeText).toHaveBeenLastCalledWith(shownUuid())

    await user.click(screen.getByRole('button', { name: 'Copy Nil UUID' }))
    expect(writeText).toHaveBeenLastCalledWith(
      '00000000-0000-0000-0000-000000000000',
    )
  })
})
