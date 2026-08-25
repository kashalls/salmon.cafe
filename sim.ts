/**
 * salmon.cafe — simulation core
 *
 * Deliberately knows nothing about Vue, the DOM, canvas, or wall-clock time.
 * Drive it with tick(world, dt) where dt is a fixed game-time step in seconds.
 * Mutate it only through applyCommand(). Read effects out of the returned events.
 */

// ---------------------------------------------------------------- content

/** Tuning data. Load these from JSON so you can rebalance without a rebuild. */
export interface Species {
  id: string
  name: string
  /** Seats required. Drives which tables this customer can occupy. */
  size: number
  /** Seconds from full patience to zero, per draining state. */
  patience: { queued: number; awaitingFood: number; paying: number }
  /** Fixed durations, in seconds. */
  decideTime: number
  eatTime: number
  /** Inclusive range for how many items this species orders. */
  orderSize: [number, number]
  /** Multiplies the tip. Fussy species pay better. */
  generosity: number
}

export interface MenuItem {
  id: string
  name: string
  basePrice: number
}

export interface Content {
  species: Species[]
  menu: MenuItem[]
}

// ---------------------------------------------------------------- state

export type CustomerState =
  | 'queued'
  | 'deciding'
  | 'awaitingFood'
  | 'eating'
  | 'paying'
  | 'gone'

export interface Customer {
  id: string
  speciesId: string
  state: CustomerState
  /** Seconds elapsed in the current state. Reset on every transition. */
  stateTime: number
  /** 0..1. Only drains in queued / awaitingFood / paying. */
  patience: number
  tableId: string | null
  /** Item ids they want. Order matters for presentation only, not matching. */
  order: string[]
  /** Item ids delivered so far. */
  served: string[]
  /** Patience at the moment the order was completed. Half of the tip. */
  serviceSpeed: number
  /** Set when they leave, so the UI can play the right exit animation. */
  exit: 'satisfied' | 'stormedOut' | null
}

export interface Table {
  id: string
  seats: number
  occupantId: string | null
  /** True once a customer leaves. Must be bussed before reuse. */
  dirty: boolean
}

export interface World {
  /** Accumulated game time in seconds. Never read Date.now() anywhere. */
  time: number
  customers: Customer[]
  tables: Table[]
  money: number
  reputation: number
  /** Seconds until the next arrival. */
  spawnCountdown: number
  spawnInterval: number
  rngState: number
  nextId: number
  content: Content
}

// ---------------------------------------------------------------- events

/**
 * Everything the presentation layer needs to react to. The sim never plays a
 * sound or spawns a particle itself — it just says what happened.
 */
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

// ---------------------------------------------------------------- commands

export type Command =
  | { type: 'seat'; customerId: string; tableId: string }
  | { type: 'serve'; customerId: string; itemId: string }
  | { type: 'bus'; tableId: string }

// ---------------------------------------------------------------- rng

