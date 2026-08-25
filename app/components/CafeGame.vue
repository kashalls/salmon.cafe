<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useGame, type ViewCustomer, type ViewTable } from '~/composables/useGame'
import { useCarry, type Payload, type Target } from '~/composables/useCarry'
import { useLeaderboard } from '~/composables/useLeaderboard'
import { useSettings } from '~/composables/useSettings'
import { difficultyOf } from '~~/difficulty'

const { view, fx, content, start, stop, pause, resume, submit } = useGame()
const carry = useCarry(onDrop)
const { scores, hydrate, board } = useLeaderboard()
const { settings, hydrate: hydrateSettings } = useSettings()

const settingsOpen = ref(false)

/** Each difficulty keeps its own board, so this is the one that applies. */
const currentBoard = computed(() => {
  void scores.value
  return board(settings.value.difficulty)
})
const best = computed(() => currentBoard.value[0] ?? null)

// Reading the settings should never cost a fish.
watch(settingsOpen, (open) => (open ? pause() : resume()))

/** Door and ghost sit outside the board container, so they scale on viewport. */
const DOOR_FISH = 'clamp(38px, 5.2vw, 54px)'
const GHOST_FISH = 'clamp(45px, 6.8vw, 63px)'

function onDrop(payload: Payload, target: Target): void {
  if (payload.kind === 'customer') {
    if (target.kind === 'table') {
      submit({ type: 'seat', customerId: payload.customerId, tableId: target.tableId })
    }
    return
  }

  const customerId =
    target.kind === 'customer' ? target.customerId : occupantOf(target.tableId)
  if (customerId) submit({ type: 'serve', customerId, itemId: payload.itemId })
}

function occupantOf(tableId: string): string | null {
  return view.value.tables.find((t) => t.id === tableId)?.occupant?.id ?? null
}

/** One tap on a table means: finish what it needs, or drop what I am holding. */
function tableAct(table: ViewTable): void {
  if (carry.held.value) {
    carry.drop({ kind: 'table', tableId: table.id })
    return
  }
  if (table.dirty || table.occupant?.state === 'paying') {
    submit({ type: 'bus', tableId: table.id })
  }
}

function pickUpGuest(event: PointerEvent, c: ViewCustomer): void {
  carry.grab(event, {
    kind: 'customer',
    customerId: c.id,
    label: c.species.name,
    size: c.species.size,
  })
}

const finished = computed(
  () => view.value.phase === 'closed' || view.value.phase === 'failed',
)

function fxAt(...anchors: (string | null | undefined)[]) {
  return fx.value.filter((f) => anchors.includes(f.anchor))
}

/** The dragged element under the pointer; narrowing the union here keeps the template flat. */
const ghostSpecies = computed(() => {
  const held = carry.held.value
  if (held?.kind !== 'customer') return null
  return view.value.queue.find((c) => c.id === held.customerId)?.species.id ?? 'salmon'
})

const ghostPlate = computed(() => {
  const held = carry.held.value
  return held?.kind === 'plate' ? look(held.itemId).icon : null
})

function onKey(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  if (settingsOpen.value) settingsOpen.value = false
  else carry.cancel()
}

onMounted(() => {
  hydrate()
  hydrateSettings()
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  stop()
})
</script>

