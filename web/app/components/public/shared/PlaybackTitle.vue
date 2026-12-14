<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import type { TitleResponse } from '~/types/ytv';

const props = defineProps<{
  title: TitleResponse['title'];
  to: RouteLocationRaw;
  episode?: string;
  compact: boolean;
  sidebar?: boolean;
}>();
const metadata = computed(() => {
  const { year, category, area, language, remarks } = props.title;
  return [year, category, area, language, remarks].filter(Boolean).join(' · ');
});
</script>

<template>
  <div class="min-w-0">
    <div class="flex min-w-0 items-center justify-between gap-3" :class="!sidebar && 'md:gap-6'">
      <div class="min-w-0 flex-1">
        <div class="flex min-w-0 items-center gap-5">
          <h1 :aria-label="title.name" class="min-w-0 leading-tight font-bold tracking-tight text-highlighted" :class="compact ? 'text-[22px]' : 'text-[28px] xl:text-[32px]'">
            <NuxtLink :to="to" aria-label="影片详情" :title="title.name" class="group inline-flex max-w-full items-center gap-1.5 align-top hover:text-primary">
              <span class="line-clamp-2 wrap-anywhere">{{ title.name }}</span>
              <UIcon v-if="compact" name="i-tabler-chevron-right" class="size-4 shrink-0 text-muted group-hover:text-primary" />
            </NuxtLink>
          </h1>
          <span v-if="episode && !compact" :title="episode" class="max-w-[min(40%,18em)] shrink-0 truncate border-l border-white/20 pl-5 text-lg leading-5 font-medium text-toned tabular-nums">{{ episode }}</span>
        </div>
        <div v-if="compact || metadata" class="flex min-w-0 items-center text-muted" :class="compact ? 'mt-1 gap-x-2 text-[13px]' : 'mt-1.5 gap-x-4 text-sm'">
          <span v-if="compact && episode" :title="episode" class="min-w-0 shrink truncate font-medium text-toned tabular-nums">{{ episode }}</span>
          <span v-if="compact && episode && (!sidebar || title.year)" aria-hidden="true" class="size-[3px] shrink-0 rounded-full bg-current/70" />
          <slot v-if="compact && !sidebar" name="source">
            <span :title="title.sourceName" class="min-w-0 truncate" :class="episode && 'max-w-[46%]'">{{ title.sourceName }}</span>
          </slot>
          <span v-else-if="metadata && (!sidebar || !episode)" :title="metadata" class="min-w-0 truncate">{{ metadata }}</span>
          <span v-if="sidebar && episode && title.year" class="truncate">{{ title.year }}</span>
        </div>
      </div>
      <slot />
    </div>
  </div>
</template>
