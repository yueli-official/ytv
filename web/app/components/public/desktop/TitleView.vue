<script setup lang="ts">
import { episodeList } from "~/utils/title-lines";
import type { useTitleView } from '~/composables/useTitleView';
const props=defineProps<{view:ReturnType<typeof useTitleView>}>();
const { isSingleFeature, titleLines, watchPath, searchReturnPath, browserProgress, mergeViewerProgress, ytvFailureMessage, route, api, loggedIn, returnTo, playbackLink, sourceKey, externalId, data, pending, error, refresh, selectedLine, rangeStart, lines, line, movie, episodes, ranges, history, posterFailed, summaryExpanded, toggleSummary, lineChosen, historyRequest, selectLine, applyHistory, revealResume, readHistory, resume, startKey, resumeTime }=toRefs(props.view);
const listLayout = computed(() => episodeList(props.view.episodes, props.view.movie));
</script>
<template>
  <div class="relative isolate before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:bg-[linear-gradient(90deg,#080b1080,#080b1010)] min-h-[80dvh] text-white">
    <img v-if="data?.title.imageUrl && !posterFailed" :src="data.title.imageUrl" alt="" aria-hidden="true" class="pointer-events-none absolute inset-0 -z-2 h-[750px] w-full object-cover object-[center_25%] opacity-60 blur-[7px] [mask-image:linear-gradient(to_bottom,#000_35%,transparent_100%)] md:opacity-25" referrerpolicy="no-referrer">
    <div class="mx-auto w-[calc(100%-32px)] sm:w-[min(92%,1600px)]">
      <div v-if="pending" class="grid gap-6 py-8 sm:grid-cols-[16rem_1fr]"><USkeleton class="aspect-[2/3] rounded-xl" /><USkeleton class="h-48" /></div>
      <UAlert v-else-if="error" color="error" variant="soft" class="mt-8" title="影片详情暂时不可用" :description="ytvFailureMessage(error, '请重试，或返回搜索选择其他来源。')"><template #actions><UButton label="重试" @click="() => refresh()" /><UButton :to="returnTo || '/search'" label="返回搜索" color="neutral" variant="soft" /></template></UAlert>
      <template v-else-if="data">
        <section class="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-x-4 gap-y-5.5 pt-6 pb-8 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-x-7 md:grid-cols-[240px_minmax(0,1fr)] min-[68.8125rem]:grid-cols-[260px_minmax(0,1fr)] min-[68.8125rem]:gap-x-8 min-[68.8125rem]:gap-y-5">
          <div class="max-sm:self-start sm:row-span-3 relative overflow-hidden rounded-md bg-black/20">
            <img v-if="data.title.imageUrl && !posterFailed" :src="data.title.imageUrl" :alt="`${data.title.name} 海报`" class="block h-auto w-full" referrerpolicy="no-referrer" @error="posterFailed = true">
            <div v-else class="grid aspect-[2/3] place-items-center"><UIcon name="i-tabler-movie" class="size-12 text-white/30" /></div>
          </div>
          <div class="max-sm:self-start min-w-0 self-end">
            <h1 class="font-sans text-[24px] leading-[1.3] font-semibold sm:text-[34px] md:text-[clamp(32px,3vw,44px)]">{{ data.title.name }}</h1>
            <p class="mt-3 text-sm leading-6 sm:mt-6 sm:text-base sm:leading-8 text-white/90">{{ [data.title.year, data.title.category, data.title.area, data.title.language, data.title.remarks].filter(Boolean).join(' · ') }}</p>
            <p v-if="Number(data.title.score) > 0" class="mt-3 text-amber-300">{{ Number(data.title.score).toFixed(1) }} <span class="text-sm text-white/75">来源评分</span></p>
          </div>
            <div class="col-span-full flex flex-wrap items-center gap-2.5 pt-2.5 sm:col-start-2 sm:col-end-auto sm:gap-3.5 md:pt-0">
              <UButton v-if="startKey !== undefined" :aria-label="resume ? '继续观看' : movie ? '播放正片' : '开始播放'" icon="i-tabler-player-play-filled" :to="playbackLink(startKey)" color="neutral" variant="ghost" class="min-h-9 justify-center rounded-[10px] bg-primary px-3 py-2 text-sm font-semibold whitespace-nowrap text-(--ytv-on-accent) hover:bg-(--ytv-accent-hover) sm:min-h-11 sm:px-4.5 sm:py-2.5 md:min-h-10 md:py-2">
                {{ resume ? '继续观看' : movie ? '播放正片' : '开始播放' }}<span v-if="resume" class="ml-2 hidden text-sm font-semibold sm:inline">{{ resume.episodeTitle || '上次观看' }} · {{ resumeTime }}</span>
              </UButton>
              <UButton label="查找其他来源" icon="i-tabler-search" :to="{ path: '/search', query: { q: data.title.name } }" color="neutral" variant="ghost" class="min-h-9 rounded-[10px] border border-(--ui-border) bg-transparent px-3 py-2 text-[14px] text-[#f4f7fa] sm:min-h-11 sm:px-4.5 sm:text-[15px] md:min-h-10" />
              <p v-if="resume" class="basis-full text-xs text-white/70 sm:hidden">{{ resume.episodeTitle || '上次观看' }} · {{ resumeTime }}</p>
            </div>
          <div class="col-span-full self-start sm:col-start-2 sm:col-end-auto min-w-0">
            <h2 class="sr-only">剧情简介</h2>
            <p id="title-synopsis" class="max-w-4xl whitespace-pre-line break-words text-sm leading-7 sm:text-base sm:leading-8 text-white/90" :class="summaryExpanded ? '' : 'line-clamp-2'">{{ data.title.summary || '当前来源暂未提供剧情简介。' }}</p>
            <UButton v-if="data.title.summary" :label="summaryExpanded ? '收起简介' : '展开简介'" :icon="summaryExpanded ? 'i-tabler-chevron-up' : 'i-tabler-chevron-down'" :aria-expanded="summaryExpanded" aria-controls="title-synopsis" color="neutral" variant="ghost" size="sm" class="mt-1" @click="toggleSummary" />
          </div>
        </section>
        <section class="border-t border-(--ytv-line) py-7.5" aria-labelledby="playback-options-title">
          <div class="mb-5.5 flex flex-wrap items-center gap-2.5 sm:gap-x-7 sm:gap-y-4.5">
            <h2 class="text-[22px] font-semibold sm:text-[30px] md:text-[24px]" id="playback-options-title">{{ movie ? '选择版本与线路' : '选集' }}</h2>
            <p class="text-sm text-white/75">当前来源：<span class="text-primary">{{ data.title.sourceName }}</span><span v-if="lines.length === 1">　|　播放线路：<span class="text-primary">{{ line?.name }}</span></span></p>
            <USelect v-if="ranges.length > 1" v-model="rangeStart" :items="ranges" aria-label="选集范围" class="w-36" />
            <NuxtLink :to="returnTo || '/'" class="ml-auto inline-flex items-center gap-2 text-base text-primary no-underline"><UIcon name="i-tabler-arrow-left" />{{ returnTo ? '返回搜索结果' : '发现影片' }}</NuxtLink>
          </div>
          <div v-if="lines.length > 1" class="mb-4 flex flex-wrap gap-2" role="group" aria-label="播放线路"><UButton v-for="item in lines" :key="item.key" :label="item.name" :color="line?.key === item.key ? 'primary' : 'neutral'" :variant="line?.key === item.key ? 'solid' : 'ghost'" :aria-pressed="line?.key === item.key" @click="selectLine(item.key)" /></div>
          <div v-if="episodes.length" class="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-3 md:grid-cols-7">
            <NuxtLink v-for="episode in episodes.slice(rangeStart, rangeStart + 50)" :key="episode.key" :to="playbackLink(episode.key)" :aria-label="episode.key === resume?.episodeKey ? `${episode.title}，上次观看` : episode.title" class="flex min-h-10.5 items-center gap-2.5 rounded-[7px] border p-2.5 text-[14px] no-underline hover:border-primary sm:min-h-[54px] sm:text-[17px] md:min-h-11 md:p-2 md:text-[14px]" :class="[listLayout.titled ? 'col-span-full justify-start text-left wrap-anywhere' : 'justify-center text-center', episode.key === resume?.episodeKey ? 'border-primary/33 bg-(--ytv-selected) text-primary' : 'border-(--ytv-line) bg-[#ffffff04] text-[#eef3f7]']"><UIcon v-if="movie || episode.key === resume?.episodeKey" name="i-tabler-player-play-filled" class="size-5 shrink-0" />{{ listLayout.label(episode.title) }}</NuxtLink>
          </div>
          <p v-else class="text-sm text-white/75">这个来源暂时无法播放，试试其他来源。</p>
        </section>
      </template>
    </div>
  </div>
</template>
