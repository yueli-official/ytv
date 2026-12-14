<script setup lang="ts">
import type { TitleResponse } from '~/types/ytv';
import type { PlaybackProgressRecord } from '~/utils/progress';
import type { RouteLocationRaw } from 'vue-router';
import EpisodeRail from './EpisodeRail.vue';

const props = defineProps<{
  title: TitleResponse['title']; movie: boolean; episodes: TitleResponse['episodes'];
  lineOptions: { label: string; value: string }[];
  ranges: { label: string; value: number }[]; episodeKey: string;
  playbackLink: (key: string) => RouteLocationRaw;
  progress?: ReadonlyMap<string, PlaybackProgressRecord>;
  contained?: boolean;
  desktop?: boolean;
  sidebar?: boolean;
}>();
const line = defineModel<string>('line', { required: true });
const range = defineModel<number>('range', { required: true });
const emit = defineEmits<{ select: [key: string]; switchSource: [] }>();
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
    <div v-if="contained || desktop || episodes.length > 1" class="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1" :class="contained ? 'mb-2' : 'mb-3'">
      <button v-if="contained" type="button" aria-label="换源" :title="title.sourceName" class="flex min-h-10 min-w-0 flex-1 items-center gap-2 text-sm font-medium text-highlighted" @click="emit('switchSource')">
        <SourceMark :source="title.sourceKey" class="size-7! rounded-lg! [&_svg]:size-5" />
        <span class="truncate">{{ title.sourceName }}</span>
        <span class="inline-flex shrink-0 items-center gap-1 rounded-lg bg-(--ytv-brand)/10 px-2 py-1.5 text-[13px] font-semibold text-primary">
          <UIcon name="i-tabler-switch-horizontal" class="size-4" />换源
        </span>
      </button>
      <h2 v-if="desktop" class="text-[19px] font-bold tracking-tight text-highlighted">{{ sectionName }}</h2>
      <span v-if="!contained" class="text-[13px] text-muted" :class="!desktop && 'font-medium text-toned'">
        {{ movie ? `${lineOptions.length} 条线路` : `共 ${episodes.length} 集` }}
      </span>
      <div v-if="hasNavigation" class="ml-auto flex min-h-8 items-center gap-2" :class="(sidebar || contained) && ranges.length > 1 ? 'order-2 basis-full justify-between' : 'md:gap-4'">
        <button v-if="currentRange >= 0 && currentRange !== range" type="button" class="flex min-h-8 items-center gap-1 text-[13px] text-primary" aria-label="定位当前集" title="定位当前集" @click="range = currentRange">
          <UIcon name="i-tabler-current-location" class="size-[17px]" /><span v-if="desktop && !sidebar">当前集</span>
        </button>
        <USelect v-if="ranges.length > 1" v-model="range" :items="rangeOptions" :portal="contained ? false : undefined" aria-label="剧集范围" size="sm" variant="subtle" color="neutral" class="w-30" />
        <button v-if="canReorder" type="button" class="inline-flex shrink-0 items-center gap-1.5 text-[13px] text-toned hover:text-highlighted" :class="contained ? 'min-h-10 px-1' : 'min-h-8'" :aria-label="reverse ? '正序排列' : '倒序排列'" @click="toggleOrder">
          <UIcon :name="reverse ? 'i-tabler-sort-ascending-numbers' : 'i-tabler-sort-descending-numbers'" class="size-[18px]" />
          {{ reverse ? '正序' : '倒序' }}
        </button>
      </div>
      <div v-if="$slots.close" :class="!hasNavigation || ranges.length > 1 ? 'order-1 ml-auto' : ''"><slot name="close" /></div>
    </div>
    <div v-if="!desktop && lineOptions.length > 1" class="mb-3 flex shrink-0 items-center gap-3">
      <span class="min-w-0 flex-1 truncate text-[13px] text-muted">{{ contained ? '线路' : title.sourceName }}</span>
      <USelect v-model="line" :items="lineOptions" :portal="contained ? false : undefined" aria-label="播放线路" size="sm" variant="subtle" color="neutral" class="w-40 max-w-[72%]" />
    </div>
    <p v-if="episodeKey && currentRange < 0" class="mb-3 text-sm text-toned" role="status">此线路未匹配到当前集，请选择要播放的内容。</p>
    <EpisodeRail :mode="contained ? 'panel' : sidebar ? 'sidebar' : 'grid'" :movie="movie" :episode-key="episodeKey" :episodes="episodes" :progress="progress"
      :range="range" :reverse="reverse" :playback-link="playbackLink" @select="emit('select', $event)" />
  </section>
</template>
