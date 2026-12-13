<script setup lang="ts">
import { primaryButton } from '~/styles/public';
import type { SearchNavigation } from '~/composables/useSearchReturn';
import { releaseGroups } from '~/utils/title-releases';
import type { SearchGroup } from "~/types/ytv";

const api = useYtvApi();
const { data: sourceMetadata } = useAsyncData("ytv-public-sources", () => api.publicSources());
const sourceDetails = computed(() => new Map(sourceMetadata.value?.sources.map(source => [source.key, source]) || []));

const props = defineProps<{ groups: SearchGroup[]; search?: SearchNavigation; compact?: boolean }>();
const selectedYear = ref(new Map<string, string>());
watch(() => props.groups, () => selectedYear.value.clear());
const results = computed(() => props.groups.map(entry => {
  const editions = releaseGroups(entry);
  const group = editions.find(item => item.year === selectedYear.value.get(entry.key)) ?? editions[0]!;
  return { group, editions };
}));
function titleLink(source: string, id: string) {
  return { path: `/title/${encodeURIComponent(source)}/${encodeURIComponent(id)}`, state: props.search ? searchHistory(props.search) : {} };
}

function sourceCount(group: SearchGroup) { return new Set(group.candidates.map(item => item.sourceKey)).size; }
const failedPosters = ref(new Set<string>());
function posterFor(group: SearchGroup) {
  return group.candidates.find(item => item.imageUrl && !failedPosters.value.has(item.imageUrl))?.imageUrl;
}
function failPoster(url: string) { failedPosters.value = new Set([...failedPosters.value, url]); }
function summaryFor(group: SearchGroup) {
  return group.candidates.map(item => item.summary?.trim()).find(value => value && value !== group.title && !['内详', '暂无', '暂无简介'].includes(value));
}
function detailMeta(group: SearchGroup, multiple: boolean) {
  const first = group.candidates[0];
  return [...new Set([multiple ? null : group.year, multiple ? null : group.category, first?.area, first?.language, group.candidates.length === 1 ? first?.remarks : ''].filter(Boolean))].join(' · ');
}
</script>

