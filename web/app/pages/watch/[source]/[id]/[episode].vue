<script setup lang="ts">
import { primaryButton } from '~/styles/public';
import Playlist from "~/components/public/shared/Playlist.vue";
import PlaybackHelp from "~/components/public/shared/PlaybackHelp.vue";
const contentCardUI = {
  root: 'rounded-xl border border-[var(--ytv-line)] bg-[var(--ytv-panel)] ring-0 divide-white/6 shadow-none',
  header: 'px-4 py-4 sm:px-5 sm:py-4',
  body: 'p-4 sm:p-5'
};
const summaryHeadingId = useId();
const helpHeadingId = useId();
const {mobile}=usePublicLayout();
const lightsOff=ref(false);
const detailTabs = [
  { label: '来源评价', value: 'reviews', slot: 'reviews', icon: 'i-tabler-message-star' },
  { label: '剧情简介', value: 'summary', slot: 'summary' },
  { label: '播放帮助', value: 'help', slot: 'help' }
];
const player = ref<{ enterFullscreen: () => Promise<void>; play: () => void; openAds: () => void; turnLightsOn: () => void } | null>(null);
const mobileEpisodesOpen = ref(false);
const mobileEpisodesId = useId();
const playerRegion = ref<HTMLElement | null>(null);
function enterFullscreen() {
  mobileEpisodesOpen.value = false;
  void player.value?.enterFullscreen();
}
definePageMeta({ colorMode: "dark", key: route => `watch:${route.params.source}:${route.params.id}` });
import { ytvFailureMessage } from "~/utils/ytv-failure";
import { createBrowserUUID } from "@yueli/nuxt-runtime/runtime";
import { browserVisitorID } from "~/utils/visitor";
import { isSingleFeature, titleLines, watchPath, searchReturnPath } from "~/utils/title-lines";
import type { PlaybackSelection } from "~/utils/playback-session";
import type { LocalPlaybackProgress } from "~/utils/local-progress";
const route = useRoute();
const api = useYtvApi();
const { loggedIn } = useAuth();
const sourceKey = computed(() => String(route.params.source || ""));
const externalId = computed(() => String(route.params.id || ""));
const episodeKey = computed(() => String(route.params.episode || ""));
const contextQuery = computed(() => { const from = searchReturnPath(route.query.from); return from ? { from } : {}; });
const titleLink = computed(() => ({ path: `/title/${encodeURIComponent(sourceKey.value)}/${encodeURIComponent(externalId.value)}`, query: contextQuery.value }));
const playbackLink = (episode: string) => ({ path: watchPath(sourceKey.value, externalId.value, episode), query: contextQuery.value });
const { data, pending, error, refresh } = await useAsyncData(
  () => `ytv-watch-title-${sourceKey.value}-${externalId.value}`,
  () => api.title(sourceKey.value, externalId.value)
);
const { data: sourceMetadata } = useAsyncData("ytv-public-sources", () => api.publicSources());
const plotSummary = computed(() => data.value?.title.summary?.trim() || '');
const currentSource = computed(() => sourceMetadata.value?.sources.find(source => source.key === sourceKey.value));
const lines = computed(() => titleLines(data.value));
const currentLine = computed(() => lines.value.find((line) => line.episodes.some((item) => item.key === episodeKey.value)) || lines.value[0]);
const episodes = computed(() => currentLine.value?.episodes || []);
const episodeIndex = computed(() => episodes.value.findIndex((item) => item.key === episodeKey.value));
const movie = computed(() => isSingleFeature(data.value));
const currentEpisode = computed(() => episodes.value[episodeIndex.value]);
const currentEpisodeTitle = computed(() => movie.value ? (currentEpisode.value?.title.replace(/^第\s*1\s*集$/u, "正片") || "正片") : currentEpisode.value?.title || "播放");
const nextEpisode = computed(() => !movie.value && episodeIndex.value >= 0 ? episodes.value[episodeIndex.value + 1] : undefined);
const rangeStart = ref(0);
const ranges = computed(() => Array.from({ length: Math.ceil(episodes.value.length / 50) }, (_, index) => ({ label: `${index * 50 + 1}–${Math.min((index + 1) * 50, episodes.value.length)} 集`, value: index * 50 })));
function showCurrentRange() { rangeStart.value = Math.max(0, Math.floor(episodeIndex.value / 50)) * 50; }
watch([episodeKey, episodeIndex], showCurrentRange, { immediate: true });
function toggleMobileEpisodes() {
  mobileEpisodesOpen.value = !mobileEpisodesOpen.value;
  if (mobileEpisodesOpen.value) showCurrentRange();
}
function selectMobileEpisode(key: string) {
  mobileEpisodesOpen.value = false;
  if (key === episodeKey.value) player.value?.play();
  if ((playerRegion.value?.getBoundingClientRect().top ?? 0) < 0) {
    playerRegion.value?.scrollIntoView({ block: 'start' });
  }
}
const lineOptions = computed(() => lines.value.map((line) => ({ label: line.name, value: line.key })));
const selectedLine = computed({ get: () => currentLine.value?.key || "0", set: (key: string) => {
  const target = lines.value.find((line) => line.key === key);
  const episode = target?.episodes.find(item => item.title === currentEpisode.value?.title) || target?.episodes[0];
  if (episode) void navigateTo(playbackLink(episode.key));
} });
const alternateEpisode = computed(() => {
  const line = lines.value.find(item => item.key !== currentLine.value?.key);
  return line?.episodes.find(item => item.title === currentEpisode.value?.title) || line?.episodes[0];
});
const theatre = ref(false);
function toggleTheatre() { theatre.value = !theatre.value; }
function showEpisodes() { theatre.value = false; }
async function recordPlaybackStart(value: PlaybackSelection) {
  await api.recordPlaybackStart({ eventId: createBrowserUUID(), sourceKey: value.sourceKey, externalId: value.externalId,
    episodeKey: value.episodeKey, visitorId: browserVisitorID(), occurredAt: new Date().toISOString() }).catch(() => undefined);
}
async function syncProgress(record: LocalPlaybackProgress) {
  if (!loggedIn.value) return;
  await api.saveProgress(record.sourceKey, record.externalId, record.episodeKey, { titleName: record.titleName, episodeTitle: record.episodeTitle,
    positionSeconds: record.position, durationSeconds: record.duration, completed: record.completed, updatedAt: new Date(record.updatedAt).toISOString() }).catch(() => undefined);
}
// Third-party media is fetched directly; do not send our page URL to its CDN.
useHead({ meta: [{ name: "referrer", content: "no-referrer" }] });
useSeoMeta({ title: () => data.value ? `${data.value.title.name} · ${currentEpisodeTitle.value}` : "播放" });

