import { describe, expect, it } from 'vitest'
import contentJson from '../content.json'
import { DIFFICULTIES, difficultyOf, scaleContent } from '../difficulty'
import { spawnIntervalAt } from '../shift'
import type { Content } from '../sim'

const content = contentJson as unknown as Content

describe('difficulty', () => {
  it('reaches the sim as content, leaving the original alone', () => {
    const rush = difficultyOf('rush')
    const scaled = scaleContent(content, rush.patienceScale)

    expect(scaled.species[0]!.patience.awaitingFood).toBeCloseTo(
      content.species[0]!.patience.awaitingFood * rush.patienceScale,
      5,
    )
    expect(content.species[0]!.patience.awaitingFood).toBe(39)
    expect(scaled.menu).toEqual(content.menu)
  })

  it('returns the same object when there is nothing to scale', () => {
    expect(scaleContent(content, 1)).toBe(content)
  })

  it('falls back to regular service for an unknown id', () => {
    expect(difficultyOf('nonsense').id).toBe('regular')
  })

  it('orders the settings from calm to punishing', () => {
    const [quiet, regular, rush] = DIFFICULTIES
    expect(quiet!.spawnScale).toBeGreaterThan(regular!.spawnScale)
    expect(regular!.spawnScale).toBeGreaterThan(rush!.spawnScale)
    expect(quiet!.patienceScale).toBeGreaterThan(rush!.patienceScale)
  })

  it('stretches the gap between arrivals without changing its shape', () => {
    const early = spawnIntervalAt(0)
    const late = spawnIntervalAt(120)
    expect(spawnIntervalAt(0, 1.4)).toBeCloseTo(early * 1.4, 5)
    expect(spawnIntervalAt(120, 1.4)).toBeCloseTo(late * 1.4, 5)
    expect(spawnIntervalAt(0, 0.76)).toBeLessThan(early)
  })
})
