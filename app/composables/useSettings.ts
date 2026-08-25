import { shallowRef } from 'vue'
import { difficultyOf } from '~~/difficulty'
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type Settings,
} from '~/utils/settings'

const settings = shallowRef<Settings>({ ...DEFAULT_SETTINGS })
let loaded = false

/** The one place the DOM learns what time it is. */
function paint(mode: Settings['mode']): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.shift = mode
}

export function useSettings() {
  function hydrate(): void {
    if (loaded) return
    settings.value = loadSettings()
    loaded = true
    paint(settings.value.mode)
  }

  function update(patch: Partial<Settings>): void {
    hydrate()
    settings.value = { ...settings.value, ...patch }
    saveSettings(settings.value)
    paint(settings.value.mode)
  }

  return {
    settings,
    hydrate,
    update,
    difficulty: () => difficultyOf(settings.value.difficulty),
  }
}
