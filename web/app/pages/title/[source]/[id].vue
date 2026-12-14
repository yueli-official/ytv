<script setup lang="ts">
import { UModal, USlideover } from '#components';
import EpisodeRail from '~/components/public/shared/EpisodeRail.vue';
import Synopsis from '~/components/public/shared/Synopsis.vue';
import FilmCredits from '~/components/public/shared/FilmCredits.vue';
import RelatedFilms from '~/components/public/shared/RelatedFilms.vue';
import { contentWidth } from '~/styles/public';

const { mobile } = usePublicLayout();
const view = useTitleView();
const { data, pending, error, returnTo, line, lines, movie, episodes, rangeStart, ranges, resume, nextUp, startKey, episodeProgress, posterFailed } = toRefs(view);
const busy = useMinimumLoading(pending);
const title = computed(() => data.value?.title);
const cover = computed(() => !busy.value && !posterFailed.value && title.value?.imageUrl);
const action = computed(() => resume.value ? '继续观看' : nextUp.value ? '播放下一集' : movie.value ? '播放正片' : '开始播放');
const meta = computed(() => [title.value?.year, title.value?.category, title.value?.area, title.value?.language].filter(Boolean).join(' · '));
const choicesOpen = ref(false);
const choicesLabel = computed(() => movie.value ? '选择版本' : '选集');
const countLabel = computed(() => movie.value ? episodes.value.length + ' 个版本' : episodes.value.length + ' 集');
const hasChoices = computed(() => episodes.value.length > 1);
const currentEpisode = computed(() => resume.value?.episodeKey ?? nextUp.value?.key ?? '');
watch(title, () => { choicesOpen.value = false; });
</script>

