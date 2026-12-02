import { mockNuxtImport } from '@nuxt/test-utils/runtime'

/**
 * Specs never reach the network: by default the CMS fails at once, so the page and layout the
 * app renders around a mounted component settle immediately. A spec that needs CMS answers mocks
 * `useSanity` itself, which replaces this default.
 */
mockNuxtImport('useSanity', () => () => ({
  fetch: () => Promise.reject(new Error('No CMS in specs: mock useSanity in the spec')),
}))
