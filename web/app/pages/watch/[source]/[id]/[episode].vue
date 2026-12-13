<script setup lang="ts">
import Playlist from "~/components/public/shared/Playlist.vue";
import PlaybackHelp from "~/components/public/shared/PlaybackHelp.vue";
import FilmPoster from '~/components/public/shared/FilmPoster.vue';
import { contentWidth, pageWidth, subtleAction } from '~/styles/public';
import { USlideover, UModal } from '#components';
import { ytvFailureMessage } from "~/utils/ytv-failure";
import { createBrowserUUID } from "@yueli/nuxt-runtime/runtime";
import { browserVisitorID } from "~/utils/visitor";
import { isSingleFeature, titleLines, watchPath } from "~/utils/title-lines";
import type { PlaybackSelection } from "~/utils/playback-session";
import type { LocalPlaybackProgress } from "~/utils/local-progress";

const { mobile, narrowPlayer } = usePublicLayout();
const settingsInDock = ref(false);
const lightsOff = ref(false);
const helpOpen = ref(false);
const compareOpen = ref(false);
const player = ref<{
  enterFullscreen: () => Promise<void>;
  play: () => void;
  openAds: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  frameRatio?: number;
  turnLightsOn: () => void;
  episodeProgress: ReadonlyMap<string, LocalPlaybackProgress>;
  inlineSkipSeconds: number;
  undoSkip: () => void;
} | null>(null);
const adBar = useTemplateRef('adBar');
const noticeInView = ref(false);
// Keep Undo visible when a wide or landscape player pushes the action bar off screen.
watch(adBar, (bar, _, onCleanup) => {
  noticeInView.value = false;
  if (!bar) return;
  const observer = new IntersectionObserver(([entry]) => {
    noticeInView.value = !!entry && entry.intersectionRatio >= 0.95;
  }, { threshold: 0.95 });
  observer.observe(bar);
  onCleanup(() => observer.disconnect());
});
const episodesOpen = ref(false);
const episodesId = useId();
const episodeTrigger = useTemplateRef<HTMLButtonElement>('episodeTrigger');
function dismissEpisodes() {
  episodesOpen.value = false;
  episodeTrigger.value?.focus({ preventScroll: true });
}
const playerRegion = ref<HTMLElement | null>(null);
const portraitRatio = computed(() => mobile.value && player.value?.frameRatio ? Math.min(16 / 9, player.value.frameRatio) : undefined);
function enterFullscreen() {
  episodesOpen.value = false;
  void player.value?.enterFullscreen();
}
definePageMeta({ key: route => `watch:${route.params.source}:${route.params.id}` });
const route = useRoute();
const api = useYtvApi();
const { loggedIn } = useAuth();
const sourceKey = computed(() => String(route.params.source || ""));
const externalId = computed(() => String(route.params.id || ""));
const episodeKey = computed(() => String(route.params.episode || ""));
const { returnTo, withSearch } = useSearchReturn();
const titleLink = computed(() => withSearch(`/title/${encodeURIComponent(sourceKey.value)}/${encodeURIComponent(externalId.value)}`));
const playbackLink = (episode: string) => withSearch(watchPath(sourceKey.value, externalId.value, episode));
const watchTitle = useWatchTitle();
const { data, pending, error, refresh } = await useAsyncData(
  () => `ytv-watch-title-${sourceKey.value}-${externalId.value}`,
  () => watchTitle.load(sourceKey.value, externalId.value)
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
const previousEpisode = computed(() => !movie.value && episodeIndex.value > 0 ? episodes.value[episodeIndex.value - 1] : undefined);
const nextEpisode = computed(() => !movie.value && episodeIndex.value >= 0 ? episodes.value[episodeIndex.value + 1] : undefined);
const rangeStart = ref(0);
const ranges = computed(() => Array.from({ length: Math.ceil(episodes.value.length / 50) }, (_, index) => ({ label: `${index * 50 + 1}–${Math.min((index + 1) * 50, episodes.value.length)} 集`, value: index * 50 })));
function showCurrentRange() { rangeStart.value = Math.max(0, Math.floor(episodeIndex.value / 50)) * 50; }
watch([episodeKey, episodeIndex], showCurrentRange, { immediate: true });
async function toggleEpisodes() {
  episodesOpen.value = settingsInDock.value || !episodesOpen.value;
  if (settingsInDock.value) player.value?.closeSettings();
  if (!episodesOpen.value) return;
  showCurrentRange();
  if (!hasSidePanel.value) {
    await nextTick();
    const current = document.getElementById(episodesId)?.querySelector('[aria-current="page"]');
    if (current && current.getBoundingClientRect().bottom > window.innerHeight) current.scrollIntoView({ block: 'nearest' });
  }
}
function selectEpisode(key: string) {
  if (!hasSidePanel.value) episodesOpen.value = false;
  if (key === episodeKey.value) player.value?.play();
  if (narrowPlayer.value && window.scrollY > 0) {
    window.scrollTo({ top: 0 });
  } else if ((playerRegion.value?.getBoundingClientRect().top ?? 0) < 0) {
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
const hasSidePanel = computed(() => !narrowPlayer.value && !theatre.value);
watch(narrowPlayer, () => {
  theatre.value = false;
  episodesOpen.value = false;
});
function toggleTheatre() { theatre.value = !theatre.value; }
const hasPlaylist = computed(() => episodes.value.length > 1);
const showEpisodes = computed(() => hasPlaylist.value || (narrowPlayer.value && lines.value.length > 1));
const showSidebar = computed(() => hasSidePanel.value && (settingsInDock.value || (episodesOpen.value && hasPlaylist.value)));
watch(showEpisodes, available => { if (!available) episodesOpen.value = false; });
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

const metadata = computed(() => {
  const title = data.value?.title;
  return [title?.year, title?.category, title?.area, title?.language, title?.remarks].filter(Boolean).join(' · ');
});
const watchAction = 'inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-medium text-toned transition-colors hover:bg-(--ytv-ink)/6 hover:text-highlighted aria-pressed:bg-(--ytv-ink)/8 aria-expanded:bg-(--ytv-ink)/8';
const actionSize = computed(() => narrowPlayer.value ? 'min-h-[60px] min-w-0 flex-1 flex-col rounded-xl text-xs' : 'min-w-11 px-3');
const iconSize = computed(() => narrowPlayer.value ? 'size-[22px]' : 'size-[19px]');
</script>

<template>
  <div class="pb-10 text-highlighted">
    <div v-if="pending" class="aspect-video max-h-[72dvh] w-full animate-pulse bg-muted" role="status" aria-label="正在载入影片" />
    <UAlert v-else-if="error" :class="contentWidth" color="error" title="影片暂时无法打开" :description="ytvFailureMessage(error, '请重试或返回搜索选择其他来源。')">
      <template #actions><UButton label="重试" @click="refresh()" /></template>
    </UAlert>
    <template v-else-if="data">

      <div :class="[narrowPlayer || theatre ? 'w-full' : [pageWidth, 'mt-3'], narrowPlayer && !lightsOff && 'sticky top-0 z-30 landscape:pointer-coarse:static']">
        <div class="relative flex items-stretch justify-center">
          <section ref="playerRegion" class="ytv-media relative aspect-video min-w-0 overflow-hidden bg-black"
            :style="{ '--frame-ratio': portraitRatio }"
            :class="[portraitRatio && 'portrait:aspect-(--frame-ratio) portrait:max-h-[44dvh]', lightsOff && 'z-51', !narrowPlayer && !theatre && 'rounded-2xl', narrowPlayer ? 'w-full landscape:pointer-coarse:aspect-auto landscape:pointer-coarse:h-dvh landscape:pointer-coarse:min-h-[180px]' :
              theatre ? 'max-h-[86dvh] w-full' : 'max-h-[max(300px,calc(100dvh-var(--ytv-header)-9rem))] flex-1']"
            aria-label="播放器区域">
            <YtvPlayer v-if="currentEpisode" ref="player" :notice-in-view="noticeInView" :dock="hasSidePanel ? '#ytv-watch-dock' : undefined"
                @docked="settingsInDock = $event" :source-key="sourceKey" :external-id="externalId" :episode-key="episodeKey" :next-episode-key="nextEpisode?.key" :title="data.title.name" :episode-label="currentEpisodeTitle" :poster="data.title.imageUrl"
                :playlist-title="data.title" :episodes="episodes" :line-options="lineOptions" :line-key="selectedLine" :movie="movie" :playback-link="playbackLink"
                @line="selectedLine = $event" @lights="lightsOff = $event" @ended="nextEpisode && navigateTo(playbackLink(nextEpisode.key))" @started="recordPlaybackStart" @progress="syncProgress">
                <template #recovery>
                  <UButton v-if="alternateEpisode" :to="playbackLink(alternateEpisode.key)" label="换条线路" icon="i-tabler-switch-horizontal" color="neutral" variant="outline" />
                  <UButton :to="{ path: '/search', query: { q: data.title.name } }" label="换个来源" icon="i-tabler-search" color="neutral" variant="outline" />
                </template>
              </YtvPlayer>
            <div v-else class="grid h-full place-items-center p-5 text-white/70">这里暂时无法播放，请重新选择线路。</div>
          </section>
          <aside v-show="showSidebar" class="relative ml-4 w-[clamp(302px,26vw,400px)] shrink-0 overflow-hidden rounded-2xl bg-muted"
            :class="{ 'z-51': settingsInDock && lightsOff }" aria-label="播放面板"
            @keydown.esc="!settingsInDock && dismissEpisodes()">
            <div id="ytv-watch-dock" />
            <div v-if="hasSidePanel && hasPlaylist && episodesOpen" v-show="!settingsInDock" :id="episodesId" class="absolute inset-0 flex flex-col p-4 xl:p-5">
              <Playlist desktop sidebar v-model:line="selectedLine" v-model:range="rangeStart" :title="data.title"
                class="min-h-0 flex-1" :progress="player?.episodeProgress" :movie="movie" :episodes="episodes" :line-options="lineOptions" :ranges="ranges"
                :episode-key="episodeKey" :playback-link="playbackLink" @select="selectEpisode">
                <template #close>
                  <button type="button" aria-label="收起选集" class="grid size-8 place-items-center rounded-full text-muted hover:bg-(--ytv-ink)/8 hover:text-highlighted" @click="dismissEpisodes">
                    <UIcon name="i-tabler-x" class="size-[18px]" />
                  </button>
                </template>
              </Playlist>
            </div>
          </aside>
        </div>

      </div>

      <div :class="pageWidth" class="min-w-0">
        <header data-watch-actions class="flex min-w-0 items-center gap-x-5 gap-y-4 pt-5 pb-4 xl:pt-6 xl:pb-5" :class="narrowPlayer && 'flex-col items-stretch'">
          <div class="flex min-w-0 flex-1 items-center gap-3 md:gap-4">
            <NuxtLink :to="titleLink" :aria-label="data.title.name + ' 详情'" tabindex="-1" class="group w-[46px] shrink-0 md:w-[52px]">
              <FilmPoster :title="data.title.name" :image="data.title.imageUrl" class="rounded-lg md:rounded-[10px]">
                <UIcon name="i-tabler-info-circle" class="size-5" />
              </FilmPoster>
            </NuxtLink>
            <div class="min-w-0 flex-1">
              <h1 :aria-label="data.title.name" class="text-[21px] leading-tight font-bold tracking-tight text-highlighted xl:text-[26px]">
                <NuxtLink :to="titleLink" aria-label="影片详情" :title="data.title.name" class="inline-flex max-w-full items-center gap-1 align-top hover:text-primary">
                  <span class="line-clamp-2 wrap-anywhere">{{ data.title.name }}</span>
                  <UIcon name="i-tabler-chevron-right" class="size-[17px] shrink-0 text-muted" />
                </NuxtLink>
              </h1>
              <div class="mt-1.5 flex min-w-0 items-center gap-2 text-[13px] text-muted tabular-nums md:text-sm">
                <span :title="currentEpisodeTitle" class="truncate font-medium text-toned">{{ currentEpisodeTitle }}</span>
                <span aria-hidden="true" class="size-[3px] shrink-0 rounded-full bg-current/70" />
                <span class="max-w-[50%] truncate" :title="data.title.sourceName">{{ data.title.sourceName }}</span>
              </div>
            </div>
            <div v-if="previousEpisode || nextEpisode" class="flex shrink-0 items-center gap-1.5">
              <NuxtLink v-if="previousEpisode && (!narrowPlayer || !nextEpisode)" :to="playbackLink(previousEpisode.key)" aria-label="上一集" :title="previousEpisode.title"
                class="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full text-sm font-semibold text-toned hover:bg-(--ytv-ink)/8" :class="!nextEpisode && 'bg-(--ytv-ink)/6 px-4'">
                <UIcon name="i-tabler-player-skip-forward-filled" class="size-3.5 rotate-180" /><span v-if="!nextEpisode">上一集</span>
              </NuxtLink>
              <NuxtLink v-if="nextEpisode" :to="playbackLink(nextEpisode.key)" :title="nextEpisode.title"
                class="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-(--ytv-accent) px-4 text-sm font-semibold text-(--ytv-on-accent) transition-colors hover:bg-(--ytv-accent-hover) max-[359px]:px-3 md:px-5">
                下一集<UIcon name="i-tabler-player-skip-forward-filled" class="size-3.5" />
              </NuxtLink>
            </div>
          </div>

          <div role="group" aria-label="播放操作" class="flex shrink-0 items-center gap-1" :class="narrowPlayer ? '-mx-2' : 'border-l border-(--ytv-line) pl-4'">
            <button v-if="showEpisodes" ref="episodeTrigger" type="button" aria-label="选集" :class="[watchAction, actionSize]"
              :aria-expanded="episodesOpen && !settingsInDock" :aria-controls="episodesOpen ? episodesId : undefined" @click="toggleEpisodes">
              <UIcon name="i-tabler-list" :class="iconSize" />
              <span>{{ !hasPlaylist ? '线路' : movie ? '版本' : '选集' }}<span v-if="!narrowPlayer" class="ml-1.5 text-xs text-muted tabular-nums">{{ episodes.length }}</span></span>
            </button>
            <button type="button" aria-haspopup="dialog" aria-label="换源" title="更换播放来源" :class="[watchAction, actionSize]" @click="compareOpen = true">
              <UIcon name="i-tabler-switch-horizontal" :class="iconSize" />换源
            </button>
            <USelect v-if="!narrowPlayer && lines.length > 1" v-model="selectedLine" :items="lineOptions" aria-label="播放线路" size="sm" variant="subtle" color="neutral" class="w-26" />
            <WatchlistButton :item="data.title" :stacked="narrowPlayer" />
            <button v-if="currentEpisode" type="button" :class="[watchAction, actionSize]" aria-label="播放设置" title="播放设置" @click="player?.openSettings()">
              <UIcon name="i-tabler-settings" :class="iconSize" /><span :class="!narrowPlayer && 'max-xl:sr-only'">设置</span>
            </button>
            <button v-if="narrowPlayer && currentEpisode" type="button" :class="[watchAction, actionSize]" aria-label="全屏观看" @click="enterFullscreen">
              <UIcon name="i-tabler-maximize" :class="iconSize" />全屏
            </button>
            <button v-else-if="!narrowPlayer" type="button" :class="[watchAction, actionSize]" :aria-pressed="theatre" @click="toggleTheatre">
              <UIcon name="i-tabler-device-desktop" :class="iconSize" />{{ theatre ? '退出宽屏' : '宽屏' }}
            </button>
          </div>
        </header>

        <div v-if="!hasSidePanel && showEpisodes" v-show="episodesOpen" :id="episodesId" class="pb-5" @keydown.esc="dismissEpisodes">
          <Playlist v-if="episodesOpen" :desktop="!narrowPlayer" v-model:line="selectedLine" v-model:range="rangeStart"
            :title="data.title" :progress="player?.episodeProgress" :movie="movie" :episodes="episodes"
            :line-options="lineOptions" :ranges="ranges" :episode-key="episodeKey" :playback-link="playbackLink" @select="selectEpisode" />
        </div>

        <div class="flex min-w-0 items-center gap-2 border-t border-(--ytv-line) py-2 text-[13px] text-muted">
          <aside ref="adBar" aria-label="视频广告" class="flex min-h-10 min-w-0 flex-1 flex-wrap items-center gap-x-2">
            <div v-if="player?.inlineSkipSeconds" role="status" class="flex items-center gap-1.5 font-medium text-highlighted">
              <UIcon name="i-tabler-player-skip-forward" class="size-4 text-primary" />
              已跳过 {{ player.inlineSkipSeconds }} 秒
              <button class="flex min-h-10 items-center gap-1 rounded-lg px-1 text-primary hover:bg-(--ytv-selected)" @click="player?.undoSkip()">
                <UIcon name="i-tabler-arrow-back-up" class="size-4" />撤销
              </button>
            </div>
            <span v-else class="inline-flex items-center gap-1.5">
              <UIcon name="i-tabler-shield-exclamation" class="size-[17px] shrink-0" />请勿轻信视频内广告<span class="-ml-1.5 hidden md:inline">，谨防转账或下载骗局</span>
            </span>
            <button v-if="currentEpisode" aria-label="打开广告处理" class="ml-auto inline-flex min-h-10 shrink-0 items-center gap-0.5 font-medium text-toned hover:text-primary" @click="player?.openAds()">
              广告处理<UIcon name="i-tabler-chevron-right" class="size-3.5" />
            </button>
          </aside>
          <button aria-label="播放帮助" class="-mr-2 inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full hover:text-highlighted md:mr-0 md:px-2" title="播放帮助" @click="helpOpen = true">
            <UIcon name="i-tabler-help-circle" class="size-[18px]" /><span class="hidden md:inline">播放帮助</span>
          </button>
        </div>

        <div class="grid min-w-0 items-start border-t border-(--ytv-line) md:grid-cols-2 md:gap-x-12 lg:gap-x-20">
          <SourceReviewControl :key="sourceKey" :source-key="sourceKey" :source-name="data.title.sourceName" :reviews="currentSource?.reviews" />
          <details class="group min-w-0 border-t border-(--ytv-line) md:border-0">
            <summary class="flex min-h-14 cursor-pointer list-none items-center gap-3 text-[15px] font-semibold text-highlighted hover:text-primary">
              <span class="shrink-0">影片简介</span>
              <span v-if="metadata" class="truncate text-[13px] font-normal text-muted">{{ metadata }}</span>
              <UIcon name="i-tabler-chevron-down" class="ml-auto size-4 shrink-0 text-muted group-open:rotate-180" />
            </summary>
            <p v-if="plotSummary" class="pb-4 text-sm leading-7 whitespace-pre-line wrap-anywhere text-toned">{{ plotSummary }}</p>
            <NuxtLink :to="titleLink" class="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-primary">查看影片详情<UIcon name="i-tabler-chevron-right" class="size-4" /></NuxtLink>
          </details>
        </div>
        <NuxtLink v-if="returnTo && !mobile" :to="returnTo" class="mt-4 -ml-2" :class="subtleAction">
          <UIcon name="i-tabler-arrow-back-up" class="size-4" />返回搜索结果
        </NuxtLink>
      </div>
      <component :is="mobile ? USlideover : UModal" v-model:open="compareOpen" v-bind="mobile ? { side: 'bottom' as const } : {}"
        title="切换片源" description="比较同一版本的其他来源"
        :ui="{
          overlay: 'bg-black/60',
          content: ['ytv-public divide-y-0 bg-default text-default shadow-2xl ring-(--ytv-line)', mobile ? 'max-h-[85dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)]' : 'max-h-[80dvh] max-w-[520px] rounded-2xl'].join(' '),
          header: 'min-h-0 px-5 pt-5 pb-1 sm:px-6',
          title: 'text-xl font-semibold tracking-tight',
          description: 'sr-only',
          body: 'flex min-h-0 flex-col overflow-hidden px-5 py-0 sm:px-6 sm:py-0'
        }">
        <template #body>
          <SourceSwitcher v-if="compareOpen" :title="data.title" :episode="movie ? undefined : currentEpisode?.title" :episode-count="episodes.length" />
        </template>
      </component>
      <USlideover v-model:open="helpOpen" title="播放帮助" :side="mobile ? 'bottom' : 'right'"
        :ui="{ content: ['ytv-public bg-default text-default', mobile ? 'max-h-[88dvh] rounded-t-2xl' : 'w-full max-w-[480px]'].join(' ') }">
        <template #body><PlaybackHelp /></template>
      </USlideover>
    </template>
    <NuxtLink v-if="mobile && (pending || error)" :to="titleLink" class="mx-[18px]" :class="subtleAction">
      <UIcon name="i-tabler-chevron-left" class="size-5" />影片详情
    </NuxtLink>
  </div>
  <Teleport to="#page-content">
    <button v-if="lightsOff" type="button" aria-label="开灯" class="fixed inset-0 z-50 cursor-pointer border-0 bg-black/88" @click="player?.turnLightsOn()" />
  </Teleport>
</template>
