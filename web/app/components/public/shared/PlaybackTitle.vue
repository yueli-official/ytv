<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import type { TitleResponse } from '~/types/ytv';

const props = defineProps<{
  title: TitleResponse['title'];
  to: RouteLocationRaw;
  episode?: string;
  compact: boolean;
  sidebar?: boolean;
  standalone?: boolean;
}>();
const synopsisId = useId();
const expanded = ref(false);
watch(() => props.sidebar && props.standalone, open => { expanded.value = !!open; }, { immediate: true });
const summary = computed(() => props.title.summary?.trim().replace(/\u3000{2,}/gu, '') || '');
const metadata = computed(() => {
  const { year, category, area, language, remarks } = props.title;
  return [year, category, area, language, remarks].filter(Boolean).join(' · ');
});
</script>

<template>
  <div class="min-w-0">
    <div class="flex min-w-0 items-center justify-between gap-3" :class="!sidebar && 'md:gap-6'">
      <div class="min-w-0">
        <div class="flex min-w-0 items-center gap-5">
          <h1 :aria-label="title.name" class="min-w-0 leading-tight font-bold tracking-tight text-highlighted" :class="compact ? 'text-[22px]' : 'text-[28px] xl:text-[32px]'">
            <NuxtLink :to="to" aria-label="影片详情" :title="title.name" class="group inline-flex max-w-full items-center gap-1.5 align-top hover:text-primary">
              <span class="line-clamp-2 wrap-anywhere">{{ title.name }}</span>
              <UIcon v-if="compact" name="i-tabler-chevron-right" class="size-4 shrink-0 text-muted group-hover:text-primary" />
            </NuxtLink>
          </h1>
          <span v-if="episode && !compact" :title="episode" class="max-w-[min(40%,18em)] shrink-0 truncate border-l border-white/20 pl-5 text-lg leading-5 font-medium text-toned tabular-nums">{{ episode }}</span>
        </div>
        <div v-if="compact || metadata || summary" class="flex min-w-0 items-center text-muted" :class="compact ? 'mt-1 gap-x-2 text-[13px]' : 'mt-1.5 gap-x-4 text-sm'">
          <span v-if="compact && episode" :title="episode" class="min-w-0 shrink truncate font-medium text-toned tabular-nums">{{ episode }}</span>
          <span v-if="compact && episode && !sidebar" aria-hidden="true" class="size-[3px] shrink-0 rounded-full bg-current/70" />
          <slot v-if="compact && !sidebar" name="source">
            <span :title="title.sourceName" class="min-w-0 truncate" :class="episode && 'max-w-[46%]'">{{ title.sourceName }}</span>
          </slot>
          <span v-else-if="metadata && (!sidebar || !episode)" :title="metadata" class="min-w-0 truncate">{{ metadata }}</span>
          <button v-if="summary" type="button" class="inline-flex min-h-7 shrink-0 items-center gap-1 rounded-sm font-medium text-toned hover:text-primary pointer-coarse:min-h-9"
            :aria-controls="synopsisId" :aria-expanded="expanded" :aria-label="expanded ? '收起简介' : '展开简介'" @click="expanded = !expanded">
            {{ expanded ? '收起' : '简介' }}<UIcon name="i-tabler-chevron-down" class="size-3.5" :class="expanded && 'rotate-180'" />
          </button>
        </div>
      </div>
      <slot />
    </div>
    <section v-if="summary" v-show="expanded" :id="synopsisId" aria-label="影片简介" class="mt-4 max-w-[50em]">
      <p v-if="metadata && compact && (!sidebar || episode)" class="mb-1 text-[13px] text-muted">{{ metadata }}</p>
      <p class="text-sm leading-7 whitespace-pre-line wrap-anywhere text-toned md:text-[15px]">{{ summary }}</p>
    </section>
  </div>
</template>
