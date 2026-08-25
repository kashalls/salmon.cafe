/**
 * Presentation-only lookups. The sim knows prices and ids; it has no opinion
 * about what a krill croissant looks like or where table three is.
 */

export const MENU_LOOK: Record<string, { icon: string; tint: string }> = {
  'kelp-latte': { icon: '🍵', tint: '#8fbf7a' },
  'plankton-pastry': { icon: '🧁', tint: '#9fd6c9' },
  'krill-croissant': { icon: '🥐', tint: '#f0b96b' },
  'seagrass-salad': { icon: '🥗', tint: '#7fc09a' },
  'brine-espresso': { icon: '☕', tint: '#b98b6a' },
  'roe-tart': { icon: '🥧', tint: '#f28d7a' },
}

export function look(itemId: string) {
  return MENU_LOOK[itemId] ?? { icon: '🍽️', tint: '#cbb8a0' }
}

/** Percentage positions on the floor, keyed by the table ids createWorld() makes. */
export const FLOOR_PLAN: Record<string, { x: number; y: number }> = {
  t1: { x: 15, y: 40 },
  t2: { x: 46, y: 26 },
  t3: { x: 83, y: 44 },
  t4: { x: 48, y: 76 },
}

export function floorSpot(tableId: string, index: number) {
  return FLOOR_PLAN[tableId] ?? { x: 15 + index * 22, y: 55 }
}

/** Green through amber to red as the meter drains. */
export function patienceColor(p: number): string {
  const hue = Math.max(0, Math.min(1, p)) * 110
  return `hsl(${hue} 68% 46%)`
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
