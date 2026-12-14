<script setup lang="ts">
import type { SearchCandidate, SourceReviewSummary } from '~/types/ytv';
import type { RouteLocationRaw } from 'vue-router';
import { sourceVotes } from '~/utils/source-reviews';
import FilmCredits from './FilmCredits.vue';
import FilmPoster from './FilmPoster.vue';
import RelatedFilms from './RelatedFilms.vue';
import Synopsis from './Synopsis.vue';

const props = defineProps<{
  title: SearchCandidate;
  to: RouteLocationRaw;
  docked: boolean;
  reviews?: SourceReviewSummary;
  resolution?: string;
  speed?: number;
}>();
defineEmits<{ switchSource: [] }>();
const votes = computed(() => props.reviews ? sourceVotes(props.reviews, 'default') : []);
const details = computed(() => [props.title.year, props.title.category, props.title.area, props.title.language, props.title.remarks].filter(Boolean));
</script>

<template>
  <div class="mt-2 min-w-0 border-t border-(--ytv-line) md:mt-3">
    <Teleport defer to="#ytv-watch-film" :disabled="!docked">
    <div :class="docked ? 'flex flex-1 flex-col gap-5 pt-4' : 'grid min-w-0 gap-6 pt-5 md:pt-7 lg:grid-cols-[minmax(0,1fr)_clamp(308px,25vw,384px)] lg:gap-5'">
      <section aria-labelledby="film-about" class="grid min-w-0 content-start items-start gap-y-3" :class="!docked && 'grid-cols-[74px_minmax(0,1fr)] gap-x-4 sm:grid-cols-[106px_minmax(0,1fr)] md:grid-cols-[120px_minmax(0,1fr)] md:gap-x-6 lg:pr-5 xl:grid-cols-[136px_minmax(0,1fr)]'">
        <NuxtLink v-if="!docked" :to="to" class="group row-span-2 block overflow-hidden rounded-xl sm:row-span-3" :aria-label="'查看《' + title.name + '》详情'">
          <FilmPoster :title="title.name" :image="title.imageUrl"><UIcon name="i-tabler-arrow-up-right" class="size-5" /></FilmPoster>
        </NuxtLink>
        <div class="min-w-0" :class="docked && !Number(title.score) && 'sr-only'">
          <h2 id="film-about" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg leading-snug font-bold wrap-anywhere text-highlighted md:text-[24px]">
            <span :class="docked && 'sr-only'">{{ title.name }}</span>
            <span v-if="Number(title.score) > 0" :title="title.sourceName + ' 评分'" class="inline-flex shrink-0 items-center gap-1 text-base font-semibold text-(--ytv-star) tabular-nums">
              <UIcon name="i-tabler-star-filled" class="size-4" /><span class="sr-only">来源评分</span>{{ Number(title.score).toFixed(1) }}
            </span>
          </h2>
          <p v-if="!docked && details.length" class="mt-1.5 text-[13px] leading-6 wrap-anywhere text-muted md:text-sm">{{ details.join(' · ') }}</p>
        </div>
        <FilmCredits v-if="title.actors || title.directors" :title="title" />
        <Synopsis v-if="title.summary" compact class="min-w-0" :class="!docked && 'col-span-full sm:col-span-1 sm:col-start-2'" :text="title.summary" />
      </section>

      <aside aria-labelledby="line-quality" class="flex min-w-0 flex-col gap-3" :class="docked ? 'mt-auto border-t border-(--ytv-line) pt-3' : 'self-start rounded-2xl bg-muted px-4 py-4 md:px-5'">
        <div class="flex items-center justify-between gap-3">
          <h2 id="line-quality" class="flex min-w-0 items-center gap-2 font-semibold text-highlighted">
            <SourceMark :source="title.sourceKey" class="size-7 shrink-0 rounded-lg [&_svg]:size-5" />
            <span class="truncate" :title="title.sourceName">{{ title.sourceName }}</span>
          </h2>
          <button type="button" class="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md px-1 text-sm font-medium text-primary hover:text-(--ytv-link-hover)" @click="$emit('switchSource')">
            测速换源<UIcon name="i-tabler-chevron-right" class="size-4" />
          </button>
        </div>
        <div v-if="resolution || speed" class="grid grid-cols-2 gap-2 border-b border-(--ytv-line) pb-3 text-[13px] text-muted">
          <div v-if="resolution">当前分辨率<strong class="mt-0.5 block text-base font-semibold text-highlighted tabular-nums">{{ resolution }}</strong></div>
          <div v-if="speed" title="按最近下载的片段估算，超过 1 秒时原速播放可能卡顿">下载 1 秒视频<strong class="mt-0.5 block text-base font-semibold tabular-nums" :class="speed < 1 ? 'text-primary' : 'text-highlighted'">{{ (1 / speed).toFixed(2) }} 秒</strong></div>
        </div>
        <div v-if="votes.length" class="grid gap-2 text-[13px]">
          <div v-for="vote in votes" :key="vote.title" class="flex min-w-0 items-center justify-between gap-2" :title="vote.title">
            <span class="text-toned">{{ vote.leaders.map(item => item.label).join(' / ') }}</span>
            <span class="shrink-0 text-muted tabular-nums">{{ vote.leaders.length > 1 ? '各 ' : '' }}{{ vote.leaders[0]?.count }} / {{ vote.total }} 票</span>
          </div>
        </div>
        <p v-else class="text-[13px] text-muted">暂无片源评价</p>
      </aside>
    </div>
    </Teleport>
    <RelatedFilms v-if="title.category" :key="JSON.stringify([title.sourceKey, title.externalId])" :title="title" />
  </div>
</template>
