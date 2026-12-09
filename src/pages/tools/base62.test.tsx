import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Base62Tool } from '@/pages/tools/base62'
import { renderWithProviders } from '@/test/render'

describe('Base62Tool', () => {
  it('renders the heading', () => {
    renderWithProviders(<Base62Tool />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Base62' }),
    ).toBeInTheDocument()
  })

  it('encodes text to Base62 and uses only the 0-9A-Za-z alphabet', async () => {
    const { user } = renderWithProviders(<Base62Tool />)
    await user.type(screen.getByLabelText('Text'), 'Hello, World!')
    const encoded = (screen.getByLabelText('Base62') as HTMLTextAreaElement)
      .value
    expect(encoded).toMatch(/^[0-9A-Za-z]+$/)
  })

  it('encodes the byte 0x61 ("a" = 97 = 1*62 + 35) as "1Z"', async () => {
    const { user } = renderWithProviders(<Base62Tool />)
    await user.type(screen.getByLabelText('Text'), 'a')
    expect(screen.getByLabelText('Base62')).toHaveValue('1Z')
  })

  it('decodes Base62 back to text (round trip)', async () => {
    const { user } = renderWithProviders(<Base62Tool />)
    await user.type(screen.getByLabelText('Text'), 'Hello, World!')
    const encoded = (screen.getByLabelText('Base62') as HTMLTextAreaElement)
      .value

    await user.clear(screen.getByLabelText('Text'))
    await user.clear(screen.getByLabelText('Base62'))
    await user.click(screen.getByLabelText('Base62'))
    await user.paste(encoded)
    expect(screen.getByLabelText('Text')).toHaveValue('Hello, World!')
  })

  it('shows an error for characters outside the alphabet', async () => {
    const { user } = renderWithProviders(<Base62Tool />)
    const field = screen.getByLabelText('Base62')
    await user.type(field, '+/')
    expect(screen.getByText(/Invalid Base62/)).toBeInTheDocument()
    expect(field).toHaveAttribute('aria-invalid', 'true')

    await user.clear(field)
    expect(screen.queryByText(/Invalid Base62/)).not.toBeInTheDocument()
  })

  it('copies the encoded value', async () => {
    const { user } = renderWithProviders(<Base62Tool />)
    // user-event replaces navigator.clipboard, so spy after render.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.type(screen.getByLabelText('Text'), 'a')
    const copyButtons = screen.getAllByRole('button', { name: 'Copy' })
    await user.click(copyButtons[1] as HTMLElement)
    expect(writeText).toHaveBeenLastCalledWith('1Z')
    await user.click(copyButtons[0] as HTMLElement)
    expect(writeText).toHaveBeenLastCalledWith('a')
  })
})
