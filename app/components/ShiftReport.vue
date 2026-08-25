<script setup lang="ts">
import { computed } from 'vue'
import type { ViewState } from '~/composables/useGame'
import { useLeaderboard } from '~/composables/useLeaderboard'
import { ordinal } from '~/utils/scores'

const props = defineProps<{ view: ViewState }>()
defineEmits<{ restart: [] }>()

const failed = computed(() => props.view.phase === 'failed')

const verdict = computed(() => {
  if (failed.value) return 'The room turned on you.'
  const { servedCount, lostCount } = props.view
  if (lostCount === 0) return 'Not one fish left unhappy.'
  if (servedCount > lostCount * 4) return 'A good shift.'
  return 'You survived it.'
})

const { scores, lastPlace, board } = useLeaderboard()

const difficultyBoard = computed(() => {
  void scores.value
  return board(props.view.difficulty.id)
})

const standing = computed(() => {
  if (!lastPlace.value) return null
  if (lastPlace.value === 1) return 'A new best shift.'
  return `${ordinal(lastPlace.value)} best shift.`
})

const stats = computed(() => [
  { label: 'till', value: `$${props.view.money}` },
  { label: 'served', value: `${props.view.servedCount}` },
  { label: 'stormed out', value: `${props.view.lostCount}` },
  { label: 'reputation', value: `${props.view.reputation.toFixed(0)} / 5` },
])
</script>

<template>
  <div
    class="report absolute inset-0 z-20 grid place-items-center bg-sea-deep/80"
  >
    <UCard class="w-[min(340px,88%)] text-center" >
      <template #header>
        <p class="text-[0.62rem] uppercase tracking-[0.14em] text-ink-soft">
          {{ failed ? 'closed early' : 'shift over' }}
        </p>
        <h2 class="mt-2 font-display text-[0.95rem] leading-relaxed text-ink">{{ verdict }}</h2>
      </template>

      <p v-if="standing" class="mb-3 mt-0 text-[0.72rem] uppercase tracking-[0.1em] text-coral-600">
        {{ standing }}
      </p>

      <dl class="grid grid-cols-2 gap-x-5 gap-y-2.5 text-left">
        <div v-for="stat in stats" :key="stat.label">
          <dt class="text-[0.6rem] uppercase tracking-[0.09em] text-ink-soft">
            {{ stat.label }}
          </dt>
          <dd class="m-0 text-[1.15rem] font-semibold tabular-nums text-ink">{{ stat.value }}</dd>
        </div>
      </dl>

      <section class="mt-4 text-left">
        <h3 class="mb-1 text-[0.6rem] uppercase tracking-[0.1em] text-ink-soft">
          best on {{ view.difficulty.name.toLowerCase() }}
        </h3>
        <LeaderBoard :scores="difficultyBoard" :highlight="lastPlace" />
      </section>

      <template #footer>
        <UButton color="primary" size="lg" block @click="$emit('restart')">
          Open again
        </UButton>
      </template>
    </UCard>
  </div>
</template>
