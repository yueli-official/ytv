<script setup lang="ts">
import { contentWidth, pageTitle, progressTrack, subtleAction } from '~/styles/public';

const { mobile, ready } = usePublicLayout();
const view = useHistoryView();
const { loggedIn, items, groups, filter, completion, error, pending } = toRefs(view);
const states = ['全部', '未看完', '已看完'] as const;
const searchInput = useTemplateRef<HTMLInputElement>('searchInput');
const busy = useMinimumLoading(computed(() => loggedIn.value && pending.value && !items.value.length));
</script>

<template>
  <div :class="contentWidth" class="ytv-surface pt-6 pb-10 md:pt-10 md:pb-16" :data-ready="ready" :data-mobile-page="mobile ? 'history' : undefined">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 :class="pageTitle">播放历史</h1>
      <div v-if="items.length" class="relative flex h-11 w-full items-center rounded-full border border-(--ytv-ink)/10 bg-muted pr-3.5 focus-within:border-primary/60 md:w-72">
        <button type="button" aria-label="筛选" class="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-highlighted" @click="searchInput?.focus()">
          <UIcon name="i-tabler-search" class="size-[18px]" />
        </button>
        <input ref="searchInput" v-model="filter" placeholder="搜索看过的片名" aria-label="按片名查找播放记录" class="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-dimmed md:text-sm">
        <button v-if="filter" class="grid size-6 shrink-0 place-items-center rounded-full text-muted hover:bg-(--ytv-ink)/10" aria-label="清空片名" @click="filter = ''"><UIcon name="i-tabler-x" class="size-4" /></button>
      </div>
    </div>
    <div v-if="!loggedIn" class="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
      <UIcon name="i-tabler-device-desktop" class="size-4" />记录保存在当前浏览器<button class="py-1 font-medium text-primary" @click="view.startLogin">登录并同步</button>
    </div>
    <div v-if="items.length" role="group" aria-label="观看进度" class="mt-5 flex gap-2 border-b border-(--ytv-line) pb-5 md:mt-7">
      <button v-for="state in states" :key="state" :aria-pressed="state === completion" @click="completion = state"
        class="h-10 rounded-full bg-(--ytv-ink)/5 px-5 text-sm font-medium text-toned transition-colors hover:text-highlighted aria-pressed:bg-inverted aria-pressed:text-inverted max-[360px]:px-4">{{ state }}</button>
    </div>
    <UAlert v-if="error" color="error" variant="subtle" class="mt-4" title="暂时无法读取账号里的播放记录" description="这台设备上的观看进度仍会保留。">
      <template #actions><UButton label="重试" color="error" variant="soft" @click="view.refresh()" /></template>
    </UAlert>
    <div v-if="busy" class="mt-6 grid gap-4"><USkeleton v-for="i in 4" :key="i" class="h-28 rounded-lg bg-muted" /></div>
    <div v-else-if="groups.length" data-history-records class="grid gap-8 pt-7 md:gap-10">
      <section v-for="group in groups" :key="group.label" :aria-label="group.label" class="grid gap-3 md:gap-5">
        <h2 class="text-xl leading-tight font-bold text-highlighted md:text-2xl">{{ group.label }}</h2>
        <ul class="grid min-w-0 gap-4 sm:grid-cols-2 md:gap-x-5 md:gap-y-7 lg:grid-cols-3 xl:grid-cols-4">
          <li v-for="item in group.records" :key="view.posterKey(item)" class="group relative grid min-w-0 grid-cols-[42%_1fr] items-center gap-x-3 gap-y-2 sm:flex sm:flex-col sm:items-start">
            <NuxtLink :to="view.watchPath(item.sourceKey, item.externalId, item.episodeKey)" :aria-label="`观看 ${item.titleName || item.externalId}`"
              class="relative isolate grid aspect-[1.55] w-full place-items-center overflow-hidden rounded-xl bg-[#22232b] text-white sm:aspect-video sm:rounded-2xl">
              <img v-if="view.posterFor(item)" :src="view.posterFor(item)" :alt="`${item.titleName || item.externalId} 海报`" loading="lazy" decoding="async" referrerpolicy="no-referrer"
                class="absolute inset-0 -z-20 size-full object-cover object-[50%_36%] transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" @error="view.failPoster(item)">
              <UIcon v-else name="i-tabler-movie" class="absolute right-3 -z-20 size-20 rotate-12 text-white/15" />
              <span class="absolute inset-0 -z-10 bg-linear-to-t from-black/85 via-black/10 to-transparent" />
              <span class="mb-4 grid size-9 place-items-center rounded-full bg-black/40 backdrop-blur-sm transition-colors group-hover:bg-white group-hover:text-black sm:mb-0 sm:size-12">
                <UIcon :name="item.completed ? 'i-tabler-refresh' : 'i-tabler-player-play-filled'" class="size-4 sm:size-5" />
              </span>
              <span class="absolute right-2 bottom-2 text-[11px] font-semibold tabular-nums sm:right-3 sm:bottom-3 sm:text-sm">
                {{ item.completed ? '已看完' : view.elapsed(item.position) }}<span v-if="!item.completed && item.duration > 0"> / {{ view.elapsed(item.duration) }}</span>
              </span>
              <span v-if="item.duration > 0" :class="progressTrack" class="absolute inset-x-0 bottom-0 bg-white/45" :aria-label="`已观看 ${view.percent(item.position, item.duration)}%`">
                <span :style="{ width: `${view.percent(item.position, item.duration)}%` }" />
              </span>
            </NuxtLink>
            <div class="grid min-w-0 gap-1.5 sm:w-full">
              <h3 class="line-clamp-2 text-base leading-tight font-bold wrap-anywhere text-highlighted group-hover:text-primary sm:line-clamp-1 sm:text-lg">
                <NuxtLink :to="view.watchPath(item.sourceKey, item.externalId, item.episodeKey)" :aria-description="item.completed ? '再次观看' : '继续观看'" :title="item.titleName || item.externalId"
                  class="before:absolute before:inset-y-0 before:right-0 before:left-[44%] sm:before:inset-x-0 sm:before:top-auto sm:before:h-[78px]">{{ item.titleName || item.externalId }}</NuxtLink>
              </h3>
              <p class="truncate text-[13px] text-toned">{{ item.episodeTitle || '上次观看' }} · {{ view.sourceName(item) }}</p>
              <time class="text-xs text-muted tabular-nums" :datetime="new Date(item.updatedAt).toISOString()">{{ view.dateFormatter.format(new Date(item.updatedAt)) }}</time>
            </div>
          </li>
        </ul>
      </section>
    </div>
    <UEmpty v-else-if="items.length" icon="i-tabler-search-off" title="没有匹配的记录" class="mt-6 border-0 bg-muted py-12">
      <template #actions><UButton label="清除筛选" color="neutral" variant="outline" @click="filter = ''; completion = '全部'" /></template>
    </UEmpty>
    <UEmpty v-else-if="!error" icon="i-tabler-history-off" title="还没有播放记录" description="看过的影片会出现在这里。" class="mt-6 border-0 bg-muted py-12">
      <template #actions><UButton to="/" label="去找片" icon="i-tabler-search" /></template>
    </UEmpty>
  </div>
</template>
