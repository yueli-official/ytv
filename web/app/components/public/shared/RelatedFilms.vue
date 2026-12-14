<script setup lang="ts">
import type { SearchCandidate } from '~/types/ytv';
import { creditNames } from '../../../../shared/seo';
import { sectionTitle } from '~/styles/public';
import FilmRail from './FilmRail.vue';
import FilmPoster from './FilmPoster.vue';

const props = defineProps<{ title: SearchCandidate }>();
const api = useYtvApi();
const region = useTemplateRef('region');
const { data, error, status, execute } = useAsyncData(
  () => 'ytv-related-' + JSON.stringify([props.title.sourceKey, props.title.externalId]),
  () => api.related(props.title.sourceKey, props.title.externalId),
  { immediate: false },
);
const names = (text: string | undefined) => new Set(creditNames(text));
const matches = computed(() => {
  const actors = names(props.title.actors);
  const directors = names(props.title.directors);
  return (data.value?.items ?? []).map(item => {
    const actor = [...names(item.actors)].find(name => actors.has(name));
    const director = [...names(item.directors)].find(name => directors.has(name));
    return {
      item, credit: actor ? actor + ' 主演' : director ? director + ' 导演' : '',
      weight: Number(!!actor) * 2 + Number(!!director) + Number(item.area === props.title.area) * 0.5,
    };
  }).sort((a, b) => b.weight - a.weight);
});
onMounted(() => {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    void execute();
  }, { rootMargin: '0px 0px 240px' });
  if (region.value) observer.observe(region.value);
  onBeforeUnmount(() => observer.disconnect());
});
</script>

<template>
  <div ref="region" class="min-w-0">
    <section v-if="matches.length" class="mt-7 min-w-0 md:mt-10" aria-labelledby="related-title">
      <h2 id="related-title" class="mb-4" :class="sectionTitle">更多{{ title.category }}</h2>
      <FilmRail as="ul" label="相关影片" poster :key="title.sourceKey + ':' + title.externalId"
        class="auto-cols-[31%] pb-2 sm:auto-cols-[22%] md:auto-cols-[calc((100%-4rem)/5)] lg:auto-cols-[calc((100%-5rem)/6)] xl:auto-cols-[calc((100%-6rem)/7)]">
        <li v-for="{ item, credit } in matches" :key="item.externalId" class="min-w-0 snap-start">
          <NuxtLink :to="'/title/' + encodeURIComponent(item.sourceKey) + '/' + encodeURIComponent(item.externalId)" class="group block rounded-xl focus-visible:-outline-offset-2">
            <FilmPoster :title="item.name" :image="item.imageUrl" :score="item.score">
              <UIcon name="i-tabler-player-play-filled" class="size-5" />
            </FilmPoster>
            <h3 class="mt-2 truncate text-sm font-semibold text-highlighted group-hover:text-primary md:text-base" :title="item.name">{{ item.name }}</h3>
            <p class="mt-0.5 truncate text-xs text-muted md:text-[13px]">{{ credit || [item.year, item.remarks].filter(Boolean).join(' · ') }}</p>
          </NuxtLink>
        </li>
      </FilmRail>
    </section>
    <p v-else-if="error" role="status" class="mt-5 text-sm text-muted">相关影片暂时无法加载<button type="button" class="ml-3 min-h-10 text-primary" @click="execute()">重试</button></p>
    <div v-else-if="status === 'pending'" role="status" aria-label="加载相关影片" class="mt-6 grid grid-cols-3 gap-3 md:grid-cols-6">
      <USkeleton v-for="n in 6" :key="n" class="aspect-2/3 rounded-xl bg-muted max-md:nth-[n+4]:hidden" />
    </div>
  </div>
</template>
