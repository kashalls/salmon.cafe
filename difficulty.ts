/**
 * Difficulty, expressed as two multipliers over the existing tuning rather than
 * a second set of numbers to keep in sync.
 *
 * Framework-free on purpose: the balance script imports this, so the settings a
 * player picks are the settings the harness measures.
 */

import type { Content } from './sim'

export type DifficultyId = 'quiet' | 'regular' | 'rush'

export interface Difficulty {
  id: DifficultyId
  name: string
  blurb: string
  /** Multiplies the gap between arrivals. Above 1 is a calmer door. */
  spawnScale: number
  /** Multiplies every patience duration. Above 1 is a more forgiving room. */
  patienceScale: number
}

export const DIFFICULTIES: Difficulty[] = [
  {
    id: 'quiet',
    name: 'Quiet morning',
    blurb: 'Slower door, patient fish. Learn the floor.',
    spawnScale: 1.4,
    patienceScale: 1.3,
  },
  {
    id: 'regular',
    name: 'Regular service',
    blurb: 'The shift as tuned.',
    spawnScale: 1,
    patienceScale: 1,
  },
  {
    id: 'rush',
    name: 'Dinner rush',
    blurb: 'They arrive faster and they wait for nothing.',
    spawnScale: 0.76,
    patienceScale: 0.82,
  },
]

export const DEFAULT_DIFFICULTY: DifficultyId = 'regular'

export function difficultyOf(id: DifficultyId | string): Difficulty {
  return (
    DIFFICULTIES.find((d) => d.id === id) ??
    DIFFICULTIES.find((d) => d.id === DEFAULT_DIFFICULTY)!
  )
}

/**
 * Difficulty reaches the sim as content, not as a flag: the sim has no idea
 * anyone is playing on easy.
 */
export function scaleContent(content: Content, patienceScale: number): Content {
  if (patienceScale === 1) return content
  return {
    ...content,
    species: content.species.map((s) => ({
      ...s,
      patience: {
        queued: s.patience.queued * patienceScale,
        awaitingFood: s.patience.awaitingFood * patienceScale,
        paying: s.patience.paying * patienceScale,
      },
    })),
  }
}
