// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { withMemoryStorage } from './helpers/storage'
import {
  DEFAULT_SETTINGS,
  loadSettings,
  normaliseSettings,
  saveSettings,
  SETTINGS_KEY,
} from '../app/utils/settings'
import { useSettings } from '../app/composables/useSettings'

describe('settings storage', () => {
  withMemoryStorage()

  it('defaults to a day shift on regular service', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('round-trips a choice', () => {
    saveSettings({ mode: 'night', difficulty: 'rush' })
    expect(loadSettings()).toEqual({ mode: 'night', difficulty: 'rush' })
  })

  it('rejects values that are not on the menu', () => {
    expect(normaliseSettings({ mode: 'dusk', difficulty: 'impossible' })).toEqual(
      DEFAULT_SETTINGS,
    )
    expect(normaliseSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(normaliseSettings({ mode: 'night' }).difficulty).toBe('regular')
  })

  it('survives junk in storage', () => {
    localStorage.setItem(SETTINGS_KEY, '{{{')
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS)
  })
})

describe('useSettings', () => {
  withMemoryStorage()

  it('paints the shift onto the document and remembers it', () => {
    const settings = useSettings()
    settings.hydrate()

    settings.update({ mode: 'night' })
    expect(document.documentElement.dataset.shift).toBe('night')
    expect(loadSettings().mode).toBe('night')

    settings.update({ mode: 'day' })
    expect(document.documentElement.dataset.shift).toBe('day')
  })

  it('hands the game the difficulty it was told', () => {
    const settings = useSettings()
    settings.update({ difficulty: 'rush' })

    expect(settings.difficulty().id).toBe('rush')
    expect(settings.difficulty().spawnScale).toBeLessThan(1)
    expect(settings.difficulty().patienceScale).toBeLessThan(1)
  })
})
