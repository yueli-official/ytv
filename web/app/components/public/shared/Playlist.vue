<script setup lang="ts">
import type { TitleResponse } from '~/types/ytv';
import type { PlaybackProgressRecord } from '~/utils/progress';
import type { RouteLocationRaw } from 'vue-router';
import EpisodeRail from './EpisodeRail.vue';

const props = defineProps<{
  title: TitleResponse['title']; movie: boolean; episodes: TitleResponse['episodes'];
  lineOptions: { label: string; value: string }[]; lineName?: string;
  ranges: { label: string; value: number }[]; episodeKey: string;
  playbackLink: (key: string) => RouteLocationRaw;
  progress?: ReadonlyMap<string, PlaybackProgressRecord>;
  contained?: boolean;
  desktop?: boolean;
  sidebar?: boolean;
}>();
const line = defineModel<string>('line', { required: true });
const range = defineModel<number>('range', { required: true });
const emit = defineEmits<{ select: [key: string] }>();
const reverse = ref(false);
const rangeOptions = computed(() => reverse.value ? [...props.ranges].reverse() : props.ranges);
const currentRange = computed(() => Math.floor(props.episodes.findIndex(item => item.key === props.episodeKey) / 50) * 50);
const sectionName = computed(() => props.movie ? '观看选项' : '选集');
const canReorder = computed(() => !props.movie && props.episodes.length > 2);
const hasNavigation = computed(() => canReorder.value || props.ranges.length > 1);
function toggleOrder() {
  reverse.value = !reverse.value;
  range.value = reverse.value ? Math.floor((props.episodes.length - 1) / 50) * 50 : 0;
}
</script>

<template>
  <section class="min-w-0 text-default" :class="(contained || sidebar) && 'flex h-full min-h-0 flex-col'" :aria-label="contained ? '剧集与线路' : sectionName">
    <div v-if="contained" class="mb-3 flex min-w-0 shrink-0 items-center justify-between gap-3">
      <span class="min-w-0 truncate text-sm font-medium">{{ title.sourceName }}</span>
      <NuxtLink :to="{ path: '/search', query: { q: title.name } }" class="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-(--ytv-ink)/6 px-2.5 py-1 text-xs text-toned hover:text-primary" aria-label="查找其他来源">
        <UIcon name="i-tabler-switch-horizontal" class="size-3.5" />换源
      </NuxtLink>
    </div>
    <div v-if="!desktop && (lineOptions.length > 1 || lineName)" class="mb-3 flex shrink-0 items-center gap-3">
      <span class="min-w-0 flex-1 truncate text-[13px] text-muted">{{ contained ? '线路' : title.sourceName }}</span>
      <USelect v-if="lineOptions.length > 1" v-model="line" :items="lineOptions" :portal="contained ? false : undefined" aria-label="播放线路" size="sm" variant="subtle" color="neutral" class="w-40 max-w-[72%]" />
      <span v-else class="min-w-0 truncate text-xs text-toned">{{ lineName }}</span>
    </div>
    <div v-if="desktop || hasNavigation || (!contained && episodes.length > 1)" class="mb-3 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1">
      <h2 v-if="desktop" class="text-[19px] font-bold tracking-tight text-highlighted">{{ sectionName }}</h2>
      <span v-if="!contained" class="text-[13px] text-muted" :class="!desktop && 'font-medium text-toned'">
        {{ movie ? `${lineOptions.length} 条线路` : `共 ${episodes.length} 集` }}
      </span>
      <div v-if="hasNavigation" class="ml-auto flex min-h-8 items-center gap-2" :class="sidebar && ranges.length > 1 ? 'order-2 basis-full justify-between' : 'md:gap-4'">
        <button v-if="currentRange >= 0 && currentRange !== range" type="button" class="flex min-h-8 items-center gap-1 text-[13px] text-primary" aria-label="定位当前集" title="定位当前集" @click="range = currentRange">
          <UIcon name="i-tabler-current-location" class="size-[17px]" /><span v-if="desktop && !sidebar">当前集</span>
        </button>
        <USelect v-if="ranges.length > 1" v-model="range" :items="rangeOptions" :portal="contained ? false : undefined" aria-label="剧集范围" size="sm" variant="subtle" color="neutral" class="w-30" />
        <button v-if="canReorder" type="button" class="inline-flex min-h-8 shrink-0 items-center gap-1.5 text-[13px] text-toned hover:text-highlighted" :aria-label="reverse ? '正序排列' : '倒序排列'" @click="toggleOrder">
          <UIcon :name="reverse ? 'i-tabler-sort-ascending-numbers' : 'i-tabler-sort-descending-numbers'" class="size-[18px]" />
          {{ reverse ? '正序' : '倒序' }}
        </button>
      </div>
      <div v-if="$slots.close" :class="!hasNavigation || ranges.length > 1 ? 'order-1 ml-auto' : ''"><slot name="close" /></div>
    </div>
    <p v-if="episodeKey && currentRange < 0" class="mb-3 text-sm text-toned" role="status">此线路未匹配到当前集，请选择要播放的内容。</p>
    <EpisodeRail :mode="contained ? 'panel' : sidebar ? 'sidebar' : 'grid'" :movie="movie" :episode-key="episodeKey" :episodes="episodes" :progress="progress"
      :range="range" :reverse="reverse" :playback-link="playbackLink" @select="emit('select', $event)" />
  </section>
</template>
