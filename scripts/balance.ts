/**
 * Headless shift runner. `npm run balance`
 *
 * The point of the sim/view seam: tuning is a script you run, not something you
 * feel out by playing. A bot with a fixed reaction speed plays whole shifts
 * across many seeds, so a change to content.json shows up as a number.
 *
 * Speeds are seconds per player action — roughly how long it takes to notice a
 * thing and drag it somewhere. 0.35 is brisk, 1.2 is a first-timer.
 */

import {
  applyCommand,
  createWorld,
  tick,
  type Content,
  type Customer,
  type GameEvent,
  type World,
} from '../sim.ts'
import { SHIFT_LENGTH, driveShift } from '../shift.ts'
import { DIFFICULTIES, scaleContent } from '../difficulty.ts'
import contentJson from '../content.json' with { type: 'json' }

const content = contentJson as unknown as Content
const STEP = 1 / 60
const SEEDS = 40
const SPEEDS = [0.35, 0.6, 0.9, 1.2]

interface Result {
  money: number
  served: number
  lost: number
  reputation: number
  peakQueue: number
  failed: boolean
}

function sizeOf(world: World, c: Customer): number {
  return world.content.species.find((s) => s.id === c.speciesId)!.size
}

/**
 * Greedy but plausible: settle up first (it frees a table and pays), then
 * clear messes, then feed whoever is closest to walking out, then seat.
 */
function act(world: World, events: GameEvent[]): void {
  const paying = world.tables.find((t) => {
    const c = world.customers.find((x) => x.id === t.occupantId)
    return c?.state === 'paying'
  })
  if (paying) {
    applyCommand(world, { type: 'bus', tableId: paying.id }, events)
    return
  }

  const dirty = world.tables.find((t) => t.dirty && !t.occupantId)
  if (dirty) {
    applyCommand(world, { type: 'bus', tableId: dirty.id }, events)
    return
  }

  const hungry = world.customers
    .filter((c) => c.state === 'awaitingFood')
    .sort((a, b) => a.patience - b.patience)[0]
  if (hungry) {
    const remaining = [...hungry.order]
    for (const id of hungry.served) {
      const i = remaining.indexOf(id)
      if (i >= 0) remaining.splice(i, 1)
    }
    if (remaining[0]) {
      applyCommand(
        world,
        { type: 'serve', customerId: hungry.id, itemId: remaining[0] },
        events,
      )
      return
    }
  }

  const waiting = world.customers
    .filter((c) => c.state === 'queued')
    .sort((a, b) => a.patience - b.patience)

  for (const c of waiting) {
    const table = world.tables
      .filter((t) => !t.occupantId && !t.dirty && t.seats >= sizeOf(world, c))
      .sort((a, b) => a.seats - b.seats)[0]
    if (table) {
      applyCommand(world, { type: 'seat', customerId: c.id, tableId: table.id }, events)
      return
    }
  }
}

function playShift(
  seed: number,
  secondsPerAction: number,
  spawnScale = 1,
  patienceScale = 1,
): Result {
  const world = createWorld(scaleContent(content, patienceScale), seed)
  let served = 0
  let lost = 0
  let peakQueue = 0
  let cooldown = 0
  let failed = false

  for (let t = 0; t < SHIFT_LENGTH + 90; t += STEP) {
    const events: GameEvent[] = []
    tick(world, STEP, events)

    cooldown -= STEP
    if (cooldown <= 0) {
      act(world, events)
      cooldown = secondsPerAction
    }

    for (const e of events) {
      if (e.type === 'paid') served++
      if (e.type === 'stormedOut') lost++
    }

    const status = driveShift(world, spawnScale)
    if (status === 'failed') {
      failed = true
      break
    }
    if (status === 'over') break

    peakQueue = Math.max(
      peakQueue,
      world.customers.filter((c) => c.state === 'queued').length,
    )
  }

  return {
    money: world.money,
    served,
    lost,
    reputation: world.reputation,
    peakQueue,
    failed,
  }
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length
}

console.log(`salmon.cafe — ${SEEDS} shifts of ${SHIFT_LENGTH}s per speed\n`)

for (const difficulty of DIFFICULTIES) {
  console.log(`  ${difficulty.name}`)
  console.log('  sec/action    money   served     lost   rep   peak queue   failed')
  console.log('  ' + '-'.repeat(70))

  for (const speed of SPEEDS) {
    const runs = Array.from({ length: SEEDS }, (_, i) =>
      playShift(i + 1, speed, difficulty.spawnScale, difficulty.patienceScale),
    )
    const col = (n: number, w: number, d = 1) => n.toFixed(d).padStart(w)
    console.log(
      '  ' +
        speed.toFixed(2).padStart(10) +
        col(mean(runs.map((r) => r.money)), 9, 0) +
        col(mean(runs.map((r) => r.served)), 9) +
        col(mean(runs.map((r) => r.lost)), 9) +
        col(mean(runs.map((r) => r.reputation)), 6, 2) +
        col(mean(runs.map((r) => r.peakQueue)), 13) +
        col((runs.filter((r) => r.failed).length / SEEDS) * 100, 8, 0) +
        '%',
    )
  }
  console.log('')
}
