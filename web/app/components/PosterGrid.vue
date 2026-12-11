<script setup lang="ts">
import type { SearchGroup } from "~/types/ytv";

defineProps<{ groups: SearchGroup[] }>();

function hideBrokenImage(event: Event) {
  (event.currentTarget as HTMLImageElement).hidden = true;
}
</script>

<template>
  <ul class="grid auto-cols-[80%] grid-flow-col snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1.5 [scrollbar-color:#304453_transparent] sm:auto-cols-[calc((100%-14px)/2)] md:auto-cols-[calc((100%-42px)/4)]" tabindex="0" aria-label="来源更新列表，可横向滚动" role="list" data-poster-grid>
    <li v-for="group in groups" :key="group.key" class="min-w-0">
      <NuxtLink v-if="group.candidates[0]" :to="`/title/${encodeURIComponent(group.candidates[0].sourceKey)}/${encodeURIComponent(group.candidates[0].externalId)}`" class="flex h-full snap-start items-center gap-4.5 rounded-[9px] border border-(--ytv-line) bg-(--ytv-panel) p-2 text-inherit no-underline hover:border-primary/44">
        <div class="relative grid aspect-2/3 place-items-center overflow-hidden rounded-[7px] bg-muted w-[68px] shrink-0 sm:w-[78px]">
          <UIcon name="i-tabler-photo-off" class="absolute size-6 text-white/30" />
          <img v-if="group.candidates[0].imageUrl" :src="group.candidates[0].imageUrl" :alt="`${group.title} 海报`" class="absolute inset-0 size-full object-cover transition-transform duration-200 motion-reduce:transition-none" loading="lazy" referrerpolicy="no-referrer" @error="hideBrokenImage">
        </div>
        <div class="min-w-0 space-y-2"><h3 class="line-clamp-2 text-base font-semibold leading-6">{{ group.title }}</h3><p class="truncate text-base text-white/70">{{ group.candidates[0].sourceName }}</p></div>
      </NuxtLink>
    </li>
  </ul>
</template>
