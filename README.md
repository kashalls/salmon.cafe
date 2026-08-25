# salmon.cafe

A cafe simulator about... fish?

An order-fulfillment game in the Diner Dash lineage: seat the fish, read the
thought bubble, run the plate over before the patience meter empties, clear the
table before the queue backs up. Pufferfish inflate when you keep them waiting.

```bash
npm install
npm run dev        # play it
npm test           # sim tests, plus a full loop through the DOM
npm run balance    # play 160 shifts headlessly and print the difficulty curve
npm run typecheck
```

Day shift or night shift, three difficulties, and a local leaderboard per
difficulty — all behind the gear in the corner.

Built on Nuxt 4 and Nuxt UI. The floor is a size container scaled from a single
CSS unit, so the board keeps its composition from a phone to a wide monitor.

## Deploying

Runs on Cloudflare Workers with static assets.

```bash
npm run deploy:check   # build + validate the Worker without uploading
npm run preview        # build + serve it locally in workerd (wrangler dev)
npm run deploy         # build + upload (needs `wrangler login` first)
```

The single route is prerendered, so the page itself is served straight from
static assets and never invokes the Worker. The Worker is there for the server
routes that a shared leaderboard will need.

The simulation lives in [`sim.ts`](sim.ts) and knows nothing about Vue, the DOM,
or wall-clock time: commands in, events out. All tuning lives in
[`content.json`](content.json). [`DESIGN.md`](DESIGN.md) records the
architecture decisions and why they were made.
