/**
 * Local leaderboard, DESIGN.md §7: localStorage for v1, Nitro routes when it
 * needs to be shared. Everything that decides an ordering is a pure function so
 * it can be tested without a browser; only load/save touch storage.
 *
 * Boards are kept per difficulty. A dinner-rush shift earns half again what a
 * quiet morning does, so ranking them against each other would just mean the
 * easier setting never appears.
 */

import { DEFAULT_DIFFICULTY, type DifficultyId } from '~~/difficulty'

export interface Score {
  money: number
  served: number
  lost: number
  reputation: number
  difficulty: DifficultyId
  /** Kept so a good run can be replayed: createWorld(content, seed) is exact. */
  seed: number
  at: string
}

export const SCORES_KEY = 'salmon.cafe:scores:v1'
/** Per difficulty, not in total. */
export const SCORES_KEPT = 10

/** Takings first, then throughput, then who kept the room happiest. */
export function compareScores(a: Score, b: Score): number {
  return b.money - a.money || b.served - a.served || a.lost - b.lost
}

export function scoresFor(list: Score[], difficulty: DifficultyId): Score[] {
  return list.filter((s) => s.difficulty === difficulty).sort(compareScores)
}

/** Trim every difficulty's board to `limit`, leaving the others alone. */
export function pruneScores(list: Score[], limit = SCORES_KEPT): Score[] {
  const byDifficulty = new Map<DifficultyId, Score[]>()
  for (const score of [...list].sort(compareScores)) {
    const kept = byDifficulty.get(score.difficulty) ?? []
    if (kept.length < limit) {
      kept.push(score)
      byDifficulty.set(score.difficulty, kept)
    }
  }
  return [...byDifficulty.values()].flat()
}

export function insertScore(
  list: Score[],
  entry: Score,
  limit = SCORES_KEPT,
): Score[] {
  return pruneScores([...list, entry], limit)
}

/** 1-based place on its own difficulty's board, or 0 if it missed. */
export function placeOf(list: Score[], entry: Score): number {
  const i = scoresFor(list, entry.difficulty).findIndex(
    (s) => s.at === entry.at && s.seed === entry.seed && s.money === entry.money,
  )
  return i < 0 ? 0 : i + 1
}

export function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}

/**
 * Entries written before difficulty existed are kept and treated as regular
 * service, which is what they were.
 */
function asScore(value: unknown): Score | null {
  const s = value as Score
  if (
    !s ||
    typeof s.money !== 'number' ||
    typeof s.served !== 'number' ||
    typeof s.lost !== 'number' ||
    typeof s.reputation !== 'number' ||
    typeof s.seed !== 'number' ||
    typeof s.at !== 'string'
  ) {
    return null
  }
  const difficulty: DifficultyId =
    s.difficulty === 'quiet' || s.difficulty === 'rush' || s.difficulty === 'regular'
      ? s.difficulty
      : DEFAULT_DIFFICULTY
  return { ...s, difficulty }
}

/**
 * Storage can throw outright (Safari private mode), return nothing, or hold
 * something from an older build. None of that should stop a shift.
 */
export function loadScores(): Score[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(SCORES_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return pruneScores(parsed.map(asScore).filter((s): s is Score => !!s))
  } catch {
    return []
  }
}

export function saveScores(list: Score[]): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(SCORES_KEY, JSON.stringify(pruneScores(list)))
  } catch {
    // A leaderboard is not worth breaking a run over.
  }
}

export function clearScores(): void {
  try {
    localStorage?.removeItem(SCORES_KEY)
  } catch {
    /* empty */
  }
}