<template>
  <div class="pb-12 md:pb-16" :data-mobile-page="mobile ? 'title' : undefined">
    <UAlert v-if="error && !busy" :class="contentWidth" color="error" variant="soft" class="mt-5"
      title="影片详情暂时不可用" :description="view.ytvFailureMessage(error, '请重试，或返回搜索选择其他来源。')">
      <template #actions>
        <UButton label="重试" @click="view.refresh()" />
        <UButton :to="returnTo || '/search'" label="返回搜索" color="neutral" variant="soft" />
      </template>
    </UAlert>
    <template v-else>
      <div class="relative isolate mx-auto w-full max-w-[1120px] px-[18px] sm:w-[92%] sm:px-0 md:pt-5 lg:pt-8">
        <header class="flex min-h-14 items-center justify-between gap-3 md:mb-5">
          <NuxtLink :to="returnTo || '/'" class="-ml-2 inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-medium text-toned hover:text-highlighted">
            <UIcon name="i-tabler-chevron-left" class="size-[18px]" />{{ returnTo ? '返回搜索结果' : '发现影片' }}
          </NuxtLink>
          <WatchlistButton v-if="title && !busy && mobile" class="-mr-2" :item="title" />
        </header>

        <div v-if="busy" class="grid justify-items-center gap-6 md:grid-cols-[35%_1fr] md:items-center md:gap-14" aria-label="正在加载影片">
          <USkeleton class="aspect-2/3 w-[min(50vw,32dvh)] rounded-2xl bg-(--ytv-ink)/7 md:w-full" />
          <div class="grid w-full justify-items-center gap-4 md:justify-items-start">
            <USkeleton class="h-9 w-2/3 bg-(--ytv-ink)/7" />
            <USkeleton class="h-4 w-1/2 bg-(--ytv-ink)/7" />
            <USkeleton class="mt-3 h-12 w-full rounded-full bg-(--ytv-ink)/7 md:w-48" />
          </div>
        </div>

        <section v-else-if="title" aria-labelledby="title-name"
          class="grid min-w-0 grid-cols-1 items-center gap-y-6 pt-2 md:grid-cols-[34%_minmax(0,1fr)] md:gap-x-[7%] md:pt-0 lg:grid-cols-[32%_minmax(0,1fr)] lg:gap-x-[8%]">
          <div class="relative mx-auto aspect-2/3 w-[clamp(144px,min(52vw,32dvh),252px)] md:w-full">
            <img v-if="cover" :src="cover" referrerpolicy="no-referrer" alt="" aria-hidden="true"
              class="pointer-events-none absolute inset-0 -z-10 size-full scale-110 rounded-[30%] object-cover opacity-25 blur-[42px] dark:opacity-35 md:scale-100 md:blur-[62px]">
            <div class="grid size-full place-items-center overflow-hidden rounded-2xl bg-muted shadow-[0_12px_28px_-10px_#0005] ring-1 ring-(--ytv-ink)/10 md:rounded-[20px]">
              <img v-if="cover" :src="cover" :alt="title.name + ' 海报'" class="size-full object-cover" referrerpolicy="no-referrer"
                fetchpriority="high" @error="posterFailed = true">
              <UIcon v-else name="i-tabler-movie" class="size-12 text-muted" />
            </div>
          </div>

          <div class="flex min-w-0 flex-col items-stretch">
            <h1 id="title-name" class="text-center text-[clamp(28px,7.7vw,40px)] leading-[1.18] font-bold tracking-tight text-balance wrap-anywhere text-highlighted md:text-left md:text-[clamp(38px,4.2vw,64px)]">{{ title.name }}</h1>
            <div v-if="Number(title.score) > 0 || meta || title.remarks" class="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[13px] text-muted md:mt-4 md:justify-start md:text-[15px]">
              <span v-if="Number(title.score) > 0" class="inline-flex items-center gap-1 font-bold text-(--ytv-star) tabular-nums" title="来源评分">
                <UIcon name="i-tabler-star-filled" class="size-3.5 md:size-4" /><span class="sr-only">来源评分</span>{{ Number(title.score).toFixed(1) }}
              </span>
              <span v-if="meta" class="text-center wrap-anywhere md:text-left">{{ meta }}</span>
              <span v-if="title.remarks" class="wrap-anywhere">{{ title.remarks }}</span>
            </div>

            <div v-if="startKey !== undefined" class="mt-6 flex min-w-0 items-center gap-2.5 md:mt-8 md:gap-3">
              <NuxtLink :to="view.playbackLink(startKey)" :aria-label="action"
                class="relative inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-full bg-(--ytv-accent) px-3 text-base font-semibold whitespace-nowrap text-(--ytv-on-accent) transition-colors hover:bg-(--ytv-accent-hover) md:min-w-40 md:flex-none md:px-8">
                <UIcon name="i-tabler-player-play-filled" class="size-[17px] shrink-0" />{{ action }}
              </NuxtLink>
              <button v-if="hasChoices" type="button" :aria-label="choicesLabel" aria-haspopup="dialog" :aria-expanded="choicesOpen"
                class="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-(--ytv-ink)/7 px-5 text-[15px] font-semibold text-highlighted transition-colors hover:bg-(--ytv-ink)/12 max-[359px]:px-4 md:px-6"
                @click="choicesOpen = true">
                {{ choicesLabel }}<span class="text-[13px] font-normal text-toned tabular-nums max-[359px]:hidden">{{ countLabel }}</span>
                <UIcon name="i-tabler-chevron-down" class="size-4 text-toned" />
              </button>
              <WatchlistButton v-if="!mobile" :item="title" />
            </div>
            <p v-else class="mt-5 text-sm text-toned">这个来源暂时无法播放，试试其他来源。</p>
            <div v-if="resume || nextUp" class="mt-3 flex flex-wrap items-center justify-center gap-2 text-[13px] wrap-anywhere text-muted tabular-nums md:justify-start">
              <template v-if="resume">
                <span v-if="resume.duration" class="h-1 w-16 shrink-0 overflow-hidden rounded-full bg-(--ytv-ink)/15">
                  <span class="block h-full rounded-full bg-(--ytv-brand)" :style="{ width: Math.min(100, 100 * resume.position / resume.duration) + '%' }" />
                </span>
                上次看到 <span>{{ resume.episodeTitle }} · {{ view.resumeTime }}</span>
              </template>
              <span v-else>接着看 {{ nextUp?.title }}</span>
            </div>

            <FilmCredits v-if="title.directors || title.actors" class="mt-5 max-w-[42rem] text-left" :title="title" />
            <section v-if="title.summary" aria-label="剧情简介" class="mt-4 max-w-[38rem] md:mt-5">
              <Synopsis compact :text="title.summary" />
            </section>

            <div class="mt-5 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-(--ytv-line) pt-3 md:mt-7 md:pt-4">
              <NuxtLink :to="{ path: '/search', query: { q: title.name } }" :aria-label="mobile ? '换源' : '查找其他来源'"
                class="group inline-flex min-h-10 max-w-full items-center gap-2 text-[13px] text-muted hover:text-highlighted md:text-sm">
                <span class="truncate" :title="title.sourceName">{{ title.sourceName }}</span>
                <span class="inline-flex shrink-0 items-center gap-1 text-toned group-hover:text-primary">
                  <UIcon name="i-tabler-switch-horizontal" class="size-4" />换源
                </span>
              </NuxtLink>
              <USelect v-if="mobile && lines.length > 1" :model-value="line?.key" :items="lines.map(l => ({ label: l.name, value: l.key }))"
                aria-label="播放线路" variant="ghost" class="ml-auto max-w-[55%] text-[13px]" @update:model-value="value => view.selectLine(String(value))" />
              <div v-else-if="lines.length > 1" role="group" aria-label="播放线路" class="ml-auto flex max-w-full items-center gap-1 overflow-x-auto">
                <button v-for="item in lines" :key="item.key" type="button" :aria-pressed="line?.key === item.key"
                  class="min-h-10 shrink-0 rounded-full px-3 text-sm font-medium text-muted hover:text-highlighted focus-visible:-outline-offset-2 aria-pressed:bg-(--ytv-ink)/7 aria-pressed:text-highlighted"
                  @click="view.selectLine(item.key)">{{ item.name }}</button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <RelatedFilms v-if="title?.category && !busy" :key="JSON.stringify([title.sourceKey, title.externalId])" :class="contentWidth" :title="title" />
      <component :is="mobile ? USlideover : UModal" v-if="title && !busy && hasChoices" v-model:open="choicesOpen"
        v-bind="mobile ? { side: 'bottom' as const } : {}"
        :title="choicesLabel" :description="title.name"
        :ui="{
          overlay: 'bg-black/55 backdrop-blur-sm',
          content: ['ytv-public divide-y-0 bg-default text-default shadow-2xl ring-(--ytv-line)', mobile ? 'max-h-[86dvh] rounded-t-[24px] pb-[env(safe-area-inset-bottom)]' : 'max-w-[760px] rounded-[24px] sm:max-h-[85dvh]'].join(' '),
          header: 'min-h-0 shrink-0 px-5 pt-5 pb-3 sm:px-6',
          title: 'text-xl font-bold tracking-tight text-highlighted',
          description: 'sr-only',
          body: 'flex min-h-0 flex-col gap-3 overflow-hidden px-5 pt-1 pb-6 sm:px-6 sm:pt-1 sm:pb-6'
        }">
        <template #body>
          <div class="flex shrink-0 items-center justify-between gap-2 text-sm text-muted">
            <span class="truncate">{{ title.name }} · {{ countLabel }}</span>
            <USelect v-if="ranges.length > 1" v-model="rangeStart" :items="ranges" aria-label="选集范围" class="w-32 shrink-0" />
          </div>
          <EpisodeRail mode="detail" :movie="movie" :episodes="episodes" :episode-key="currentEpisode"
            :progress="episodeProgress" :range="rangeStart" :playback-link="view.playbackLink" class="min-h-0 overflow-y-auto"
            @select="choicesOpen = false" />
        </template>
      </component>
    </template>
  </div>
</template>
