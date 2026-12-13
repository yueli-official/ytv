<script setup lang="ts">
import type { SearchCandidate, TrendingItem } from '~/types/ytv';

const props = defineProps<{ item: TrendingItem | SearchCandidate; feature?: boolean; stacked?: boolean }>();
const { has, setSaved, issue } = useWatchlist();
const entry = computed(() => watchlistItem(props.item));
const saved = computed(() => has(entry.value));
</script>

<template>
  <div class="relative" :class="stacked ? 'min-w-0 flex-1' : 'shrink-0'">
    <button type="button" :aria-pressed="saved" aria-label="想看" :title="saved ? '从本机片单移除' : '加入本机片单'"
      class="inline-flex items-center justify-center gap-1.5 font-semibold whitespace-nowrap transition-colors"
      :class="stacked ? 'min-h-[60px] w-full flex-col rounded-xl text-xs font-medium text-toned hover:bg-(--ytv-ink)/6 aria-pressed:text-primary'
                      : feature ? 'h-11 min-w-28 rounded-xl bg-white/15 px-4 min-[380px]:min-w-32 text-[15px] text-highlighted hover:bg-white/20 aria-pressed:text-primary md:h-12 md:text-base'
                      : 'h-10 rounded-lg px-3 text-sm text-toned hover:bg-(--ytv-ink)/8 hover:text-highlighted aria-pressed:text-primary'"
      @click="setSaved(entry, !saved)">
      <UIcon :name="saved ? 'i-tabler-check' : 'i-tabler-plus'" :class="stacked ? 'size-[22px]' : 'size-[18px]'" />{{ saved ? '已加入' : '想看' }}
    </button>
    <span v-if="issue" role="alert" class="absolute right-0 bottom-full z-10 mb-1 w-48 rounded-lg bg-elevated px-3 py-2 text-xs leading-5 text-highlighted shadow-md">{{ issue }}</span>
  </div>
</template>
