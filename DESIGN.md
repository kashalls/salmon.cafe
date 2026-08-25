# salmon.cafe — design notes

A browser-based order-fulfillment game in the Diner Dash / Papa's lineage, with
fish as the customers. This document records the architecture decisions and the
reasoning behind them. The companion file `sim.ts` is the implementation of the
simulation core described in section 5.

---

## 1. Framework: is Nuxt appropriate?

Yes, but the reasoning changes completely depending on the genre.

**For a general sprite game**, Nuxt earns its place only around the game, not
inside it. SSR, hydration, and route-level data fetching contribute nothing to a
canvas and a `requestAnimationFrame`. You would set
`routeRules: { '/play/**': { ssr: false } }` or wrap the mount point in
`<ClientOnly>`, at which point Nuxt is a slightly heavy Vite. The real footgun is
Vue reactivity: `ref` and `reactive` wrap objects in Proxies, and thousands of
sprites mutated at 60fps through proxy traps will wreck the frame budget.

**For this genre specifically**, that concern evaporates. A diner game has
roughly a dozen entities moving between fixed points. It is closer to a Kanban
board with anxiety than to a platformer. Vue's reactivity is fine at ten
customers, and Nuxt becomes a good fit: components for tables and tickets, Nitro
routes for save state and leaderboards, one repo and one deploy.

The discipline to keep anyway:

- Keep the simulation in a plain TS module with a `tick(dt)` entry point.
- The engine never imports Vue. It stays testable headlessly and portable if the
  framework stops paying rent.
- Project only HUD-facing values into a `shallowRef`, refreshed on a throttle
  (~100ms), not every frame.

If this were a standalone game with no surrounding site, plain Vite + TS would be
the call. Slotting into an existing Nuxt site is what tips it.

**Decided: Nuxt**, built standalone rather than dropped into an existing site —
the surrounding cafe site is expected to follow, and the engine seam below makes
the choice cheap to revisit. The discipline above is held: `sim.ts` imports
nothing, the game screen is wrapped in `<ClientOnly>` so no game state touches
SSR, and the HUD is a single `shallowRef` refreshed on a 100ms interval.

---

## 2. What this genre actually is

Not a sprite-performance problem. It is:

- a per-customer state machine
- driven by timers
- plus drag-and-drop
- plus a scoring function

Everything else is presentation.

### Customer lifecycle

| State | Duration | Patience | Notes |
|---|---|---|---|
| `queued` | until seated | **drains** | Leaves if ignored at the door |
| `deciding` | fixed | — | Order appears in a thought bubble |
| `awaitingFood` | until served | **drains** | The main pressure state |
| `eating` | fixed | — | Table stays occupied |
| `paying` | until bussed | **drains** | Tip is scored here |
| `gone` | — | — | Reaped after the exit animation |

The two draining states before and after the meal are separate meters that
happen to reuse one field. Patience resets to 1 on seating. This is the
difference between "the queue is stressful" and "the queue is unwinnable."

### Patience is the whole design

One `0..1` float per customer, decaying only in the draining states, at
per-species rates. It drives:

- the visual meter
- the tip multiplier
- the fail state (hits zero → storm out, lose reputation)

Almost all difficulty tuning reduces to decay rates and spawn intervals. Which
is why they belong in JSON, not in code.

---

## 3. Timing

Run logic on a **fixed timestep with an accumulator**, separate from rendering.

Every timer counts accumulated *game* time, never `Date.now()` deltas.
Otherwise pausing either freezes the game or fast-forwards it, depending on
which you got wrong — and browsers throttle `requestAnimationFrame` to roughly
1fps in background tabs.

Clamp `dt` to ~250ms per frame. Without the clamp, returning from an alt-tab
processes eight seconds of patience decay in one step and kills the entire
restaurant.

