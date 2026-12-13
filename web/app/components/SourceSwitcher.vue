<script setup lang="ts">
import type { SearchCandidate, SearchGroup } from '~/types/ytv';
import { sameRelease } from '~/utils/title-releases';
import { cachedPage, searchCacheKey } from '~/utils/search-cache';
import { episodeNumber, matchingEpisode, isSingleFeature, watchPath } from '~/utils/title-lines';
import { ytvFailureMessage } from '~/utils/ytv-failure';

const props = defineProps<{ title: SearchCandidate; episode?: string; episodeCount: number }>();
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
watch(ready, value => { if (value) void compare(); }, { immediate: true });

const candidateId = (item: SearchCandidate) => JSON.stringify([item.sourceKey, item.externalId]);
let disposed = false;
onBeforeUnmount(() => { disposed = true; });
function canSwitchDirectly(item: SearchCandidate) {
  return number.value && item.episodeCount === props.episodeCount;
}
async function openEpisode(item: SearchCandidate) {
  if (opening.value || !number.value) return;
  opening.value = candidateId(item);
  issue.value = '';
  try {
    const title = await api.title(item.sourceKey, item.externalId);
    if (disposed) return;
    const match = matchingEpisode(title.episodes, props.episode!);
    if (!sameRelease(props.title, title.title) || isSingleFeature(title) || title.episodes.length !== props.episodeCount || !match) {
      issue.value = item.sourceName + ' 无法确认同一集，请点片源名核对版本。';
      return;
    }
    await watchTitle.open(title, withSearch(watchPath(item.sourceKey, item.externalId, match.key)));
  } catch (e) {
    issue.value = ytvFailureMessage(e, '未能打开这一集，请重试。');
  } finally {
    opening.value = '';
  }
}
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
    <div v-else class="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
      <p v-if="incomplete" class="mb-2 flex items-center gap-3 text-[13px] text-muted">部分来源暂时不可用
        <button type="button" class="min-h-10 text-primary" @click="compare">重试</button>
      </p>
      <template v-if="group?.candidates.length">
        <SourceCandidates :group="group" :sources="metadata" :title-link="titleLink">
          <template v-if="number" #action="{ candidate }">
            <button v-if="canSwitchDirectly(candidate)" type="button" class="ml-2 inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-(--ytv-ink)/8 px-3 text-[13px] font-semibold text-highlighted transition-colors hover:bg-(--ytv-ink)/15 disabled:opacity-60"
              :disabled="!!opening" :aria-label="candidate.sourceName + ' 播放第' + Number(number) + '集'" @click="openEpisode(candidate)">
              <UIcon :name="opening === candidateId(candidate) ? 'i-tabler-loader-2' : 'i-tabler-player-play-filled'" class="size-3" :class="opening === candidateId(candidate) && 'animate-spin'" />
              第{{ Number(number) }}集
            </button>
            <NuxtLink v-else :to="titleLink(candidate.sourceKey, candidate.externalId)" class="ml-2 inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-3 text-[13px] font-medium text-primary hover:bg-(--ytv-ink)/6">
              选集
            </NuxtLink>
          </template>
        </SourceCandidates>
      </template>
      <p v-else-if="!incomplete" class="py-6 text-sm text-toned">未找到能确认是同一版本的其他片源</p>
    </div>
    <p v-if="issue" role="alert" class="mt-2 text-[13px] text-primary">{{ issue }}</p>
    <div class="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-(--ytv-line) pt-3 pb-4 text-[13px]">
      <span v-if="number && group?.candidates.length" class="text-muted">进度按片源分别保存</span>
      <NuxtLink :to="searchLink" class="ml-auto inline-flex min-h-8 items-center gap-1 font-medium text-primary">查看全部搜索结果<UIcon name="i-tabler-chevron-right" class="size-4" /></NuxtLink>
    </div>
  </div>
</template>
