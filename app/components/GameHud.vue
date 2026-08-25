<script setup lang="ts">
import { computed } from 'vue'
import { SHIFT_LENGTH, type ViewState } from '~/composables/useGame'

const props = defineProps<{ view: ViewState }>()
defineEmits<{ settings: [] }>()

const remaining = computed(() => SHIFT_LENGTH - props.view.time)
const hearts = computed(() =>
  Array.from({ length: 5 }, (_, i) => i < Math.round(props.view.reputation)),
)
</script>

<template>
  <header
    class="pixel-box flex flex-wrap items-center gap-x-[clamp(10px,2.4vw,26px)] gap-y-2 bg-cream px-4 py-2.5 text-ink"
  >
    <h1 class="mr-auto font-display text-[clamp(0.7rem,1.7vw,0.95rem)] leading-relaxed">
      salmon<span class="text-coral-500">.cafe</span>
    </h1>

    <div class="hud__stat hud__stat--money grid min-w-16 justify-items-start gap-px">
      <span class="text-[0.62rem] uppercase tracking-[0.06em] text-ink-soft">till</span>
      <strong class="text-[clamp(0.95rem,2vw,1.1rem)] font-semibold tabular-nums text-kelp">
        ${{ view.money }}
      </strong>
    </div>

    <div class="grid min-w-16 justify-items-start gap-px">
      <span class="text-[0.62rem] uppercase tracking-[0.06em] text-ink-soft">reputation</span>
      <div class="flex gap-[3px] pt-[3px]">
        <i
          v-for="(on, i) in hearts"
          :key="i"
          class="size-[11px] border-2 border-ink"
          :class="on ? 'bg-coral-500' : 'bg-black/5'"
        />
      </div>
    </div>

    <div class="hud__stat--shift grid min-w-16 justify-items-start gap-px">
      <span class="text-[0.62rem] uppercase tracking-[0.06em] text-ink-soft">shift</span>
      <UBadge v-if="view.phase === 'lastCall'" color="primary" variant="solid" size="sm">
        last call
      </UBadge>
      <strong v-else class="text-[clamp(0.95rem,2vw,1.1rem)] font-semibold tabular-nums">
        {{ clock(remaining) }}
      </strong>
    </div>

    <div class="grid min-w-20 justify-items-start gap-px">
      <span class="text-[0.62rem] uppercase tracking-[0.06em] text-ink-soft">
        served / lost
      </span>
      <strong class="text-[clamp(0.95rem,2vw,1.1rem)] font-semibold tabular-nums">
        {{ view.servedCount }}
        <em class="not-italic text-ink-soft">/</em>
        {{ view.lostCount }}
      </strong>
    </div>

    <button
      class="hud__settings grid size-9 place-items-center bg-sand text-[1.1rem] leading-none"
      type="button"
      aria-label="Settings"
      title="Settings"
      @click="$emit('settings')"
    >
      ⚙
    </button>
  </header>
</template>

<style scoped>
.hud__settings {
  box-shadow: 0 0 0 2px var(--color-ink), 0 3px 0 rgb(0 0 0 / 0.28);
}

.hud__settings:active {
  translate: 0 3px;
  box-shadow: 0 0 0 2px var(--color-ink);
}
</style>