```ts
const STEP = 1 / 60
const MAX_CATCHUP = 0.25

const elapsed = Math.min((now - last) / 1000, MAX_CATCHUP)
accumulator += elapsed
while (accumulator >= STEP) {
  tick(world, STEP, events)
  accumulator -= STEP
}
```

Keep `accumulator / STEP` around as an interpolation factor for smoothing sprite
positions between ticks.

---

## 4. Input and rendering

### Drag

Use **Pointer Events**, not the HTML5 drag-and-drop API. HTML5 DnD has no touch
support, unstyleable drag images, and an event model designed for file uploads.

`pointerdown` on a plate calls `setPointerCapture`, `pointermove` updates a
transform on a floating element, `pointerup` hit-tests against table bounds and
dispatches a `serve` command. About thirty lines, works everywhere.

Add a click-to-pick-up / click-to-drop fallback. More forgiving on mobile and
better for accessibility.

### Renderer

For this genre, DOM is a real contender rather than a compromise:
absolutely-positioned divs, CSS transforms for walking paths, transitions for
easing. You get hit testing, layout, and devtools inspection free.

Canvas (PixiJS, Phaser) becomes the right call if you want authentic pixel art
at a fixed internal resolution with nearest-neighbour scaling, or heavy particle
juice.

**The art is pixel art, and the renderer is still DOM.** The fish are pixel grids
in `app/utils/sprites.ts` — `.` for empty, one character per palette entry —
rendered as run-length SVG rectangles with `shape-rendering: crispEdges`. Run
lengths matter: a 16x12 salmon is 30 rects rather than 192, which is what makes
it cheap enough to re-render at 10Hz. Because the sprites are vector rects
snapped to whole device pixels, they stay hard-edged at any board size, which the
container-query scaling below depends on.

What canvas would still buy: a true fixed backbuffer, so a *half* board pixel
cannot exist. The DOM version lets a sprite pixel land on 5.6 device pixels;
crispEdges keeps the edge hard but the grid is not perfectly uniform. That is a
real difference at 320x180 and an invisible one here.

The common shape is hybrid: canvas for the cafe floor, DOM for the HUD, order
tickets, and menus.

### Scaling

DOM's one weakness against canvas here is that a canvas scales for free and a
div does not. The floor is a **size container** with a fixed aspect ratio, and
every dimension on it — table diameters, fish, order tickets, patience meters,
floating numbers — is a multiple of one custom property, `--u: max(5.2px, 1cqw)`.
The coefficients are the original pixel sizes over the 852px design width, so the
composition is identical at any board size instead of reflowing. The `max()` is a
floor below a ~520px board, where honest scaling stops leaving a tappable target.

Chrome is the opposite: the HUD, kitchen pass, and overlays stay on
`clamp()`-bounded rem so text never shrinks below readable and plates keep a
thumb-sized hit area. Under 700px the door stops being a column and becomes a
strip above the floor — which *gains* the board width, so the game gets bigger on
a phone, not smaller.

The board also *fills* the window rather than sitting in the middle of it. There
is no fixed aspect ratio: the game is a full-height grid, the stage takes every
row the HUD and pass do not, and the floor takes all of that. The board unit
becomes `max(5.2px, min(1cqw, 1.6cqh))` — whichever axis is tighter — so the
composition fits whatever shape the window is. `1.6cqh` equals `1cqw` at the
16:10 the floor plan was drawn for, which is why the two agree at the design size.

```
      window     floor before      floor after   window used
   1920x1080          958x599        1286x831      28% -> 52%
   1512x982           958x599        1286x734      39% -> 64%
    820x1180          681x426         721x944      30% -> 70%
    390x844           374x374         382x541      42% -> 63%
```

### Pixel vocabulary

The rules the rest of the styling follows, all of them cheap and none of them
requiring canvas:

- **No radius anywhere.** `--radius-cafe` is `0px`. Round tables are octagons via
  `clip-path`, the way a low-resolution circle is actually drawn.
