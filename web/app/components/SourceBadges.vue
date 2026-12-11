<script setup lang="ts">
import type { SourceReviewSummary } from "~/types/ytv";
const props = defineProps<{ recommended?: boolean; reviews?: SourceReviewSummary }>();
const badges = computed(() => [
 {label:"广告少", count:props.reviews?.adsFew || 0}, {label:"广告一般", count:props.reviews?.adsNormal || 0}, {label:"广告多", count:props.reviews?.adsMany || 0},
 {label:"高清", count:props.reviews?.hd || 0}, {label:"画质一般", count:props.reviews?.normal || 0}, {label:"画质模糊", count:props.reviews?.blurry || 0}
].filter(item => item.count > 0));
</script>

<template>
  <span v-if="recommended || badges.length" class="mt-[5px] flex flex-wrap gap-1">
    <span v-if="recommended" class="inline-flex items-center gap-[3px] rounded border px-1.5 py-0.5 text-[11px] leading-[1.4] font-normal border-current text-primary"><UIcon name="i-tabler-star-filled" class="size-3" />推荐</span>
    <span v-for="badge in badges" :key="badge.label" class="inline-flex items-center gap-[3px] rounded border px-1.5 py-0.5 text-[11px] leading-[1.4] font-normal border-(--ytv-line) text-muted" :title="`${badge.count} 位用户评价：${badge.label}`" :aria-label="`${badge.label}，${badge.count} 人`">{{ badge.label }} <span>{{ badge.count }}</span></span>
  </span>
</template>
