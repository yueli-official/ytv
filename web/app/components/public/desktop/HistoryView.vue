<script setup lang="ts">
import { primaryButton, progressTrack } from '~/styles/public';
import type { useHistoryView } from '~/composables/useHistoryView';
const props=defineProps<{view:ReturnType<typeof useHistoryView>}>();
const { browserProgress, mergeViewerProgress, watchPath, api, loggedIn, login, localItems, failedPosters, remote, error, refresh, rawItems, items, locators, metaFor, dateFormatter, percent, startLogin, posterKey, posterFor, sourceName, failPoster, filter, today, elapsed, groups }=toRefs(props.view);
</script>
<template>
  <div class="mx-auto w-[calc(100%-32px)] sm:w-[min(92%,1600px)] min-h-[70dvh] space-y-6 pb-10">
    <div class="flex flex-wrap items-center justify-between gap-6 pt-6 pb-2 sm:pt-8">
      <h1 class="text-[28px] font-semibold">播放历史</h1>
      <div class="flex flex-wrap items-center gap-3 max-sm:w-full min-[68.8125rem]:gap-6">
        <UInput v-if="items.length" v-model="filter" icon="i-tabler-search" placeholder="搜索最近看过的片名" aria-label="按片名查找播放记录" class="w-64" :ui="{ base: 'min-h-11 rounded-2xl bg-white/5 text-base ring-white/20' }" />
        <div v-if="!loggedIn" class="flex items-center gap-2 text-[12px] max-md:flex-wrap max-md:rounded-[10px] max-md:border max-md:border-(--ytv-line) max-md:px-3 max-md:py-2.5 md:text-[13px] md:text-muted"><UIcon name="i-tabler-info-circle" class="size-4" /><span>记录保存在当前浏览器</span><UButton label="登录并同步" color="primary" variant="link" size="sm" @click="startLogin" /></div>
      </div>
    </div>
    <UAlert v-if="error" color="error" variant="subtle" title="暂时无法读取账号里的播放记录" description="这台设备上的观看进度仍会保留。"><template #actions><UButton label="重试" color="error" variant="soft" @click="() => refresh()" /></template></UAlert>
    <div v-if="groups.length" data-history-records class="space-y-8">
      <section v-for="group in groups" :key="group.label" :aria-label="group.label" class="space-y-4">
        <h2 class="mb-3 text-[20px] font-semibold sm:text-[24px] md:text-[20px]">{{ group.label }}</h2>
        <ul class="space-y-3">
          <li v-for="item in group.records" :key="posterKey(item)" class="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3.5 rounded-[10px] border border-(--ytv-line) bg-(--ytv-panel) p-3 sm:flex sm:gap-5.5 sm:py-1 sm:pr-5.5 sm:pl-4 md:px-4.5 md:py-3">
            <NuxtLink :to="watchPath(item.sourceKey, item.externalId, item.episodeKey)" :aria-label="`观看 ${item.titleName || item.externalId}`" class="aspect-3/4 w-[72px] shrink-0 overflow-hidden rounded-[5px] bg-[#23313e] sm:w-[110px] md:aspect-2/3 md:w-[76px] grid place-items-center">
              <img v-if="posterFor(item)" :src="posterFor(item)" :alt="`${item.titleName || item.externalId} 海报`" loading="lazy" decoding="async" referrerpolicy="no-referrer" class="size-full object-cover" @error="failPoster(item)">
              <UIcon v-else name="i-tabler-photo" class="size-7 text-white/30" />
            </NuxtLink>
            <div class="min-w-0 flex-1 space-y-2">
              <h3 class="wrap-anywhere text-[16px] font-semibold sm:text-[20px] md:text-[17px]">{{ item.titleName || item.externalId }}</h3>
              <p class="mt-2 flex flex-wrap gap-1.5 text-[13px] text-[#e0e7ed] sm:mt-3 sm:gap-3.5 sm:text-[17px] md:mt-1.5 md:gap-2.5 md:text-[14px]"><UIcon name="i-tabler-player-play" class="size-5" /><span>{{ sourceName(item) }}</span><span class="text-white/35">|</span><span>{{ item.episodeTitle || '上次观看' }}</span><span class="text-white/35">|</span><span>{{ item.completed ? '已看完' : item.duration > 0 ? `${elapsed(item.position)} / ${elapsed(item.duration)}` : `看到 ${elapsed(item.position)}` }}</span></p>
              <div v-if="item.duration > 0" class="mt-3.5 flex max-w-[850px] items-center gap-4.5 md:mt-2.5 md:max-w-[640px]"><span :class="progressTrack" :aria-label="`已观看 ${percent(item.position, item.duration)}%`"><span :style="{ width: `${percent(item.position, item.duration)}%` }" /></span><span class="text-sm tabular-nums">{{ percent(item.position, item.duration) }}%</span></div>
              <time :datetime="new Date(item.updatedAt).toISOString()" class="sr-only">{{ dateFormatter.format(new Date(item.updatedAt)) }}</time>
            </div>
            <UButton :to="watchPath(item.sourceKey, item.externalId, item.episodeKey)" :label="item.completed ? '再次观看' : '继续观看'" icon="i-tabler-player-play-filled" color="neutral" variant="ghost" class="min-w-0 shrink-0 max-sm:col-start-2 max-sm:justify-self-start min-[68.8125rem]:ml-6" :class="primaryButton" />
          </li>
        </ul>
      </section>
    </div>
    <UEmpty v-else-if="items.length" icon="i-tabler-search-off" title="没有匹配的记录" description="试试片名中的几个字，或清除筛选查看最近的记录。"><template #actions><UButton label="清除筛选" color="neutral" variant="outline" @click="() => { filter = ''; }" /></template></UEmpty>
    <UEmpty v-else icon="i-tabler-history-off" title="还没有播放记录" description="看过的影片会出现在这里，方便下次接着看。"><template #actions><UButton to="/" label="去找片" icon="i-tabler-search" /></template></UEmpty>
  </div>
</template>
