<script setup lang="ts">
import { computed } from 'vue'
import type { ViewTable } from '~/composables/useGame'
import type { Payload } from '~/composables/useCarry'

const props = defineProps<{
  table: ViewTable
  index: number
  held: Payload | null
}>()

const emit = defineEmits<{ act: [ViewTable] }>()

const spot = computed(() => floorSpot(props.table.id, props.index))
const occupant = computed(() => props.table.occupant)

/** Waiting to settle up, or left a mess behind. Either way: one tap. */
const needsAttention = computed(
  () => props.table.dirty || occupant.value?.state === 'paying',
)

const legal = computed(() => {
  const held = props.held
  if (!held) return null
  if (held.kind === 'customer') {
    return (
      !props.table.occupant && !props.table.dirty && props.table.seats >= held.size
    )
  }
  return occupant.value?.state === 'awaitingFood'
})

/** Board units, not pixels: the whole floor scales as one composition. */
const fishLength = computed(
  () => `calc(${(6.1 + (occupant.value?.species.size ?? 1) * 0.92).toFixed(2)} * var(--u))`,
)

const label = computed(() => {
  if (props.table.dirty) return `Table ${props.table.id}, dirty, clear it`
  if (!occupant.value) return `Table ${props.table.id}, ${props.table.seats} seats, empty`
  return `Table ${props.table.id}, ${occupant.value.species.name}, ${occupant.value.state}`
})
</script>

<template>
  <div
    class="table absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center"
    :class="{
      'table--legal': legal === true,
      'table--illegal': legal === false,
      'table--attention': needsAttention,
    }"
    :style="{
      left: `${spot.x}%`,
      '--ty': spot.y,
      '--seats': table.seats,
    }"
    :data-drop="`table:${table.id}`"
    role="button"
    tabindex="0"
    :aria-label="label"
    @pointerdown="emit('act', table)"
    @keydown.enter.prevent="emit('act', table)"
    @keydown.space.prevent="emit('act', table)"
  >
    <div class="table__top grid aspect-square place-items-center bg-ink p-[2px] pixel-round">
      <div class="relative grid size-full place-items-center bg-cream pixel-round text-ink">
        <SeatPips class="table__seats text-ink" :count="table.seats" />
        <span v-if="table.dirty" class="table__mess absolute">🍽️</span>
      </div>
    </div>

    <div v-if="occupant" class="table__guest pointer-events-none absolute grid justify-items-center">
      <OrderBubble
        v-if="occupant.state === 'awaitingFood'"
        :order="occupant.order"
        :remaining="occupant.remaining"
      />
      <span v-else-if="occupant.state === 'deciding'" class="table__think">💭</span>
      <span v-else-if="occupant.state === 'eating'" class="table__think">😋</span>
      <span v-else-if="occupant.state === 'paying'" class="table__coin">💰</span>

      <FishSprite
        :species="occupant.species.id"
        :patience="occupant.patience"
        :size="fishLength"
      />

      <PatienceMeter
        v-if="occupant.state !== 'eating' && occupant.state !== 'deciding'"
        class="table__meter"
        :value="occupant.patience"
        :label="`${occupant.species.name} patience`"
      />
    </div>

    <slot />
  </div>
</template>

<style scoped>
/*
 * Everything here is a multiple of --u, the board unit declared on the floor.
 * The coefficients are the old pixel sizes divided by the 852px design width,
 * so the composition is identical at every board size.
 */
.table {
  top: calc(var(--ty) * 1%);
  padding: calc(0.7 * var(--u));
  touch-action: none;
}

/*
 * A phone floor is short, and the order ticket above a guest needs headroom.
 * Squeeze the 26–76% band the plan is drawn in into 38–69% so the top table
 * still has room for a two-row ticket above it.
 */
@media (max-width: 700px) {
  .table {
    top: calc((38 + (var(--ty) - 26) * 0.62) * 1%);
  }
}

.table__top {
  width: calc((6.57 + var(--seats) * 1.06) * var(--u));
  /* clip-path eats box-shadow, so the drop shadow has to follow the shape. */
  filter: drop-shadow(0 4px 0 rgb(0 0 0 / 0.32));
}

/* Same pip language as the door badge, just scaled to the board. */
.table__seats {
  --pip: max(6px, calc(0.62 * var(--u)));
  --pip-gap: max(2px, calc(0.2 * var(--u)));
  opacity: 0.7;
}

.table__mess {
  font-size: max(18px, calc(2.63 * var(--u)));
  animation: wiggle 1.4s steps(2, jump-none) infinite;
}

.table__guest {
  bottom: 46%;
  gap: calc(0.23 * var(--u));
}

.table__think,
.table__coin {
  font-size: max(16px, calc(2.07 * var(--u)));
  margin-bottom: calc(0.23 * var(--u));
}

.table__coin {
  animation: wiggle 0.6s steps(2, jump-none) infinite;
}

.table__meter {
  width: max(44px, calc(6.34 * var(--u)));
  --meter-h: max(6px, calc(0.82 * var(--u)));
}

/* A hard rectangle around the whole table: a selection cursor, not a glow. */
.table--legal {
  box-shadow: 0 0 0 3px var(--color-kelp);
  animation: marching 0.6s steps(2, jump-none) infinite;
}

.table--illegal {
  opacity: 0.42;
}

.table--attention {
  box-shadow: 0 0 0 3px var(--color-cafe-amber);
}

@keyframes wiggle {
  0%,
  100% {
    translate: 0 0;
  }
  50% {
    translate: 0 -3px;
  }
}

@keyframes marching {
  0%,
  100% {
    box-shadow: 0 0 0 3px var(--color-kelp);
  }
  50% {
    box-shadow: 0 0 0 3px #6fc98a;
  }
}

@media (prefers-reduced-motion: reduce) {
  .table__mess,
  .table__coin {
    animation: none;
  }
}
</style>
