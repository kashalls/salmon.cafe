import { defineVitestConfig } from '@nuxt/test-utils/config'

// Files opt into the Nuxt runtime with `// @vitest-environment nuxt`; the sim
// tests stay in plain node, which is the whole point of the seam.
export default defineVitestConfig({})
