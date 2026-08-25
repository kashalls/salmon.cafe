<template>
  <UApp>
    <div class="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[1fr] p-[clamp(4px,0.9vw,14px)]">
      <ClientOnly>
        <CafeGame />
        <template #fallback>
          <p class="self-center justify-self-center text-cream/60">warming the kettle…</p>
        </template>
      </ClientOnly>
    </div>
  </UApp>
</template>
