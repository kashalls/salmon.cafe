<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ value: number; label?: string; segments?: number }>()

const count = computed(() => props.segments ?? 8)
const clamped = computed(() => Math.max(0, Math.min(1, props.value)))
const pct = computed(() => clamped.value * 100)

/** Discrete blocks, not a sliding bar: the meter ticks down like a health bar. */
const lit = computed(() => Math.ceil(clamped.value * count.value))
const color = computed(() => patienceColor(clamped.value))
</script>

<template>
  <div
    class="meter flex w-full gap-px pixel-sunken bg-cream p-px"
    role="meter"
    :aria-valuenow="Math.round(pct)"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-label="label ?? 'patience'"
  >
    <i
      v-for="i in count"
      :key="i"
      class="block flex-1"
      :style="{ background: i <= lit ? color : 'rgb(0 0 0 / 0.14)' }"
    />
  </div>
</template>

<style scoped>
.meter {
  height: var(--meter-h, 8px);
}
</style>
