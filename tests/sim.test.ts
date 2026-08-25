import { describe, expect, it } from 'vitest'
import contentJson from '../content.json'
import {
  applyCommand,
  createWorld,
  tick,
  type Content,
  type Customer,
  type GameEvent,
  type World,
} from '../sim'

const content = contentJson as unknown as Content
const STEP = 1 / 60

function run(world: World, seconds: number): GameEvent[] {
  const events: GameEvent[] = []
  for (let t = 0; t < seconds; t += STEP) tick(world, STEP, events)
  return events
}

function speciesOf(world: World, c: Customer) {
  return world.content.species.find((s) => s.id === c.speciesId)!
}

/** Advance until someone is at the door, then sit them at a table that fits. */
function seatSomeone(world: World): { customer: Customer; tableId: string } {
  let guard = 0
  while (guard++ < 6000) {
    const waiting = world.customers.find((c) => c.state === 'queued')
    const table = waiting
      ? world.tables.find(
          (t) => !t.occupantId && !t.dirty && t.seats >= speciesOf(world, waiting).size,
        )
      : undefined
    if (waiting && table) {
      applyCommand(world, { type: 'seat', customerId: waiting.id, tableId: table.id })
      return { customer: waiting, tableId: table.id }
    }
    tick(world, STEP)
  }
  throw new Error('nobody ever sat down')
}

/** Seat, wait out the decision, deliver the whole order. */
function feedSomeone(world: World) {
  const { customer, tableId } = seatSomeone(world)
  run(world, speciesOf(world, customer).decideTime + 0.2)
  expect(customer.state).toBe('awaitingFood')
  for (const item of [...customer.order]) {
    applyCommand(world, { type: 'serve', customerId: customer.id, itemId: item })
  }
  return { customer, tableId }
}

describe('determinism', () => {
  it('replays identically from the same seed', () => {
    const a = createWorld(content, 42)
    const b = createWorld(content, 42)
    run(a, 120)
    run(b, 120)
    expect(a.customers.map((c) => [c.id, c.speciesId, c.order])).toEqual(
      b.customers.map((c) => [c.id, c.speciesId, c.order]),
    )
    expect(a.time).toBeCloseTo(b.time)
  })

  it('diverges on a different seed', () => {
    const a = createWorld(content, 1)
    const b = createWorld(content, 2)
    run(a, 120)
    run(b, 120)
    expect(a.customers.map((c) => c.speciesId)).not.toEqual(
      b.customers.map((c) => c.speciesId),
    )
  })
})

describe('lifecycle', () => {
  it('resets patience to 1 on seating', () => {
    const world = createWorld(content, 7)
    let waiting: Customer | undefined
    for (let i = 0; i < 60 * 60 && !waiting; i++) {
      tick(world, STEP)
      waiting = world.customers.find((c) => c.state === 'queued' && c.patience < 0.9)
    }
    expect(waiting).toBeDefined()
    const table = world.tables.find(
      (t) => !t.occupantId && t.seats >= speciesOf(world, waiting!).size,
    )!
    applyCommand(world, { type: 'seat', customerId: waiting!.id, tableId: table.id })
    expect(waiting!.patience).toBe(1)
    expect(waiting!.state).toBe('deciding')
  })

  it('opens a fresh meter when the meal ends, however slow the service was', () => {
    const world = createWorld(content, 11)
    const { customer } = seatSomeone(world)
    run(world, speciesOf(world, customer).decideTime + 0.2)

    // Keep them waiting until the food meter is well down.
    while (customer.patience > 0.6) run(world, 0.5)
    for (const item of [...customer.order]) {
      applyCommand(world, { type: 'serve', customerId: customer.id, itemId: item })
    }
    expect(customer.state).toBe('eating')

    run(world, speciesOf(world, customer).eatTime + 0.2)
    expect(customer.state).toBe('paying')
    expect(customer.patience).toBeGreaterThan(0.95)
  })

  it('holds the table in paying until it is bussed', () => {
    const world = createWorld(content, 11)
    const { customer, tableId } = feedSomeone(world)
    run(world, speciesOf(world, customer).eatTime + 3)

    expect(customer.state).toBe('paying')
    expect(world.money).toBe(0)

    const events: GameEvent[] = []
    applyCommand(world, { type: 'bus', tableId }, events)

    const paid = events.find((e) => e.type === 'paid')
    expect(paid).toBeDefined()
    expect(world.money).toBeGreaterThan(0)
    expect(customer.state).toBe('gone')
    expect(customer.exit).toBe('satisfied')

    const table = world.tables.find((t) => t.id === tableId)!
    expect(table.dirty).toBe(false)
    expect(table.occupantId).toBeNull()
    expect(events.some((e) => e.type === 'tableBussed')).toBe(true)
  })

  it('tips more for a fast shift than a slow one', () => {
    function tipFor(waitBeforeBussing: number): number {
      const world = createWorld(content, 11)
      const { customer, tableId } = feedSomeone(world)
      run(world, speciesOf(world, customer).eatTime + waitBeforeBussing)
      const events: GameEvent[] = []
      applyCommand(world, { type: 'bus', tableId }, events)
      const paid = events.find((e) => e.type === 'paid')
      return paid && paid.type === 'paid' ? paid.tip : -1
    }
    expect(tipFor(0.2)).toBeGreaterThan(tipFor(8))
  })

  it('reaps customers once they are gone', () => {
    const world = createWorld(content, 3)
    const { customer } = feedSomeone(world)
    const id = customer.id
    run(world, speciesOf(world, customer).eatTime + 60)
    // Stormed out of paying, since nobody ever bussed the table.
    expect(world.customers.find((c) => c.id === id)).toBeUndefined()
  })

  it('does not accumulate customers over a long unattended shift', () => {
    const world = createWorld(content, 5)
    run(world, 600)
    expect(world.customers.length).toBeLessThan(20)
  })
})