<template>
  <div class="game grid w-[min(1400px,100%)] gap-2">
    <GameHud :view="view" @settings="settingsOpen = true" />

    <div class="stage relative gap-2">
      <aside
        class="door border-2 border-ink bg-white/10 p-1.5"
      >
        <p class="m-0 text-center text-[0.6rem] uppercase tracking-[0.14em] text-white/55">
          door
        </p>
        <TransitionGroup name="queue" tag="ul" class="door__list m-0 list-none p-0">
          <li v-for="c in view.queue" :key="c.id">
            <button
              class="guest relative grid w-full touch-none justify-items-center gap-[3px] bg-white/10 px-1 py-1.5 active:translate-y-[2px] active:bg-white/25"
              type="button"
              :data-source="`customer:${c.id}`"
              :class="{
                'translate-y-[2px] bg-white/25 outline outline-2 outline-cafe-amber':
                  carry.held.value?.kind === 'customer' &&
                  carry.held.value.customerId === c.id,
              }"
              :aria-label="`${c.species.name}, party of ${c.species.size}, waiting`"
              @pointerdown="pickUpGuest($event, c)"
              @pointermove="carry.move($event)"
              @pointerup="carry.release($event)"
              @pointercancel="carry.cancel()"
            >
              <FishSprite
                :species="c.species.id"
                :patience="c.patience"
                :size="DOOR_FISH"
              />
              <!--
                Reads as a quantity, not a label. A bare "2" beside an
                eight-block patience meter gets counted as the meter.
              -->
              <!-- Same pips as the tables: match the party to a table that fits. -->
              <SeatPips
                class="guest__party absolute right-0.5 top-0.5 bg-cream px-1 py-0.5 text-ink"
                :count="c.species.size"
              />
              <PatienceMeter
                class="w-4/5"
                :value="c.patience"
                :label="`${c.species.name} patience`"
              />
              <span
                v-for="f in fxAt(c.id)"
                :key="f.id"
                class="fx"
                :class="`fx--${f.kind}`"
                >{{ f.text }}</span
              >
            </button>
          </li>
        </TransitionGroup>

        <section v-if="best" class="door__board mt-auto hidden lg:block">
          <h2 class="m-0 mb-1 text-center text-[0.55rem] uppercase tracking-[0.12em] text-white/45">
            best
          </h2>
          <div class="bg-cream/95 p-1 text-ink pixel-sunken">
            <LeaderBoard :scores="currentBoard" :limit="3" compact />
          </div>
        </section>
      </aside>

      <div class="floor relative overflow-hidden">
        <CafeTable
          v-for="(table, i) in view.tables"
          :key="table.id"
          :table="table"
          :index="i"
          :held="carry.held.value"
          @act="tableAct"
        >
          <span
            v-for="f in fxAt(table.id, table.occupant?.id)"
            :key="f.id"
            class="fx fx--board"
            :class="`fx--${f.kind}`"
            >{{ f.text }}</span
          >
        </CafeTable>

        <div class="floor__grain pointer-events-none absolute inset-0" aria-hidden="true" />
      </div>

      <div
        v-if="view.phase === 'briefing'"
        class="briefing absolute inset-0 z-20 grid place-items-center bg-sea-deep/80"
      >
        <UCard class="w-[min(380px,90%)] text-center">
          <template #header>
            <h2 class="font-display text-[0.9rem] leading-relaxed text-ink">Mind the till, mind the fish.</h2>
          </template>

          <ol class="m-0 list-decimal pl-5 text-left text-[0.85rem] leading-relaxed text-ink-soft">
            <li>Drag a fish from the door onto a table with enough seats.</li>
            <li>Drag plates from the pass to a table that is ready to order.</li>
            <li>Tap a table to take payment, and again to clear the mess.</li>
          </ol>
          <p class="mt-2.5 text-[0.72rem] text-ink-soft">
            Tap to pick up and tap to drop works too. Esc puts things down.
          </p>
          <p class="mt-2 text-[0.72rem] text-ink-soft">
            {{ settings.mode === 'night' ? 'Night shift' : 'Day shift' }} ·
            {{ difficultyOf(settings.difficulty).name }}
            <template v-if="best">
              · best
              <strong class="text-kelp">${{ best.money }}</strong>
            </template>
          </p>

          <template #footer>
            <UButton color="primary" size="lg" block @click="start()">
              Open the cafe
            </UButton>
          </template>
        </UCard>
      </div>

      <ShiftReport v-if="finished" :view="view" @restart="start()" />

      <SettingsPanel
        v-if="settingsOpen"
        :running="view.phase === 'open' || view.phase === 'lastCall'"
        @close="settingsOpen = false"
      />
    </div>

    <KitchenPass :menu="content.menu" :carry="carry" />

    <p
      class="hint m-0 min-h-[1.2rem] text-center text-[0.78rem] transition-colors"
      :class="carry.held.value && !carry.dragging.value ? 'text-cafe-amber' : 'text-white/35'"
    >
      <template v-if="carry.held.value">
        Carrying <strong>{{ carry.held.value.label }}</strong> — tap where it goes,
        or press Esc.
      </template>
      <template v-else>&nbsp;</template>
    </p>

    <Teleport to="body">
      <div
        v-if="carry.dragging.value && carry.held.value"
        class="ghost pointer-events-none fixed z-[999] -translate-x-1/2 -translate-y-[60%] drop-shadow-[0_8px_10px_rgb(0_0_0/0.35)]"
        :style="{ left: `${carry.pos.value.x}px`, top: `${carry.pos.value.y}px` }"
        aria-hidden="true"
      >
        <FishSprite v-if="ghostSpecies" :species="ghostSpecies" :size="GHOST_FISH" />
        <span v-else class="text-[clamp(1.8rem,5vw,2.4rem)]">{{ ghostPlate }}</span>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/*
 * The game fills the window instead of sitting in the middle of it: the stage
 * takes every row the HUD and the pass do not, and the floor takes all of that.
 */
