<script setup lang="ts">
import { sourceVotes, type SourceOrder } from '~/utils/source-reviews';
import type { SourceReviewSummary } from '~/types/ytv';

const props = defineProps<{ recommended?: boolean; reviews?: SourceReviewSummary; order?: SourceOrder }>();
const groups = computed(() => props.reviews ? sourceVotes(props.reviews, props.order ?? 'default') : []);
</script>

<template>
  <span v-if="recommended || groups.length" class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs font-normal text-muted tabular-nums">
    <span v-if="recommended" class="inline-flex items-center gap-1 text-(--ytv-star)"><UIcon name="i-tabler-star-filled" class="size-3" />推荐</span>
    <span v-for="group in groups" :key="group.title" :title="group.title" class="inline-flex flex-wrap items-center gap-x-2">
      <span v-for="vote in group.leaders" :key="vote.key" :aria-label="vote.label + '，' + vote.count + ' 人'" class="inline-flex shrink-0 items-baseline gap-1">
        <span :class="order === vote.key && 'text-primary'">{{ vote.label }}</span>
        <span class="text-toned">{{ vote.count }}<span v-if="group.total > vote.count" class="text-muted">/{{ group.total }}</span> 票</span>
      </span>
    </span>
  </span>
</template>
