import { defineVitestConfig } from '@nuxt/test-utils/config'

/**
 * `defineVitestConfig` splits the run into two projects: a `nuxt` one for
 * `*.nuxt.test.ts`, and a default one for everything else whose environment is
 * `test.environment || 'node'`. A project-level environment beats a per-file
 * `@vitest-environment` docblock, so leaving this unset silently ran the
 * localStorage tests in node — where `loadScores()` returns nothing and the
 * assertions fail. Pin it here rather than relying on the docblocks.
 */
export default defineVitestConfig({
  test: {
    environment: 'happy-dom',
  },
})
