<script setup lang="ts">
import type { TrendingItem } from '~/types/ytv';
import { pageWidth } from '~/styles/public';

const props = defineProps<{ items: TrendingItem[]; category: string; loading: boolean }>();
const index = ref(0);
const active = computed(() => props.items[index.value]);
const original = ref(new Set<string>());
const unavailable = ref(new Set<string>());

watch(() => props.items, () => { index.value = 0; });

function artwork(item: TrendingItem) {
  if (!item.coverUrl || unavailable.value.has(item.id)) return '';
  if (item.provider === 'bangumi') return item.coverUrl;
  return !original.value.has(item.id) ? `${item.coverUrl}?size=feature` : item.coverUrl;
}

function failed(event: Event) {
  const image = event.currentTarget as HTMLImageElement;
  const id = image.dataset.featureArt;
  if (!id) return;
  if (image.src.endsWith('?size=feature')) original.value.add(id);
  else unavailable.value.add(id);
}

const longName = computed(() => (active.value?.title.length ?? 0) > 8);
const arrow = 'hidden md:grid size-11 place-items-center rounded-full bg-black/20 text-white/90 transition-colors hover:bg-white/15 hover:text-white';

const selectors = useTemplateRef<HTMLDivElement>('selectors');

function move(step: number, event?: KeyboardEvent) {
  if (props.items.length < 2) return;
  index.value = (index.value + step + props.items.length) % props.items.length;
  if (event?.target instanceof Element && selectors.value?.contains(event.target)) {
    selectors.value.querySelectorAll('button')[index.value]?.focus({ preventScroll: true });
  }
}
let start: Touch | undefined;
const offset = ref(0);
function resetGesture() {
  start = undefined;
  offset.value = 0;
}

function drag(event: TouchEvent) {
  const point = event.touches[0];
  if (!start || !point || event.touches.length !== 1 || props.items.length < 2) {
    resetGesture();
    return;
  }
  const dx = point.clientX - start.clientX;
  const dy = point.clientY - start.clientY;
  if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
  // Only claim a horizontal drag. Leave vertical scrolling and pinch zoom native.
  if (event.cancelable) event.preventDefault();
  offset.value = Math.max(-44, Math.min(44, dx * .18));
}

function swipe(event: TouchEvent) {
  const end = event.changedTouches[0];
  if (start && end && props.items.length > 1) {
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(end.clientY - start.clientY) * 1.4) {
      if (event.cancelable) event.preventDefault();
      move(dx < 0 ? 1 : -1);
    }
  }
  resetGesture();
}
</script>

