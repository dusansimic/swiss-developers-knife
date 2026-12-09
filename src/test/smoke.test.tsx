import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Home } from '@/pages/home'
import { renderWithProviders } from '@/test/render'

describe('renderWithProviders', () => {
  it('renders the Home page', () => {
    renderWithProviders(<Home />)
    expect(
      screen.getByRole('heading', { name: 'Swiss Developers Knife' }),
    ).toBeInTheDocument()
  })
})
