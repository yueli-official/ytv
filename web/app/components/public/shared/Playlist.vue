<script setup lang="ts">
import { episodeList } from '~/utils/title-lines';
import type { TitleResponse } from '~/types/ytv';
import type { RouteLocationRaw } from 'vue-router';

const props = defineProps<{
  title: TitleResponse['title']; movie: boolean; episodes: TitleResponse['episodes'];
  lineOptions: { label: string; value: string }[]; lineName?: string;
  ranges: { label: string; value: number }[]; episodeKey: string;
  playbackLink: (key: string) => RouteLocationRaw; compact?: boolean; contained?: boolean; inlineMobile?: boolean;
}>();
const line = defineModel<string>('line', { required: true });
const range = defineModel<number>('range', { required: true });
const emit = defineEmits<{ select: [key: string] }>();

const listLayout = computed(() => episodeList(props.episodes, props.movie));
const entries = computed(() => props.episodes.slice(range.value, range.value + 50));
const grid = ref<HTMLElement | null>(null);
watch([grid, range, () => props.episodeKey], () => {
  if (!grid.value) return;
  const list = grid.value;
  const active = list.querySelector<HTMLElement>('[aria-current="page"]');
  if (props.contained) {
    active?.scrollIntoView({ block: 'nearest' });
    return;
  }
  list.scrollTop = 0;
  if (active && active.offsetTop + active.offsetHeight > list.clientHeight) {
    list.scrollTop = active.offsetTop;
  }
}, { flush: 'post' });
</script>

<template>
  <section class="min-w-0 text-[color:var(--ui-text,#dce2ea)]" :class="compact ? 'bg-transparent' : ['border border-(--ytv-line) bg-[var(--ytv-panel,#10151d)]', inlineMobile ? 'rounded-xl p-3.5' : 'rounded-[14px] p-4 pt-4.5']" :aria-label="compact ? '剧集与线路' : movie ? '观看选项' : '选集'">
    <header v-if="!compact && !inlineMobile" class="mb-4.5 flex items-center justify-between gap-3">
      <h2 class="text-[16px] leading-[1.4] font-semibold text-[color:var(--ui-text-highlighted,#f3f5f8)]">{{ movie ? '观看选项' : '选集' }}</h2>
      <span class="text-[12px] text-[color:var(--ui-text-muted,#9aa5b5)] tabular-nums">{{ movie ? `${lineOptions.length} 条线路` : `${episodes.length} 集` }}</span>
    </header>
    <div :class="inlineMobile ? 'mb-3 flex flex-wrap [&>*]:min-w-0 [&>*]:flex-[1_1_124px] [&>div:first-child]:basis-full' : ['grid', compact ? 'mb-5' : 'mb-4.5']" class="gap-2.5">
      <div class="flex min-w-0 items-center justify-between gap-3">
        <span class="flex min-w-0 items-center gap-[7px] text-[13px] leading-[1.6] font-medium [&>span]:wrap-anywhere"><UIcon name="i-tabler-broadcast" class="size-4 shrink-0 text-[color:var(--ui-text-muted,#9aa5b5)]" /><span>{{ title.sourceName }}</span></span>
        <span v-if="inlineMobile" class="text-[12px] text-[color:var(--ui-text-muted,#9aa5b5)] tabular-nums shrink-0">{{ movie ? `${lineOptions.length} 条线路` : `共 ${episodes.length} 集` }}</span>
        <NuxtLink v-else :to="{ path: '/search', query: { q: title.name } }" class="inline-flex shrink-0 items-center gap-1 rounded-[5px] text-[12px] leading-7 text-[color:var(--ui-text-muted,#9aa5b5)] no-underline hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" aria-label="查找其他来源"><UIcon name="i-tabler-switch-horizontal" class="size-3.5" />换源</NuxtLink>
      </div>
      <USelect v-if="lineOptions.length > 1" v-model="line" :items="lineOptions" :portal="contained ? false : undefined" aria-label="播放线路" size="sm" variant="soft" color="neutral" class="w-full" />
      <p v-else-if="lineName" class="flex items-baseline gap-2 text-[12px] leading-[1.6] text-[color:var(--ui-text-muted,#9aa5b5)] [&>span:first-child]:shrink-0 [&>span:first-child]:text-[#7e8c9c] [&>span:last-child]:wrap-anywhere"><span>线路</span><span>{{ lineName }}</span></p>
      <USelect v-if="ranges.length > 1" v-model="range" :items="ranges" :portal="contained ? false : undefined" aria-label="剧集范围" size="sm" variant="soft" color="neutral" class="w-full" />
    </div>
    <nav ref="grid" :class="inlineMobile ? 'max-h-[min(320px,44dvh)] grid-cols-[repeat(auto-fill,minmax(48px,1fr))] overflow-y-auto' : ['grid-cols-3 overscroll-contain', !compact && 'max-h-[min(27rem,60dvh)] overflow-y-auto [scrollbar-gutter:stable]']" class="relative -m-1 grid content-start gap-2 p-1 [scrollbar-width:thin]" aria-label="选择剧集">
      <NuxtLink v-for="episode in entries" :key="episode.key" :to="playbackLink(episode.key)" data-player-episode-row class="relative flex min-w-0 items-center rounded-[9px] border leading-normal font-medium no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none [&>span]:wrap-anywhere" :class="[
        episode.key === episodeKey ? 'border-primary bg-primary text-(--ytv-on-accent)' : 'border-[#ffffff0e] bg-[#ffffff04] text-[#c3ceda] hover:border-primary/40 hover:bg-primary/4 hover:text-(--ytv-accent-hover)',
        listLayout.titled ? 'col-span-full justify-start px-3.5 text-left' : 'justify-center px-0.5 text-center tabular-nums',
        inlineMobile ? 'min-h-10.5 py-2 text-[14px]' : listLayout.titled ? 'min-h-12 py-2.5 text-[13px]' : 'min-h-[46px] py-2.5 text-[15px]'
      ]" :aria-label="movie ? listLayout.label(episode.title) : episode.title" :aria-current="episode.key === episodeKey ? 'page' : undefined" @click="emit('select', episode.key)">
        <UIcon v-if="episode.key === episodeKey" name="i-tabler-player-play-filled" class="size-3" :class="inlineMobile ? 'hidden' : listLayout.titled ? 'mr-2 shrink-0' : 'absolute top-1/2 left-2 -translate-y-1/2'" />
        <span>{{ listLayout.label(episode.title) }}</span>
      </NuxtLink>
    </nav>
  </section>
</template>
