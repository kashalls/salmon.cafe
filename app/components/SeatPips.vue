<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ count: number }>()

/**
 * Dice arrangement: 1 and 2 and 3 in a row, then two rows — four is a square,
 * six is a 3x2 block, eight is 4x2. Shapes rather than lengths, because a row
 * of four only differs from a row of two by counting, and the whole point of
 * these is matching a party to a table that fits without counting anything.
 *
 * Fixed rather than left to flex wrapping, so the badge on a fish and the pips
 * on a table always draw the same shape for the same number.
 */
const cols = computed(() =>
  props.count <= 3 ? props.count : Math.ceil(props.count / 2),
)
</script>

<template>
  <!--
    Seats as pips, not as a numeral. Pixelify Sans draws digits on a coarse
    grid, and at the 10–18px this sits at, a "2" closes up and reads as an "8".

    The count still reaches assistive tech through the parent's aria-label.
  -->
  <span class="pips" :style="{ '--cols': cols }" aria-hidden="true">
    <i v-for="n in count" :key="n" />
  </span>
</template>

<style scoped>
.pips {
  display: grid;
  grid-template-columns: repeat(var(--cols, 1), var(--pip, 6px));
  gap: var(--pip-gap, 2px);
  justify-content: center;
}

.pips i {
  width: var(--pip, 6px);
  height: var(--pip, 6px);
  background: currentColor;
}
</style>
