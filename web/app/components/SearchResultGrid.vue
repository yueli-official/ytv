<script setup lang="ts">
import { resultCard, resultPoster } from '~/styles/public';
import type { SearchGroup } from "~/types/ytv";

const api = useYtvApi();
const { data: sourceMetadata } = useAsyncData("ytv-public-sources", () => api.publicSources());
const sourceDetails = computed(() => new Map(sourceMetadata.value?.sources.map(source => [source.key, source]) || []));

const props = defineProps<{ groups: SearchGroup[]; search?: { q: string; page: number; all: boolean }; compact?: boolean }>();
function titleLink(source: string, id: string) {
  return { path: `/title/${encodeURIComponent(source)}/${encodeURIComponent(id)}`, state: props.search ? searchHistory(props.search) : {} };
}

function sourceCount(group: SearchGroup) { return new Set(group.candidates.map(item => item.sourceKey)).size; }
function candidateLabel(group: SearchGroup, index: number) {
 const item = group.candidates[index]!;
 const siblings = group.candidates.filter(candidate => candidate.sourceKey === item.sourceKey);
 return siblings.length > 1 ? `${item.sourceName} · ${item.name}${siblings.filter(candidate => candidate.name === item.name).length > 1 ? ` · ${siblings.indexOf(item) + 1}` : ""}` : item.sourceName;
}
const failedPosters = ref(new Set<string>());
function posterFor(group: SearchGroup) {
  return group.candidates.find(item => item.imageUrl && !failedPosters.value.has(item.imageUrl))?.imageUrl;
}
function failPoster(url: string) { failedPosters.value = new Set([...failedPosters.value, url]); }
function summaryFor(group: SearchGroup) {
  return group.candidates.map(item => item.summary?.trim()).find(value => value && value !== group.title && !['内详', '暂无', '暂无简介'].includes(value));
}
</script>

<template>
  <div class="grid gap-5">
    <article v-for="group in groups" :key="group.key" data-result-card :class="compact ? 'grid grid-cols-[76px_minmax(0,1fr)] grid-rows-[auto_1fr] items-start gap-x-3.5 gap-y-1.5 border-b border-(--ytv-line) pb-4' : resultCard">
      <NuxtLink v-if="group.candidates[0]" :to="titleLink(group.candidates[0].sourceKey, group.candidates[0].externalId)" :aria-label="`查看 ${group.title}`" :class="compact ? 'relative row-span-2 block aspect-2/3 w-[76px] self-start overflow-hidden rounded-[7px] bg-[#132631]' : resultPoster">
        <UIcon name="i-tabler-photo-off" class="absolute left-1/2 top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 text-white/25" />
        <img v-if="posterFor(group)" :key="posterFor(group)" :src="posterFor(group)" :alt="`${group.title} 海报`" class="absolute inset-0 size-full object-contain" loading="lazy" referrerpolicy="no-referrer" @error="failPoster(posterFor(group)!)">
      </NuxtLink>
      <div v-if="group.candidates[0]" class="min-w-0 space-y-3">
        <NuxtLink :to="titleLink(group.candidates[0].sourceKey, group.candidates[0].externalId)" class="text-white no-underline"><h2 class="font-semibold wrap-break-word" :class="compact ? 'text-[15px] leading-normal' : 'text-sm leading-7 sm:text-lg'">{{ group.title }}</h2></NuxtLink>
        <p class="text-sm leading-6 text-white/70">{{ [group.year, group.category, `${sourceCount(group)} 个来源`].filter(Boolean).join(' · ') }}</p>
        <p v-if="summaryFor(group)" class="hidden max-w-3xl text-sm leading-6 text-white/60 sm:line-clamp-2">{{ summaryFor(group) }}</p>
      </div>
      <details v-if="group.candidates.length" :open="!compact && group.candidates.length <= 3" :class="compact ? 'col-start-2 open:col-span-full open:col-start-1' : 'col-span-full sm:col-start-2 sm:col-end-auto'">
        <summary class="cursor-pointer text-primary" :class="compact ? 'my-1.5 text-xs' : group.candidates.length > 3 ? 'mb-3 text-sm' : 'hidden'">选择来源 · {{ sourceCount(group) }} 个</summary>
        <div class="grid gap-2 xl:grid-cols-3" aria-label="影片来源">
          <div v-for="(candidate, candidateIndex) in group.candidates" :key="`${candidate.sourceKey}:${candidate.externalId}`" class="min-w-0"><NuxtLink :aria-label="candidateLabel(group, candidateIndex)" :to="titleLink(candidate.sourceKey, candidate.externalId)" class="flex min-h-14 items-center gap-3 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-inherit no-underline hover:border-primary/40 hover:bg-white/5">
            <UIcon name="i-tabler-file-description" class="size-5 shrink-0 text-white/80" />
            <span class="min-w-0 flex-1"><strong class="block break-words text-sm font-semibold sm:text-base">{{ candidateLabel(group, candidateIndex) }}</strong><span class="mt-1 block break-words text-xs sm:text-sm text-white/75">{{ candidate.remarks || (candidate.episodeCount === 1 ? '正片' : candidate.episodeCount > 1 ? `${candidate.episodeCount} 集` : '查看播放选项') }}</span><SourceBadges :recommended="sourceDetails.get(candidate.sourceKey)?.recommended" :reviews="sourceDetails.get(candidate.sourceKey)?.reviews" /></span>
            <UIcon name="i-tabler-chevron-right" class="size-4 shrink-0 text-white/65" />
          </NuxtLink></div>
        </div>
      </details>
    </article>
  </div>
</template>
