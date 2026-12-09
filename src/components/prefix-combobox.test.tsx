import { screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { PrefixCombobox, type PrefixOption } from '@/components/prefix-combobox'
import { renderWithProviders } from '@/test/render'

const options: PrefixOption[] = [
  { prefix: 8, netmask: '255.0.0.0' },
  { prefix: 16, netmask: '255.255.0.0' },
  { prefix: 24, netmask: '255.255.255.0' },
]

function Harness({
  initial = '',
  onChange,
}: {
  initial?: string
  onChange?: (v: string) => void
}) {
  const [value, setValue] = useState(initial)
  return (
    <PrefixCombobox
      value={value}
      onChange={(v) => {
        setValue(v)
        onChange?.(v)
      }}
      options={options}
      placeholder="Prefix"
    />
  )
}

describe('PrefixCombobox', () => {
  it('opens the list on focus and shows all options with netmasks', async () => {
    const { user } = renderWithProviders(<Harness />)
    await user.click(screen.getByPlaceholderText('Prefix'))
    expect(await screen.findByText('/24')).toBeInTheDocument()
    expect(screen.getByText('/8')).toBeInTheDocument()
    expect(screen.getByText('255.255.0.0')).toBeInTheDocument()
  })

  it('selects an option and closes the list', async () => {
    const onChange = vi.fn()
    const { user } = renderWithProviders(<Harness onChange={onChange} />)
    await user.click(screen.getByPlaceholderText('Prefix'))
    await user.click(await screen.findByRole('button', { name: /\/16/ }))
    expect(onChange).toHaveBeenLastCalledWith('16')
    expect(screen.getByPlaceholderText('Prefix')).toHaveValue('16')
    expect(screen.queryByText('255.255.0.0')).not.toBeInTheDocument()
  })

  it('filters by prefix start', async () => {
    const { user } = renderWithProviders(<Harness />)
    await user.type(screen.getByPlaceholderText('Prefix'), '24')
    expect(await screen.findByText('/24')).toBeInTheDocument()
    expect(screen.queryByText('/8')).not.toBeInTheDocument()
    expect(screen.queryByText('/16')).not.toBeInTheDocument()
  })

  it('filters by netmask text', async () => {
    const { user } = renderWithProviders(<Harness />)
    await user.type(screen.getByPlaceholderText('Prefix'), '255.255.255')
    expect(await screen.findByText('/24')).toBeInTheDocument()
    expect(screen.queryByText('/8')).not.toBeInTheDocument()
  })

  it('shows No match when nothing fits', async () => {
    const { user } = renderWithProviders(<Harness />)
    await user.type(screen.getByPlaceholderText('Prefix'), 'zzz')
    expect(await screen.findByText('No match')).toBeInTheDocument()
  })

  it('toggles the list with the chevron button', async () => {
    const { user } = renderWithProviders(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Toggle prefix list' }))
    expect(await screen.findByText('/24')).toBeInTheDocument()
  })
})
