/**
 * Session policy: how long a shift is and how hard the door pushes.
 *
 * The sim deliberately has no closing time — it spawns forever at whatever
 * `world.spawnInterval` says. This module is the only thing that writes that
 * field, and it is shared by the game and the balance script so the numbers you
 * tune offline are the numbers you play. When the spawn curve of DESIGN.md §7
 * lands inside tick(), this file is what it replaces.
 */

import type { World } from './sim'

/** Game seconds in one shift. */
export const SHIFT_LENGTH = 180

const SPAWN_START = 8
const SPAWN_END = 3.2
/** Effectively never, without putting Infinity into an accumulator. */
const SPAWN_NEVER = 1e9

export function spawnIntervalAt(time: number, spawnScale = 1): number {
  if (time >= SHIFT_LENGTH) return SPAWN_NEVER
  const t = time / SHIFT_LENGTH
  return (SPAWN_START + (SPAWN_END - SPAWN_START) * t) * spawnScale
}

export type ShiftStatus = 'running' | 'over' | 'failed'

export function driveShift(world: World, spawnScale = 1): ShiftStatus {
  world.spawnInterval = spawnIntervalAt(world.time, spawnScale)
  if (world.reputation <= 0) return 'failed'
  if (world.time >= SHIFT_LENGTH && !world.customers.some((c) => c.state !== 'gone')) {
    return 'over'
  }
  return 'running'
}