- **No blur.** `--shadow-cafe` is a hard `0 4px 0` offset. A blurred edge is the
  one thing that reads as "not pixel art" however good the sprites are.
- **Motion in whole pixels and discrete steps.** Every animation uses
  `steps(n, jump-none)`, and sprite motion translates by exactly one sprite pixel.
- **Meters tick, they do not slide.** Patience is eight discrete blocks.
- **Two frames beat a tween.** The pufferfish swaps to a spiked, inflated sprite
  below half patience rather than scaling smoothly into it — which is both more
  legible at this resolution and how a game of this vintage would have done it.
- **Deformation is quantised.** The flounder flattens in thirds, not continuously.
- **Banding on purpose.** The floor is hard colour stops plus a checkerboard
  dither, not a smooth gradient.

### Contrast

A screenshot caught what static reasoning had not: the table and the floor were
both sand, so the tables were nearly invisible, and pale fish on a pale floor
read as blobs. Three fixes, all measured rather than eyeballed:

- **The floor is the dark thing in the room.** Deep clay instead of sand, so the
  cream tables and the light fish are what carry. A cream table went from 1.14 to
  3.4 contrast against the floor.
- **Every sprite has a derived outline.** One dark cell on all four sides,
  computed from the grid rather than hand-drawn (`spriteArt`), which is what
  makes a mid-tone fish readable on a mid-tone floor at all. This is why the
  sprite viewBox is padded by one cell on each side.
- **Meters read as meters.** A cream track with dark empty blocks, not a dark
  slab with one lit segment on it.

The lesson worth keeping: fish bodies still measure only ~1.7 contrast against
the floor. In pixel art the outline does that work, so contrast has to be
measured between *outline and background* and *body and outline*, not body and
background.

### Component library

Nuxt UI (v4, on Tailwind v4) provides the chrome: buttons, cards, badges, the
colour and radius tokens, focus rings, and `@nuxt/fonts` self-hosting Fredoka.
The board keeps hand-written CSS — absolute positioning, container units, and the
sprite deformations are not things a component library has opinions about, and
should not be.

---

## 5. Simulation architecture

See `sim.ts`. The core decision is a hard seam: a pure module that knows nothing
about Vue, the DOM, or wall-clock time. Commands in, events out.

```ts
export type Command =
  | { type: 'seat'; customerId: string; tableId: string }
  | { type: 'serve'; customerId: string; itemId: string }
  | { type: 'bus'; tableId: string }

export type GameEvent =
  | { type: 'arrived'; customerId: string }
  | { type: 'seated'; customerId: string; tableId: string }
  | { type: 'ordered'; customerId: string }
  | { type: 'itemAccepted'; customerId: string; itemId: string }
  | { type: 'itemRejected'; customerId: string; itemId: string }
  | { type: 'orderComplete'; customerId: string; speed: number }
  | { type: 'paid'; customerId: string; amount: number; tip: number }
  | { type: 'stormedOut'; customerId: string; from: CustomerState }
  | { type: 'tableBussed'; tableId: string }
```

### Why these choices

**Commands and events, not method calls.** The sim never plays a sound or spawns
a particle. It returns `orderComplete` and lets the view layer decide that means
a coin ding and a heart burst.

**Seeded RNG.** `createWorld(content, 42)` plus a loop of `tick(world, 1/60)`
runs a full shift headlessly. Difficulty tuning becomes a script you run, not
something you feel out by playing. Bug reports become reproducible.

**Invalid commands are ignored, not thrown.** A sprite dropped on a dirty table
is a normal Tuesday. The UI should grey out illegal drops, but the sim must
survive them.

**Movement is not in the sim.** Whether a salmon is mid-glide to table three is
cosmetic. The sim emits `seated` the instant you drop them; the view plays a
600ms transition and catches up. Put movement in the sim and you get a customer
who is neither at the door nor at a table, and every query grows a special case.

