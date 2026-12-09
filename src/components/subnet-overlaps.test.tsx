import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SubnetOverlaps } from '@/components/subnet-overlaps'
import { renderWithProviders } from '@/test/render'

describe('SubnetOverlaps', () => {
  it('renders nothing without overlaps', () => {
    const { container } = renderWithProviders(
      <SubnetOverlaps reserved={[]} publicOverlap={false} />,
    )
    expect(container.querySelector('.space-y-3')).toBeNull()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('shows the public space warning', () => {
    renderWithProviders(<SubnetOverlaps reserved={[]} publicOverlap />)
    expect(
      screen.getByText('Includes public internet address space.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/reserved range/)).not.toBeInTheDocument()
  })

  it('lists one reserved range in singular form', () => {
    renderWithProviders(
      <SubnetOverlaps
        reserved={[{ cidr: '10.0.0.0/8', description: 'Private network' }]}
        publicOverlap={false}
      />,
    )
    expect(screen.getByText('Overlaps 1 reserved range')).toBeInTheDocument()
    expect(screen.getByText('10.0.0.0/8')).toBeInTheDocument()
    expect(screen.getByText('— Private network')).toBeInTheDocument()
    expect(
      screen.queryByText('Includes public internet address space.'),
    ).not.toBeInTheDocument()
  })

  it('lists several reserved ranges in plural form with the public warning', () => {
    renderWithProviders(
      <SubnetOverlaps
        reserved={[
          { cidr: '10.0.0.0/8', description: 'Private network' },
          { cidr: '127.0.0.0/8', description: 'Loopback (localhost)' },
        ]}
        publicOverlap
      />,
    )
    expect(screen.getByText('Overlaps 2 reserved ranges')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(
      screen.getByText('Includes public internet address space.'),
    ).toBeInTheDocument()
  })
})
