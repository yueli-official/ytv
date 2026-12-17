<script setup lang="ts">
import EpisodeRail from '~/components/public/shared/EpisodeRail.vue';
import Playlist from "~/components/public/shared/Playlist.vue";
import PlaybackHelp from "~/components/public/shared/PlaybackHelp.vue";
import PlaybackTitle from '~/components/public/shared/PlaybackTitle.vue';
import WatchDetails from '~/components/public/shared/WatchDetails.vue';
import { contentWidth, pageWidth, subtleAction } from '~/styles/public';
import { USlideover, UModal } from '#components';
import { ytvFailureMessage } from "~/utils/ytv-failure";
import { createBrowserUUID } from "@yueli/nuxt-runtime/runtime";
import { browserVisitorID } from "~/utils/visitor";
import { isSingleFeature, matchingEpisode, titleLines, watchPath } from "~/utils/title-lines";
import type { PlaybackSelection } from "~/utils/playback-session";
import type { LocalPlaybackProgress } from "~/utils/local-progress";
import type { SourceMeasurements } from "~/utils/source-probe";

const { mobile, narrowPlayer } = usePublicLayout();
const settingsInDock = ref(false);
const capturing = ref(false);
const lightsOff = ref(false);
const helpOpen = ref(false);
const compareOpen = ref(false);
const measurements = shallowRef<SourceMeasurements>({});
const player = ref<{
  feedback: () => void;
  play: () => void;
  openAds: () => void;
  openSources: () => void;
  closeSettings: () => void;
  frameRatio?: number;
  resolution?: string;
  streamSpeed?: number;
  turnLightsOn: () => void;
  episodeProgress: ReadonlyMap<string, LocalPlaybackProgress>;
  inlineSkipSeconds: number;
  undoSkip: () => void;
} | null>(null);
const adBar = useTemplateRef('adBar');
const sourceReview = useTemplateRef('sourceReview');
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
const playerRegion = ref<HTMLElement | null>(null);
const portraitRatio = computed(() => mobile.value && player.value?.frameRatio ? Math.min(16 / 9, player.value.frameRatio) : undefined);
// Keep the fullscreen element mounted when a verified source changes the URL.
definePageMeta({ key: 'watch' });
const route = useRoute();
const api = useYtvApi();
const { loggedIn, user } = useAuth();
const sourceKey = computed(() => String(route.params.source || ""));
const externalId = computed(() => String(route.params.id || ""));
const episodeKey = computed(() => String(route.params.episode || ""));
const { returnTo, withSearch } = useSearchReturn();
const titleLink = computed(() => withSearch(`/title/${encodeURIComponent(sourceKey.value)}/${encodeURIComponent(externalId.value)}`));
const playbackLink = (episode: string) => ({ ...withSearch(watchPath(sourceKey.value, externalId.value, episode)), replace: true });
const watchTitle = useWatchTitle();
const { data, pending, error, refresh } = await useAsyncData(
  () => `ytv-watch-title-${sourceKey.value}-${externalId.value}`,
  () => api.title(sourceKey.value, externalId.value),
  {
    getCachedData(key, app, context) {
      if (app.isHydrating) return app.payload.data[key];
      if (context.cause === 'initial') return watchTitle.shared(sourceKey.value, externalId.value);
    }
  }
);
const { sources } = useViewerSourcePreferences();
const currentSource = computed(() => sources.value.find(source => source.key === sourceKey.value));
const lines = computed(() => titleLines(data.value));
const currentLine = computed(() => lines.value.find((line) => line.episodes.some((item) => item.key === episodeKey.value)) || lines.value[0]);
const episodes = computed(() => currentLine.value?.episodes || []);
const episodeIndex = computed(() => episodes.value.findIndex((item) => item.key === episodeKey.value));
const movie = computed(() => isSingleFeature(data.value));
const currentEpisode = computed(() => episodes.value[episodeIndex.value]);
const switcher = computed(() => data.value && ({
  title: data.value.title, movie: movie.value, episode: movie.value ? undefined : currentEpisode.value?.title,
  episodeCount: episodes.value.length
}));
const currentEpisodeTitle = computed(() => movie.value ? (currentEpisode.value?.title.replace(/^第\s*1\s*集$/u, "正片") || "正片") : currentEpisode.value?.title || "播放");
const previousEpisode = computed(() => !movie.value && episodeIndex.value > 0 ? episodes.value[episodeIndex.value - 1] : undefined);
const nextEpisode = computed(() => !movie.value && episodeIndex.value >= 0 ? episodes.value[episodeIndex.value + 1] : undefined);
// Browsing a line with no equivalent episode must not change the playing media.
const browsingLine = ref('');
const playlist = computed(() => lines.value.find(line => line.key === browsingLine.value) || currentLine.value);
const choices = computed(() => playlist.value?.episodes || []);
const rangeStart = ref(0);
const ranges = computed(() => Array.from({ length: Math.ceil(choices.value.length / 50) }, (_, index) => ({ label: `${index * 50 + 1}–${Math.min((index + 1) * 50, choices.value.length)} 集`, value: index * 50 })));
function showCurrentRange() { rangeStart.value = browsingLine.value ? 0 : Math.max(0, Math.floor(episodeIndex.value / 50)) * 50; }
watch([sourceKey, externalId, episodeKey], () => {
  browsingLine.value = '';
  compareOpen.value = false;
  measurements.value = {};
});
watch(episodesOpen, open => { if (!open) browsingLine.value = ''; });
watch([playlist, episodeIndex], showCurrentRange, { immediate: true });
async function toggleEpisodes() {
  episodesOpen.value = !episodesOpen.value;
  if (!episodesOpen.value) return;
  showCurrentRange();
  await nextTick();
  const current = document.getElementById(episodesId)?.querySelector('[aria-current="page"]');
  if (current && current.getBoundingClientRect().bottom > window.innerHeight) current.scrollIntoView({ block: 'nearest' });
}
function selectEpisode(key: string) {
  episodesOpen.value = false;
  if (key === episodeKey.value) player.value?.play();
  if ((playerRegion.value?.getBoundingClientRect().top ?? 0) < 0) {
    playerRegion.value?.scrollIntoView({ block: 'start' });
  }
}
const lineOptions = computed(() => lines.value.map((line) => ({ label: line.name, value: line.key })));
function equivalentEpisode(line: ReturnType<typeof titleLines>[number]) {
  if (!currentEpisode.value) return;
  if (movie.value && episodes.value.length === 1 && line.episodes.length === 1) return line.episodes[0];
  return matchingEpisode(line.episodes, currentEpisode.value.title);
}
const selectedLine = computed({
  get: () => playlist.value?.key || "0",
  set: (key: string) => {
    const target = lines.value.find(line => line.key === key);
    if (!target) return;
    if (target === currentLine.value) { browsingLine.value = ''; return; }
    const episode = equivalentEpisode(target);
    if (episode) {
      void navigateTo(playbackLink(episode.key), { replace: true });
    } else {
      if (!document.fullscreenElement) {
        player.value?.closeSettings();
        episodesOpen.value = true;
      }
      browsingLine.value = key;
    }
  },
});
const alternateEpisode = computed(() => lines.value
  .filter(line => line !== currentLine.value)
  .map(equivalentEpisode).find(Boolean));