**Wrong plates cost patience, not the run.** A 0.15 hit is felt but recoverable.

### Vue binding

Keep `world` as a plain module-level object, not a `ref`.

```ts
const view = shallowRef({ money: 0, reputation: 3, customers: [] })
const loop = createLoop(world, (events) => {
  for (const e of events) fx.handle(e)
})
```

Refresh `view.value` on a ~100ms interval rather than every tick. At ten fish it
costs nothing, and the habit stays correct if you later add a hundred.

---

## 6. The fish premise

Fish solve the art problem, which is the bottleneck nobody plans for.

**Silhouette-first.** A salmon, a pufferfish, a flounder, and an eel are
distinguishable at 32px from outline alone — no faces, hair, or clothing. Human
customers need all of that to read as distinct people.

**Palette swaps become taxonomy.** The same salmon body in six colors is a
legitimate species roster, not obvious asset reuse.

**Emotional states come free.** A pufferfish that inflates as its patience
drains is the best anger meter available, and it makes failure funny rather than
punishing — which matters more for retention than almost anything else you tune.
A flounder going progressively flatter. An eel that gets twitchier. The whole
room's mood reads from body shapes at a glance, which is exactly the
peripheral-vision legibility this genre lives on.

### Mechanics the theme gives you

- **Size classes map to table sizes.** A whale shark needs the big booth.
  Seating becomes a bin-packing puzzle with a visual language requiring no
  tutorial. Already modelled as `Species.size` vs `Table.seats`.
- **Schooling.** Sardines arrive as a party of eight and must be seated
  together. A pre-justified mid-game difficulty spike.
- **Bottom-feeders vs. surface-feeders** if vertical seating tiers ever appear.

### The tone decision

Wholesome (kelp lattes, plankton pastries, krill croissants) or the darker joke
where a shark walks in and orders something that makes the other patrons
nervous. Both work. Decide early — it determines whether the game reads as cozy
or as comedy, and it leaks into art, music, and difficulty design.

### Domain

Single dictionary words on newer TLDs are usually registry-premium, so
`salmon.cafe` may be priced well above the standard `.cafe` rate rather than
being taken. Check the actual quote before getting attached.

---

## 7. Open work

- ~~`content.json` — species and menu definitions. All tuning lives here.~~
  Written: five species, six menu items.
- **Spawn curve.** Ramp `spawnInterval` down and `orderSize` up over a shift
  rather than hand-authoring levels. Hand-tune the first five days, generate the
  rest. Players quit in the first two minutes or not at all.
  *Half done: the ramp lives in `shift.ts`, outside the sim (see §8). `orderSize`
  is still fixed per species rather than growing over a shift.*
- **Art.** Still the largest time cost even with the fish shortcut. A recurring
  roster of regulars stretches the asset budget enormously.
  *Placeholder inline SVG for now — silhouette and deformation only, no sprites.*
- ~~Persistence: localStorage for v1~~, Nitro routes when leaderboards matter.
  The local board is in. Going shared means a Nitro route, and then the scores
  become worth lying about — the seed is already stored per run, so the honest
  version is to replay a submitted seed headlessly on the server and check the
  claimed takings come out. That is what the pure sim was for.
- **Tables are hardcoded** in `createWorld` at seats `[1, 2, 2, 4]`. `spawn()`
  now refuses to admit a party no table could ever seat, so an oversized species
  is silently skipped rather than queued to die at the door — but it still never
  appears. The whale shark of §6 needs a six-seat booth before it means
  anything, which needs tables in `content.json`.
- **Skill barely moves the till.** Across the balance runs in §8 a brisk player
  earns ~10% more than a slow one, because throughput is capped by four tables
  rather than by hands. More tables, or tips that swing harder, would separate
  them.

---

## 8. Deployment

Cloudflare Workers with static assets, configured in `wrangler.jsonc`.

