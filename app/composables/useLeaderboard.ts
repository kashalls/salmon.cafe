import { shallowRef } from 'vue'
import type { DifficultyId } from '~~/difficulty'
import {
  clearScores,
  insertScore,
  loadScores,
  placeOf,
  saveScores,
  scoresFor,
  type Score,
} from '~/utils/scores'

const scores = shallowRef<Score[]>([])
const lastPlace = shallowRef(0)
let loaded = false

export function useLeaderboard() {
  /** Reading storage is deferred to the client; SSR gets an empty board. */
  function hydrate(): void {
    if (loaded) return
    scores.value = loadScores()
    loaded = true
  }

  function record(entry: Score): number {
    hydrate()
    const next = insertScore(scores.value, entry)
    scores.value = next
    saveScores(next)
    lastPlace.value = placeOf(next, entry)
    return lastPlace.value
  }

  function board(difficulty: DifficultyId): Score[] {
    return scoresFor(scores.value, difficulty)
  }

  function reset(): void {
    clearScores()
    scores.value = []
    lastPlace.value = 0
  }

  return { scores, lastPlace, hydrate, record, board, reset }
}
