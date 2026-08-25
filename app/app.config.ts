export default defineAppConfig({
  ui: {
    colors: {
      primary: 'coral',
      neutral: 'stone',
    },
    // Nuxt UI's defaults are soft and rounded; the game is neither.
    button: {
      slots: {
        base: 'rounded-none border-2 border-ink shadow-[0_4px_0_rgb(0_0_0/0.32)] active:translate-y-[2px] active:shadow-[0_2px_0_rgb(0_0_0/0.32)] uppercase tracking-wide',
      },
    },
    card: {
      slots: {
        // The page text colour is cream (the page is deep water), so any pale
        // surface that does not set its own ink inherits white-on-white.
        root: 'rounded-none border-2 border-ink bg-cream text-ink shadow-[0_6px_0_rgb(0_0_0/0.32)]',
      },
    },
    badge: {
      slots: {
        base: 'rounded-none border-2 border-ink uppercase tracking-wide',
      },
    },
  },
})
