<script setup lang="ts">
const props = defineProps<{ text: string; compact?: boolean }>();
const synopsis = useTemplateRef<HTMLElement>('synopsis');
const expanded = ref(false);
const overflows = ref(false);
const id = useId();
const canToggle = computed(() => overflows.value || expanded.value);
const toggleLabel = computed(() => expanded.value ? '收起简介' : '展开简介');

function measure() {
  const p = synopsis.value;
  if (p && !expanded.value) overflows.value = p.scrollHeight > p.clientHeight + 1;
}
watch(() => props.text, () => {
  expanded.value = false;
  void nextTick(measure);
});
watch(synopsis, (element, _, onCleanup) => {
  if (!element) return;
  const observer = new ResizeObserver(measure);
  observer.observe(element);
  onCleanup(() => observer.disconnect());
});
</script>

<template>
  <div>
    <div v-if="$slots.heading" class="mb-2 flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1">
      <h2 class="text-[17px] font-bold text-highlighted">
        <button v-if="canToggle" :aria-controls="id" :aria-expanded="expanded" :aria-label="toggleLabel"
          type="button" class="inline-flex min-h-10 items-center gap-1.5 hover:text-primary" @click="expanded = !expanded">
          <slot name="heading" />
          <UIcon name="i-tabler-chevron-down" class="size-4 text-primary" :class="expanded && 'rotate-180'" />
        </button>
        <slot v-else name="heading" />
      </h2>
      <slot name="metadata" />
    </div>
    <p :id="id" ref="synopsis" class="whitespace-pre-line wrap-anywhere text-toned"
      :class="[compact ? 'text-sm leading-6 md:text-[15px] md:leading-7' : 'text-sm leading-7 md:text-[15px] md:leading-8',
        !expanded && (compact ? 'line-clamp-3' : 'line-clamp-3 md:line-clamp-4')]">{{ text }}</p>
    <button v-if="!$slots.heading && canToggle" :aria-controls="id" :aria-expanded="expanded" type="button" class="mt-1 inline-flex min-h-8 items-center gap-1 text-[13px] font-semibold text-primary hover:text-(--ytv-link-hover)" @click="expanded = !expanded">
      {{ toggleLabel }}<UIcon name="i-tabler-chevron-down" class="size-3.5" :class="expanded && 'rotate-180'" />
    </button>
  </div>
</template>