/** Seeded so a given run is reproducible — makes bug reports and tests usable. */
function nextRandom(world: World): number {
  world.rngState |= 0
  world.rngState = (world.rngState + 0x6d2b79f5) | 0
  let t = Math.imul(world.rngState ^ (world.rngState >>> 15), 1 | world.rngState)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function pick<T>(world: World, items: T[]): T {
  return items[Math.floor(nextRandom(world) * items.length)]!
}

// ---------------------------------------------------------------- helpers

const DRAINING: Record<string, keyof Species['patience'] | undefined> = {
  queued: 'queued',
  awaitingFood: 'awaitingFood',
  paying: 'paying',
}

/**
 * How many fish will stand at the door. One fewer than the tables: the floor
 * turns over roughly one table every four seconds at full tilt, so a queue
 * longer than this outlives the patience of whoever is standing at the back.
 */
function doorCapacity(world: World): number {
  return Math.max(2, world.tables.length - 1)
}

function speciesOf(world: World, c: Customer): Species {
  const s = world.content.species.find((s) => s.id === c.speciesId)
  if (!s) throw new Error(`unknown species ${c.speciesId}`)
  return s
}

function transition(c: Customer, to: CustomerState): void {
  c.state = to
  c.stateTime = 0
}

function leave(
  world: World,
  c: Customer,
  exit: Customer['exit'],
  events: GameEvent[],
): void {
  if (exit === 'stormedOut') {
    events.push({ type: 'stormedOut', customerId: c.id, from: c.state })
    world.reputation = Math.max(0, world.reputation - 1)
  }
  c.exit = exit
  if (c.tableId) {
    const table = world.tables.find((t) => t.id === c.tableId)
    if (table) {
      table.occupantId = null
      table.dirty = true
    }
    c.tableId = null
  }
  transition(c, 'gone')
}

// ---------------------------------------------------------------- tick

/**
 * Advance the world by one fixed step. Call this from an accumulator loop,
 * never directly from requestAnimationFrame.
 */
export function tick(world: World, dt: number, events: GameEvent[] = []): GameEvent[] {
  world.time += dt

  world.spawnCountdown -= dt
  if (world.spawnCountdown <= 0) {
    spawn(world, events)
    world.spawnCountdown += world.spawnInterval
  }

  for (const c of world.customers) {
    c.stateTime += dt
    if (c.state === 'gone') continue

    const species = speciesOf(world, c)
    const drainKey = DRAINING[c.state]
    if (drainKey) {
      c.patience -= dt / species.patience[drainKey]
      if (c.patience <= 0) {
        c.patience = 0
        leave(world, c, 'stormedOut', events)
        continue
      }
    }

    switch (c.state) {
      case 'deciding':
        if (c.stateTime >= species.decideTime) {
          transition(c, 'awaitingFood')
          events.push({ type: 'ordered', customerId: c.id })
        }
        break

      case 'eating':
        if (c.stateTime >= species.eatTime) {
          // A fresh meter: waiting to pay is its own pressure, not a
          // continuation of the wait for food.
          c.patience = 1
          transition(c, 'paying')
        }
        break
    }
  }

  // Reap fully-exited customers so the array does not grow without bound.
  world.customers = world.customers.filter(
    (c) => c.state !== 'gone' || c.stateTime < 2,
  )

  return events
}

function spawn(world: World, events: GameEvent[]): void {
  // The door only holds so many. Past that, arrivals take one look at the queue
  // and keep walking. Turning someone away costs nothing; queueing a fish the
  // floor can never clear in time is a reputation hit the player cannot avoid.
  const queued = world.customers.reduce(
    (n, c) => n + (c.state === 'queued' ? 1 : 0),
    0,
  )
  if (queued >= doorCapacity(world)) return

  // Never admit a party no table could ever take, however the floor empties.
  const seatable = world.content.species.filter((s) =>
    world.tables.some((t) => t.seats >= s.size),
  )
  if (!seatable.length) return

  const species = pick(world, seatable)
  const [min, max] = species.orderSize
  const count = min + Math.floor(nextRandom(world) * (max - min + 1))
  const order: string[] = []
  for (let i = 0; i < count; i++) order.push(pick(world, world.content.menu).id)

  const customer: Customer = {
    id: `c${world.nextId++}`,
    speciesId: species.id,
    state: 'queued',
    stateTime: 0,
    patience: 1,
    tableId: null,
    order,
    served: [],
    serviceSpeed: 1,
    exit: null,
  }
  world.customers.push(customer)
  events.push({ type: 'arrived', customerId: customer.id })
}

// ---------------------------------------------------------------- commands

/**
 * The only way the player affects the world. Invalid commands are ignored
 * rather than thrown — the UI should prevent them, but a dropped sprite in a
 * bad spot must never crash the run.
 */
export function applyCommand(
  world: World,
  cmd: Command,
  events: GameEvent[] = [],
): GameEvent[] {
  switch (cmd.type) {
    case 'seat': {
      const c = world.customers.find((x) => x.id === cmd.customerId)
      const table = world.tables.find((t) => t.id === cmd.tableId)
      if (!c || !table || c.state !== 'queued') break
      if (table.occupantId || table.dirty) break
      if (table.seats < speciesOf(world, c).size) break

      table.occupantId = c.id
      c.tableId = table.id
      c.patience = 1 // fresh meter for the wait that matters
      transition(c, 'deciding')
      events.push({ type: 'seated', customerId: c.id, tableId: table.id })
      break
    }

    case 'serve': {
      const c = world.customers.find((x) => x.id === cmd.customerId)
      if (!c || c.state !== 'awaitingFood') break

      const remaining = [...c.order]
      for (const id of c.served) {
        const i = remaining.indexOf(id)
        if (i >= 0) remaining.splice(i, 1)
      }

      if (!remaining.includes(cmd.itemId)) {
        // Wrong plate. Cost patience, not the run.
        c.patience = Math.max(0, c.patience - 0.15)
        events.push({ type: 'itemRejected', customerId: c.id, itemId: cmd.itemId })
        break
      }

      c.served.push(cmd.itemId)
      events.push({ type: 'itemAccepted', customerId: c.id, itemId: cmd.itemId })

      if (c.served.length === c.order.length) {
        c.serviceSpeed = c.patience
        events.push({ type: 'orderComplete', customerId: c.id, speed: c.patience })
        transition(c, 'eating')
      }
      break
    }

    case 'bus': {
      const table = world.tables.find((t) => t.id === cmd.tableId)
      if (!table) break

      const occupant = world.customers.find((c) => c.id === table.occupantId)
      if (occupant && occupant.state === 'paying') {
        const species = speciesOf(world, occupant)
        const bill = occupant.order.reduce((sum, id) => {
          const item = world.content.menu.find((m) => m.id === id)
          return sum + (item?.basePrice ?? 0)
        }, 0)
        // Half how fast they were fed, half how fast the table was cleared.
        const tip = Math.round(
          (bill * species.generosity * (occupant.serviceSpeed + occupant.patience)) / 2,
        )
        world.money += bill + tip
        events.push({ type: 'paid', customerId: occupant.id, amount: bill, tip })
        leave(world, occupant, 'satisfied', events)
        table.dirty = false // settling up clears the table in the same action
        events.push({ type: 'tableBussed', tableId: table.id })
        break
      }

      if (table.occupantId || !table.dirty) break
      table.dirty = false
      events.push({ type: 'tableBussed', tableId: table.id })
      break
    }
  }

  return events
}

// ---------------------------------------------------------------- setup

export function createWorld(content: Content, seed = 1): World {
  return {
    time: 0,
    customers: [],
    tables: [
      { id: 't1', seats: 1, occupantId: null, dirty: false },
      { id: 't2', seats: 2, occupantId: null, dirty: false },
      { id: 't3', seats: 2, occupantId: null, dirty: false },
      { id: 't4', seats: 4, occupantId: null, dirty: false },
    ],
    money: 0,
    reputation: 3,
    spawnCountdown: 2,
    spawnInterval: 9,
    rngState: seed,
    nextId: 1,
    content,
  }
}

// ---------------------------------------------------------------- loop

const STEP = 1 / 60
const MAX_CATCHUP = 0.25

/**
 * Fixed-timestep driver. The clamp is what stops an alt-tabbed browser from
 * fast-forwarding ten seconds of patience decay the moment you come back.
 */
export function createLoop(world: World, onEvents: (e: GameEvent[]) => void) {
  let accumulator = 0
  let last = 0
  let running = false
  let raf = 0

  function frame(now: number) {
    if (!running) return
    const elapsed = Math.min((now - last) / 1000, MAX_CATCHUP)
    last = now
    accumulator += elapsed

    const events: GameEvent[] = []
    while (accumulator >= STEP) {
      tick(world, STEP, events)
      accumulator -= STEP
    }
    if (events.length) onEvents(events)

    raf = requestAnimationFrame(frame)
  }

  return {
    start() {
      if (running) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    },
    stop() {
      running = false
      cancelAnimationFrame(raf)
    },
    /** Interpolation factor for smoothing sprite positions between ticks. */
    get alpha() {
      return accumulator / STEP
    },
  }
}
