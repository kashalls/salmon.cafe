// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { withMemoryStorage } from './helpers/storage'
import {
  loadScores,
  saveScores,
  SCORES_KEY,
  type Score,
} from '../app/utils/scores'

function score(money: number, difficulty: Score['difficulty'] = 'regular'): Score {
  return {
    money,
    served: 12,
    lost: 0,
    reputation: 4,
    difficulty,
    seed: 7,
    at: '2026-08-24T10:00:00.000Z',
  }
}

describe('leaderboard storage', () => {
  withMemoryStorage()

  it('round-trips a table of scores', () => {
    saveScores([score(300), score(100)])
    expect(loadScores().map((s) => s.money)).toEqual([300, 100])
  })

  it('returns them ranked however they were stored', () => {
    saveScores([score(100), score(400), score(250)])
    expect(loadScores().map((s) => s.money)).toEqual([400, 250, 100])
  })

  it('never keeps more than ten per difficulty', () => {
    saveScores([
      ...Array.from({ length: 25 }, (_, i) => score(i * 10)),
      ...Array.from({ length: 25 }, (_, i) => score(i * 10, 'rush')),
    ])
    const stored = loadScores()
    expect(stored.filter((s) => s.difficulty === 'regular')).toHaveLength(10)
    expect(stored.filter((s) => s.difficulty === 'rush')).toHaveLength(10)
  })

  it('adopts scores written before difficulty existed', () => {
    const legacy = { money: 210, served: 9, lost: 1, reputation: 3, seed: 4, at: '2026-08-01T00:00:00.000Z' }
    localStorage.setItem(SCORES_KEY, JSON.stringify([legacy]))

    const stored = loadScores()
    expect(stored).toHaveLength(1)
    expect(stored[0]!.difficulty).toBe('regular')
  })

  it('survives junk left by an older build', () => {
    localStorage.setItem(SCORES_KEY, 'not json at all')
    expect(loadScores()).toEqual([])

    localStorage.setItem(SCORES_KEY, JSON.stringify({ money: 5 }))
    expect(loadScores()).toEqual([])

    localStorage.setItem(
      SCORES_KEY,
      JSON.stringify([score(200), { money: 'lots' }, null]),
    )
    expect(loadScores().map((s) => s.money)).toEqual([200])
  })

  it('does not break a shift when storage refuses to write', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => {},
    })

    expect(() => saveScores([score(10)])).not.toThrow()
    expect(loadScores()).toEqual([])
  })
})