const watchAction =
  'min-h-9 p-2 text-xs max-[360px]:gap-[3px] max-[360px]:px-[5px]';
</script>

<template>
  <div class="min-h-[calc(100dvh-4rem)] text-white">
    <div :class="mobile ? 'w-full pt-3 pb-6' : 'mx-auto w-[min(92%,1600px)] py-7'">
      <UButton v-if="mobile" :to="titleLink" label="影片详情" icon="i-tabler-chevron-left" variant="ghost" color="neutral" class="mb-3 ml-3"/>
      <div v-if="pending" class="aspect-video max-h-[70vh] animate-pulse rounded-xl bg-white/5" role="status" aria-label="正在载入影片" />
      <UAlert v-else-if="error" color="error" title="影片暂时无法打开" :description="ytvFailureMessage(error, '请重试或返回搜索选择其他来源。')"><template #actions><UButton label="重试" @click="() => refresh()" /></template></UAlert>
      <div v-else-if="data" :class="mobile ? 'flex flex-col gap-4' : ['grid items-start gap-4 min-[68.8125rem]:gap-6', theatre ? 'grid-cols-1' : 'grid-cols-[minmax(0,1fr)_260px] min-[68.8125rem]:grid-cols-[minmax(0,1fr)_288px]']">
        <section ref="playerRegion" class="relative aspect-video overflow-hidden border border-white/10 bg-black" :class="[lightsOff && 'z-51', mobile ? 'w-full border-x-0 landscape:pointer-coarse:aspect-auto landscape:pointer-coarse:h-[calc(100dvh-56px)] landscape:pointer-coarse:min-h-[180px]' : 'rounded-xl shadow-2xl']" aria-label="播放器区域">
          <YtvPlayer v-if="currentEpisode" ref="player" :source-key="sourceKey" :external-id="externalId" :episode-key="episodeKey" :next-episode-key="nextEpisode?.key" :title="data.title.name" :episode-label="currentEpisodeTitle" :poster="data.title.imageUrl" :playlist-title="data.title" :episodes="episodes" :line-options="lineOptions" :line-key="selectedLine" :movie="movie" :playback-link="playbackLink" @line="selectedLine = $event" @lights="lightsOff = $event" @ended="nextEpisode && navigateTo(playbackLink(nextEpisode.key))" @started="recordPlaybackStart" @progress="syncProgress">
            <template #recovery>
              <UButton v-if="alternateEpisode" :to="playbackLink(alternateEpisode.key)" label="换条线路" icon="i-tabler-switch-horizontal" color="neutral" variant="outline" />
              <UButton :to="{ path: '/search', query: { q: data.title.name } }" label="换个来源" icon="i-tabler-search" color="neutral" variant="outline" />
            </template>
          </YtvPlayer>
          <div v-else class="grid h-full place-items-center p-5 text-white/60">这里暂时无法播放，请重新选择线路。</div>
        </section>
        <Playlist v-if="!mobile && !theatre" v-model:line="selectedLine" v-model:range="rangeStart" :title="data.title" :movie="movie" :episodes="episodes" :line-options="lineOptions" :line-name="currentLine?.name" :ranges="ranges" :episode-key="episodeKey" :playback-link="playbackLink"/>
        <div :class="mobile ? 'w-full items-start gap-3 px-4' : 'items-center gap-5'" class="col-span-full my-2 flex flex-wrap justify-between">
          <div class="min-w-0 space-y-3"><h1 class="font-semibold" :class="mobile ? 'text-[19px] leading-normal landscape:pointer-coarse:text-[16px]' : 'text-[26px]'">{{ data.title.name }}<span class="font-normal text-white/75" :class="mobile ? 'mt-1 block text-[12px]' : 'ml-3 text-base'">{{ currentEpisodeTitle }}</span></h1><div v-if="!mobile" class="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/70"><p>{{ [data.title.year, data.title.category, data.title.language].filter(Boolean).join(' · ') }}</p><NuxtLink :to="titleLink" class="text-inherit no-underline hover:text-white">影片详情</NuxtLink><NuxtLink v-if="contextQuery.from" :to="contextQuery.from" class="text-inherit no-underline hover:text-white">返回搜索结果</NuxtLink></div></div>
          <div v-if="!mobile" class="flex flex-wrap gap-3">
            <UButton v-if="nextEpisode" label="下一集" trailing-icon="i-tabler-chevron-right" :to="playbackLink(nextEpisode.key)" color="neutral" :class="primaryButton" />
            <UButton :label="theatre ? '退出宽屏' : '宽屏'" icon="i-tabler-layout-bottombar-collapse" color="neutral" variant="ghost" class="min-h-9 rounded-lg border border-(--ui-border) bg-transparent px-3 py-2 text-[14px] text-[#f4f7fa] sm:min-h-10.5 sm:px-4.5 sm:text-[15px] hidden lg:inline-flex" :aria-pressed="theatre" @click="toggleTheatre" />
          </div>
        </div>
        <div v-if="mobile" class="flex w-full flex-wrap gap-2 px-4 max-[360px]:gap-1">
          <UButton :class="watchAction" label="全屏观看" icon="i-tabler-maximize" color="neutral" variant="outline" size="sm" @click="enterFullscreen" />
          <UButton :class="watchAction" v-if="nextEpisode" label="下一集" icon="i-tabler-chevron-right" :to="playbackLink(nextEpisode.key)" color="neutral" variant="outline" size="sm" />
          <UButton :class="watchAction" v-if="episodes.length > 1 || lines.length > 1" label="选集" icon="i-tabler-list" :color="mobileEpisodesOpen ? 'primary' : 'neutral'" :variant="mobileEpisodesOpen ? 'soft' : 'outline'" size="sm" :aria-expanded="mobileEpisodesOpen" :aria-controls="mobileEpisodesId" @click="toggleMobileEpisodes"/>
          <UButton :class="watchAction" :to="{path:'/search',query:{q:data.title.name}}" label="换源" icon="i-tabler-switch-horizontal" color="neutral" variant="outline" size="sm"/>
        </div>
        <div v-if="mobile" v-show="mobileEpisodesOpen" :id="mobileEpisodesId" class="w-full px-4">
          <Playlist v-if="mobileEpisodesOpen" inline-mobile v-model:line="selectedLine" v-model:range="rangeStart" :title="data.title" :movie="movie" :episodes="episodes" :line-options="lineOptions" :ranges="ranges" :episode-key="episodeKey" :playback-link="playbackLink" @select="selectMobileEpisode"/>
        </div>
        <aside :class="{ 'mx-4': mobile }" class="col-span-full grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-lg border border-primary/14 bg-primary/3 px-3 py-2 text-[13px] leading-normal text-default" aria-label="视频广告">
          <UIcon name="i-tabler-shield-exclamation" class="mt-0.5 size-4" aria-hidden="true" />
          <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p>请勿按视频广告提示转账或下载软件。</p>
            <div v-if="currentEpisode" class="flex flex-wrap items-baseline gap-x-1">
              <p>想遮挡横幅或自动跳过广告？</p>
              <UButton label="打开广告处理" trailing-icon="i-tabler-chevron-right" variant="link" size="sm" class="p-0" @click="player?.openAds()" />
            </div>
          </div>
        </aside>
        <div class="col-span-full space-y-4" :class="{ 'w-full px-4': mobile }">
          <div v-if="theatre" class="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 p-4"><span class="text-white/70">线路</span><USelect v-if="lines.length > 1" v-model="selectedLine" :items="lineOptions" aria-label="播放线路" class="w-44" /><span v-else class="text-white/70">{{ currentLine?.name }}</span><UButton v-if="!movie" label="展开选集" color="neutral" variant="ghost" @click="showEpisodes" /></div>
          <UTabs :items="detailTabs" default-value="reviews" variant="link" :unmount-on-hide="false" :ui="{ list: 'justify-start border-b border-[var(--ytv-line)]', trigger: 'grow-0 px-4 py-3 text-sm', content: 'pt-4' }">
            <template #reviews>
              <SourceReviewControl :key="sourceKey" :source-key="sourceKey" :source-name="data.title.sourceName" :total="currentSource?.reviews?.total" />
              <div v-if="currentSource?.reviews?.total" class="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted"><span>大家的评价</span><SourceBadges :reviews="currentSource.reviews" /></div>
            </template>
            <template #summary><UCard as="section" :ui="contentCardUI" :aria-labelledby="summaryHeadingId"><template #header><h2 :id="summaryHeadingId" class="flex items-center gap-[9px] text-[16px] font-semibold text-highlighted"><UIcon name="i-tabler-file-description" class="size-5 text-primary" />剧情简介</h2></template><p v-if="plotSummary" class="max-w-[80ch] text-[14px] leading-[1.95] whitespace-pre-line text-muted wrap-anywhere">{{ plotSummary }}</p><p v-else class="text-[14px] leading-[1.8] text-muted">当前来源暂未提供剧情简介。</p></UCard></template>
            <template #help><UCard as="section" :ui="contentCardUI" :aria-labelledby="helpHeadingId"><template #header><h2 :id="helpHeadingId" class="flex items-center gap-[9px] text-[16px] font-semibold text-highlighted"><UIcon name="i-tabler-help-circle" class="size-5" />播放帮助</h2></template><PlaybackHelp /></UCard></template>
          </UTabs>
        </div>
      </div>
    </div>
  </div>
  <Teleport to="#page-content"><button v-if="lightsOff" type="button" aria-label="开灯" class="fixed inset-0 z-50 cursor-pointer border-0 bg-black/88" @click="player?.turnLightsOn()" /></Teleport>
</template>
