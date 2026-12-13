<script setup lang="ts">
defineProps<{ compact?: boolean }>();
const open = useState('ytv-source-settings-open', () => false);
</script>

<template>
  <button type="button" aria-label="来源设置" aria-haspopup="dialog" :aria-expanded="open" title="来源设置"
    class="inline-flex size-9 shrink-0 items-center justify-center gap-2 rounded-lg text-default transition-colors hover:bg-(--ytv-ink)/8 hover:text-highlighted aria-expanded:bg-(--ytv-ink)/10"
    :class="!compact && 'lg:w-auto lg:bg-(--ytv-ink)/5 lg:px-3 lg:ring-1 lg:ring-(--ytv-ink)/15 lg:ring-inset lg:hover:bg-(--ytv-ink)/12'" @click="open = true">
    <UIcon name="i-tabler-adjustments-horizontal" class="size-5" />
    <span v-if="!compact" class="hidden text-sm font-medium lg:inline">来源设置</span>
  </button>
</template>
