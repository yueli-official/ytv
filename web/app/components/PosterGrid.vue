<script setup lang="ts">
import type { SearchGroup } from '~/types/ytv';
import FilmPoster from '~/components/public/shared/FilmPoster.vue';
import { posterGrid } from '~/styles/public';

defineProps<{ groups: SearchGroup[] }>();
function updateLabel(remarks: string) {
  return remarks?.replace(/^(更新至|更新到)(\d{4})(\d{2})(\d{2})期$/, '$3/$4 更新');
}
</script>

<template>
  <ul :class="posterGrid" aria-label="来源更新列表" data-poster-grid>
    <li v-for="group in groups" :key="group.key" class="min-w-0">
      <NuxtLink v-if="group.candidates[0]" :to="`/title/${encodeURIComponent(group.candidates[0].sourceKey)}/${encodeURIComponent(group.candidates[0].externalId)}`"
        class="group block rounded-xl no-underline" :title="group.title">
        <FilmPoster :title="group.title" :image="group.candidates[0].imageUrl" :badge="updateLabel(group.candidates[0].remarks)">
          <UIcon name="i-tabler-player-play-filled" class="size-5" />
        </FilmPoster>
        <h3 class="mt-2 truncate text-[14px] font-semibold text-highlighted group-hover:text-primary md:mt-2.5 md:text-[15px]">{{ group.title }}</h3>
        <p class="mt-0.5 truncate text-xs text-muted md:text-[13px]">
          {{ [group.year, group.category].filter(Boolean).join(' · ') }}<span v-if="group.candidates[0].sourceName"
            :class="(group.year || group.category) && 'max-md:sr-only'">{{ group.year || group.category ? ' · ' : '' }}{{ group.candidates[0].sourceName }}</span>
        </p>
      </NuxtLink>
    </li>
  </ul>
</template>
