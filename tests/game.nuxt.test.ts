// @vitest-environment nuxt
import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import CafeGame from '~/components/CafeGame.vue'

/**
 * Exercises the view layer against the real sim and the real loop: no fake
 * timers, no stubbed world. Drives the tap-to-pick-up path rather than the drag
 * path, because a DOM without layout cannot hit-test elementFromPoint.
 */

async function waitFor(check: () => boolean, timeout = 20_000): Promise<void> {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    if (check()) return
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error('timed out waiting for the cafe')
}

describe('CafeGame', () => {
  /**
   * The page text colour is cream, because the page is deep water. Every pale
   * surface has to set its own ink or it renders white on white — which has now
   * happened twice, so it gets a test.
   */
  it('gives every pale surface its own ink', async () => {
    const wrapper = await mountSuspended(CafeGame)

    const card = wrapper.find('.briefing [data-slot="root"]')
    expect(card.exists()).toBe(true)
    expect(card.classes().join(' ')).toContain('text-ink')

    for (const selector of ['.pixel-box.bg-cream', '.plate', '.table__top > div']) {
      const surface = wrapper.find(selector)
      if (surface.exists()) {
        expect(surface.classes().join(' ')).toContain('text-ink')
      }
    }
  })

  it('takes a fish from the door to a table and feeds it', async () => {
    const wrapper = await mountSuspended(CafeGame)

    expect(wrapper.text()).toContain('Open the cafe')
    await wrapper.find('.briefing button').trigger('click')

    // First arrival is two game-seconds after opening.
    await waitFor(() => {
      wrapper.vm.$forceUpdate()
      return wrapper.findAll('.guest').length > 0
    })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.fish').exists()).toBe(true)

    // Tap to pick up, and the carry hint should name who is in hand.
    const guest = wrapper.find('.guest')
    await guest.trigger('pointerdown', { pointerId: 1, clientX: 10, clientY: 10 })
    await guest.trigger('pointerup', { pointerId: 1, clientX: 10, clientY: 10 })
    expect(wrapper.find('.hint').text()).toContain('Carrying')

    // The legal tables are highlighted; tap the first one.
    const legal = wrapper.findAll('.table--legal')
    expect(legal.length).toBeGreaterThan(0)
    await legal[0]!.trigger('pointerdown')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.table__guest').exists()).toBe(true)
    expect(wrapper.find('.hint').text()).not.toContain('Carrying')

    // They think about it, then the order appears over the table.
    await waitFor(() => {
      wrapper.vm.$forceUpdate()
      return wrapper.find('.bubble').exists()
    })

    const wanted = wrapper
      .find('.bubble')
      .findAll('.bubble__item')
      .map((n) => n.attributes('title')!)

    for (const itemId of wanted) {
      const plate = wrapper.find(`[data-source="plate:${itemId}"]`)
      await plate.trigger('pointerdown', { pointerId: 2, clientX: 30, clientY: 30 })
      await plate.trigger('pointerup', { pointerId: 2, clientX: 30, clientY: 30 })
      const table = wrapper.find('.table--legal')
      await table.trigger('pointerdown')
      await wrapper.vm.$nextTick()
    }

    // Order complete: the bubble is replaced by a fish that is busy eating.
    await waitFor(() => {
      wrapper.vm.$forceUpdate()
      return wrapper.find('.table__think').exists() && !wrapper.find('.bubble').exists()
    })
    expect(wrapper.find('.table__guest').text()).toContain('😋')

    // They finish, and then wait to settle up: the till stays empty until the
    // table is tapped.
    await waitFor(() => {
      wrapper.vm.$forceUpdate()
      return wrapper.find('.table__coin').exists()
    })
    expect(wrapper.text()).toContain('$0')

    await wrapper.find('.table--attention').trigger('pointerdown')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.hud__stat--money').text()).not.toContain('$0')
    expect(wrapper.find('.table__guest').exists()).toBe(false)
  }, 90_000)
})
