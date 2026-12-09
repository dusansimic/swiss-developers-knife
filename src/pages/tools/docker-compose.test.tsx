import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DockerComposeTool } from '@/pages/tools/docker-compose'
import { renderWithProviders } from '@/test/render'

function setCompose(value: string) {
  fireEvent.change(screen.getByPlaceholderText(/Paste your docker-compose/), {
    target: { value },
  })
}

describe('DockerComposeTool', () => {
  it('renders heading and the empty-state prompt', () => {
    renderWithProviders(<DockerComposeTool />)
    expect(
      screen.getByRole('heading', { name: 'Docker Compose Diagram', level: 1 }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Paste a Docker Compose file to render it.'),
    ).toBeInTheDocument()
  })

  it('shows an error for invalid YAML', () => {
    renderWithProviders(<DockerComposeTool />)
    setCompose('services: [unclosed')
    expect(screen.getByText(/^Invalid YAML:/)).toBeInTheDocument()
  })

  it('shows an error when there is no services section', () => {
    renderWithProviders(<DockerComposeTool />)
    setCompose('version: "3"\n')
    expect(
      screen.getByText('No `services:` section found.'),
    ).toBeInTheDocument()
  })

  it('renders services as nodes for pasted YAML', async () => {
    renderWithProviders(<DockerComposeTool />)
    setCompose(
      'services:\n  web:\n    image: nginx:1.27\n  cache:\n    image: redis:7\n',
    )
    expect(await screen.findByText('web')).toBeInTheDocument()
    expect(screen.getByText('cache')).toBeInTheDocument()
    expect(screen.getByText('nginx:1.27')).toBeInTheDocument()
    expect(screen.getByText('redis:7')).toBeInTheDocument()
  })

  it('loads the example with services, networks and volumes', async () => {
    const { user } = renderWithProviders(<DockerComposeTool />)
    await user.click(screen.getByRole('button', { name: 'Load example' }))
    expect(screen.getByRole('button', { name: 'Load example' })).toBeDisabled()
    expect(await screen.findByText('postgres:16')).toBeInTheDocument()
    expect(screen.getByText('nginx:1.27')).toBeInTheDocument()
    expect(screen.getByText('build: ./api')).toBeInTheDocument()
    expect(screen.getByText('frontend')).toBeInTheDocument()
    expect(screen.getByText('backend')).toBeInTheDocument()
    expect(screen.getByText('pgdata')).toBeInTheDocument()
    expect(screen.getByText('2 ports')).toBeInTheDocument()
  })

  it('opens the service details dialog on node click', async () => {
    const { user } = renderWithProviders(<DockerComposeTool />)
    await user.click(screen.getByRole('button', { name: 'Load example' }))
    // d3-drag crashes on user-event's mousedown in jsdom; click directly.
    fireEvent.click(await screen.findByText('postgres:16'))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Service definition')).toBeInTheDocument()
    expect(within(dialog).getByText('POSTGRES_PASSWORD')).toBeInTheDocument()
    expect(
      within(dialog).getByText('pgdata:/var/lib/postgresql/data'),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('Full definition')).toBeInTheDocument()
  })
})
