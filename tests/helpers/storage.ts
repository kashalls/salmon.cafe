import { afterEach, beforeEach, vi } from 'vitest'

/**
 * An in-memory Storage.
 *
 * The tests do not use the environment's own `localStorage`: Node 22 defines an
 * experimental `localStorage` global and happy-dom defines one too, they
 * collide, and which one wins depends on the runner. Since what is under test is
 * our read/write/validate logic rather than the browser's storage, the tests
 * bring their own and the result no longer depends on the environment.
 */
export function memoryStorage(): Storage {
  const entries = new Map<string, string>()
  return {
    get length() {
      return entries.size
    },
    key: (i: number) => [...entries.keys()][i] ?? null,
    getItem: (key: string) => (entries.has(key) ? entries.get(key)! : null),
    setItem: (key: string, value: string) => void entries.set(key, String(value)),
    removeItem: (key: string) => void entries.delete(key),
    clear: () => entries.clear(),
  } as Storage
}

/** Installs a fresh one around every test in the file. */
export function withMemoryStorage(): void {
  beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()))
  afterEach(() => vi.unstubAllGlobals())
}