.game {
  height: 100%;
  min-height: 480px;
  margin-inline: auto;
  grid-template-rows: auto minmax(0, 1fr) auto auto;
  /*
   * Grid items default to `min-width: auto`, which is min-content. Without this
   * the widest thing on the board sets a floor for the whole page and a phone
   * scrolls sideways instead of fitting.
   */
  min-width: 0;
}

.stage {
  display: grid;
  /* The door holds three fish now, so it does not need a wide column. */
  grid-template-columns: clamp(76px, 8.5%, 106px) minmax(0, 1fr);
  min-height: 0;
  min-width: 0;
}

.door {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
}

.door__list {
  display: grid;
  gap: 6px;
}

/*
 * The board is one composition. Everything inside it is sized from --u, so the
 * whole floor scales with its own width instead of reflowing. The floor value
 * only bites below a ~460px board, where pure scaling would stop being usable.
 */
.guest__party {
  --pip: 5px;
  --pip-gap: 2px;
  box-shadow: 0 0 0 2px var(--color-ink);
}

.floor {
  container-type: size;
  min-width: 0;
  height: 100%;
  /*
   * No fixed aspect any more — the floor takes the whole box. The board unit is
   * whichever axis is tighter, so the composition always fits: 1.6cqh is 1cqw at
   * the 16:10 the layout was drawn for.
   */
  --u: max(5.2px, min(1cqw, 1.6cqh));
  /* Banded, not blended: hard colour stops are what make a floor read as tiles. */
  /*
   * Deep clay, not sand. The tables and the fish are the light things in the
   * room; when the floor was also light, nothing had an edge. Measured: a cream
   * table went from 1.14 to 3.4 contrast against the floor.
   */
  background: radial-gradient(
    110% 85% at 50% 8%,
    var(--color-floor-1) 0 24%,
    var(--color-floor-2) 24% 46%,
    var(--color-floor-3) 46% 70%,
    var(--color-floor-4) 70%
  );
  box-shadow: 0 0 0 2px var(--color-ink), var(--shadow-cafe);
}

/* Checkerboard dither over the bands. */
.floor__grain {
  background-image: repeating-conic-gradient(
    rgb(255 255 255 / 0.05) 0% 25%,
    transparent 0% 50%
  );
  background-size: 8px 8px;
}

.fx {
  position: absolute;
  top: -6px;
  left: 50%;
  font-size: 0.78rem;
  font-weight: 600;
  pointer-events: none;
  /* Six discrete hops rather than a smooth rise. */
  animation: float-up 0.9s steps(6, jump-none) forwards;
  z-index: 5;
  text-shadow: 2px 2px 0 rgb(0 0 0 / 0.35);
}

.fx--board {
  font-size: max(12px, calc(1.6 * var(--u)));
}

/* Bright enough to read over deep clay. */
.fx--coin,
.fx--accept {
  color: #86e0a4;
}

.fx--reject,
.fx--anger {
  color: #ff9384;
}

@keyframes float-up {
  from {
    transform: translate(-50%, 0);
    opacity: 1;
  }
  to {
    transform: translate(-50%, -30px);
    opacity: 0;
  }
}

.queue-enter-active,
.queue-leave-active {
  transition: opacity 0.3s steps(3, jump-none), transform 0.3s steps(3, jump-none);
}

.queue-enter-from,
.queue-leave-to {
  opacity: 0;
  transform: translateX(-14px);
}

/* Portrait: the door stops being a column and becomes a strip over the floor. */
@media (max-width: 700px) {
  .stage {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }

  .door__list {
    grid-auto-flow: column;
    grid-auto-columns: minmax(58px, 1fr);
    justify-content: start;
    overflow-x: auto;
    scrollbar-width: thin;
  }

  .floor {
    min-height: 300px;
  }
}

/* Short phone: let the floor be smaller rather than push the pass off-screen. */
@media (max-width: 700px) and (max-height: 760px) {
  .floor {
    min-height: 210px;
  }
}
</style>