**The page never invokes the Worker.** Nitro's `cloudflare-module` preset emits
a Worker at `.output/server/index.mjs` and assets at `.output/public`, and the
single route is prerendered into those assets. Verified under `workerd`: a
request for `/` comes back without the `x-powered-by: Nuxt` header that the
Worker adds, so it is served by the asset layer alone. The Worker exists for the
Nitro routes §7 expects, not to render a client-side game.

**`not_found_handling` stays at its default.** Setting it to
`single-page-application` would serve `index.html` for unmatched paths without
consulting the Worker — which would also swallow `/api/*` the day the shared
leaderboard lands. Unmatched paths currently render the app shell through the
Worker; with no `pages/` directory every path is the game.

**Nitro's `_headers` file is honoured by Workers Assets**, checked rather than
assumed: hashed bundles and self-hosted fonts come back
`max-age=31536000, immutable`, and the HTML `max-age=0, must-revalidate`.

`nodejs_compat` is required — the Nitro server bundle reaches for node builtins.
The preset name is version-sensitive: Nitro 2.13 calls it `cloudflare-module`,
while newer Nitro and the current Cloudflare docs say plainly `cloudflare`.

## 9. What exists now

| Piece | Where |
|---|---|
| Cloudflare config | `wrangler.jsonc`, `nitro.preset` in `nuxt.config.ts` |
| Simulation core | `sim.ts` — pure, no Vue/DOM/wall-clock |
| Fixed-timestep driver | `createLoop` in `sim.ts` |
| Tuning data | `content.json` |
| Shift length and spawn ramp | `shift.ts` |
| Theme tokens, Tailwind + Nuxt UI entry | `app/assets/css/main.css` |
| Nuxt UI colour aliases | `app/app.config.ts` |
| Vue binding, HUD projection, effects | `app/composables/useGame.ts` |
| Pointer drag and tap-to-carry | `app/composables/useCarry.ts` |
| Pixel sprite grids | `app/utils/sprites.ts` |
| Local leaderboard | `app/utils/scores.ts`, `app/composables/useLeaderboard.ts` |
| Difficulty | `difficulty.ts` |
| Settings and day/night | `app/utils/settings.ts`, `app/composables/useSettings.ts` |
| Board, tables, fish, kitchen pass | `app/components/` |
| Headless sim tests | `tests/sim.test.ts` |
| Full-loop DOM test | `tests/game.nuxt.test.ts` |
| Balance harness | `scripts/balance.ts` |

### The door has a capacity

The first version spawned into an unbounded queue. Every storm-out in a measured
shift happened at the door and none at a table, and for a fifth to a third of the
shift somebody was waiting that no free table could take — the only way to lose
was to be handed fish there was never room for.

`spawn()` now stops at `tables - 1` waiting fish, because the floor turns over
about one table every four seconds and a longer queue outlives the patience of
whoever is at the back. An arrival turned away costs nothing; a queued fish that
storms out costs reputation the player could not have protected.

```
                door storm-outs        peak queue
  sec/action    before   after      before   after
        0.35      0.18    0.00         2.4     2.3
        0.60      0.33    0.22         2.6     2.4
        0.90      0.58    0.55         3.5     2.9
        1.20      1.63    0.92         5.2     3.0
```

### Two corrections to the sim

The lifecycle table in §2 says `paying` drains until the table is bussed. The
first implementation settled the bill on arrival in that state, which made the
meter dead code and reduced `bus` to cleanup. `bus` is now the settle-up verb:
the guest waits with a fresh meter, tipping on how fast they were fed *and* how
fast the table was cleared, and storming out without paying if ignored.

Separately, `gone` customers were skipped before their state clock advanced, so
the reap filter never fired and the customer array grew for the whole shift.

### The one seam violation

`shift.ts` writes `world.spawnInterval`, which the sim's own header tells you not
to do. The sim spawns forever at a fixed rate and has no closing time, so a
session needs a driver somewhere. Keeping it in one named file, shared by the
game and the balance script, is the least-bad version of that until the spawn
curve moves inside `tick()`.

