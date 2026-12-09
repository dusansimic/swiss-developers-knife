import os from 'node:os'
import { defineConfig, devices } from '@playwright/test'

const port = process.env.E2E_PORT
if (!port) {
  throw new Error(
    'E2E_PORT is not set. Run Playwright through mise (mise run test:e2e).',
  )
}

const baseURL = `http://127.0.0.1:${port}`
const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // Leave two cores free so the machine stays usable.
  workers: isCI ? undefined : Math.max(1, os.availableParallelism() - 2),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm preview --port ${port} --strictPort --host 127.0.0.1`,
    url: baseURL,
    reuseExistingServer: !isCI,
    env: { PREVIEW_PORT: port },
  },
})
