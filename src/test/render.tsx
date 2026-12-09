import { type RenderResult, render } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'

type RenderOptions = {
  /** Initial route for the MemoryRouter. */
  route?: string
}

type RenderWithProvidersResult = RenderResult & { user: UserEvent }

/** Render with the same providers as `src/main.tsx`, plus a `user` helper. */
export function renderWithProviders(
  ui: ReactElement,
  { route = '/' }: RenderOptions = {},
): RenderWithProvidersResult {
  const user = userEvent.setup()
  const result = render(
    <ThemeProvider defaultTheme="dark" storageKey="sdk-theme">
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      <Toaster />
    </ThemeProvider>,
  )
  return { ...result, user }
}
