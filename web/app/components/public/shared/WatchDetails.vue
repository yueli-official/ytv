<script setup lang="ts">
import type { SearchCandidate, SourceReviewSummary } from '~/types/ytv';
import type { RouteLocationRaw } from 'vue-router';
import { sourceVotes } from '~/utils/source-reviews';
import FilmCredits from './FilmCredits.vue';
import FilmPoster from './FilmPoster.vue';
import RelatedFilms from './RelatedFilms.vue';
import Synopsis from './Synopsis.vue';
import StreamHealth from './StreamHealth.vue';

const props = defineProps<{
  title: SearchCandidate;
  episodeKey: string;
  discussionLabel: string;
  to: RouteLocationRaw;
  docked: boolean;
  reviews?: SourceReviewSummary;
  reviewed?: boolean;
  resolution?: string;
  speed?: number;
}>();
defineEmits<{ switchSource: []; review: [button: HTMLElement] }>();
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
        <div v-if="resolution || speed != null" class="grid grid-cols-2 gap-2 pb-1 text-[13px] text-muted">
          <div v-if="resolution">当前分辨率<strong class="mt-0.5 block text-base font-semibold text-highlighted tabular-nums">{{ resolution }}</strong></div>
          <div v-if="speed != null" class="grid justify-items-start gap-1">播放流畅度<StreamHealth :speed="speed" /></div>
        </div>
        <div class="border-t border-(--ytv-line) pt-1">
          <div class="flex min-h-11 flex-wrap items-center justify-between gap-x-2">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-highlighted">
              片源评价<span v-if="reviews?.total" class="text-xs font-normal text-muted">{{ reviews.total }} 人参与</span>
            </h3>
            <button type="button" aria-haspopup="dialog" class="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-1 text-sm font-medium text-primary hover:text-(--ytv-link-hover)"
              @click="$emit('review', $event.currentTarget as HTMLElement)">
              <UIcon name="i-tabler-message-star" class="size-4" />{{ reviewed ? '修改评价' : '我来评价' }}
            </button>
          </div>
          <div v-if="votes.length" class="grid grid-cols-[fit-content(46%)_1fr_auto] items-center gap-x-3 gap-y-2 pb-1 text-[13px]">
            <template v-for="vote in votes" :key="vote.title">
              <span class="text-toned" :title="vote.title">{{ vote.leaders.map(item => item.label).join(' / ') }}</span>
              <span aria-hidden="true" class="h-1.5 overflow-hidden rounded-full bg-white/10">
                <span class="block h-full rounded-full bg-(--ytv-brand)" :style="{ width: vote.share + '%' }" />
              </span>
              <span class="text-right font-medium text-default tabular-nums" :title="vote.title">
                {{ vote.leaders.length > 1 ? '各 ' : '' }}{{ vote.share }}%<span class="sr-only">，共 {{ vote.total }} 票</span>
              </span>
            </template>
          </div>
          <p v-else class="pb-1 text-[13px] text-muted">成为第一个评价的人</p>
        </div>
      </aside>
    </div>
    </Teleport>
    <ConsumerComments v-if="episodeKey" class="mt-6 border-t border-(--ytv-line) pt-5"
      :resource-key="JSON.stringify([title.sourceKey, title.externalId, episodeKey])" :heading="discussionLabel" />
    <RelatedFilms v-if="title.category" :key="JSON.stringify([title.sourceKey, title.externalId])" :title="title" />
  </div>
</template>
