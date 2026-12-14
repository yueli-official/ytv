<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import type { TitleResponse } from '~/types/ytv';
import type { PlaybackProgressRecord } from '~/utils/progress';
import { episodeList } from '~/utils/title-lines';

const props = defineProps<{
  episodes: TitleResponse['episodes'];
  episodeKey: string;
  movie: boolean;
  playbackLink: (key: string) => RouteLocationRaw;
  progress?: ReadonlyMap<string, PlaybackProgressRecord>;
  range?: number;
  reverse?: boolean;
  mode: 'grid' | 'panel' | 'sidebar' | 'detail' | 'strip';
}>();
const emit = defineEmits<{ select: [key: string] }>();
const strip = computed(() => props.mode === 'strip');
const list = useTemplateRef<HTMLElement>('list');
const layout = computed(() => episodeList(props.episodes, props.movie));
const entries = computed(() => {
  const start = props.range ?? 0;
  const page = strip.value ? props.episodes : props.episodes.slice(start, start + 50);
  const ordered = props.reverse ? [...page].reverse() : page;
  return ordered.map(episode => {
    const history = props.progress?.get(episode.key);
    const current = props.episodeKey === episode.key;
    const completed = !!history?.completed && history.position > 0;
    const percent = history && !completed && history.position > 5 && history.duration > 0
      ? Math.min(100, Math.round(history.position * 100 / history.duration)) : 0;
    const status = completed ? '已看完' : percent ? `已看 ${percent}%` : '';
    const label = layout.value.label(episode.title);
    const detailed = !layout.value.titled && props.mode === 'grid' && props.episodes.length <= 5;
    return { ...episode, current, completed, percent, status, label, display: detailed ? episode.title.trim() : label };
  });
});

// Reveal the current item locally so the page and the player stay in place.
function revealCurrent() {
  const container = list.value;
  if (!container) return;
  const current = container.querySelector<HTMLElement>('[aria-current]');
  if (strip.value) {
    container.scrollLeft = current ? current.offsetLeft - (layout.value.titled ? 0 : (container.clientWidth - current.offsetWidth) / 2) : 0;
    return;
  }
  const offset = current ? current.offsetTop : 0;
  container.scrollTop = current && offset + current.offsetHeight > container.clientHeight
    ? offset - (container.clientHeight - current.offsetHeight) / 2 : 0;
}
watch(list, (container, _, onCleanup) => {
  if (!container) return;
  const observer = new ResizeObserver(revealCurrent);
  observer.observe(container);
  onCleanup(() => observer.disconnect());
}, { flush: 'post' });
watch(() => [props.episodeKey, props.range, props.reverse, props.mode], revealCurrent, { flush: 'post' });

function navigate(event: KeyboardEvent) {
  if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
  const element = event.target;
  if (!(element instanceof HTMLAnchorElement) || !list.value) return;
  const links = Array.from(list.value.querySelectorAll('a'));
  const index = links.indexOf(element);
  const first = links[0];
  if (index < 0 || !first) return;
  const columns = links.findIndex(link => link.offsetTop !== first.offsetTop);
  let target: number;
  switch (event.key) {
    case 'ArrowRight': target = index + 1; break;
    case 'ArrowLeft': target = index - 1; break;
    case 'ArrowUp': if (columns < 1) return; target = index - columns; break;
    case 'ArrowDown': if (columns < 1) return; target = index + columns; break;
    case 'Home': target = 0; break;
    case 'End': target = links.length - 1; break;
    default: return;
  }
  event.preventDefault();
  links[target]?.focus();
}
</script>

<template>
  <nav ref="list" aria-label="选择剧集" @keydown="navigate"
    class="relative min-w-0 content-start overscroll-contain"
    :class="strip ? 'ytv-horizontal flex snap-x gap-2' : [
      'grid [scrollbar-color:var(--ytv-line)_transparent] [scrollbar-width:thin]',
      (mode === 'sidebar' || mode === 'panel') && 'min-h-0 flex-1 overflow-y-auto',
      mode === 'sidebar' ? 'gap-1.5' : 'gap-2',
      (mode === 'detail' || mode === 'grid') && layout.titled && entries.length > 10 && 'max-h-[max(304px,48dvh)] overflow-y-auto lg:max-h-[396px]',
      layout.titled ? (mode === 'panel' || mode === 'sidebar' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3') :
        (mode === 'panel' ? 'grid-cols-4' : mode === 'sidebar' ? 'grid-cols-5' : 'grid-cols-5 sm:grid-cols-8 xl:grid-cols-10')
    ]">
    <NuxtLink v-for="episode in entries" :key="episode.key" data-player-episode-row :to="playbackLink(episode.key)"
      :aria-label="movie ? episode.label : mode === 'detail' && episode.current ? episode.title + '，继续观看' : episode.title" :aria-current="episode.current ? mode === 'detail' ? 'true' : 'page' : undefined"
      :aria-description="episode.status || undefined" :title="[episode.title, episode.status].filter(Boolean).join(' · ')"
      class="relative flex min-w-0 items-center gap-1.5 overflow-hidden leading-snug font-medium tabular-nums no-underline transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
      :class="[
        strip && ['shrink-0', layout.titled ? 'w-40 snap-start' : 'min-w-14 snap-center px-2'],
        mode === 'sidebar' ? 'min-h-10 rounded-lg text-sm' : 'min-h-11 rounded-[11px] text-[15px]',
        layout.titled ? 'justify-start px-3.5 py-2 text-left text-sm' : 'justify-center whitespace-nowrap',
        !layout.titled && episode.display.length > 3 && 'gap-1 max-sm:text-[13px]',
        !episode.current && 'ring-1 ring-(--ytv-ink)/6 ring-inset',
        episode.current ? 'bg-(--ytv-accent) font-bold text-(--ytv-on-accent)' :
          mode === 'panel' ? 'bg-white/9 font-semibold text-highlighted hover:bg-white/15 active:bg-white/20' :
          ['text-toned hover:bg-(--ytv-ink)/12 hover:text-highlighted', mode === 'sidebar' ? 'bg-white/7' : 'bg-muted']
      ]" @click="emit('select', episode.key)">
      <span v-if="episode.current && mode !== 'detail'" aria-hidden="true" class="inline-flex h-3 shrink-0 items-center gap-[2px] [&>i]:w-[2.5px] [&>i]:rounded-full [&>i]:bg-current">
        <i class="h-1/2" /><i class="h-full" /><i class="h-3/4" />
      </span>
      <UIcon v-else-if="mode === 'detail' && (episode.current || movie)" name="i-tabler-player-play-filled" class="size-3.5 shrink-0" />
      <span class="wrap-anywhere" :class="[strip && 'line-clamp-2', episode.completed && !episode.current && 'text-muted']">{{ episode.display }}</span>
      <UIcon v-if="episode.completed && !episode.current" name="i-tabler-check" class="size-3.5 shrink-0 text-muted" :class="!layout.titled && 'absolute top-1 right-1 size-2.5'" />
      <span v-if="episode.percent && (!episode.current || mode === 'detail')" aria-hidden="true" class="absolute inset-x-1.5 h-[3px] overflow-hidden rounded-full bg-current/15" :class="mode === 'panel' ? 'bottom-1' : 'bottom-0'">
        <span class="block h-full rounded-full" :class="episode.current ? 'bg-current' : 'bg-(--ytv-brand)'" :style="{ width: episode.percent + '%' }" />
      </span>
    </NuxtLink>
  </nav>
</template>
