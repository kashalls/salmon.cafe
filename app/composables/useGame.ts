import { shallowRef } from 'vue'
import contentJson from '~~/content.json'
import { SHIFT_LENGTH, driveShift } from '~~/shift'
import { useLeaderboard } from '~/composables/useLeaderboard'
import { useSettings } from '~/composables/useSettings'
import { difficultyOf, scaleContent, type Difficulty } from '~~/difficulty'
import {
  applyCommand,
  createLoop,
  createWorld,
  type Command,
  type Content,
  type Customer,
  type CustomerState,
  type GameEvent,
  type Species,
  type World,
} from '~~/sim'

const content = contentJson as unknown as Content

export { SHIFT_LENGTH }

const HUD_INTERVAL = 100

export type Phase = 'briefing' | 'open' | 'lastCall' | 'closed' | 'failed'

export interface ViewCustomer {
  id: string
  species: Species
  state: CustomerState
  patience: number
  stateTime: number
  tableId: string | null
  order: string[]
  served: string[]
  remaining: string[]
  exit: Customer['exit']
}

export interface ViewTable {
  id: string
  seats: number
  dirty: boolean
  occupant: ViewCustomer | null
}

export interface ViewState {
  time: number
  seed: number
  difficulty: Difficulty
  money: number
  reputation: number
  phase: Phase
  servedCount: number
  lostCount: number
  queue: ViewCustomer[]
  tables: ViewTable[]
  leaving: ViewCustomer[]
}

export interface Fx {
  id: number
  anchor: string
  kind: 'coin' | 'accept' | 'reject' | 'anger'
  text: string
}

// Plain module-level state, deliberately not a ref: the sim mutates this
// thousands of times a shift and nothing should observe it per-mutation.
let world: World | null = null
let loop: ReturnType<typeof createLoop> | null = null
let hudTimer: ReturnType<typeof setInterval> | null = null
let servedCount = 0
let lostCount = 0
let phase: Phase = 'briefing'
let seed = 0
/** Fixed when the shift starts: changing the setting mid-shift must not move the goalposts. */
let difficulty: Difficulty = difficultyOf('regular')
let fxSeq = 0

const view = shallowRef<ViewState>(blankView())
const fx = shallowRef<Fx[]>([])

function blankView(): ViewState {
  return {
    time: 0,
    seed: 0,
    difficulty: difficultyOf('regular'),
    money: 0,
    reputation: 3,
    phase: 'briefing',
    servedCount: 0,
    lostCount: 0,
    queue: [],
    tables: [],
    leaving: [],
  }
}

function speciesOf(id: string): Species {
  const s = content.species.find((x) => x.id === id)
  if (!s) throw new Error(`unknown species ${id}`)
  return s
}

function project(c: Customer): ViewCustomer {
  const remaining = [...c.order]
  for (const id of c.served) {
    const i = remaining.indexOf(id)
    if (i >= 0) remaining.splice(i, 1)
  }
  return {
    id: c.id,
    species: speciesOf(c.speciesId),
    state: c.state,
    patience: c.patience,
    stateTime: c.stateTime,
    tableId: c.tableId,
    order: c.order,
    served: c.served,
    remaining,
    exit: c.exit,
  }
}

/** Rebuilt on a throttle, never per tick. Cheap at ten fish, still cheap at a hundred. */
function buildView(w: World): ViewState {
  const projected = w.customers.map(project)
  const byId = new Map(projected.map((c) => [c.id, c]))
  return {
    time: w.time,
    seed,
    difficulty,
    money: w.money,
    reputation: w.reputation,
    phase,
    servedCount,
    lostCount,
    queue: projected.filter((c) => c.state === 'queued'),
    tables: w.tables.map((t) => ({
      id: t.id,
      seats: t.seats,
      dirty: t.dirty,
      occupant: t.occupantId ? byId.get(t.occupantId) ?? null : null,
    })),
    leaving: projected.filter((c) => c.state === 'gone'),
  }
}

function pushFx(anchor: string, kind: Fx['kind'], text: string): void {
  const entry: Fx = { id: ++fxSeq, anchor, kind, text }
  fx.value = [...fx.value, entry]
  setTimeout(() => {
    fx.value = fx.value.filter((f) => f.id !== entry.id)
  }, 900)
}

/**
 * A customer's tableId is already cleared by the time we see the event that
 * says they left, so remember where they were sitting to anchor the effect.
 */
const seatOf = new Map<string, string>()

function handle(events: GameEvent[]): void {
  for (const e of events) {
    switch (e.type) {
      case 'seated':
        seatOf.set(e.customerId, e.tableId)
        break
      case 'paid':
        servedCount++
        pushFx(seatOf.get(e.customerId) ?? e.customerId, 'coin', `+$${e.amount + e.tip}`)
        seatOf.delete(e.customerId)
        break
      case 'itemAccepted':
        pushFx(e.customerId, 'accept', '✓')
        break
      case 'itemRejected':
        pushFx(e.customerId, 'reject', '✗')
        break
      case 'stormedOut':
        lostCount++
        pushFx(seatOf.get(e.customerId) ?? e.customerId, 'anger', '💢')
        seatOf.delete(e.customerId)
        break
    }
  }
}

function drive(w: World): void {
  if (phase !== 'open' && phase !== 'lastCall') return

  const status = driveShift(w, difficulty.spawnScale)
  if (w.time >= SHIFT_LENGTH) phase = 'lastCall'

  if (status === 'failed' || status === 'over') {
    phase = status === 'failed' ? 'failed' : 'closed'
    loop?.stop()
    // Both endings count: a shift you barely survived is still a shift.
    useLeaderboard().record({
      money: w.money,
      served: servedCount,
      lost: lostCount,
      reputation: w.reputation,
      difficulty: difficulty.id,
      seed,
      at: new Date().toISOString(),
    })
  }
}

export function useGame() {
  function start(withSeed = Math.floor(Math.random() * 1e9)): void {
    stop()
    seed = withSeed
    const settings = useSettings()
    settings.hydrate()
    difficulty = settings.difficulty()
    servedCount = 0
    lostCount = 0
    seatOf.clear()
    fx.value = []
    phase = 'open'
    // Difficulty reaches the sim as content, never as a flag it has to read.
    world = createWorld(scaleContent(content, difficulty.patienceScale), seed)
    loop = createLoop(world, handle)
    loop.start()
    hudTimer = setInterval(() => {
      if (!world) return
      drive(world)
      view.value = buildView(world)
    }, HUD_INTERVAL)
    view.value = buildView(world)
  }

  function stop(): void {
    loop?.stop()
    loop = null
    if (hudTimer) clearInterval(hudTimer)
    hudTimer = null
  }

  /** Nobody should lose a fish to reading the settings. */
  function pause(): void {
    if (phase === 'open' || phase === 'lastCall') loop?.stop()
  }

  function resume(): void {
    if (phase === 'open' || phase === 'lastCall') loop?.start()
  }

  /**
   * Applied immediately rather than queued to the next tick: a 16ms difference
   * the player cannot feel, and it keeps the drop feeling instant.
   */
  function submit(cmd: Command): void {
    if (!world || (phase !== 'open' && phase !== 'lastCall')) return
    const events: GameEvent[] = []
    applyCommand(world, cmd, events)
    handle(events)
    view.value = buildView(world)
  }

  return { view, fx, content, start, stop, pause, resume, submit }
}
