<script setup lang="ts">
import type { SearchCandidate, SearchGroup, TitleResponse } from '~/types/ytv';
import type { SourceMeasurement } from '~/utils/source-probe';
import { sameRelease } from '~/utils/title-releases';
import { cachedPage, searchCacheKey } from '~/utils/search-cache';
import { episodeNumber, matchingEpisode, isSingleFeature, titleLines, watchPath } from '~/utils/title-lines';
import { ytvFailureMessage } from '~/utils/ytv-failure';

const props = defineProps<{ title: SearchCandidate; episode?: string; movie: boolean; episodeCount: number }>();
const api = useYtvApi();
const watchTitle = useWatchTitle();
const { search, returnTo, withSearch } = useSearchReturn();
const { sources, ready, selected, error: sourcesError } = useViewerSourcePreferences();
const metadata = computed(() => new Map(sources.value.map(item => [item.key, item])));
const group = shallowRef<SearchGroup>();
const loading = ref(false);
const failed = ref('');
const incomplete = ref(false);
const opening = ref('');
const issue = ref('');
const number = computed(() => episodeNumber(props.episode ?? ''));
const searchLink = computed(() => returnTo.value || { path: '/search', query: { q: props.title.name } });
function titleLink(source: string, id: string) {
  return withSearch('/title/' + encodeURIComponent(source) + '/' + encodeURIComponent(id));
}
function isCurrent(candidate: SearchCandidate) {
  return candidate.sourceKey === props.title.sourceKey && candidate.externalId === props.title.externalId;
}

async function compare() {
  stopProbe();
  measurements.value = {};
  group.value = undefined;
  loading.value = true;
  failed.value = '';
  const query = search.value?.q ?? props.title.name;
  const page = search.value?.page ?? 1;
  const keys = search.value?.all ? [] : selected.value;
  try {
    const result = await cachedPage(searchCacheKey(query, keys), page, () => api.search(query, page, keys));
    // The backend groups by title. Years can differ even inside a group.
    if (!result.succeeded && result.attempted) {
      failed.value = '所有来源暂时不可用';
      return;
    }
    const match = result.groups.find(row => row.candidates.some(isCurrent));
    group.value = match && {
      ...match,
      candidates: match.candidates.filter(item => !isCurrent(item) && sameRelease(props.title, item))
    };
    incomplete.value = !result.complete;
  } catch (e) {
    failed.value = ytvFailureMessage(e, '未能获取其他片源，请重试。');
  } finally {
    loading.value = false;
  }
}
const candidateId = (item: SearchCandidate) => JSON.stringify([item.sourceKey, item.externalId]);
let disposed = false;
onBeforeUnmount(() => { disposed = true; stopProbe(); });
function canSwitchDirectly(item: SearchCandidate) {
  return props.movie ? props.episodeCount === 1 && item.episodeCount === 1
    : !!number.value && item.episodeCount === props.episodeCount;
}
function targetEpisode(title: TitleResponse) {
  if (!sameRelease(props.title, title.title) || props.movie !== isSingleFeature(title)) return;
  if (props.movie) return title.episodes.length === 1 ? title.episodes[0] : undefined;
  const matches = titleLines(title).filter(line => line.episodes.length === props.episodeCount)
    .map(line => matchingEpisode(line.episodes, props.episode!)).filter(Boolean);
  if (matches.length === 1) return matches[0];
}
async function openEpisode(item: SearchCandidate) {
  if (opening.value || !canSwitchDirectly(item)) return;
  stopProbe();
  opening.value = candidateId(item);
  issue.value = '';
  try {
    const title = await api.title(item.sourceKey, item.externalId);
    if (disposed) return;
    const match = targetEpisode(title);
    if (!match) {
      issue.value = item.sourceName + ' 无法确认同一版本，请点片源名核对。';
      return;
    }
    await watchTitle.open(title, withSearch(watchPath(item.sourceKey, item.externalId, match.key)));
  } catch (e) {
    issue.value = ytvFailureMessage(e, '未能打开这一集，请重试。');
  } finally {
    opening.value = '';
  }
}

const measurements = shallowRef<Record<string, SourceMeasurement | string>>({});
const testing = ref('');
const queue = computed(() => group.value?.candidates.filter(canSwitchDirectly) ?? []);
const ranked = computed(() => {
  if (!group.value || testing.value) return group.value;
  function priority(item: SearchCandidate) {
    const sample = measurements.value[candidateId(item)];
    if (!sample || typeof sample === 'string') return Infinity;
    return sample.secondsPerSecond ?? 1;
  }
  return { ...group.value, candidates: group.value.candidates.toSorted((a, b) => priority(a) - priority(b)) };
});
function measurement(item: SearchCandidate) {
  const key = candidateId(item);
  if (key === testing.value) return '测速中…';
  const sample = measurements.value[key];
  if (!sample || typeof sample === 'string') return sample;
  const time = sample.secondsPerSecond;
  return sample.width + '×' + sample.height + ' · 首帧 ' + sample.firstFrame.toFixed(1) + ' 秒'
    + (time ? ' · 下载 ' + (1 / time).toFixed(1) + '×' : '');
}
let controller: AbortController | undefined;
function stopProbe() {
  controller?.abort();
  controller = undefined;
  testing.value = '';
}
async function measure() {
  if (testing.value) return stopProbe();
  measurements.value = {};
  issue.value = '';
  // One source at a time so tests do not compete with one another. Each
  // deadline includes catalog lookup and resolution as well as the first frame.
  for (const item of queue.value) {
    const key = candidateId(item);
    testing.value = key;
    const request = new AbortController();
    controller = request;
    const { signal } = request;
    const timer = setTimeout(() => request.abort(), 12000);
    let result: SourceMeasurement | string;
    try {
      const { probeSource } = await import('~/utils/source-probe');
      signal.throwIfAborted();
      const target = targetEpisode(await api.title(item.sourceKey, item.externalId, signal));
      if (target) {
        const manifest = await api.playback(item.sourceKey, item.externalId, target.key, signal);
        result = await probeSource(manifest, signal);
      } else result = '请核对版本';
    } catch {
      result = signal.aborted ? '测速超时' : '未能读取视频';
    } finally {
      clearTimeout(timer);
    }
    if (controller !== request) return;
    measurements.value = { ...measurements.value, [key]: result };
  }
  stopProbe();
}
watch(ready, value => { if (value) void compare(); }, { immediate: true });
</script>

