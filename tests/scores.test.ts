import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  compareScores,
  insertScore,
  loadScores,
  ordinal,
  placeOf,
  saveScores,
  scoresFor,
  type Score,
} from '../app/utils/scores'

function score(money: number, extra: Partial<Score> = {}): Score {
  return {
    money,
    served: 10,
    lost: 1,
    reputation: 3,
    difficulty: 'regular',
    seed: money,
    at: `2026-08-24T00:00:${String(money % 60).padStart(2, '0')}.000Z`,
    ...extra,
  }
}

describe('ranking', () => {
  it('ranks on takings, then throughput, then fish kept happy', () => {
    const a = score(100, { served: 20, lost: 0 })
    const b = score(100, { served: 20, lost: 4 })
    const c = score(100, { served: 25, lost: 4 })
    const d = score(120)

    expect([b, a, d, c].sort(compareScores)).toEqual([d, c, a, b])
  })

  it('keeps only the best ten', () => {
    let list: Score[] = []
    for (let i = 1; i <= 14; i++) list = insertScore(list, score(i * 10))

    expect(list).toHaveLength(10)
    expect(list[0]!.money).toBe(140)
    expect(list.at(-1)!.money).toBe(50)
  })

  it('keeps a separate board per difficulty', () => {
    let list: Score[] = []
    for (let i = 1; i <= 12; i++) list = insertScore(list, score(i * 10))
    for (let i = 1; i <= 12; i++) {
      list = insertScore(list, score(i, { difficulty: 'quiet', seed: 1000 + i }))
    }

    expect(scoresFor(list, 'regular')).toHaveLength(10)
    expect(scoresFor(list, 'quiet')).toHaveLength(10)
    // A 12-dollar quiet shift survives; a 12-dollar regular one would not.
    expect(scoresFor(list, 'quiet')[0]!.money).toBe(12)
  })

  it('places a run on its own board, not against harder settings', () => {
    let list: Score[] = []
    for (let i = 1; i <= 10; i++) list = insertScore(list, score(i * 100))
    const quiet = score(5, { difficulty: 'quiet', seed: 999 })
    list = insertScore(list, quiet)

    expect(placeOf(list, quiet)).toBe(1)
  })

  it('reports where a run placed, and 0 when it missed', () => {
    const kept = score(500)
    const missed = score(1)
    let list: Score[] = []
    for (let i = 1; i <= 10; i++) list = insertScore(list, score(i * 100))
    list = insertScore(list, kept)

    expect(placeOf(list, kept)).toBeGreaterThan(0)
    expect(placeOf(list, missed)).toBe(0)
  })

  it('writes ordinals a human would', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
    ])
  })
})

describe('without storage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reads as empty and writes without throwing', () => {
    // What the server sees: no storage object at all.
    vi.stubGlobal('localStorage', undefined)

    expect(typeof localStorage).toBe('undefined')
    expect(loadScores()).toEqual([])
    expect(() => saveScores([score(10)])).not.toThrow()
  })
})
