<script setup lang="ts">
import { computed } from 'vue'
import type { Score } from '~/utils/scores'

const props = withDefaults(
  defineProps<{ scores: Score[]; highlight?: number; limit?: number; compact?: boolean }>(),
  { highlight: 0, limit: 5, compact: false },
)

const rows = computed(() => props.scores.slice(0, props.limit))

function day(at: string): string {
  const d = new Date(at)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
</script>

<template>
  <div class="board">
    <ol class="m-0 grid list-none gap-px p-0">
      <li
        v-for="(score, i) in rows"
        :key="`${score.at}-${i}`"
        class="board__row grid items-baseline gap-2 px-1.5 py-1 tabular-nums"
        :class="[
          compact ? 'text-[0.74rem]' : 'text-[0.86rem]',
          i + 1 === highlight ? 'board__row--you' : i % 2 ? 'bg-black/5' : '',
        ]"
      >
        <span class="text-ink-soft">{{ i + 1 }}</span>
        <strong class="text-kelp">${{ score.money }}</strong>
        <span v-if="!compact" class="text-ink-soft">
          {{ score.served }} served · {{ score.lost }} lost
        </span>
        <span v-else class="text-ink-soft">{{ score.served }}f</span>
        <span v-if="!compact" class="justify-self-end text-ink-soft">{{ day(score.at) }}</span>
      </li>
    </ol>

    <p v-if="!rows.length" class="m-0 px-1.5 py-2 text-[0.7rem] text-ink-soft">
      No shifts on the books yet.
    </p>
  </div>
</template>

<style scoped>
.board__row {
  grid-template-columns: 1.2em auto 1fr auto;
}

.board__row--you {
  background: color-mix(in srgb, var(--color-cafe-amber) 45%, transparent);
  box-shadow: inset 0 0 0 2px var(--color-ink);
}
</style>
