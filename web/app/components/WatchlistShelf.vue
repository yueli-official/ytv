<script setup lang="ts">
import FilmPoster from '~/components/public/shared/FilmPoster.vue';
import { collectionTitle, subtleAction, watchlistCaption, watchlistGrid } from '~/styles/public';
import type { WatchlistItem } from '~/composables/useWatchlist';

const { mobile } = usePublicLayout();
const { items, issue, ready, has, setSaved, removeSaved } = useWatchlist();
const mode = ref<'browse' | 'add' | 'manage'>('browse');
const selected = ref(new Set<string>());
const heading = useTemplateRef<HTMLElement>('heading');
const picking = computed(() => mode.value === 'add' || !items.value.length);
const managing = computed(() => mode.value === 'manage');

watch(items, list => {
  if (!managing.value) return;
  const keys = new Set(list.map(watchlistKey));
  for (const key of selected.value) if (!keys.has(key)) selected.value.delete(key);
  if (!list.length) mode.value = 'browse';
});

function destination(item: WatchlistItem) {
  if (!('sourceKey' in item)) return { path: '/search', query: { q: item.title } };
  return '/title/' + encodeURIComponent(item.sourceKey) + '/' + encodeURIComponent(item.externalId);
}
function togglePick(item: WatchlistItem) {
  if (setSaved(item, !has(item))) mode.value = 'add';
}
function toggleSelected(item: WatchlistItem) {
  const key = watchlistKey(item);
  if (!selected.value.delete(key)) selected.value.add(key);
}
async function setMode(value: typeof mode.value) {
  mode.value = value;
  selected.value.clear();
  await nextTick();
  focusList('nearest');
}
function focusList(block: ScrollLogicalPosition = 'start') {
  heading.value?.focus({ preventScroll: true });
  heading.value?.scrollIntoView({ block });
}
defineExpose({ focusList });
function removeSelected() {
  if (selected.value.size && removeSaved(selected.value)) setMode('browse');
}
</script>

<template>
  <section class="grid min-w-0 gap-3 md:gap-4" aria-labelledby="watchlist-title" @keydown.esc="mode !== 'browse' && setMode('browse')">
    <div class="min-w-0" :class="managing && 'sticky top-0 z-20 self-start bg-(--ytv-canvas) pt-1 pb-2'">
      <div class="flex min-w-0 items-center justify-between gap-2">
        <h2 id="watchlist-title" ref="heading" tabindex="-1" class="min-w-0 scroll-mt-4 outline-none" :class="collectionTitle">
          {{ mode === 'add' ? '添加影片' : '我的片单' }}
          <span v-if="mode === 'browse' && items.length" class="ml-1 text-sm font-medium whitespace-nowrap text-muted tabular-nums">{{ items.length }} 部</span>
        </h2>
        <span v-if="!mobile && ready && !issue && !managing" class="mr-auto ml-1 text-xs text-muted">
          {{ items.length ? '仅保存在此浏览器' : '片单为空，点 + 添加影片到此浏览器' }}
        </span>
        <div v-if="ready" class="flex shrink-0 items-center gap-1 md:gap-3">
          <template v-if="managing">
            <button type="button" :disabled="!selected.size"
              class="inline-flex min-h-10 items-center gap-1 px-2 text-[14px] font-medium text-primary disabled:text-muted disabled:opacity-65"
              @click="removeSelected">
              <UIcon name="i-tabler-trash" class="size-4" />移出<span v-if="selected.size" class="tabular-nums">{{ selected.size }} 部</span>
            </button>
            <button type="button" :class="subtleAction" class="-mr-2 min-h-10 text-sm" @click="setMode('browse')">取消</button>
          </template>
          <template v-else-if="picking">
            <NuxtLink to="/search" :class="[subtleAction, mode !== 'add' && '-mr-2']" class="min-h-10 text-sm">
              <UIcon name="i-tabler-search" class="size-4" />找片
            </NuxtLink>
            <button v-if="mode === 'add'" type="button" class="min-h-9 rounded-full bg-(--ytv-accent) px-4 text-sm font-semibold text-(--ytv-on-accent) hover:bg-(--ytv-accent-hover)" @click="setMode('browse')">完成</button>
          </template>
          <template v-else>
            <button type="button" :class="subtleAction" class="min-h-10 text-sm" @click="setMode('manage')">管理</button>
            <button type="button" class="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-muted px-3.5 text-sm font-medium text-highlighted hover:bg-(--ytv-ink)/15" @click="setMode('add')">
              <UIcon name="i-tabler-plus" class="size-4" />添加
            </button>
          </template>
        </div>
      </div>
      <p v-if="!issue && ready && ((mobile && picking) || managing)" class="mt-1 text-[13px] text-muted">
        <template v-if="managing">选择要移出片单的影片</template>
        <template v-else-if="!items.length">从热门影片中挑几部，保存在此浏览器</template>
        <template v-else>片单共 {{ items.length }} 部，仅保存在此浏览器</template>
      </p>
      <p v-if="issue" role="alert" class="mt-2 text-sm text-error">{{ issue }}</p>
    </div>
    <WatchlistPicks v-if="ready && picking && !issue" @toggle="togglePick" />
    <ul v-else-if="items.length" :class="watchlistGrid" aria-label="已加入片单的影片">
      <li v-for="item in items" :key="watchlistKey(item)" class="relative min-w-0 scroll-mt-24">
        <div v-if="managing" class="relative">
          <FilmPoster :title="item.title" :image="item.image" />
          <h3 :class="watchlistCaption" :title="item.title">{{ item.title }}</h3>
          <button type="button" class="absolute inset-0 rounded-lg text-left" :aria-pressed="selected.has(watchlistKey(item))"
            :aria-label="'选择 ' + item.title" @click="toggleSelected(item)">
            <span class="absolute inset-x-0 top-0 aspect-2/3 rounded-md ring-inset md:rounded-lg" :class="selected.has(watchlistKey(item)) && 'bg-black/40 ring-2 ring-(--ytv-brand)'">
              <span class="absolute top-2 right-2 grid size-6 place-items-center rounded-full ring-1 ring-white ring-inset md:top-3 md:right-3"
                :class="selected.has(watchlistKey(item)) ? 'bg-(--ytv-accent) ring-transparent' : 'bg-black/45'">
                <UIcon v-if="selected.has(watchlistKey(item))" name="i-tabler-check" class="size-4 text-(--ytv-on-accent)" />
              </span>
            </span>
          </button>
        </div>
        <NuxtLink v-else :to="destination(item)" class="group block min-w-0 rounded-lg" :aria-label="('sourceKey' in item ? '查看 ' : '搜索 ') + item.title">
          <FilmPoster :title="item.title" :image="item.image">
            <UIcon :name="'sourceKey' in item ? 'i-tabler-player-play-filled' : 'i-tabler-search'" class="size-5" />
          </FilmPoster>
          <h3 :class="watchlistCaption" :title="item.title">{{ item.title }}</h3>
        </NuxtLink>
        <p v-if="'sourceKey' in item" class="mt-0.5 truncate text-xs text-muted md:text-[13px]">{{ [item.year, item.sourceName].filter(Boolean).join(' · ') }}</p>
      </li>
    </ul>
    <p v-if="mobile && ready && !issue && !picking && !managing" class="mt-2 text-center text-xs text-muted">片单仅保存在此浏览器</p>
  </section>
</template>
