<script setup lang="ts">
import { computed } from 'vue'
import { DIFFICULTIES } from '~~/difficulty'
import { useSettings } from '~/composables/useSettings'
import { useLeaderboard } from '~/composables/useLeaderboard'
import type { ShiftMode } from '~/utils/settings'

const props = defineProps<{ running?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const { settings, update } = useSettings()
const { reset } = useLeaderboard()

const modes: { id: ShiftMode; name: string; blurb: string }[] = [
  { id: 'day', name: 'Day shift', blurb: 'Sunlit water, pale floor.' },
  { id: 'night', name: 'Night shift', blurb: 'Deep water, lamplight.' },
]

/** Difficulty is fixed when a shift starts, so mid-shift changes have to wait. */
const pending = computed(() => props.running)
</script>

<template>
  <div class="settings absolute inset-0 z-30 grid place-items-center bg-sea-deep/80">
    <UCard class="w-[min(430px,92%)]">
      <template #header>
        <h2 class="font-display text-[0.8rem] leading-relaxed text-ink">Settings</h2>
      </template>

      <fieldset class="m-0 border-0 p-0">
        <legend class="mb-1.5 p-0 text-[0.6rem] uppercase tracking-[0.1em] text-ink-soft">
          Which shift
        </legend>
        <div class="grid grid-cols-2 gap-2">
          <label
            v-for="mode in modes"
            :key="mode.id"
            class="option"
            :class="{ 'option--on': settings.mode === mode.id }"
          >
            <input
              class="sr-only"
              type="radio"
              name="shift-mode"
              :value="mode.id"
              :checked="settings.mode === mode.id"
              @change="update({ mode: mode.id })"
            />
            <span class="text-[0.8rem] font-semibold">{{ mode.name }}</span>
            <span class="text-[0.65rem] text-ink-soft">{{ mode.blurb }}</span>
          </label>
        </div>
      </fieldset>

      <fieldset class="m-0 mt-4 border-0 p-0">
        <legend class="mb-1.5 p-0 text-[0.6rem] uppercase tracking-[0.1em] text-ink-soft">
          Difficulty
        </legend>
        <div class="grid gap-2">
          <label
            v-for="option in DIFFICULTIES"
            :key="option.id"
            class="option option--wide"
            :class="{ 'option--on': settings.difficulty === option.id }"
          >
            <input
              class="sr-only"
              type="radio"
              name="difficulty"
              :value="option.id"
              :checked="settings.difficulty === option.id"
              @change="update({ difficulty: option.id })"
            />
            <span class="text-[0.8rem] font-semibold">{{ option.name }}</span>
            <span class="text-[0.65rem] text-ink-soft">{{ option.blurb }}</span>
          </label>
        </div>
        <p v-if="pending" class="mb-0 mt-2 text-[0.65rem] text-coral-600">
          Difficulty takes effect on the next shift — this one keeps the rules it
          opened with.
        </p>
      </fieldset>

      <template #footer>
        <div class="flex items-center gap-2">
          <UButton color="neutral" variant="ghost" size="sm" @click="reset()">
            Clear scores
          </UButton>
          <UButton class="ml-auto" color="primary" size="lg" @click="emit('close')">
            Back to it
          </UButton>
        </div>
      </template>
    </UCard>
  </div>
</template>

<style scoped>
.option {
  display: grid;
  gap: 1px;
  padding: 8px 10px;
  cursor: pointer;
  background: color-mix(in srgb, var(--color-sand) 55%, var(--color-cream));
  box-shadow: 0 0 0 2px var(--color-ink);
}

.option--on {
  background: color-mix(in srgb, var(--color-cafe-amber) 40%, var(--color-cream));
  box-shadow: 0 0 0 2px var(--color-ink), inset 0 0 0 3px var(--color-cafe-amber);
}

.option:has(:focus-visible) {
  outline: 3px solid var(--color-cafe-amber);
  outline-offset: 3px;
}
</style>
