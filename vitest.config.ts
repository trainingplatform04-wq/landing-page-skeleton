import { fileURLToPath } from 'node:url'
import { defineVitestProject } from '@nuxt/test-utils/config'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      {
        // Pure functions: plain Node, no Nuxt boot.
        resolve: { alias: { '~': fileURLToPath(new URL('.', import.meta.url)) } },
        test: {
          name: 'unit',
          environment: 'node',
          include: [
            'utils/**/*.spec.ts',
            'studio/utils/**/*.spec.ts',
            'studio/seed/**/*.spec.ts',
            'studio/schemas/**/*.spec.ts',
            'tests/orchestration/**/*.spec.ts',
            'tests/tooling/**/*.spec.ts',
            'tools/**/*.spec.ts',
          ],
        },
      },
      await defineVitestProject({
        // Components and composables: real Nuxt runtime (i18n, Nuxt UI, async data).
        test: {
          name: 'nuxt',
          environment: 'nuxt',
          include: ['components/**/*.spec.ts', 'composables/**/*.spec.ts'],
          setupFiles: ['tests/helpers/noCms.ts'],
          hookTimeout: 60_000,
          // The first mount of a file renders the app's layout around it and compiles it on
          // demand (Nuxt UI, header, footer, consent window): seconds, once per file.
          testTimeout: 30_000,
        },
      }),
    ],
    coverage: {
      provider: 'v8',
      include: [
        'components/**',
        'composables/**',
        'utils/**',
        'studio/utils/**',
        'studio/seed/seed.plan.ts',
        // The pure parts of /new-project; the rest calls the services (tested by a real run).
        'tools/new-project/{answers,env,gtm,plan,transform}.ts',
      ],
      exclude: ['**/*.spec.ts'],
      thresholds: {
        branches: 80,
        functions: 80,
        lines: 80,
        statements: 80,
      },
    },
  },
})
