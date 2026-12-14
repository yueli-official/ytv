<script setup lang="ts">
defineProps<{ siteName: string; logoUrl?: string }>();
</script>

<template>
  <NuxtLink to="/" :aria-label="siteName === 'YTV' ? '月离TV · YTV 首页' : `${siteName} 首页`" :title="siteName === 'YTV' ? '月离TV' : siteName"
    class="inline-flex min-w-0 shrink-0 items-center gap-2 text-[22px] font-extrabold tracking-tight text-highlighted">
    <svg v-if="!logoUrl && siteName === 'YTV'" viewBox="0 0 116 36" aria-hidden="true" class="h-[24px] w-auto fill-(--ytv-brand) md:h-[30px]">
      <path fill-rule="evenodd" d="M0 8a8 8 0 0 1 8-8h20a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8zm10 1 7 12-4 8h6L30 9h-6l-4 7-4-7z"/>
      <path class="fill-(--ytv-ink)" d="M42 5h9l5 10 5-10h9L60 22v9h-8v-9zM70 5h21v7h-6v19h-8V12h-7zM92 5h8l4 16 4-16h8l-8 26h-8z"/>
    </svg>
    <template v-else>
      <img v-if="logoUrl" :src="logoUrl" width="30" height="30" alt="" class="size-7 shrink-0 object-contain md:size-[30px]">
      <span class="max-w-28 truncate">{{ siteName }}</span>
    </template>
  </NuxtLink>
</template>
