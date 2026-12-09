import os from 'node:os'
import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// Leave two cores free so the machine stays usable.
const maxWorkers = Math.max(1, os.availableParallelism() - 2)

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      maxWorkers,
      projects: [
        {
          extends: true,
          test: {
            name: 'unit',
            include: ['src/**/*.test.ts'],
            environment: 'node',
          },
        },
        {
          extends: true,
          test: {
            name: 'integration',
            include: ['src/**/*.test.tsx'],
            environment: 'jsdom',
            setupFiles: ['src/test/setup.ts'],
          },
        },
      ],
      coverage: {
        provider: 'v8',
        include: ['src/**'],
        exclude: [
          'src/components/ui/**',
          'src/**/*.test.{ts,tsx}',
          'src/test/**',
        ],
        reporter: ['text', 'html'],
        reportsDirectory: 'coverage',
      },
    },
  }),
)
