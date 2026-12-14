<script setup lang="ts">
const props = defineProps<{ speed: number }>();
const status = computed(() => {
  if (props.speed > 2) return { label: '畅通', color: 'bg-emerald-400/12 text-emerald-300' };
  if (props.speed < 1) return { label: '阻塞', color: 'bg-red-400/12 text-red-300' };
  return { label: '一般', color: 'bg-yellow-400/12 text-yellow-300' };
});
</script>

<template>
  <span class="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-xs leading-4 font-semibold" :class="status.color">
    <span aria-hidden="true" class="size-1.5 rounded-full bg-current" />{{ status.label }}
  </span>
</template>
