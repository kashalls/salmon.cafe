// @vitest-environment nuxt
import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import CafeGame from '~/components/CafeGame.vue'

/**
 * Its own file on purpose: the world, the loop, and the settings are all
 * module-level singletons, and these tests start a shift. Vitest gives each file
 * a fresh module registry, which is the cheapest isolation available.
 */
describe('settings panel', () => {
  it('opens settings from the HUD, changes the shift, and holds the clock', async () => {
    const wrapper = await mountSuspended(CafeGame)
    expect(wrapper.find('.settings').exists()).toBe(false)

    await wrapper.find('.hud__settings').trigger('click')
    expect(wrapper.find('.settings').exists()).toBe(true)

    // Night shift repaints the document, and is remembered.
    const modes = wrapper.findAll('input[name="shift-mode"]')
    await modes[1]!.setValue(true)
    expect(document.documentElement.dataset.shift).toBe('night')

    const levels = wrapper.findAll('input[name="difficulty"]')
    await levels[2]!.setValue(true)
    expect(wrapper.text()).toContain('Dinner rush')

    await wrapper.find('.settings button:last-of-type').trigger('click')
    expect(wrapper.find('.settings').exists()).toBe(false)

    // Put it back, so the rest of the suite runs a normal day.
    await wrapper.find('.hud__settings').trigger('click')
    await wrapper.findAll('input[name="shift-mode"]')[0]!.setValue(true)
    await wrapper.findAll('input[name="difficulty"]')[1]!.setValue(true)
    await wrapper.find('.settings button:last-of-type').trigger('click')
    expect(document.documentElement.dataset.shift).toBe('day')
  }, 30_000)

  it('stops the clock while the settings are open', async () => {
    const wrapper = await mountSuspended(CafeGame)
    await wrapper.find('.briefing button').trigger('click')

    // Let the shift actually get going.
    await new Promise((r) => setTimeout(r, 700))
    await wrapper.find('.hud__settings').trigger('click')
    await new Promise((r) => setTimeout(r, 150))

    const held = wrapper.find('.hud__stat--shift').text()
    await new Promise((r) => setTimeout(r, 600))
    expect(wrapper.find('.hud__stat--shift').text()).toBe(held)

    await wrapper.find('.settings button:last-of-type').trigger('click')
    await new Promise((r) => setTimeout(r, 700))
    expect(wrapper.find('.hud__stat--shift').text()).not.toBe(held)
  }, 30_000)

})
