<script setup lang="ts">
import { primaryButton } from '~/styles/public';
import type { useHomeView } from '~/composables/useHomeView';
const props=defineProps<{view:ReturnType<typeof useHomeView>}>();
const { api, sourcePage, trendingPage, trendingType, trendingTag, failedFeaturePosters, failedTrendingPosters, tags, viewerSourceKeys, trendingRail, canPreviousTrending, canNextTrending, previousTrending, nextTrending, sourceData, sourcePending, sourceError, refreshSources, trendingData, trendingPending, trendingError, refreshTrending, featureArtwork, activeFeatureIndex, features, activeFeature, remainingTrending, selectType, selectTag, changeSourceBatch, changeTrendingBatch, searchTrending, trendingPoster, failTrendingPoster, failFeaturePoster }=toRefs(props.view);

const categoryButton =
  'min-h-9 cursor-pointer rounded-full border border-(--ytv-line) px-3 py-[5px] text-[13px] text-[#cbd5df] ' +
  'aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-(--ytv-on-accent) sm:px-5 sm:py-1.5 ' +
  'sm:text-[14px]';

const railArrow =
  'absolute top-[40%] z-5 hidden size-10 items-center justify-center rounded-full bg-[#233340] text-white ' +
  'sm:inline-flex';
</script>
<template>
  <div>
    <div class="grid gap-6.5 pb-9 sm:gap-7.5">
      <h1 class="sr-only">发现好电影</h1>
      <section v-if="activeFeature" data-feature class="relative isolate min-h-[330px] bg-muted md:min-h-0 after:absolute after:inset-0 after:-z-1 after:bg-[linear-gradient(90deg,#080b10da_2%,#080b1050_52%,#080b1010)]" aria-label="热门影片">
        <img v-if="trendingPoster(activeFeature)" :src="trendingPoster(activeFeature)" alt="" aria-hidden="true" class="pointer-events-none absolute inset-0 -z-2 size-full object-cover object-[center_34%] opacity-90 blur-[7px]">
        <div class="mx-auto w-[calc(100%-32px)] sm:w-[min(92%,1600px)] relative grid h-[280px] grid-cols-[minmax(0,1fr)_112px] items-center gap-4 sm:h-[330px] sm:grid-cols-[minmax(0,1fr)_170px] sm:gap-6 md:h-[clamp(360px,27.8vw,400px)] md:grid-cols-[minmax(0,1fr)_260px] md:gap-8 md:pr-[4%] min-[68.8125rem]:grid-cols-[minmax(0,1fr)_clamp(240px,20.5vw,290px)] min-[68.8125rem]:gap-20 min-[68.8125rem]:pr-[10%]"><div class="min-w-0 pt-8 pb-12.5 md:pt-10.5 md:pb-[55px]">
          <p class="text-[12px] tracking-[.08em] text-[#dce2e8] sm:text-[14px]">豆瓣热门 · {{ trendingType === 'movie' ? '电影' : '电视剧' }}</p>
          <h2 class="mt-4 font-sans text-[24px] leading-tight font-semibold tracking-[.015em] wrap-anywhere sm:text-[36px] md:text-[clamp(34px,3.2vw,46px)]">{{ activeFeature.title }}</h2>
          <p class="mt-4 flex items-baseline gap-3"><strong v-if="Number(activeFeature.score) > 0" class="text-3xl font-medium tabular-nums text-amber-300">{{ activeFeature.score }}</strong><span class="text-base text-white/80">{{ Number(activeFeature.score) > 0 ? '豆瓣评分' : '豆瓣热门' }}</span></p>
          <UButton :to="{ path: '/search', query: { q: activeFeature.title } }" label="查找片源" icon="i-tabler-search" color="neutral" variant="ghost" class="mt-6" :class="primaryButton" @click.prevent="searchTrending(activeFeature.title)" />
          <div class="absolute bottom-2 flex gap-2 sm:bottom-3" role="group" aria-label="切换热门推荐">
            <button class="min-h-8 w-11 cursor-pointer border-b-2 border-[#ffffff50] text-[12px] text-[#d0d7de] aria-pressed:border-primary aria-pressed:text-white" v-for="(item, index) in features" :key="item.id" :aria-pressed="index === activeFeatureIndex" :aria-label="`查看热门：${item.title}`" @click="() => { activeFeatureIndex = index; }"><span aria-hidden="true">0{{ index + 1 }}</span><strong class="sr-only">{{ item.title }}</strong></button>
          </div>
        </div>
        <img v-if="trendingPoster(activeFeature)" :key="activeFeature.id" ref="featureArtwork" :data-id="activeFeature.id" :src="failedFeaturePosters.has(activeFeature.id) ? trendingPoster(activeFeature) : `${trendingPoster(activeFeature)}?size=feature`" :alt="`${activeFeature.title} 海报`" fetchpriority="high" data-feature-art class="block h-[180px] w-full self-center rounded-lg object-contain shadow-[0_16px_40px_#0004] sm:h-[290px] md:mt-3 md:h-[clamp(372px,28.8vw,420px)] md:self-start" @error="failFeaturePoster(activeFeature.id)">
        <div v-else class="grid h-[370px] place-items-center rounded-lg border border-(--ytv-line) bg-muted text-[#a6bac8]"><UIcon name="i-tabler-movie" class="size-10" /></div></div>
      </section>
      <USkeleton v-else-if="trendingPending" class="h-96 rounded-xl bg-white/5" aria-label="正在加载热门影片" />
      <div v-else class="flex flex-wrap items-center gap-2 rounded-lg bg-[#192632] px-3.5 py-3 text-[14px] text-[#cad6e0] [&>button]:ml-auto [&>button]:cursor-pointer [&>button]:text-primary">{{ trendingError ? '热门影片暂时未能加载' : '暂时没有热门影片' }}<NuxtLink to="/search" class="text-primary">搜索想看的影视</NuxtLink></div>

      <div class="mx-auto w-[calc(100%-32px)] sm:w-[min(92%,1600px)] hidden min-w-0 has-[[data-continue-watching]]:block"><HomeContinueWatching /></div>

      <section class="mx-auto w-[calc(100%-32px)] sm:w-[min(92%,1600px)] grid gap-4" aria-labelledby="douban-hot-title">
        <div class="flex items-center justify-between gap-3 max-sm:flex-wrap">
          <div class="flex flex-wrap items-center gap-4"><h2 class="text-[20px] font-semibold sm:text-[24px] md:text-[21px]" id="douban-hot-title">豆瓣热门</h2><div class="inline-flex gap-2" role="group" aria-label="热门类型"><button :class="categoryButton" :aria-pressed="trendingType === 'movie'" @click="selectType('movie')">电影</button><button :class="categoryButton" :aria-pressed="trendingType === 'tv'" @click="selectType('tv')">电视剧</button></div></div>
          <UButton label="换一批热门" icon="i-tabler-refresh" color="neutral" variant="ghost" size="lg" :loading="trendingPending" @click="changeTrendingBatch" />
        </div>
        <div v-if="trendingType === 'tv'" class="flex flex-wrap gap-1"><UButton v-for="item in tags" :key="item" :label="item" :color="trendingTag === item ? 'primary' : 'neutral'" :variant="trendingTag === item ? 'soft' : 'ghost'" size="sm" @click="selectTag(item)" /></div>
        <div v-if="trendingPending" class="grid grid-cols-6 gap-4.5" aria-label="正在更新热门列表"><USkeleton v-for="item in 6" :key="item" class="aspect-[2/3] bg-white/5" /></div>
        <div v-else-if="remainingTrending.length" class="relative">
          <UButton v-if="canPreviousTrending" data-carousel-previous icon="i-tabler-chevron-left" aria-label="上一组豆瓣热门" color="neutral" variant="outline" class="-left-4" :class="railArrow" @click="previousTrending" />
          <div ref="trendingRail" data-douban-grid class="grid auto-cols-[calc((100%-24px)/3)] grid-flow-col snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:auto-cols-[calc((100%-42px)/4)] sm:gap-3.5 md:auto-cols-[calc((100%-90px)/6)] md:gap-4.5" aria-label="豆瓣热门搜索">
            <NuxtLink v-for="item in remainingTrending" :key="item.id" :to="{ path: '/search', query: { q: item.title } }" class="group block min-w-0 snap-start text-inherit no-underline" @click.prevent="searchTrending(item.title)">
              <div class="relative grid aspect-2/3 place-items-center overflow-hidden rounded-[7px] bg-muted">
                <img class="size-full object-cover transition-transform duration-200 group-hover:scale-[1.025] motion-reduce:transition-none" v-if="trendingPoster(item)" :src="trendingPoster(item)" :alt="`${item.title} 海报`" loading="lazy" decoding="async" @error="failTrendingPoster(item.id)">
                <UIcon v-else name="i-tabler-photo" class="size-9 text-white/20" aria-hidden="true" />
                <span class="absolute inset-0 grid place-items-center bg-[#0005] text-[28px] opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"><UIcon name="i-tabler-search" /></span>
                <span v-if="item.isNew" class="absolute top-2 left-2 rounded-[3px] bg-[#101923d9] px-1.5 py-[3px] text-[10px] text-white">新片</span>
              </div>
              <div class="grid gap-[5px] pt-2.5"><h3 class="truncate text-[13px] font-semibold sm:text-[16px]">{{ item.title }}</h3><span v-if="item.score" class="text-[14px] text-primary tabular-nums sm:text-[17px]">{{ item.score }}</span></div>
            </NuxtLink>
          </div>
          <UButton v-if="canNextTrending" data-carousel-next icon="i-tabler-chevron-right" aria-label="下一组豆瓣热门" color="neutral" variant="outline" class="-right-4" :class="railArrow" @click="nextTrending" />
        </div>
        <div v-else-if="trendingError" class="flex flex-wrap items-center gap-2 rounded-lg bg-[#192632] px-3.5 py-3 text-[14px] text-[#cad6e0] [&>button]:ml-auto [&>button]:cursor-pointer [&>button]:text-primary">热门列表暂时不可用，仍可搜索想看的片名。<button @click="() => refreshTrending()">重试</button></div>
        <p v-else class="text-[14px] text-[#adb9c4]">换一批看看其他热门影片。</p>
      </section>

      <section class="mx-auto w-[calc(100%-32px)] sm:w-[min(92%,1600px)] grid gap-4" aria-labelledby="source-updates-title">
        <div class="flex items-center justify-between gap-3 max-sm:flex-wrap"><div><h2 class="text-[20px] font-semibold sm:text-[24px] md:text-[21px]" id="source-updates-title">来源更新</h2></div><UButton label="换一批影片" icon="i-tabler-refresh" color="neutral" variant="ghost" size="lg" :loading="sourcePending" @click="changeSourceBatch" /></div>
        <UAlert v-if="sourceError" color="error" variant="subtle" title="来源更新暂时不可用"><template #actions><UButton label="重试" color="error" variant="soft" @click="() => refreshSources()" /></template></UAlert>
        <p v-else-if="sourceData && !sourceData.complete" class="flex flex-wrap items-center gap-2 rounded-lg bg-[#192632] px-3.5 py-3 text-[14px] text-[#cad6e0] [&>button]:ml-auto [&>button]:cursor-pointer [&>button]:text-primary"><UIcon name="i-tabler-info-circle" class="size-4 shrink-0" />部分来源暂时无法加载。<button @click="() => refreshSources()">重试</button></p>
        <div v-if="sourcePending" class="grid grid-cols-6 gap-4.5"><USkeleton v-for="item in 12" :key="item" class="aspect-[2/3] rounded-lg bg-white/10" /></div>
        <PosterGrid v-else-if="sourceData?.groups.length" :groups="sourceData.groups.slice(0, 12)" />
        <UEmpty v-else-if="!sourceError" icon="i-tabler-database-off" title="这次没有找到影片" description="换一批看看，或直接搜索片名。" />
      </section>
    </div>
  </div>
</template>