const theatre = ref(false);
// Only the viewport and the viewer’s wide-mode choice change the player width.
const hasSidePanel = computed(() => !narrowPlayer.value && !theatre.value);
watch(narrowPlayer, () => {
  theatre.value = false;
  episodesOpen.value = false;
});
function toggleTheatre() {
  episodesOpen.value = false;
  theatre.value = !theatre.value;
}
function openSources() {
  if (document.fullscreenElement && player.value) return player.value.openSources();
  player.value?.turnLightsOn();
  compareOpen.value = true;
}
const hasPlaylist = computed(() => episodes.value.length > 1 || !!browsingLine.value);
const showEpisodes = computed(() => hasPlaylist.value || (narrowPlayer.value && lines.value.length > 1));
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
usePublicSeo(data);

const episodeButton = computed(() => ({
  'aria-label': '选集',
  'aria-expanded': episodesOpen.value,
  'aria-controls': episodesOpen.value ? episodesId : undefined,
  onClick: toggleEpisodes
}));
const watchAction = computed(() => narrowPlayer.value
  ? 'inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-md text-sm font-medium text-toned hover:text-highlighted'
  : 'inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-toned hover:bg-white/6 hover:text-highlighted');
const iconSize = 'size-[18px] shrink-0';
const toolAction = 'inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-white/8 hover:text-highlighted aria-pressed:text-primary';
</script>

