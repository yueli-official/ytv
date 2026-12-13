<script setup lang="ts">
import FilmPoster from '~/components/public/shared/FilmPoster.vue';
import { subtleAction, watchlistCaption, watchlistGrid } from '~/styles/public';
import type { WatchlistItem } from '~/composables/useWatchlist';

const emit = defineEmits<{ toggle: [item: WatchlistItem] }>();
const { has } = useWatchlist();
const api = useYtvApi();
const categories = [{ key: 'movie', label: '热门电影' }, { key: 'tv', label: '热门剧集' }, { key: 'anime', label: '热门动漫' }];
const shelf = ref({ kind: 'movie', batch: 1 });
const { data, pending, error, refresh } = useAsyncData(
  () => `ytv-watchlist-picks-${shelf.value.kind}-${shelf.value.batch}`,
  () => api.trending(shelf.value.kind, '热门', shelf.value.batch, 6), { server: false }
);
const suggestions = computed(() => data.value?.items.map(item => ({ entry: watchlistItem(item), score: item.score })) ?? []);
function chooseCategory(key: string) {
  if (shelf.value.kind === key) return;
  shelf.value = { kind: key, batch: 1 };
}
</script>

<template>
  <div class="grid min-w-0 gap-3 md:gap-4">
    <div class="flex items-center justify-between gap-1">
      <div role="group" aria-label="热门分类" class="flex items-center gap-3 min-[400px]:gap-4 md:gap-6">
        <button v-for="category in categories" :key="category.key" type="button" :aria-pressed="shelf.kind === category.key"
          class="relative min-h-10 whitespace-nowrap text-[14px] max-[355px]:text-[13px] text-muted transition-colors hover:text-highlighted aria-pressed:font-semibold aria-pressed:text-highlighted aria-pressed:after:absolute aria-pressed:after:inset-x-0 aria-pressed:after:bottom-0 aria-pressed:after:h-0.5 aria-pressed:after:rounded-full aria-pressed:after:bg-(--ytv-brand) md:text-base"
          @click="chooseCategory(category.key)">{{ category.label }}</button>
      </div>
      <button v-if="pending || suggestions.length" type="button" aria-label="换一批" :class="subtleAction" class="-mr-2" :disabled="pending" @click="shelf.batch++">
        <UIcon name="i-tabler-refresh" class="size-4" :class="pending && 'motion-safe:animate-spin'" /><span class="max-[380px]:hidden">换一批</span>
      </button>
    </div>
    <div v-if="pending" :class="watchlistGrid" role="status" aria-label="加载热门影片">
      <USkeleton v-for="n in 6" :key="n" class="aspect-2/3 rounded-lg bg-muted" />
    </div>
    <p v-else-if="error" class="flex items-center gap-3 py-6 text-sm text-muted" role="alert">
      热门影片加载失败<button type="button" class="text-primary" @click="refresh()">重试</button>
    </p>
    <p v-else-if="!suggestions.length" class="flex items-center gap-3 py-6 text-sm text-muted">
      暂无更多影片<button v-if="shelf.batch > 1" type="button" class="text-primary" @click="shelf.batch = 1">回到第一批</button>
    </p>
    <ul v-else :class="watchlistGrid" aria-label="可添加的影片">
      <li v-for="{ entry: item, score } in suggestions" :key="watchlistKey(item)" class="relative min-w-0">
        <NuxtLink :to="{ path: '/search', query: { q: item.title } }" class="group block min-w-0 rounded-lg" :aria-label="'搜索 ' + item.title">
          <FilmPoster :title="item.title" :image="item.image" :score="score">
            <UIcon name="i-tabler-search" class="size-5" />
          </FilmPoster>
          <h3 :class="watchlistCaption" :title="item.title">{{ item.title }}</h3>
        </NuxtLink>
        <button type="button" :aria-pressed="has(item)" :aria-label="(has(item) ? '移出片单 ' : '加入片单 ') + item.title"
          class="group absolute top-0 right-0 grid size-11 place-items-center rounded-full sm:top-1 sm:right-1" @click="emit('toggle', item)">
          <span class="grid size-7 place-items-center rounded-full ring-1 ring-white/15 ring-inset backdrop-blur-sm transition-colors md:size-8"
            :class="has(item) ? 'bg-(--ytv-accent) text-(--ytv-on-accent)' : 'bg-black/60 text-white group-hover:bg-black/90'">
            <UIcon :name="has(item) ? 'i-tabler-check' : 'i-tabler-plus'" class="size-[18px]" />
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
