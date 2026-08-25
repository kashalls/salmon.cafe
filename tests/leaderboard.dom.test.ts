// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { withMemoryStorage } from './helpers/storage'
import { useLeaderboard } from '../app/composables/useLeaderboard'
import { loadScores, type Score } from '../app/utils/scores'

function shift(money: number, served = 20): Score {
  return {
    money,
    served,
    lost: 0,
    reputation: 3,
    difficulty: 'regular',
    seed: money,
    at: new Date(2026, 7, 24, 12, 0, money % 60).toISOString(),
  }
}

describe('useLeaderboard', () => {
  withMemoryStorage()

  it('records a shift, ranks it, and remembers it', () => {
    const board = useLeaderboard()
    board.reset()

    expect(board.record(shift(200))).toBe(1)
    expect(board.record(shift(500))).toBe(1)
    expect(board.record(shift(300))).toBe(2)

    expect(board.scores.value.map((s) => s.money)).toEqual([500, 300, 200])
    expect(board.lastPlace.value).toBe(2)

    // Written through, so a reload shows the same table.
    expect(loadScores().map((s) => s.money)).toEqual([500, 300, 200])
  })

  it('reports 0 for a shift that misses the table', () => {
    const board = useLeaderboard()
    board.reset()
    for (let i = 1; i <= 10; i++) board.record(shift(i * 100))

    expect(board.record(shift(5))).toBe(0)
    expect(board.scores.value).toHaveLength(10)
    expect(board.scores.value.some((s) => s.money === 5)).toBe(false)
  })

  it('clears the board on request', () => {
    const board = useLeaderboard()
    board.record(shift(999))
    board.reset()

    expect(board.scores.value).toEqual([])
    expect(loadScores()).toEqual([])
  })
})
