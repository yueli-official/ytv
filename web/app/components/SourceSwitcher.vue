<script setup lang="ts">
import type { SearchCandidate, SearchGroup, TitleResponse } from '~/types/ytv';
import type { SourceMeasurements } from '~/utils/source-probe';
import { candidateId, useSourceProbe } from '~/composables/useSourceProbe';
import { sameRelease } from '~/utils/title-releases';
import { cachedPage, searchCacheKey } from '~/utils/search-cache';
import { episodeNumber, matchingEpisode, isSingleFeature, titleLines, watchPath } from '~/utils/title-lines';
import { ytvFailureMessage } from '~/utils/ytv-failure';

const props = defineProps<{ title: SearchCandidate; episode?: string; movie: boolean; episodeCount: number; compact?: boolean }>();
const measurements = defineModel<SourceMeasurements>('measurements', { required: true });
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
let disposed = false;
onBeforeUnmount(() => { disposed = true; });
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

const { testing, stopProbe, runProbe } = useSourceProbe();
const queue = computed(() => group.value?.candidates.filter(canSwitchDirectly) ?? []);
const tested = computed(() => queue.value.filter(item => measurements.value[candidateId(item)]).length);
function measure() {
  if (testing.value) return stopProbe();
  measurements.value = {};
  issue.value = '';
  void runProbe(queue.value, targetEpisode, (key, result) => {
    measurements.value = { ...measurements.value, [key]: result };
  });
}
watch(ready, value => { if (value) void compare(); }, { immediate: true });
</script>

<template>
  <div class="flex min-h-0 flex-col" :class="compact && 'flex-1'">
    <p v-if="!compact" class="mb-3 flex min-w-0 shrink-0 items-center gap-1.5 text-sm text-toned">
      <span class="truncate">{{ title.name }}<template v-if="title.year">（{{ title.year }}）</template></span>
      <span v-if="episode" class="shrink-0">· {{ episode }}</span>
      <span class="ml-auto max-w-[40%] truncate">{{ title.sourceName }}</span>
    </p>
    <p v-if="failed || sourcesError" role="alert" class="flex flex-wrap items-center gap-2 py-6 text-sm text-toned">
      {{ failed || '来源列表加载失败' }}
      <button type="button" class="text-primary" @click="sourcesError ? refreshNuxtData('ytv-public-sources') : compare()">重试</button>
    </p>
    <div v-else-if="loading || (!ready && sources.length)" class="grid gap-2 py-3" role="status" aria-label="查找同一版本的片源">
      <USkeleton v-for="i in 3" :key="i" class="h-12 rounded-md bg-(--ytv-ink)/5" />
    </div>
    <template v-else>
      <div v-if="queue.length" class="flex shrink-0 items-center justify-between gap-3 rounded-xl bg-muted" :class="compact ? 'px-2.5 py-1' : 'mb-2 px-3 py-2.5'">
        <span class="text-xs leading-5 text-toned" role="status">
          <template v-if="testing">正在测速 {{ tested + 1 }} / {{ queue.length }}</template>
          <template v-else-if="tested">已测速 {{ tested }} / {{ queue.length }}</template>
          <template v-else>逐个加载视频首帧，会消耗流量</template>
        </span>
        <button type="button" class="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-(--ytv-ink)/8 px-3 text-sm font-semibold text-highlighted hover:bg-(--ytv-ink)/15" :disabled="!!opening" @click="measure">
          <UIcon :name="testing ? 'i-tabler-player-stop-filled' : 'i-tabler-gauge'" class="size-4" />
          {{ testing ? '停止' : tested ? '重新测速' : '开始测速' }}
        </button>
      </div>
    <div class="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin]" :class="compact && 'flex-1'">
      <p v-if="incomplete" class="mb-2 flex items-center gap-3 text-[13px] text-muted">部分来源暂时不可用
        <button type="button" class="min-h-10 text-primary" @click="compare">重试</button>
      </p>
      <template v-if="group?.candidates.length">
        <SourceCandidates :group="group" :sources="metadata" :title-link="titleLink" :compact="compact"
          :testing="testing" :measurements="measurements">
          <template #action="{ candidate }">
            <button v-if="canSwitchDirectly(candidate)" type="button" class="ml-1 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-(--ytv-ink)/8 px-2.5 text-[13px] font-semibold text-highlighted transition-colors hover:bg-(--ytv-ink)/15 disabled:opacity-60"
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
    <div class="flex shrink-0 flex-wrap items-center justify-between gap-1 border-t border-(--ytv-line)" :class="compact ? 'pt-1 text-xs' : 'mt-2 pt-3 pb-4 text-[13px]'">
      <span v-if="number && group?.candidates.length" class="text-muted">进度按片源分别保存</span>
      <NuxtLink :to="searchLink" class="ml-auto inline-flex min-h-8 items-center gap-1 font-medium text-primary">查看全部搜索结果<UIcon name="i-tabler-chevron-right" class="size-4" /></NuxtLink>
    </div>
  </div>
</template>
