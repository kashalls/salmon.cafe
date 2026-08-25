import { shallowRef } from 'vue'

/**
 * Pointer Events, not HTML5 drag-and-drop: touch works, the drag image is a
 * plain element we style ourselves, and there is no dataTransfer ceremony.
 *
 * Two ways to move something, sharing one state machine:
 *   drag  — press, move past the slop threshold, release over a target
 *   carry — tap to pick up, tap a target to drop (touch-friendly, keyboardable)
 */

export type Payload =
  | { kind: 'customer'; customerId: string; label: string; size: number }
  | { kind: 'plate'; itemId: string; label: string }

export type Target =
  | { kind: 'table'; tableId: string }
  | { kind: 'customer'; customerId: string }

const SLOP = 6

export function useCarry(onDrop: (payload: Payload, target: Target) => void) {
  const held = shallowRef<Payload | null>(null)
  const dragging = shallowRef(false)
  const pos = shallowRef({ x: 0, y: 0 })

  let pending: Payload | null = null
  let originX = 0
  let originY = 0
  let pointerId = -1

  function targetAt(x: number, y: number): Target | null {
    const el = document.elementFromPoint(x, y)
    const hit = el?.closest<HTMLElement>('[data-drop]')
    if (!hit) return null
    const [kind, id] = (hit.dataset.drop ?? '').split(':')
    if (kind === 'table' && id) return { kind: 'table', tableId: id }
    if (kind === 'customer' && id) return { kind: 'customer', customerId: id }
    return null
  }

  function grab(event: PointerEvent, payload: Payload): void {
    // A tap while carrying is a drop, not a new pickup.
    if (held.value) {
      const target = targetAt(event.clientX, event.clientY)
      if (target) {
        onDrop(held.value, target)
        held.value = null
        return
      }
    }
    pending = payload
    originX = event.clientX
    originY = event.clientY
    pos.value = { x: event.clientX, y: event.clientY }
    pointerId = event.pointerId
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent): void {
    if (!pending || event.pointerId !== pointerId) return
    pos.value = { x: event.clientX, y: event.clientY }
    if (!dragging.value) {
      const far =
        Math.abs(event.clientX - originX) > SLOP ||
        Math.abs(event.clientY - originY) > SLOP
      if (far) {
        dragging.value = true
        held.value = pending
      }
    }
  }

  function release(event: PointerEvent): void {
    if (!pending || event.pointerId !== pointerId) return
    const payload = pending
    pending = null
    pointerId = -1

    if (dragging.value) {
      const target = targetAt(event.clientX, event.clientY)
      if (target) onDrop(payload, target)
      dragging.value = false
      held.value = null
      return
    }

    // A tap: pick it up and carry, or put down what we were carrying.
    held.value = held.value && sameThing(held.value, payload) ? null : payload
  }

  function drop(target: Target): void {
    if (!held.value) return
    onDrop(held.value, target)
    held.value = null
  }

  function cancel(): void {
    pending = null
    dragging.value = false
    held.value = null
  }

  return { held, dragging, pos, grab, move, release, drop, cancel }
}

export type CarryApi = ReturnType<typeof useCarry>

function sameThing(a: Payload, b: Payload): boolean {
  if (a.kind === 'plate' && b.kind === 'plate') return a.itemId === b.itemId
  if (a.kind === 'customer' && b.kind === 'customer')
    return a.customerId === b.customerId
  return false
}
