/**
 * Player settings. Same hostile-storage rules as the leaderboard: reads
 * validate, writes are wrapped, and a missing or broken value is just defaults.
 */

import { DEFAULT_DIFFICULTY, type DifficultyId } from '~~/difficulty'

export type ShiftMode = 'day' | 'night'

export interface Settings {
  mode: ShiftMode
  difficulty: DifficultyId
}

export const SETTINGS_KEY = 'salmon.cafe:settings:v1'

export const DEFAULT_SETTINGS: Settings = {
  mode: 'day',
  difficulty: DEFAULT_DIFFICULTY,
}

const MODES: ShiftMode[] = ['day', 'night']
const IDS: DifficultyId[] = ['quiet', 'regular', 'rush']

export function normaliseSettings(value: unknown): Settings {
  const raw = (value ?? {}) as Partial<Settings>
  return {
    mode: MODES.includes(raw.mode as ShiftMode)
      ? (raw.mode as ShiftMode)
      : DEFAULT_SETTINGS.mode,
    difficulty: IDS.includes(raw.difficulty as DifficultyId)
      ? (raw.difficulty as DifficultyId)
      : DEFAULT_SETTINGS.difficulty,
  }
}

export function loadSettings(): Settings {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS }
    const raw = localStorage.getItem(SETTINGS_KEY)
    return normaliseSettings(raw ? JSON.parse(raw) : null)
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: Settings): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Preferences are not worth breaking a shift over.
  }
}
