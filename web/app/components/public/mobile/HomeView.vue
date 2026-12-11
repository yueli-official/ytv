<script setup lang="ts">
import { mobilePrimaryButton } from '~/styles/public';
import type { useHomeView } from '~/composables/useHomeView';
defineProps<{view:ReturnType<typeof useHomeView>}>();

const posterRail =
  'grid auto-cols-[calc((100%-20px)/3)] grid-flow-col snap-x snap-mandatory gap-2.5 overflow-x-auto ' +
  '[scrollbar-width:none] [&>a]:min-w-0 [&>a]:snap-start [&>a]:text-inherit [&>a]:no-underline ' +
  '[&_img]:aspect-2/3 [&_img]:w-full [&_img]:rounded-md [&_img]:bg-[#172631] [&_img]:object-cover ' +
  '[&_h3]:mt-1.5 [&_h3]:line-clamp-2';
</script>
<template>
 <div class="flex min-w-0 flex-col gap-5 p-4" data-mobile-page="home">
  <h1 class="sr-only">发现好电影</h1>
  <section v-if="view.activeFeature" class="relative isolate min-h-[232px] overflow-hidden rounded-[10px] bg-[#1b2934] after:absolute after:inset-0 after:-z-1 after:bg-[linear-gradient(0deg,#0d141bf5,transparent)] [&>img]:absolute [&>img]:inset-0 [&>img]:-z-2 [&>img]:size-full [&>img]:object-cover [&>img]:object-[center_30%]" aria-label="热门影片">
   <img v-if="view.trendingPoster(view.activeFeature)" :src="view.trendingPoster(view.activeFeature)" :alt="`${view.activeFeature.title} 海报`" referrerpolicy="no-referrer" @error="view.failTrendingPoster(view.activeFeature.id)">
   <div class="flex flex-col items-start gap-2 px-3.5 pt-[90px] pb-4"><span class="text-[12px] leading-[1.6] text-[#b3c0cd]">豆瓣热门</span><h2 class="max-w-[90%] text-[22px] leading-[1.4] font-semibold">{{view.activeFeature.title}}</h2><UButton label="查找片源" size="sm" :class="mobilePrimaryButton" @click="view.searchTrending(view.activeFeature.title)"/></div>
  </section>
  <USkeleton v-else-if="view.trendingPending" class="h-56 bg-white/5"/>
  <p v-else class="text-[12px] leading-[1.6] text-[#b3c0cd]">热门暂不可用，试试<NuxtLink to="/search">搜索片名</NuxtLink>。</p>
  <HomeContinueWatching compact/>
  <section class="flex flex-col gap-3">
   <div class="flex items-center justify-between gap-3"><h2 class="text-[17px] leading-normal font-semibold">豆瓣热门</h2><UButton label="换一批热门" icon="i-tabler-refresh" size="xs" variant="ghost" color="neutral" :loading="view.trendingPending" @click="view.changeTrendingBatch"/></div>
   <div class="flex flex-wrap items-center gap-2" role="group" aria-label="热门类型"><UButton v-for="type in [{key:'movie',label:'电影'},{key:'tv',label:'电视剧'}]" :key="type.key" :label="type.label" size="xs" :variant="view.trendingType===type.key?'soft':'ghost'" :aria-pressed="view.trendingType===type.key" @click="view.selectType(type.key)"/></div>
   <div v-if="view.trendingPending" :class="posterRail"><USkeleton v-for="n in 3" :key="n" class="aspect-[2/3] bg-white/5"/></div>
   <div v-else-if="view.remainingTrending.length" :class="posterRail" data-douban-grid>
    <NuxtLink v-for="item in view.remainingTrending" :key="item.id" :to="{path:'/search',query:{q:item.title}}" @click.prevent="view.searchTrending(item.title)"><img v-if="view.trendingPoster(item)" :src="view.trendingPoster(item)" :alt="`${item.title} 海报`" loading="lazy" @error="view.failTrendingPoster(item.id)"><div v-else class="grid aspect-2/3 w-full place-items-center rounded-md bg-[#172631] text-[#8a9baa]"><UIcon name="i-tabler-photo"/></div><h3 class="text-[14px] leading-normal font-semibold wrap-anywhere">{{item.title}}</h3></NuxtLink>
   </div>
   <p v-else class="text-[12px] leading-[1.6] text-[#b3c0cd]">暂无热门影片</p>
  </section>
  <section class="flex flex-col gap-3"><div class="flex items-center justify-between gap-3"><h2 class="text-[17px] leading-normal font-semibold">来源更新</h2><UButton label="换一批影片" icon="i-tabler-refresh" size="xs" color="neutral" variant="ghost" :loading="view.sourcePending" @click="view.changeSourceBatch"/></div>
   <p v-if="view.sourceError" class="text-[12px] leading-[1.6] text-[#b3c0cd]">来源暂时不可用，请重试。</p>
   <div v-else-if="view.sourceData?.groups.length" :class="posterRail"><NuxtLink v-for="group in view.sourceData.groups.slice(0,12)" :key="group.key" :to="`/title/${encodeURIComponent(group.candidates[0]!.sourceKey)}/${encodeURIComponent(group.candidates[0]!.externalId)}`"><img v-if="group.candidates[0]?.imageUrl" :src="group.candidates[0].imageUrl" :alt="`${group.title} 海报`" loading="lazy" referrerpolicy="no-referrer"><div v-else class="grid aspect-2/3 w-full place-items-center rounded-md bg-[#172631] text-[#8a9baa]"><UIcon name="i-tabler-photo"/></div><h3 class="text-[14px] leading-normal font-semibold wrap-anywhere">{{group.title}}</h3></NuxtLink></div>
   <p v-else class="text-[12px] leading-[1.6] text-[#b3c0cd]">{{view.sourcePending?'正在加载影片…':'这次没有找到影片，换一批看看。'}}</p>
  </section>
 </div>
</template>
