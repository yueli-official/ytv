<script setup lang="ts">
defineOptions({ inheritAttrs: false });
defineProps<{ label: string; as?: 'ul' | 'div'; poster?: boolean }>();
const { rail, canPrevious, canNext, previous, next } = useHorizontalRail();
</script>

<template>
  <div class="relative min-w-0">
    <component :is="as || 'div'" ref="rail" v-bind="$attrs"
      class="film-rail grid min-w-0 grid-flow-col snap-x snap-mandatory gap-3 overscroll-x-contain md:gap-4">
      <slot />
    </component>
    <div v-if="canPrevious || canNext" class="pointer-events-none absolute inset-x-0 top-0 flex items-center"
      :class="poster ? 'bottom-8' : 'bottom-0'">
      <button type="button" data-carousel-previous :aria-label="'上一组' + label" :disabled="!canPrevious"
        class="rail-arrow -translate-x-1/2" @click="previous">
        <UIcon name="i-tabler-chevron-left" class="size-5" />
      </button>
      <button type="button" data-carousel-next :aria-label="'下一组' + label" :disabled="!canNext"
        class="rail-arrow ml-auto translate-x-1/2" @click="next">
        <UIcon name="i-tabler-chevron-right" class="size-5" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.film-rail {
  overflow-x: auto;
  scrollbar-width: none;
}
.film-rail::-webkit-scrollbar {
  display: none;
  height: 0;
}
.rail-arrow {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  pointer-events: auto;
  border: 1px solid rgb(255 255 255 / 22%);
  border-radius: 50%;
  background: #242731;
  color: #fff;
  box-shadow: 0 3px 12px rgb(0 0 0 / 45%);
  transition: background-color .15s, color .15s, opacity .15s;
}
.rail-arrow:disabled {
  opacity: 0;
  pointer-events: none;
}
.rail-arrow:is(:hover, :focus-visible) {
  color: var(--ytv-on-accent);
  background: var(--ytv-brand);
  border-color: transparent;
}
@media (max-width: 767px) {
  .rail-arrow { width: 32px; height: 32px; }
}
@media (max-width: 767px) and (pointer: coarse) {
  .rail-arrow { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .rail-arrow { transition: none; }
}
</style>