<template>
  <section data-feature aria-label="热门影片"
    class="ytv-media relative isolate mx-auto max-w-[1840px] text-white [touch-action:pan-y_pinch-zoom]"
    @keydown.left.prevent="move(-1, $event)" @keydown.right.prevent="move(1, $event)"
    @touchstart.passive="start = $event.touches.length === 1 ? $event.touches[0] : undefined" @touchmove="drag" @touchend="swipe" @touchcancel="resetGesture">
    <div class="pointer-events-none absolute inset-x-0 -top-16 bottom-0 -z-10 overflow-hidden md:-top-20">
      <Transition enter-active-class="motion-safe:transition-opacity duration-300" enter-from-class="opacity-0"
        leave-active-class="motion-safe:transition-opacity duration-300" leave-to-class="opacity-0">
        <img v-if="active && artwork(active)" :key="active.id" :data-feature-art="active.id" :src="artwork(active)" referrerpolicy="no-referrer"
          fetchpriority="high" alt="" class="absolute inset-y-0 right-0 size-full object-cover object-[50%_39%] md:w-[74%] motion-reduce:transform-none!"
          :style="offset ? { transform: 'translateX(' + offset + 'px) scale(1.08)' } : undefined"
          @error="failed">
      </Transition>
      <div class="absolute inset-0 bg-[linear-gradient(to_top,var(--ytv-canvas)_4%,#0d0e12d9_27%,transparent_60%)] md:bg-[linear-gradient(to_top,var(--ytv-canvas),transparent_46%)]" />
      <div class="absolute inset-0 hidden bg-[linear-gradient(to_right,var(--ytv-canvas)_26%,#0d0e12d9_39%,transparent_66%,transparent_90%,var(--ytv-canvas))] md:block" />
      <div class="absolute inset-x-0 top-0 h-36 bg-linear-to-b from-(--ytv-canvas) via-[#0d0e12db] via-[36%] to-transparent md:h-44" />
    </div>
    <div :class="pageWidth" class="relative flex min-h-[clamp(360px,105vw,500px)] flex-col justify-end md:min-h-[clamp(318px,32vw,566px)] md:justify-center md:py-14">
      <template v-if="active">
        <div aria-live="polite" aria-atomic="true" class="flex min-w-0 flex-col items-start gap-2.5 drop-shadow-md md:max-w-[53%] md:gap-4">
          <div class="flex items-center gap-2.5 text-sm font-medium text-white/90 md:gap-3 md:text-base">
            <span class="h-3.5 w-[3px] -skew-x-12 rounded-full bg-(--ytv-brand)" aria-hidden="true" />
            <span>{{ category }}</span>
            <span v-if="Number(active.score) > 0" class="inline-flex items-center gap-1.5">
              <UIcon name="i-tabler-star-filled" class="size-4 text-(--ytv-brand)" />
              <b class="text-base font-bold text-(--ytv-brand) tabular-nums md:text-lg">{{ active.score }}</b>{{ active.provider === 'bangumi' ? 'Bangumi' : '豆瓣' }}
            </span>
            <span v-if="active.isNew" class="rounded bg-white/20 px-1.5 text-xs leading-5">新片</span>
          </div>
          <h2 :class="longName ? 'text-[clamp(25px,7vw,36px)] md:text-[clamp(30px,3.3vw,60px)]' : 'text-[clamp(33px,10vw,52px)] md:text-[clamp(42px,5.1vw,92px)]'"
            class="line-clamp-2 leading-[1.14] font-black tracking-tight text-balance wrap-anywhere" :title="active.title">{{ active.title }}</h2>
        </div>
        <div class="mt-5 flex items-center gap-2.5 md:mt-8 md:gap-3">
          <NuxtLink :to="{ path: '/search', query: { q: active.title } }"
            class="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-(--ytv-accent) px-4 text-[15px] font-bold text-(--ytv-on-accent) transition-colors before:absolute before:inset-0 hover:bg-(--ytv-accent-hover) sm:flex-none sm:px-9 md:h-12 md:text-base">
            <UIcon name="i-tabler-search" class="size-[18px] md:size-5" />查找片源
          </NuxtLink>
          <WatchlistButton :item="active" feature />
        </div>
        <div v-if="items.length > 1" class="relative flex items-center justify-center md:absolute md:right-0 md:bottom-[9%] md:gap-2">
          <button aria-label="上一个推荐" :class="arrow" @click="move(-1)"><UIcon name="i-tabler-chevron-left" class="size-6" /></button>
          <div ref="selectors" role="group" aria-label="切换热门推荐" class="flex items-center gap-1 md:gap-2">
            <button v-for="(item, i) in items" :key="item.id" type="button" :aria-pressed="i === index" :aria-label="'查看热门：' + item.title" :title="item.title"
              class="group relative grid h-11 w-9 place-items-center rounded-lg md:aspect-2/3 md:h-auto md:w-[clamp(46px,4.6vw,80px)] md:border-2 md:border-transparent md:bg-(--ytv-panel) md:opacity-75 md:transition md:hover:opacity-100 md:aria-pressed:border-(--ytv-brand) md:aria-pressed:opacity-100 motion-safe:md:hover:-translate-y-1"
              @click="index = i">
              <span class="h-[3px] w-full rounded-full bg-white/30 transition-colors group-aria-pressed:bg-(--ytv-brand) md:hidden" />
              <img v-if="item.coverUrl && !unavailable.has(item.id)" :src="item.coverUrl" referrerpolicy="no-referrer" alt=""
                class="absolute inset-0 hidden size-full rounded-[6px] object-cover md:block">
              <strong class="sr-only">{{ item.title }}</strong>
            </button>
          </div>
          <button aria-label="下一个推荐" :class="arrow" @click="move(1)"><UIcon name="i-tabler-chevron-right" class="size-6" /></button>
        </div>
      </template>
      <div v-else-if="loading" aria-label="正在加载热门推荐" class="grid gap-4 pb-11 md:w-2/5 md:pb-0">
        <USkeleton class="h-4 w-32" /><USkeleton class="h-10 w-3/4 md:h-16" /><USkeleton class="mt-2 h-11 w-60" />
      </div>
    </div>
  </section>
</template>
