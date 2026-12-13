<script setup lang="ts">
import { sectionTitle } from '~/styles/public';

const channel = ref('movie');
const channels = [{ key: 'movie', label: '电影' }, { key: 'tv', label: '剧集' }, { key: 'anime', label: '动漫' }];
const api = useYtvApi();
const { data, pending, error, refresh } = useAsyncData(() => 'ytv-search-trending-' + channel.value, () => api.trending(channel.value, '热门', 1, 12));
const busy = useMinimumLoading(pending, { delayMs: 100 });
</script>

<template>
  <section aria-labelledby="trending-searches" class="mt-7 md:mt-10">
    <div class="flex items-center justify-between gap-3">
      <h2 id="trending-searches" :class="sectionTitle">{{ channel === 'anime' ? '番组计划' : '豆瓣热门' }}</h2>
      <div role="group" aria-label="热门分类" class="inline-flex rounded-full bg-(--ytv-ink)/5 p-1">
        <button v-for="type in channels" :key="type.key" type="button" :aria-pressed="channel === type.key"
          class="min-h-8 rounded-full px-3 text-[13px] font-medium text-muted transition-colors hover:text-highlighted aria-pressed:bg-muted aria-pressed:text-highlighted aria-pressed:shadow-sm max-[360px]:px-2 md:min-h-10 md:px-5 md:text-sm"
          @click="channel = type.key">{{ type.label }}</button>
      </div>
    </div>
    <div v-if="busy" class="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      <USkeleton v-for="n in 8" :key="n" class="aspect-[1.18] rounded-xl bg-muted" />
    </div>
    <ol v-else-if="data?.items.length" class="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 md:gap-x-5 md:gap-y-7 lg:grid-cols-4">
      <li v-for="(item, index) in data.items" :key="item.id" class="min-w-0">
        <NuxtLink :to="{ path: '/search', query: { q: item.title } }" :aria-label="`搜索 ${item.title}`" :title="item.title"
          class="group relative block rounded-2xl">
          <div class="relative aspect-[1.23] overflow-hidden rounded-2xl bg-[#24262d] md:aspect-[1.63]">
            <img v-if="item.coverUrl" :src="item.coverUrl" alt="" loading="lazy" referrerpolicy="no-referrer" @error="($event.target as HTMLImageElement).hidden = true"
              class="size-full object-cover object-[50%_36%] transition-transform duration-500 motion-safe:group-hover:scale-105">
            <span class="absolute inset-0 bg-[linear-gradient(28deg,#07070bce,transparent_55%)]" />
            <span aria-hidden="true" class="absolute bottom-[.04em] left-[.09em] font-sans text-[clamp(52px,13vw,90px)] leading-none font-black tracking-[-.07em] text-white italic tabular-nums drop-shadow-lg md:text-[clamp(72px,6vw,100px)]">{{ index + 1 }}</span>
            <span v-if="Number(item.score) > 0" class="absolute top-2 right-2 flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[12px] font-bold text-white tabular-nums backdrop-blur-sm md:text-sm">
              <UIcon name="i-tabler-star-filled" class="size-3 text-amber-300" />{{ item.score }}
            </span>
          </div>
          <span class="mt-2 flex items-center gap-1 text-sm font-semibold text-highlighted group-hover:text-primary md:mt-2.5 md:text-base">
            <span class="min-w-0 flex-1 truncate">{{ item.title }}</span><UIcon name="i-tabler-chevron-right" class="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </span>
        </NuxtLink>
      </li>
    </ol>
    <div v-else-if="error" class="flex justify-between gap-3 py-6 text-sm text-muted">热门影片加载失败<button class="text-primary" @click="refresh()">重试</button></div>
    <p v-else-if="!pending" class="py-6 text-sm text-muted">暂无热门影片</p>
  </section>
</template>
