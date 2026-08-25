<script setup lang="ts">
import type { MenuItem } from '~~/sim'
import type { CarryApi } from '~/composables/useCarry'

const props = defineProps<{ menu: MenuItem[]; carry: CarryApi }>()

function press(event: PointerEvent, item: MenuItem) {
  props.carry.grab(event, { kind: 'plate', itemId: item.id, label: item.name })
}
</script>

<template>
  <div
    class="pass relative px-3 pb-3 pt-3.5"
  >
    <div class="absolute inset-x-3 top-1.5 h-[3px] bg-white/20" />

    <ul class="pass__items list-none gap-2 p-0">
      <li v-for="item in menu" :key="item.id" class="pass__slot">
        <button
          class="plate pixel-box grid w-full touch-none justify-items-center gap-1 px-1.5 pb-2.5 pt-3 text-ink"
          :class="{
            'plate--held':
              carry.held.value?.kind === 'plate' &&
              carry.held.value.itemId === item.id,
          }"
          :style="{ '--tint': look(item.id).tint }"
          type="button"
          :data-source="`plate:${item.id}`"
          :aria-label="`${item.name}, $${item.basePrice}`"
          @pointerdown="press($event, item)"
          @pointermove="carry.move($event)"
          @pointerup="carry.release($event)"
          @pointercancel="carry.cancel()"
        >
          <span class="plate__icon pointer-events-none text-[clamp(1.6rem,3.6vw,2.2rem)] leading-none">
            {{ look(item.id).icon }}
          </span>
          <span
            class="pointer-events-none text-center text-[clamp(0.68rem,1.5vw,0.8rem)] font-semibold leading-tight text-ink"
          >
            {{ item.name }}
          </span>
          <span
            class="pointer-events-none text-[clamp(0.64rem,1.4vw,0.74rem)] text-ink-soft"
          >
            ${{ item.basePrice }}
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/*
 * The pass wraps; it never scrolls sideways.
 *
 * Two reasons. Every plate sets `touch-action: none` so dragging works, which
 * also swallows the pan gesture — a scrolling strip leaves the last items
 * unreachable on a touch screen. And a row of six 84px plates gives this
 * subtree a 568px min-content width, which every ancestor grid item inherits
 * through `min-width: auto` and which pushed the whole page wider than the
 * phone. `min-width: 0` keeps that from escaping again.
 */
.pass__items {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(88px, 160px));
  justify-content: center;
  min-width: 0;
}

.pass__slot {
  min-width: 0;
}

/* A short phone cannot afford two full rows of plates and a playable floor. */
@media (max-width: 700px) and (max-height: 760px) {
  .plate {
    padding: 6px 4px 5px;
    gap: 0;
  }

  .plate :deep(.plate__icon) {
    font-size: 1.5rem;
  }
}

.pass {
  background:
    repeating-linear-gradient(
      90deg,
      rgb(255 255 255 / 0.04) 0 2px,
      transparent 2px 8px
    ),
    #241f1b;
  box-shadow: 0 0 0 2px var(--color-ink), var(--shadow-cafe);
}

.plate {
  background: color-mix(in srgb, var(--tint) 34%, var(--color-cream));
}

/* Press down by whole pixels; no scaling, which would blur the type. */
.plate:active,
.plate--held {
  translate: 0 4px;
  box-shadow:
    inset 0 2px 0 rgb(255 255 255 / 0.5),
    0 0 0 2px var(--color-ink),
    0 0 0 5px var(--color-cafe-amber);
}
</style>