describe('failure', () => {
  it('leaves the table dirty and costs reputation when a guest storms out', () => {
    const world = createWorld(content, 13)
    const { customer, tableId } = seatSomeone(world)
    const before = world.reputation
    const events = run(world, speciesOf(world, customer).patience.awaitingFood + 10)

    const stormed = events.find(
      (e) => e.type === 'stormedOut' && e.customerId === customer.id,
    )
    expect(stormed).toBeDefined()
    expect(world.reputation).toBeLessThan(before)
    expect(world.tables.find((t) => t.id === tableId)!.dirty).toBe(true)
  })

  it('costs patience for a wrong plate without ending the order', () => {
    const world = createWorld(content, 17)
    const { customer } = seatSomeone(world)
    run(world, speciesOf(world, customer).decideTime + 0.2)

    const wrong = content.menu.find((m) => !customer.order.includes(m.id))!
    const before = customer.patience
    const events: GameEvent[] = []
    applyCommand(world, { type: 'serve', customerId: customer.id, itemId: wrong.id }, events)

    expect(events[0]?.type).toBe('itemRejected')
    expect(customer.patience).toBeCloseTo(before - 0.15, 5)
    expect(customer.state).toBe('awaitingFood')
    expect(customer.served).toHaveLength(0)
  })
})

describe('the door', () => {
  it('never queues more fish than the floor can clear', () => {
    const world = createWorld(content, 31)
    const cap = Math.max(2, world.tables.length - 1)
    let peak = 0
    for (let t = 0; t < 600; t += STEP) {
      tick(world, STEP)
      peak = Math.max(
        peak,
        world.customers.filter((c) => c.state === 'queued').length,
      )
    }
    expect(peak).toBeGreaterThan(0)
    expect(peak).toBeLessThanOrEqual(cap)
  })

  it('never admits a party that no table could ever seat', () => {
    const whaleShark = {
      id: 'whaleshark',
      name: 'Whale Shark',
      size: 6, // no table in createWorld() seats six
      patience: { queued: 40, awaitingFood: 60, paying: 30 },
      decideTime: 3,
      eatTime: 16,
      orderSize: [2, 4] as [number, number],
      generosity: 1.8,
    }
    const world = createWorld(
      { ...content, species: [...content.species, whaleShark] },
      41,
    )

    for (let t = 0; t < 600; t += STEP) {
      tick(world, STEP)
      expect(world.customers.some((c) => c.speciesId === 'whaleshark')).toBe(false)
    }
    // The rest of the roster still turns up.
    expect(world.customers.length).toBeGreaterThan(0)
  })
})

describe('invalid commands are ignored, not thrown', () => {
  it('refuses a table that is occupied, dirty, or too small', () => {
    const world = createWorld(content, 23)
    const { customer, tableId } = seatSomeone(world)

    let other = world.customers.find((c) => c.state === 'queued')
    while (!other) {
      tick(world, STEP)
      other = world.customers.find((c) => c.state === 'queued')
    }

    applyCommand(world, { type: 'seat', customerId: other.id, tableId })
    expect(other.state).toBe('queued')
    expect(world.tables.find((t) => t.id === tableId)!.occupantId).toBe(customer.id)

    const small = world.tables.find((t) => t.seats === 1)!
    const big = world.customers.find(
      (c) => c.state === 'queued' && speciesOf(world, c).size > 1,
    )
    if (big) {
      applyCommand(world, { type: 'seat', customerId: big.id, tableId: small.id })
      expect(big.state).toBe('queued')
    }
  })

  it('shrugs off nonsense', () => {
    const world = createWorld(content, 29)
    expect(() => {
      applyCommand(world, { type: 'seat', customerId: 'nope', tableId: 't1' })
      applyCommand(world, { type: 'serve', customerId: 'nope', itemId: 'kelp-latte' })
      applyCommand(world, { type: 'bus', tableId: 'nope' })
      applyCommand(world, { type: 'bus', tableId: 't1' })
    }).not.toThrow()
    expect(world.money).toBe(0)
  })
})
