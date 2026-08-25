<script setup lang="ts">
defineProps<{ count: number }>()
</script>

<template>
  <!--
    Seats as pips, not as a numeral. Pixelify Sans draws digits on a coarse
    grid, and at the 10–18px this sits at, a "2" closes up and reads as an "8".
    Dots cannot be misread, do not depend on a font, and match the "visual
    language requiring no tutorial" that §6 wants from seating.

    The count still reaches assistive tech through the parent's aria-label.
  -->
  <span class="pips" aria-hidden="true">
    <i v-for="n in count" :key="n" />
  </span>
</template>

<style scoped>
.pips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--pip-gap, 2px);
  /* Four to a row, so a six-seat booth reads as two rows of three. */
  max-width: calc(4 * var(--pip, 5px) + 3 * var(--pip-gap, 2px));
}

.pips i {
  width: var(--pip, 5px);
  height: var(--pip, 5px);
  background: currentColor;
}
</style>