<template>
  <div class="flex min-h-0 flex-col">
    <p class="mb-3 text-sm text-toned">{{ title.name }}<span v-if="title.year">（{{ title.year }}）</span> · {{ title.sourceName }}<span v-if="episode"> · {{ episode }}</span></p>
    <p v-if="failed || sourcesError" role="alert" class="flex flex-wrap items-center gap-2 py-6 text-sm text-toned">
      {{ failed || '来源列表加载失败' }}
      <button type="button" class="text-primary" @click="sourcesError ? refreshNuxtData('ytv-public-sources') : compare()">重试</button>
    </p>
    <div v-else-if="loading || (!ready && sources.length)" class="grid gap-2 py-3" role="status" aria-label="查找同一版本的片源">
      <USkeleton v-for="i in 3" :key="i" class="h-12 rounded-md bg-(--ytv-ink)/5" />
    </div>
    <template v-else>
      <div v-if="queue.length" class="mb-2 flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-2.5">
        <span class="text-xs leading-5 text-toned" role="status">
          <template v-if="testing">正在测速 {{ Object.keys(measurements).length + 1 }} / {{ queue.length }}</template>
          <template v-else-if="Object.keys(measurements).length">下载低于 1× 时可能卡顿</template>
          <template v-else>逐个加载视频首帧，会消耗流量</template>
        </span>
        <button type="button" class="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-(--ytv-ink)/8 px-3 text-sm font-semibold text-highlighted hover:bg-(--ytv-ink)/15" :disabled="!!opening" @click="measure">
          <UIcon :name="testing ? 'i-tabler-player-stop-filled' : 'i-tabler-gauge'" class="size-4" />
          {{ testing ? '停止' : Object.keys(measurements).length ? '重新测速' : '开始测速' }}
        </button>
      </div>
    <div class="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
      <p v-if="incomplete" class="mb-2 flex items-center gap-3 text-[13px] text-muted">部分来源暂时不可用
        <button type="button" class="min-h-10 text-primary" @click="compare">重试</button>
      </p>
      <template v-if="ranked?.candidates.length">
        <SourceCandidates :group="ranked" :sources="metadata" :title-link="titleLink">
          <template #measurement="{ candidate }">
            <span v-if="measurement(candidate)" class="text-xs leading-relaxed text-toned tabular-nums" :class="testing === candidateId(candidate) && 'text-primary'">{{ measurement(candidate) }}</span>
          </template>
          <template #action="{ candidate }">
            <button v-if="canSwitchDirectly(candidate)" type="button" class="ml-2 inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-(--ytv-ink)/8 px-3 text-[13px] font-semibold text-highlighted transition-colors hover:bg-(--ytv-ink)/15 disabled:opacity-60"
              :disabled="!!opening" :aria-label="candidate.sourceName + (movie ? ' 播放正片' : ' 播放第' + Number(number) + '集')" @click="openEpisode(candidate)">
              <UIcon :name="opening === candidateId(candidate) ? 'i-tabler-loader-2' : 'i-tabler-player-play-filled'" class="size-3" :class="opening === candidateId(candidate) && 'animate-spin'" />
              {{ movie ? '正片' : '第' + Number(number) + '集' }}
            </button>
            <NuxtLink v-else :to="titleLink(candidate.sourceKey, candidate.externalId)" class="ml-2 inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-3 text-[13px] font-medium text-primary hover:bg-(--ytv-ink)/6">
              {{ movie ? '选版本' : '选集' }}
            </NuxtLink>
          </template>
        </SourceCandidates>
      </template>
      <p v-else-if="!incomplete" class="py-6 text-sm text-toned">未找到能确认是同一版本的其他片源</p>
    </div>
    </template>
    <p v-if="issue" role="alert" class="mt-2 text-[13px] text-primary">{{ issue }}</p>
    <div class="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-(--ytv-line) pt-3 pb-4 text-[13px]">
      <span v-if="number && group?.candidates.length" class="text-muted">进度按片源分别保存</span>
      <NuxtLink :to="searchLink" class="ml-auto inline-flex min-h-8 items-center gap-1 font-medium text-primary">查看全部搜索结果<UIcon name="i-tabler-chevron-right" class="size-4" /></NuxtLink>
    </div>
  </div>
</template>
