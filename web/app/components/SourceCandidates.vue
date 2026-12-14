<script setup lang="ts">
import type { PublicSource, SearchGroup, SearchCandidate } from '~/types/ytv';
import type { SourceMeasurements } from '~/utils/source-probe';
import { candidateId } from '~/composables/useSourceProbe';
import { compareVotes, type SourceOrder } from '~/utils/source-reviews';
import type { RouteLocationRaw } from 'vue-router';

const props = defineProps<{
  group: SearchGroup;
  sources: Map<string, PublicSource>;
  titleLink: (source: string, id: string) => RouteLocationRaw;
  wide?: boolean;
  compact?: boolean;
  testing: string;
  measurements: SourceMeasurements;
}>();
const order = ref<SourceOrder>('default');
const rated = computed(() => props.group.candidates.some(item => props.sources.get(item.sourceKey)?.reviews?.total));
function speed(item: SearchCandidate) {
  const sample = props.measurements[candidateId(item)];
  if (!sample || typeof sample === 'string') return -1;
  return sample.speed ?? 0;
}
// Keep labels tied to the original catalog order, even after sorting duplicate titles.
const candidates = computed(() => props.group.candidates.toSorted((a, b) => {
  const votes = compareVotes(order.value, props.sources.get(a.sourceKey)?.reviews, props.sources.get(b.sourceKey)?.reviews);
  return votes || (props.testing ? 0 : speed(b) - speed(a));
}));
function candidateLabel(item: SearchCandidate) {
  const siblings = props.group.candidates.filter(candidate => candidate.sourceKey === item.sourceKey);
  if (siblings.length === 1) return item.sourceName;
  const sameTitle = siblings.filter(candidate => candidate.name === item.name);
  if (sameTitle.length === 1) return item.sourceName + ' · ' + item.name;
  const label = item.name === props.group.title ? '条目' : item.name;
  return item.sourceName + ' · ' + label + ' ' + (sameTitle.indexOf(item) + 1);
}
</script>

<template>
  <div v-if="rated && group.candidates.length > 1" class="my-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
    <SourceOrderControl v-model="order" />
  </div>
  <div class="mt-1 grid min-w-0 gap-x-5" :class="wide && 'md:grid-cols-2 lg:grid-cols-3'" aria-label="影片来源">
    <div v-for="candidate in candidates" :key="candidate.sourceKey + ':' + candidate.externalId" class="flex min-w-0 items-center gap-1 border-t border-(--ytv-line)">
      <NuxtLink
        :aria-label="candidateLabel(candidate)" :to="titleLink(candidate.sourceKey, candidate.externalId)"
        class="group/line flex min-h-11 min-w-0 flex-1 items-center gap-2 text-inherit no-underline" :class="compact ? 'py-2' : 'py-2.5'">
        <SourceMark :source="candidate.sourceKey" class="mr-0.5 rounded-[10px] [&_svg]:size-6" :class="compact ? 'size-8!' : 'size-8'" />
        <span class="grid min-w-0 flex-1" :class="compact ? 'gap-1' : 'gap-1.5'">
          <span class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <strong class="text-sm leading-snug font-semibold wrap-anywhere text-highlighted group-hover/line:text-primary">{{ candidateLabel(candidate) }}</strong>
            <span v-if="group.candidates.length > 1" class="text-xs wrap-anywhere text-toned">{{ candidate.remarks || (candidate.episodeCount === 1 ? '正片' : candidate.episodeCount > 1 ? candidate.episodeCount + ' 集' : '查看播放选项') }}</span>
          </span>
          <SourceBadges :recommended="sources.get(candidate.sourceKey)?.recommended" :reviews="sources.get(candidate.sourceKey)?.reviews" :order="order" />
          <SourceTestResult :testing="testing === candidateId(candidate)" :sample="measurements[candidateId(candidate)]" />
        </span>
        <UIcon name="i-tabler-chevron-right" class="size-4 shrink-0 text-muted group-hover/line:text-primary" />
      </NuxtLink>
      <slot name="action" :candidate="candidate" />
    </div>
  </div>
</template>
