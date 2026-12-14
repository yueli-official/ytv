<script setup lang="ts">
import { circleButton, collectionTitle, progressTrack, sectionTitle, subtleAction } from '~/styles/public';
import type { LocalPlaybackProgress } from '~/utils/local-progress';
import { browserProgress, mergeViewerProgress } from '~/utils/viewer-progress';
import { nextInSeries, watchPath } from '~/utils/title-lines';

const props = defineProps<{ personal?: boolean }>();
const { mobile } = usePublicLayout();
const desktopShelf = computed(() => props.personal && !mobile.value);
const records = shallowRef<LocalPlaybackProgress[]>([]);
const api = useYtvApi();
const { loggedIn } = useAuth();
const failedPosters = ref(new Set<string>());
const { rail, canPrevious, canNext, previous, next } = useHorizontalRail();

// Resolve each series once, even if its most recent episode was completed.
const latest = computed(() => {
  const seen = new Set<string>();
  return records.value.filter(item => {
    const key = posterKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 6);
});
const { metaFor } = useProgressPosters(latest, 6);
const items = computed(() => latest.value.flatMap(last => {
  const meta = metaFor(last.sourceKey, last.externalId);
  const nextEpisode = last.completed && nextInSeries(meta?.detail, last.episodeKey);
  if (last.completed && !nextEpisode) return [];
  const progress = nextEpisode
    ? records.value.find(item => posterKey(item) === posterKey(last) && item.episodeKey === nextEpisode.key)
    : last;
  if (progress?.completed) return [];
  return [{
    sourceKey: last.sourceKey, externalId: last.externalId,
    episodeKey: nextEpisode ? nextEpisode.key : last.episodeKey,
    title: meta?.detail.title.name || last.titleName || last.externalId,
    source: meta?.sourceName,
    episode: nextEpisode ? nextEpisode.title : last.episodeTitle,
    next: !progress, position: progress?.position ?? 0, duration: progress?.duration ?? 0
  }];
}));

const columns = computed(() => {
  if (!desktopShelf.value) return [
    items.value.length === 1 ? 'auto-cols-[100%]' : 'auto-cols-[min(88%,330px)]',
    'sm:auto-cols-[calc((100%-1rem)/2)]',
    !props.personal && 'lg:auto-cols-[calc((100%-2rem)/3)] xl:auto-cols-[calc((100%-3rem)/4)] min-[1680px]:auto-cols-[calc((100%-4rem)/5)]'
  ];
  if (items.value.length === 1) return 'auto-cols-[100%]';
  return ['auto-cols-[calc((100%-1rem)/2)]', items.value.length > 2 && 'lg:auto-cols-[calc((100%-2rem)/3)]'];
});

type ContinueItem = typeof items.value[number];
function elapsed(position: number) {
  const seconds = Math.max(0, Math.floor(position));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function timeLabel(item: ContinueItem) {
  if (item.duration <= item.position) return '看到 ' + elapsed(item.position);
  return '还剩 ' + Math.ceil((item.duration - item.position) / 60) + ' 分钟';
}

function posterKey(item: Pick<LocalPlaybackProgress, 'sourceKey' | 'externalId'>) {
  return `${item.sourceKey}\u0000${item.externalId}`;
}

function posterFor(item: ContinueItem) {
  const image = metaFor(item.sourceKey, item.externalId)?.imageUrl;
  return image && !failedPosters.value.has(posterKey(item)) ? image : "";
}

function failPoster(item: ContinueItem) {
  failedPosters.value = new Set([...failedPosters.value, posterKey(item)]);
}

function percent(item: ContinueItem) {
  return item.duration > 0 ? Math.min(100, Math.round((item.position / item.duration) * 100)) : 0;
}

onMounted(async () => {
  const local = mergeViewerProgress(browserProgress());
  records.value = local;
  if (!loggedIn.value) return;
  const account = await api.listProgress().catch(() => null);
  if (account) records.value = mergeViewerProgress(local, account.items);
});
</script>

<template>
  <section v-if="items.length" data-continue-watching class="group/history grid min-w-0 gap-2 md:gap-4" aria-labelledby="continue-watching-title">
    <div class="flex items-center gap-3">
      <h2 id="continue-watching-title" :class="personal ? collectionTitle : sectionTitle">
        继续观看
      </h2>
      <NuxtLink to="/history" :class="subtleAction" class="ml-auto -mr-2 md:mr-0">全部记录<UIcon name="i-tabler-chevron-right" class="size-4" /></NuxtLink>
      <div v-if="canPrevious || canNext" class="hidden gap-2 md:flex">
        <button data-carousel-previous aria-label="上一组继续观看" :class="circleButton" :disabled="!canPrevious" @click="previous"><UIcon name="i-tabler-chevron-left" class="size-4" /></button>
        <button data-carousel-next aria-label="下一组继续观看" :class="circleButton" :disabled="!canNext" @click="next"><UIcon name="i-tabler-chevron-right" class="size-4" /></button>
      </div>
    </div>

    <ul ref="rail" data-continue-rail
      class="grid min-w-0 grid-flow-col snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:gap-4"
      :class="columns"
      aria-label="继续观看列表">
      <li v-for="item in items" :key="posterKey(item)" class="min-w-0 snap-start">
        <!-- Contain the absolute artwork and screen-reader text inside each scrolling link. -->
        <NuxtLink :to="watchPath(item.sourceKey, item.externalId, item.episodeKey)"
          :aria-description="item.source" :title="[item.title, item.episode, item.source].filter(Boolean).join(' · ')"
          class="group relative flex bg-(--ytv-panel) focus-visible:-outline-offset-2"
          :class="desktopShelf
            ? 'isolate h-44 flex-col justify-center overflow-hidden rounded-2xl px-6 ring-1 ring-white/5 ring-inset xl:h-48 xl:px-7'
            : 'items-center gap-3 rounded-xl p-2 pr-3 transition-colors hover:bg-elevated md:gap-3.5 md:pr-4'">
          <template v-if="desktopShelf">
            <img v-if="posterFor(item)" :src="posterFor(item)" alt="" decoding="async" referrerpolicy="no-referrer"
              class="absolute inset-y-0 right-0 -z-20 h-full w-2/3 object-cover object-[50%_34%] transition-transform duration-500 motion-safe:group-hover:scale-105"
              @error="failPoster(item)">
            <UIcon v-else name="i-tabler-movie" class="absolute -right-3 -bottom-6 -z-20 size-40 rotate-12 text-white/10" />
            <span class="absolute inset-0 -z-10 bg-linear-to-r from-(--ytv-panel) from-30% via-(--ytv-panel)/80 via-55% to-transparent" />
            <h3 class="max-w-[70%] truncate text-xl font-semibold text-highlighted">{{ item.title }}</h3>
            <span class="mt-1 max-w-[75%] truncate text-sm text-toned">{{ [item.episode, item.source].filter(Boolean).join(' · ') }}</span>
            <span class="mt-5 flex items-center gap-3">
              <span class="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-(--ytv-accent) px-4 text-sm font-semibold text-(--ytv-on-accent) group-hover:bg-(--ytv-accent-hover)">
                <UIcon name="i-tabler-player-play-filled" class="size-4" />{{ item.next ? '看下一集' : '继续播放' }}
              </span>
              <span v-if="!item.next" class="text-xs text-white tabular-nums drop-shadow-md">{{ timeLabel(item) }}</span>
            </span>
            <span v-if="item.duration > 0" :class="progressTrack" class="absolute inset-x-0 bottom-0"><span :style="{ width: percent(item) + '%' }" /></span>
          </template>
          <template v-else>
            <span class="grid aspect-2/3 w-12 shrink-0 place-items-center overflow-hidden rounded-md bg-white/5 md:w-14">
              <img v-if="posterFor(item)" :src="posterFor(item)" alt="" decoding="async" referrerpolicy="no-referrer"
                class="size-full object-cover" @error="failPoster(item)">
              <UIcon v-else name="i-tabler-movie" class="size-6 text-white/35" />
            </span>
            <div class="min-w-0 flex-1">
              <span v-if="personal && item.source" class="mb-0.5 block truncate text-[11px] text-muted">{{ item.source }}</span>
              <h3 class="truncate leading-tight text-highlighted" :class="personal ? 'text-sm font-medium' : 'text-base font-bold'">{{ item.title }}</h3>
              <div class="mt-1 flex items-center gap-1 text-xs text-toned tabular-nums">
                <span v-if="item.episode" class="truncate">{{ item.next ? '接着看' + item.episode : item.episode }}</span>
                <span v-if="!item.next" class="shrink-0">{{ item.episode ? '· ' : '' }}{{ timeLabel(item) }}</span>
              </div>
              <span v-if="item.duration > 0" :class="progressTrack" class="mt-2.5"><span :style="{ width: percent(item) + '%' }" /></span>
            </div>
            <span class="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors group-hover:bg-(--ytv-brand) group-hover:text-(--ytv-on-accent)">
              <UIcon name="i-tabler-player-play-filled" class="ml-0.5 size-[18px]" /><span class="sr-only">{{ item.next ? '看下一集' : '继续播放' }}</span>
            </span>
          </template>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>
