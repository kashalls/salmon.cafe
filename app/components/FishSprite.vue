<script setup lang="ts">
import { computed } from 'vue'
import { spriteArt, spriteBox, SPRITES } from '~/utils/sprites'

const props = withDefaults(
  defineProps<{
    species: string
    patience?: number
    /** A number is px; a string is any CSS length, so the board can scale it. */
    size?: number | string
  }>(),
  { patience: 1, size: 64 },
)

/** 0 calm, 1 about to storm out. */
const anger = computed(() => 1 - Math.min(1, Math.max(0, props.patience)))

/** Quantised, so deformation moves in visible notches like the art does. */
function notch(value: number, steps: number): number {
  return Math.round(value * steps) / steps
}

const box = computed(() => spriteBox(props.species))
const frame = computed<'calm' | 'cross'>(() =>
  anger.value > 0.5 && SPRITES[props.species]?.cross ? 'cross' : 'calm',
)
const art = computed(() => spriteArt(props.species, frame.value))

const width = computed(() =>
  typeof props.size === 'number' ? `${props.size}px` : props.size,
)
const height = computed(
  () => `calc(${width.value} * ${(box.value.h / box.value.w).toFixed(4)})`,
)

/** Body-shape mood, §6: the flounder flattens, the puffer swells. */
const deform = computed(() => {
  const a = notch(anger.value, 3)
  if (props.species === 'flounder') return `scale(${1 + a * 0.18}, ${1 - a * 0.3})`
  if (props.species === 'pufferfish') return `scale(${1 + a * 0.16})`
  return ''
})

const style = computed(() => ({
  width: width.value,
  height: height.value,
  '--beat': `${(1.9 - notch(anger.value, 4) * 1.5).toFixed(2)}s`,
  '--ox': `${box.value.w / 2}px`,
  '--oy': `${box.value.h / 2}px`,
}))
</script>

<template>
  <svg
    class="fish"
    :class="[`fish--${species}`, { 'fish--cross': anger > 0.5 }]"
    :style="style"
    :viewBox="`0 0 ${box.w} ${box.h}`"
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <g class="fish__body" :style="{ transform: deform }">
      <rect
        v-for="(r, i) in art.outline"
        :key="`o${i}`"
        :x="r.x"
        :y="r.y"
        :width="r.w"
        height="1"
        :fill="r.fill"
      />
      <rect
        v-for="(r, i) in art.body"
        :key="`b${i}`"
        :x="r.x"
        :y="r.y"
        :width="r.w"
        height="1"
        :fill="r.fill"
      />
    </g>
  </svg>
</template>

<style scoped>
.fish {
  display: block;
  overflow: visible;
  image-rendering: pixelated;
}

.fish__body {
  /* Origin in sprite units, so deformation pivots on the body, not the corner. */
  transform-origin: var(--ox) var(--oy);
  transform-box: view-box;
  animation: bob var(--beat) steps(2, jump-none) infinite;
}

.fish--eel .fish__body {
  animation-name: slither;
}

.fish--cross .fish__body {
  animation-name: rattle;
  animation-duration: 0.24s;
}

/* One sprite pixel of travel: any smaller and it would not be a pixel game. */
@keyframes bob {
  0%,
  100% {
    translate: 0 0;
  }
  50% {
    translate: 0 -1px;
  }
}

@keyframes slither {
  0%,
  100% {
    translate: 0 0;
  }
  33% {
    translate: -1px 0;
  }
  66% {
    translate: 1px -1px;
  }
}

@keyframes rattle {
  0%,
  100% {
    translate: -1px 0;
  }
  50% {
    translate: 1px 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .fish__body {
    animation: none;
  }
}
</style>