<template>
  <div class="grid min-w-0 items-start gap-6 pt-4 lg:grid-cols-2">
    <article v-for="({ group, editions }, index) in results" :key="group.key" data-result-card
      class="grid min-w-0 grid-cols-[30%_minmax(0,1fr)] items-start gap-3 rounded-[22px] bg-muted p-4 ring-1 ring-(--ytv-ink)/6 sm:gap-5 sm:p-6"
      :class="index === 0
        ? 'relative isolate col-span-full overflow-hidden sm:grid-cols-[170px_minmax(0,1fr)] md:gap-x-8 lg:grid-cols-[196px_minmax(0,1fr)] lg:p-8'
        : 'grid-cols-[76px_minmax(0,1fr)] sm:grid-cols-[110px_minmax(0,1fr)]'">
      <div v-if="index === 0 && posterFor(group)" class="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <img :src="posterFor(group)" referrerpolicy="no-referrer" alt="" class="absolute -top-1/4 -left-1/4 h-full w-full object-cover opacity-25 blur-3xl [mask-image:linear-gradient(-25deg,transparent_30%,black)]" />
      </div>
      <NuxtLink v-if="group.candidates[0]" :to="titleLink(group.candidates[0].sourceKey, group.candidates[0].externalId)"
        :aria-label="`查看 ${group.title}`" :class="index > 0 && 'row-span-2'" class="group relative grid aspect-2/3 place-items-center overflow-hidden rounded-xl bg-elevated shadow-md ring-1 ring-(--ytv-ink)/10 ring-inset">
        <img v-if="posterFor(group)" :key="posterFor(group)" :src="posterFor(group)" :alt="`${group.title} 海报`"
          class="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none"
          :loading="index === 0 ? 'eager' : 'lazy'" referrerpolicy="no-referrer" @error="failPoster(posterFor(group)!)">
        <div v-else aria-hidden="true" class="absolute inset-0 grid place-items-center overflow-hidden bg-linear-145 from-[#443e50] to-[#22232c] p-2 text-center text-white">
          <span class="line-clamp-4 text-[13px] leading-snug font-bold text-balance wrap-anywhere md:text-base">{{ group.title }}</span>
        </div>
      </NuxtLink>
      <div v-if="group.candidates[0]" class="min-w-0" :class="index === 0 && 'self-center'">
        <h2 class="leading-snug wrap-anywhere text-highlighted"
          :class="index === 0 ? 'text-[22px] font-bold tracking-tight md:text-[33px]' : 'text-base font-bold md:text-xl'">
          <NuxtLink :to="titleLink(group.candidates[0].sourceKey, group.candidates[0].externalId)" class="inline-flex items-center gap-1.5 hover:text-primary">
            {{ group.title }}<UIcon v-if="index > 0" name="i-tabler-chevron-right" class="size-4 shrink-0 text-muted" />
          </NuxtLink>
        </h2>
        <div v-if="editions.length > 1" class="mt-2.5 flex flex-wrap gap-1.5" role="group" :aria-label="group.title + ' 版本'">
          <button v-for="edition in editions" :key="edition.year" type="button" :aria-pressed="edition.year === group.year"
            class="inline-flex min-h-8 items-center rounded-lg bg-(--ytv-ink)/6 px-2.5 text-[12px] font-medium text-toned hover:text-highlighted aria-pressed:bg-inverted aria-pressed:text-inverted md:min-h-10 md:px-4 md:text-sm"
            @click="selectedYear.set(group.key, edition.year)">{{ edition.year || '年份未知' }} {{ edition.category }}</button>
        </div>
        <p v-if="detailMeta(group, editions.length > 1)" class="mt-2.5 text-xs leading-relaxed wrap-anywhere text-muted md:text-[13px]">{{ detailMeta(group, editions.length > 1) }}</p>
        <p v-if="summaryFor(group)" class="mt-2 hidden max-w-[52rem] text-sm leading-relaxed wrap-anywhere text-toned sm:line-clamp-2"
          :class="index === 0 && 'lg:mt-3 lg:line-clamp-3 lg:text-[15px] lg:leading-7'">{{ summaryFor(group) }}</p>
        <div v-if="index === 0" class="mt-2.5 flex flex-wrap items-center gap-x-1 gap-y-1 max-[365px]:[&_button]:px-1.5 md:mt-5 md:gap-x-2">
          <NuxtLink :to="titleLink(group.candidates[0].sourceKey, group.candidates[0].externalId)"
            :class="compact ? 'inline-flex min-h-10 items-center gap-1 rounded-full bg-(--ytv-accent) px-3 text-[13px] font-semibold text-(--ytv-on-accent) max-[365px]:px-2' : primaryButton">
            影片详情<UIcon name="i-tabler-chevron-right" class="size-4 max-[380px]:hidden" />
          </NuxtLink>
          <WatchlistButton :item="group.candidates[0]" />
        </div>
      </div>
      <details v-if="group.candidates.length" :open="!compact && group.candidates.length <= 3"
        :class="index === 0 ? 'col-span-full border-t border-(--ytv-line) pt-2' : 'col-start-2 self-end open:col-span-full open:col-start-1 open:row-start-3'"
        class="group/sources min-w-0">
        <summary class="flex min-h-10 w-full list-none items-center gap-2 rounded-lg py-1 text-sm font-semibold text-highlighted hover:text-primary">
          <UIcon name="i-tabler-broadcast" class="size-4 shrink-0" />
          <span>选择来源 · {{ sourceCount(group) }} 个</span>
          <span v-if="index === 0 && compact" class="truncate text-xs font-normal text-muted">{{ group.candidates[0]?.sourceName }}</span>
          <UIcon name="i-tabler-chevron-down" class="ml-auto size-4 shrink-0 group-open/sources:rotate-180" />
        </summary>
        <SourceCandidates :key="group.year" :group="group" :sources="sourceDetails" :title-link="titleLink" :wide="index === 0" />
      </details>
    </article>
  </div>
</template>
