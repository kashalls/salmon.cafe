// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/ui'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  nitro: {
    // Workers with static assets. Nitro 2.13 calls this preset
    // `cloudflare-module`; newer Nitro names it plainly `cloudflare`.
    preset: 'cloudflare-module',
    prerender: {
      // The game is one client-rendered route, so the shell is built once and
      // served as a static asset. The Worker exists for the Nitro routes
      // DESIGN.md §7 expects (a shared leaderboard), not to render this page.
      routes: ['/'],
      crawlLinks: false,
    },
  },
  // The cafe is one fixed look; nothing here should flip with the OS theme.
  colorMode: { preference: 'light', fallback: 'light' },
  app: {
    head: {
      title: 'salmon.cafe',
      meta: [{ name: 'description', content: 'A cafe simulator about... fish?' }],
    },
  },
})
