<script setup lang="ts">
defineProps<{ title: string; compact?: boolean; image?: string; score?: string | number; badge?: string }>();
const failed = ref('');
</script>

<template>
  <div class="relative grid aspect-2/3 w-full place-items-center overflow-hidden rounded-xl bg-muted ring-1 ring-(--ytv-ink)/8 ring-inset md:rounded-2xl">
    <img v-if="image && image !== failed" :key="image" :src="image" :alt="`${title} 海报`" referrerpolicy="no-referrer"
      loading="lazy" decoding="async" class="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.04] group-focus-visible:scale-[1.04] motion-reduce:transition-none"
      @error="failed = image">
    <div v-else class="flex flex-col items-center gap-2 px-2 text-center text-muted">
      <UIcon name="i-tabler-movie" class="size-7 text-highlighted/35" />
      <span v-if="!compact" class="line-clamp-2 text-xs wrap-anywhere">{{ title }}</span>
    </div>
    <span v-if="badge" class="absolute top-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">{{ badge }}</span>
    <span v-if="Number(score) > 0" class="absolute inset-x-0 bottom-0 inline-flex items-center justify-end gap-1 bg-linear-to-t from-black/80 to-black/0 px-2 pt-10 pb-2 text-[13px] font-semibold text-white tabular-nums md:px-2.5 md:pb-2">
      <UIcon name="i-tabler-star-filled" class="size-3 text-[#ffcb55]" />{{ score }}
    </span>
    <span class="pointer-events-none absolute inset-0 grid place-items-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none">
      <span class="grid size-10 place-items-center rounded-full bg-white/90 text-black"><slot /></span>
    </span>
  </div>
</template>