### Settings: which shift, and how hard

**Day and night are one attribute.** `data-shift="night"` on the document root
redefines the colour tokens, and every Tailwind utility compiles to
`var(--color-…)`, so the whole game repaints — Nuxt UI's cards and buttons
included, because the `--ui-*` tokens point at the same variables. No component
knows what time it is. The floor and water bands had to become tokens for this;
they were hard-coded hexes in a scoped block before.

**Difficulty reaches the sim as content, not as a flag.** Two multipliers over
the existing tuning rather than a second set of numbers to keep in sync: one
stretches the gap between arrivals, the other scales every patience duration,
and `scaleContent()` hands the sim an ordinary `Content` object. The sim has no
idea anyone is playing on easy. `difficulty.ts` is framework-free, so the balance
script measures exactly what a player selects.

It is fixed when a shift starts. Changing it mid-shift would move the goalposts
under a run that is already on the board, so the panel says so and applies it to
the next one. Opening the panel pauses the loop — nobody should lose a fish to
reading the settings.

### The leaderboard

Ten best shifts *per difficulty*, in localStorage, ranked on takings then
throughput then fish kept happy. A dinner-rush shift earns half again what a
quiet morning does, so one combined table would just mean the easier settings
never appear. Entries written before difficulty existed are adopted as regular
service rather than discarded.

Three more things worth noting:

**Every run stores its seed.** `createWorld(content, seed)` is exact, so a
recorded shift can be replayed. That is also the answer to cheating when this
becomes a Nitro route: replay the claimed seed headlessly and check the takings.

**Storage is assumed hostile.** It can throw outright (Safari private mode),
return nothing, or hold a shape from an older build. Every read validates each
entry and every write is wrapped — a leaderboard is not worth breaking a run
over.

**It lives in the dead space.** The door column is a tall strip that holds at
most three fish, so the standings sit at its foot during play, and the briefing
card shows the best shift before you start.

### Palette and the component library

Nuxt UI's light mode is a dashboard palette: `--ui-bg: #fff` and
`--ui-text-highlighted: neutral-900`, a cold near-black. Left alone it renders
cards white-and-black in the middle of a warm room. `main.css` re-points the
`--ui-*` surface and text tokens at the cafe's cream and ink.

The related trap: `body` sets the *page* text colour, and the page is deep water.
It has to default to cream, with every pale surface — HUD, pass, tables, cards —
declaring `text-ink` for itself. A dark default there is what puts near-black
text on a near-black background.

### Where the tuning landed

`npm run balance` plays 40 shifts per reaction speed with a greedy bot. Seconds
per action is how long the bot takes to notice a thing and move it.

```
                   money   served   lost    rep   failed
  Quiet morning
        0.35         333     25.0    0.0   3.00       0%
        1.20         328     24.9    0.1   2.92       0%
  Regular service
        0.35         457     34.7    0.1   2.88       0%
        1.20         403     31.3    0.8   2.20       3%
  Dinner rush
        0.35         561     42.6    1.0   2.02       5%
        1.20         393     31.3    2.0   0.97      50%
```

Note what difficulty does to the skill gradient. On a quiet morning a brisk
player earns 2% more than a slow one; on a dinner rush, 43% more and with a
fifty-fifty chance of not finishing at all. That is the answer to the §7 note
about skill barely moving the till: it does not need to at every setting, it
needs to at the top one.

The spawn floor turned out to dominate everything else: at one arrival every
2.6s the door outruns four tables no matter how patient the fish are, and an
average player failed a third of their shifts. Backing the floor off to 3.2s and
adding ~30% patience moved failure onto the beginner and left the fast player
competing on takings. Reputation costs one full point per storm-out out of a
starting three, which is the sharpest edge left in the design.
