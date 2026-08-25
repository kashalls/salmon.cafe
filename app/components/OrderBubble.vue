<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ order: string[]; remaining: string[] }>()

/** Orders can repeat an item, so match the multiset rather than by id. */
const marks = computed(() => {
  const rest = [...props.remaining]
  const out: { id: string; done: boolean }[] = []
  for (let i = props.order.length - 1; i >= 0; i--) {
    const id = props.order[i]!
    const j = rest.indexOf(id)
    if (j >= 0) {
      rest.splice(j, 1)
      out.unshift({ id, done: false })
    } else {
      out.unshift({ id, done: true })
    }
  }
  return out
})
</script>

<template>
  <div class="bubble relative flex flex-wrap justify-center bg-cream pixel-box">
    <span
      v-for="(mark, i) in marks"
      :key="`${mark.id}-${i}`"
      class="bubble__item grid place-items-center leading-none"
      :class="{ 'opacity-30 grayscale': mark.done }"
      :style="{ '--tint': look(mark.id).tint }"
      :title="mark.id"
    >
      {{ look(mark.id).icon }}
    </span>
  </div>
</template>

<style scoped>
/*
 * The tiles have a legibility floor: what a fish is asking for is information,
 * not decoration, and on a phone the board unit bottoms out at 5.2px, which
 * would render each item as an unreadable 18px tile with an 11px glyph.
 *
 * A floored tile could then run a long order off the edge of the floor, so the
 * ticket wraps rather than growing sideways.
 */
.bubble {
  gap: calc(0.47 * var(--u, 8.5px));
  padding: calc(0.7 * var(--u, 8.5px));
  /* Wide enough for four tiles in a row where the board has the room. */
  max-width: calc(17.5 * var(--u, 8.5px));
}

/* A stepped tail, drawn as two stacked blocks rather than a rotated square. */
.bubble::before,
.bubble::after {
  content: '';
  position: absolute;
  left: calc(1.6 * var(--u, 8.5px));
  background: var(--color-cream);
  box-shadow: 0 0 0 2px var(--color-ink);
}

.bubble::before {
  bottom: calc(-0.9 * var(--u, 8.5px));
  width: calc(1.2 * var(--u, 8.5px));
  height: calc(0.9 * var(--u, 8.5px));
}

.bubble::after {
  bottom: calc(-1.5 * var(--u, 8.5px));
  left: calc(1.9 * var(--u, 8.5px));
  width: calc(0.6 * var(--u, 8.5px));
  height: calc(0.6 * var(--u, 8.5px));
  z-index: 1;
}

.bubble__item {
  width: max(24px, calc(3.4 * var(--u, 8.5px)));
  height: max(24px, calc(3.4 * var(--u, 8.5px)));
  font-size: max(15px, calc(2.05 * var(--u, 8.5px)));
  background: color-mix(in srgb, var(--tint) 80%, white);
  box-shadow: inset 0 0 0 2px var(--color-ink);
}

/* A short phone cannot spare the height for a second row of tiles. */
@media (max-width: 700px) and (max-height: 800px) {
  .bubble {
    max-width: max(104px, calc(16 * var(--u, 8.5px)));
  }

  .bubble__item {
    width: max(21px, calc(3.4 * var(--u, 8.5px)));
    height: max(21px, calc(3.4 * var(--u, 8.5px)));
    font-size: max(13px, calc(2.05 * var(--u, 8.5px)));
  }
}
</style>
