import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Read an optional numeric port from the environment.
// Returns undefined when unset or invalid, so Vite keeps its default.
function portFromEnv(name: string): number | undefined {
  const value = Number(process.env[name])
  return Number.isInteger(value) && value > 0 ? value : undefined
}

const devPort = portFromEnv('DEV_PORT')
const previewPort = portFromEnv('PREVIEW_PORT')

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  server: {
    port: devPort,
    strictPort: devPort !== undefined,
  },
  preview: {
    port: previewPort,
    strictPort: previewPort !== undefined,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
