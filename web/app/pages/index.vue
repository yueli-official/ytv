<script setup lang="ts">
import Spotlight from '~/components/public/shared/Spotlight.vue';
import FilmPoster from '~/components/public/shared/FilmPoster.vue';
import { circleButton, pageWidth, posterGrid, posterRail, sectionTitle, subtleAction } from '~/styles/public';

const { mobile, ready } = usePublicLayout();
const {
  anime, category, shelfTitle,
  sourcePage, sourceData, sourcePending, sourceError, refreshSources,
  trendingPage, trendingType, trendingTag, tags, trending, trendingPending,
  trendingError, refreshTrending, features, selectType, selectTag,
} = useHomeView();
const { rail, canPrevious, canNext, previous, next } = useHorizontalRail();
const categories = [{ key: 'movie', label: '电影' }, { key: 'tv', label: '电视剧' }, { key: 'anime', label: '动漫' }];
</script>

<template>
  <div class="ytv-surface pb-14" :data-ready="ready" :data-mobile-page="mobile ? 'home' : undefined">
    <h1 class="sr-only">发现好电影</h1>
    <div :class="pageWidth" class="relative z-10 grid gap-3 pb-2 md:pt-3 md:pb-3">
      <div class="flex items-center justify-between gap-2">
        <div role="group" aria-label="热门类型" class="flex items-center gap-6 sm:gap-8">
          <button v-for="type in categories" :key="type.key" :aria-pressed="trendingType === type.key"
            class="relative h-11 text-[17px] font-medium whitespace-nowrap text-muted transition-colors hover:text-highlighted aria-pressed:text-[22px] aria-pressed:font-extrabold aria-pressed:text-highlighted aria-pressed:after:absolute aria-pressed:after:inset-x-[31%] aria-pressed:after:bottom-0 aria-pressed:after:h-1 aria-pressed:after:-skew-x-[22deg] aria-pressed:after:rounded-full aria-pressed:after:bg-(--ytv-brand) md:h-12 md:text-xl md:aria-pressed:text-[26px]" @click="selectType(type.key)">
            {{ type.label }}
          </button>
        </div>
        <button aria-label="换一批热门" :class="subtleAction" :disabled="trendingPending" @click="trendingPage++">
          <UIcon name="i-tabler-refresh" class="size-4" :class="{ 'motion-safe:animate-spin': trendingPending }" /><span class="max-[340px]:hidden">换一批</span>
        </button>
      </div>
    <div v-if="tags.length" :key="trendingType" class="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" :aria-label="anime ? '动漫分类' : '剧集分类'">
      <button v-for="tag in tags" :key="tag" :aria-pressed="trendingTag === tag" class="min-h-9 shrink-0 rounded-full bg-(--ytv-ink)/5 px-2 text-[13px] focus-visible:-outline-offset-2 min-[360px]:px-3 text-toned hover:text-highlighted aria-pressed:bg-inverted aria-pressed:text-inverted" @click="selectTag(tag)">{{ anime && tag === '热门' ? '年度番剧' : tag }}</button>
    </div>
    </div>
    <Spotlight :key="trendingType" v-if="features.length || trendingPending" :items="trendingPending ? [] : features" :loading="trendingPending"
      :category="category" />
    <div :class="pageWidth" class="relative grid min-w-0 gap-6 pt-1 md:gap-9 md:pt-5">
      <HomeContinueWatching />
      <section class="grid min-w-0 gap-3 md:gap-4" aria-labelledby="trending-title">
        <div class="flex items-center gap-2 md:gap-5">
          <h2 :class="sectionTitle" id="trending-title">{{ shelfTitle }}</h2>
          <div class="-mr-2 ml-auto flex items-center gap-2 md:mr-0">
            <div v-if="canNext || canPrevious" class="hidden gap-2 md:flex">
              <button data-carousel-previous :aria-label="'上一组' + shelfTitle" :class="circleButton" :disabled="!canPrevious" @click="previous"><UIcon name="i-tabler-chevron-left" class="size-4" /></button>
              <button data-carousel-next :aria-label="'下一组' + shelfTitle" :class="circleButton" :disabled="!canNext" @click="next"><UIcon name="i-tabler-chevron-right" class="size-4" /></button>
            </div>
          </div>
        </div>
        <div v-if="trendingPending" :class="posterRail" aria-label="正在更新热门列表">
          <div v-for="n in 6" :key="n"><USkeleton class="aspect-2/3 rounded-md bg-muted" /><USkeleton class="mt-2 h-5 w-2/3 bg-muted" /></div>
        </div>
        <div v-else-if="trending.length" ref="rail" :data-douban-grid="anime ? undefined : ''" :class="posterRail" :aria-label="shelfTitle + '搜索'">
          <NuxtLink v-for="item in trending" :key="item.id" :to="{ path: '/search', query: { q: item.title } }"
            class="group min-w-0 snap-start rounded-md no-underline focus-visible:-outline-offset-2" :aria-label="`搜索 ${item.title}`" :title="item.title">
            <FilmPoster :title="item.title" :image="item.coverUrl" :score="item.score" :badge="item.isNew ? '新片' : ''">
              <UIcon name="i-tabler-search" class="size-5" />
            </FilmPoster>
            <h3 class="mt-2 truncate text-[14px] font-semibold text-highlighted group-hover:text-primary md:mt-2.5 md:text-[15px]">{{ item.title }}</h3>
          </NuxtLink>
        </div>
        <div v-else class="flex items-center justify-between gap-3 rounded-md bg-muted px-4 py-5 text-sm text-toned">
          <span>{{ trendingError ? shelfTitle + '加载失败' : '这一批没有影片' }}</span>
          <button v-if="trendingError" class="text-primary" @click="refreshTrending()">重试</button>
          <button v-else-if="trendingPage > 1" class="text-primary" @click="trendingPage = 1">回到第一批</button>
          <NuxtLink v-else class="text-primary" to="/search">搜索片名</NuxtLink>
        </div>
      </section>

      <section class="grid min-w-0 gap-3 md:gap-4" aria-labelledby="source-updates-title">
        <div class="flex items-center justify-between gap-3">
          <h2 :class="sectionTitle" id="source-updates-title">来源更新</h2>
          <button aria-label="换一批影片" :class="subtleAction" :disabled="sourcePending" @click="sourcePage++">
            <UIcon name="i-tabler-refresh" class="size-4" :class="{ 'motion-safe:animate-spin': sourcePending }" />换一批
          </button>
        </div>
        <div v-if="sourcePending" :class="posterGrid">
          <div v-for="n in 12" :key="n"><USkeleton class="aspect-2/3 rounded-md bg-muted" /><USkeleton class="mt-2 h-5 w-2/3 bg-muted" /></div>
        </div>
        <template v-else>
          <div v-if="sourceError || (sourceData && !sourceData.complete)" class="flex items-center gap-2 text-[13px] text-muted" role="status">
            <UIcon name="i-tabler-info-circle" class="size-4 shrink-0" />
            {{ sourceError ? '来源更新加载失败' : '部分来源暂时无法加载' }}
            <button class="text-primary" @click="refreshSources()">重试</button>
          </div>
          <PosterGrid v-if="sourceData?.groups.length" :groups="sourceData.groups.slice(0, 12)" />
          <div v-else-if="!sourceError" class="flex items-center justify-between gap-3 rounded-md bg-muted px-4 py-5 text-sm text-toned">
            这一批没有影片
            <button v-if="sourcePage > 1" class="text-primary" @click="sourcePage = 1">回到第一批</button>
            <NuxtLink v-else to="/search" class="text-primary">搜索片名</NuxtLink>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>
