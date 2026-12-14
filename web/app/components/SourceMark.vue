<script setup lang="ts">
const props = defineProps<{ source: string }>();

// Decorative channel marks stay independent of administrator-editable names.
const marks: Record<string, { tone: string; shape: string }> = {
  ffzy: { tone: '#ed6817', shape: 'M5 6h17l-2 4H9l-1 3h9l-2 4H7l-2 7H0zm15 7h9l-2 4h-4l-1 2h4l-2 3h-3l-1 3h-5z' },
  dytt: { tone: '#287ad8', shape: 'M4 7h22v17H4zm2 2v3h2V9zm0 5v3h2v-3zm0 5v3h2v-3zM22 9v3h2V9zm0 5v3h2v-3zm0 5v3h2v-3zm-10-8v9l8-4.5z' },
  'kazumi-7sefun': { tone: '#8251dc', shape: 'M6 5h19l-11 21H8l9-16H6zm14 13 1.5 3L25 22l-3.5 1L20 26l-1-3-3-1 3-1z' },
  'kazumi-girigirilove': { tone: '#ef498d', shape: 'M15 26C9 21 3 17 3 11a6.6 6.6 0 0 1 12-3 6.6 6.6 0 0 1 12 3c0 6-6 10-12 15m-5-16q-3 0-3 4h2q0-2 1-2z' },
  'kazumi-akianime': { tone: '#ed6633', shape: 'M3 25 13 5h5l10 20h-6l-7-14-4 10h5l2 4z' },
  mdzy: { tone: '#525bca', shape: 'M4 25V6h5l6 8 6-8h5v19h-5V14l-6 8-6-8v11z' },
  ryzy: { tone: '#17826e', shape: 'M15 13Q3 9 9 5q6-4 6 2 1-6 6-2 6 4-6 8m0 4q12 4 6 8-6 4-6-2-1 6-6 2-6-4 6-8M13 15Q9 27 5 21q-4-6 2-6-6-1-2-6 4-6 8 6m4 0q4-12 8-6 4 6-2 6 6 1 2 6-4 6-8-6' },
  bfzy: { tone: '#286fc5', shape: 'M3 6h24l-3 4H6zm4 7h16l-4 4h-9zm4 7h7l-6 7z' },
  'kazumi-omofun': { tone: '#db8427', shape: 'M15 3a12 12 0 1 0 .01 0M8 11h3v4H8zm11 0h3v4h-3zM9 18q6 6 12 0-6 10-12 0' },
  'kazumi-fqdm': { tone: '#e64437', shape: 'M14 10 8 5l6 1 3-4 1 5 6-1-7 5q9-5 10 5c0 14-23 14-24 1Q4 7 14 10M11 13q-4 0-4 6h2q0-4 2-4z' },
  iqiyi: { tone: '#19844d', shape: 'M3 8q0-3 4-3h16q4 0 4 3v14q0 3-4 3H7q-4 0-4-3zm3 1v12h18V9zm6 1.5v9l8-4.5z' },
  guangsu: { tone: '#4565ce', shape: 'M16 3h8l-7 10h9L8 28l5-11H5z' },
  jinying: { tone: '#d8901d', shape: 'M2 6l12 4 6-4 8 3-5 2-3 11-7 4 2-10-6-2zm2 8 8 3-1 4-5-2z' },
  lzi: { tone: '#814ade', shape: 'M15 2 28 15 15 28 2 15zm0 6-7 7 7 7 7-7zm0 4 3 3-3 3-3-3z' },
};
const mark = computed(() => marks[props.source]);
</script>

<template>
  <span aria-hidden="true" :style="{ '--station': mark?.tone }"
    class="grid size-10 shrink-0 place-items-center rounded-[13px] bg-[color-mix(in_srgb,var(--station,var(--ytv-ink))_13%,transparent)] text-[color-mix(in_srgb,var(--station,var(--ytv-ink))_84%,var(--ytv-ink))]">
    <svg v-if="mark" viewBox="0 0 30 30" class="size-7 fill-current"><path fill-rule="evenodd" :d="mark.shape" /></svg>
    <UIcon v-else name="i-tabler-broadcast" class="size-[22px]" />
  </span>
</template>