<template>
  <div class="pb-9 text-highlighted md:pb-10">
    <div v-if="pending" class="aspect-video max-h-[72dvh] w-full animate-pulse bg-muted" role="status" aria-label="正在载入影片" />
    <UAlert v-else-if="error" :class="contentWidth" color="error" variant="soft" title="影片暂时无法打开" :description="ytvFailureMessage(error, '请重试或返回搜索选择其他来源。')">
      <template #actions><UButton label="重试" @click="refresh()" /></template>
    </UAlert>
    <template v-else-if="data">

      <div :class="[narrowPlayer || theatre ? 'w-full' : [pageWidth, 'mt-3'], narrowPlayer && !lightsOff && 'sticky top-0 z-30 landscape:pointer-coarse:static']">
        <div class="relative flex items-stretch justify-center">
          <section ref="playerRegion" class="ytv-media relative aspect-video min-w-0 overflow-hidden bg-black"
            :style="{ '--frame-ratio': portraitRatio }"
            :class="[portraitRatio && 'portrait:aspect-(--frame-ratio) portrait:max-h-[44dvh]', lightsOff && 'z-51', !narrowPlayer && !theatre && 'rounded-2xl', narrowPlayer ? 'w-full landscape:pointer-coarse:aspect-auto landscape:pointer-coarse:h-[calc(100dvh-8.75rem-env(safe-area-inset-bottom))] landscape:pointer-coarse:min-h-[180px]' :
              theatre ? 'max-h-[86dvh] w-full' : 'max-h-[max(300px,calc(100dvh-var(--ytv-header)-9rem))] flex-1']"
            aria-label="播放器区域">
            <YtvPlayer v-if="currentEpisode" ref="player" :notice-in-view="noticeInView" :dock="hasSidePanel ? '#ytv-watch-dock' : undefined"
                @docked="settingsInDock = $event" @capture="capturing = $event" :source-key="sourceKey" :external-id="externalId" :episode-key="episodeKey" :next-episode-key="nextEpisode?.key" :title="data.title.name" :episode-label="currentEpisodeTitle" :poster="data.title.imageUrl"
                :playlist-title="data.title" :episodes="choices" :line-options="lineOptions" :line-key="currentLine?.key" :playlist-line-key="selectedLine" :movie="movie" :playback-link="playbackLink"
                @line="selectedLine = $event" @close-playlist="browsingLine = ''" @lights="lightsOff = $event" @ended="nextEpisode && navigateTo(playbackLink(nextEpisode.key), { replace: true })" @started="recordPlaybackStart" @progress="syncProgress">
                <template #sources>
                  <SourceSwitcher v-if="switcher" v-bind="switcher" v-model:measurements="measurements" compact />
                </template>
                <template #slow>
                  <button type="button" class="min-h-9 px-1 font-semibold text-primary" @click="openSources">测速换源</button>
                </template>
                <template #recovery>
                  <UButton v-if="alternateEpisode" :to="playbackLink(alternateEpisode.key)" label="换条线路" icon="i-tabler-switch-horizontal" color="neutral" variant="outline" />
                  <UButton label="换个来源" icon="i-tabler-switch-horizontal" color="neutral" variant="outline" @click="openSources" />
                </template>
              </YtvPlayer>
            <div v-else class="flex h-full flex-col items-center justify-center gap-3 p-4 text-sm text-white/75">
              <p>找不到这一集</p>
              <UButton v-if="episodes.length === 1 && episodes[0]" :to="playbackLink(episodes[0].key)"
                :label="movie ? '播放正片' : '播放' + episodes[0].title" icon="i-tabler-player-play-filled" />
              <UButton v-else-if="episodes.length && !hasSidePanel" label="重新选集" icon="i-tabler-list" @click="toggleEpisodes" />
              <UButton v-else :to="titleLink" label="返回影片详情" />
            </div>
          </section>
          <aside v-show="hasSidePanel" class="relative ml-5 w-[clamp(308px,25vw,384px)] shrink-0 overflow-hidden rounded-2xl bg-muted"
            :class="{ 'z-51': settingsInDock && lightsOff }" aria-label="播放面板">
            <div id="ytv-watch-dock" />
            <div v-show="!settingsInDock" class="absolute inset-0 flex flex-col p-4 xl:p-5">
              <div class="min-h-0 shrink-0 overflow-y-auto overscroll-contain [scrollbar-width:thin]"
                :class="hasPlaylist ? 'max-h-[42%] border-b border-(--ytv-line) pb-3' : 'flex flex-1 flex-col'">
                <div id="ytv-watch-title" />
                <div id="ytv-watch-film" v-show="!hasPlaylist" class="flex flex-1 flex-col" />
              </div>
              <Playlist v-if="hasSidePanel && hasPlaylist" :id="episodesId" desktop sidebar v-model:line="selectedLine" v-model:range="rangeStart" :title="data.title"
                class="mt-3 min-h-0 flex-1" :progress="player?.episodeProgress" :movie="movie" :episodes="choices" :line-options="lineOptions"
                :ranges="ranges" :episode-key="episodeKey" :playback-link="playbackLink" @select="selectEpisode" />
            </div>
          </aside>
        </div>

      </div>

      <div :class="pageWidth" class="min-w-0">
        <div id="ytv-watch-editor" />
        <header v-show="!capturing || !narrowPlayer" :inert="capturing" data-watch-actions class="min-w-0" :class="hasSidePanel ? 'pt-3' : 'pt-5'">
          <Teleport defer to="#ytv-watch-title" :disabled="!hasSidePanel">
            <PlaybackTitle :title="data.title" :to="titleLink" :compact="narrowPlayer || hasSidePanel" :sidebar="hasSidePanel"
              :episode="currentEpisode && (!movie || currentEpisodeTitle !== '正片') ? currentEpisodeTitle : undefined">
              <template v-if="narrowPlayer && !movie && !episodesOpen && lines.length > 1" #source>
                <USelect v-model="selectedLine" :items="lineOptions" aria-label="播放线路" size="sm" variant="ghost" color="neutral" class="max-w-[45%] min-w-0 px-1" />
              </template>
              <div v-if="previousEpisode || nextEpisode || (showEpisodes && theatre)" class="flex shrink-0 items-center gap-2">
                <button v-if="showEpisodes && theatre" type="button" v-bind="episodeButton"
                  class="mr-2 inline-flex h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium text-default hover:bg-white/8 aria-expanded:bg-white/10 aria-expanded:text-primary">
                  <UIcon name="i-tabler-layout-grid" class="size-5" />
                  {{ movie ? '版本' : '选集' }}<span class="text-sm text-muted tabular-nums">{{ episodes.length }}{{ movie ? ' 个' : ' 集' }}</span>
                </button>
                <NuxtLink v-if="previousEpisode && (!narrowPlayer || !nextEpisode)" :to="playbackLink(previousEpisode.key)" aria-label="上一集" :title="'上一集 · ' + previousEpisode.title"
                  class="inline-flex items-center justify-center gap-2 rounded-full bg-white/8 text-sm font-semibold text-toned hover:bg-white/15 hover:text-highlighted" :class="[hasSidePanel ? 'min-h-9 min-w-9' : 'h-11 min-w-11', !nextEpisode && 'px-4']">
                  <UIcon name="i-tabler-player-skip-forward-filled" class="size-4 rotate-180" /><span v-if="!nextEpisode">上一集</span>
                </NuxtLink>
                <NuxtLink v-if="nextEpisode" :to="playbackLink(nextEpisode.key)" :title="'下一集 · ' + nextEpisode.title"
                  class="inline-flex items-center justify-center gap-1.5 rounded-full bg-(--ytv-accent) font-semibold text-(--ytv-on-accent) transition-colors hover:bg-(--ytv-accent-hover)"
                  :class="hasSidePanel ? 'min-h-9 px-3 text-[13px]' : 'min-h-11 px-4 text-[15px] max-[380px]:px-3 md:px-6'">
                  下一集<UIcon name="i-tabler-player-skip-forward-filled" class="size-4" />
                </NuxtLink>
              </div>
            </PlaybackTitle>
          </Teleport>

          <div class="flex min-w-0" :class="narrowPlayer ? 'mt-3 flex-col' : 'flex-wrap items-center justify-between gap-x-5 gap-y-1'">
            <div role="group" aria-label="播放操作" class="flex min-w-0 items-center" :class="narrowPlayer ? 'justify-between gap-2' : '-ml-2 gap-1 xl:gap-3'">
              <button type="button" aria-haspopup="dialog" aria-label="换源" :title="'换源 · ' + data.title.sourceName" :class="watchAction" @click="openSources">
                <UIcon name="i-tabler-switch-horizontal" :class="iconSize" />
                <span v-if="narrowPlayer">换源</span>
                <span v-else class="max-w-32 truncate xl:max-w-52">{{ data.title.sourceName }}</span>
                <UIcon v-if="!narrowPlayer" name="i-tabler-chevron-down" class="size-3.5 text-muted" />
              </button>
              <SourceReviewControl ref="sourceReview" :key="JSON.stringify([sourceKey, user?.userKey || user?.sub])" :compact="narrowPlayer" :source-key="sourceKey" :source-name="data.title.sourceName" :reviews="currentSource?.reviews" />
              <USelect v-if="!narrowPlayer && lines.length > 1" v-model="selectedLine" :items="lineOptions" aria-label="播放线路" size="sm" variant="subtle" color="neutral" class="w-26" />
              <WatchlistButton :item="data.title" />
              <button v-if="narrowPlayer" type="button" aria-label="播放帮助" :class="watchAction" @click="helpOpen = true">
                <UIcon name="i-tabler-help-circle" :class="iconSize" />帮助
              </button>
            </div>

            <section v-if="narrowPlayer && showEpisodes" class="mt-3 border-t border-(--ytv-line) pt-2 pb-3">
              <button type="button" v-bind="episodeButton" class="flex min-h-11 w-full items-center gap-2 text-left">
                <span class="text-base font-semibold">{{ !hasPlaylist ? '播放线路' : movie ? '版本' : '选集' }}</span>
                <span v-if="hasPlaylist && !episodesOpen" class="text-xs text-muted">共 {{ choices.length }} {{ movie ? '个' : '集' }}</span>
                <span class="ml-auto text-[13px] text-toned">{{ episodesOpen ? '收起' : hasPlaylist ? '全部' : currentLine?.name }}</span>
                <UIcon name="i-tabler-chevron-right" class="size-4 text-muted" :class="episodesOpen && '-rotate-90'" />
              </button>
              <EpisodeRail v-if="!episodesOpen && hasPlaylist" mode="strip" :episodes="choices" :movie="movie" :episode-key="episodeKey"
                :progress="player?.episodeProgress" :playback-link="playbackLink" @select="selectEpisode" />
              <div id="ytv-mobile-episodes" />
            </section>
            <div class="flex min-w-0 items-center gap-1 text-[13px] text-muted" :class="narrowPlayer ? 'border-t border-(--ytv-line) pt-2' : 'shrink-0'">
              <aside ref="adBar" aria-label="视频广告" class="flex min-h-10 min-w-0 flex-1 flex-wrap items-center gap-x-3">
                <div v-if="player?.inlineSkipSeconds" role="status" class="flex items-center gap-1.5 font-medium text-highlighted">
                  <UIcon name="i-tabler-player-skip-forward" class="size-4 text-primary" />
                  已跳过 {{ player.inlineSkipSeconds }} 秒
                  <button class="flex min-h-10 items-center gap-1 rounded-lg px-1 text-primary hover:bg-(--ytv-selected)" @click="player?.undoSkip()">
                    <UIcon name="i-tabler-arrow-back-up" class="size-4" />撤销
                  </button>
                </div>
                <span v-else class="inline-flex items-center gap-1.5">
                  <UIcon name="i-tabler-shield-exclamation" class="size-4 shrink-0" />
                  <span>请勿轻信<span class="max-[380px]:hidden">视频内</span>广告</span>
                </span>
                <button v-if="currentEpisode" type="button" aria-label="打开广告处理" title="广告遮挡与跳过" class="ml-auto inline-flex min-h-10 shrink-0 items-center gap-0.5 rounded-md text-toned hover:text-primary" @click="player?.openAds()">
                  广告处理<UIcon name="i-tabler-chevron-right" class="size-3.5" />
                </button>
              </aside>
              <span v-if="!narrowPlayer" aria-hidden="true" class="mx-1 h-4 border-l border-(--ytv-line) lg:mx-3" />
              <button v-if="!narrowPlayer" class="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-toned hover:bg-white/5 hover:text-white" :aria-pressed="theatre" :aria-label="theatre ? '退出宽屏' : '宽屏'" :title="theatre ? '退出宽屏' : '宽屏'" @click="toggleTheatre">
                <UIcon :name="theatre ? 'i-tabler-layout-sidebar-right-expand' : 'i-tabler-device-desktop'" class="size-5" />{{ theatre ? '退出宽屏' : '宽屏' }}
              </button>
              <button v-if="!narrowPlayer" type="button" aria-label="播放帮助" :class="toolAction" title="播放帮助" @click="helpOpen = true">
                <UIcon name="i-tabler-help-circle" class="size-5" />
              </button>
            </div>
          </div>
        </header>

        <Teleport v-if="!hasSidePanel && showEpisodes" defer to="#ytv-mobile-episodes" :disabled="!narrowPlayer">
          <div v-show="episodesOpen && !capturing" :id="episodesId" class="pb-5" @keydown.esc="episodesOpen = false">
            <Playlist v-if="episodesOpen" :desktop="!narrowPlayer" v-model:line="selectedLine" v-model:range="rangeStart"
              :title="data.title" :progress="player?.episodeProgress" :movie="movie" :episodes="choices"
              :line-options="lineOptions" :ranges="ranges" :episode-key="episodeKey" :playback-link="playbackLink" @select="selectEpisode" />
          </div>
        </Teleport>

        <NuxtLink v-if="returnTo && !mobile && !capturing" :to="returnTo" class="mt-4 -ml-2" :class="subtleAction">
          <UIcon name="i-tabler-arrow-back-up" class="size-4" />返回搜索结果
        </NuxtLink>
        <WatchDetails v-show="!capturing" :title="data.title" :to="titleLink" :docked="hasSidePanel && !hasPlaylist" :reviews="currentSource?.reviews" :resolution="player?.resolution"
          :episode-key="currentEpisode?.key || ''" :discussion-label="movie ? '影评' : currentEpisodeTitle + '讨论'"
          :speed="player?.streamSpeed" :reviewed="sourceReview?.hasReview" @review="sourceReview?.openAt($event)" @switch-source="openSources" />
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
          <SourceSwitcher v-if="compareOpen && switcher" v-bind="switcher" v-model:measurements="measurements" />
        </template>
      </component>
      <USlideover v-model:open="helpOpen" title="播放帮助" :side="mobile ? 'bottom' : 'right'"
        :ui="{ content: ['ytv-public bg-default text-default', mobile ? 'max-h-[88dvh] rounded-t-2xl' : 'w-full max-w-[480px]'].join(' ') }">
        <template #body>
          <UButton v-if="player" class="mb-5" block icon="i-tabler-messages" variant="soft" trailing-icon="i-tabler-chevron-right"
            @click="helpOpen = false; player?.feedback()">反馈播放问题</UButton>
          <PlaybackHelp />
        </template>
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
