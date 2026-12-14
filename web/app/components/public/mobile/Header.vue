<script setup lang="ts">
import AccountEntry from '~/components/public/shared/AccountEntry.vue';
import SourceTrigger from '~/components/public/shared/SourceTrigger.vue';
import Brand from '~/components/public/shared/Brand.vue';
defineProps<{ siteName: string; logoUrl?: string }>();
const { loggedIn } = useAuth();
const route = useRoute();
</script>

<template>
  <header class="relative z-30 flex h-[var(--ytv-header)] items-center justify-between gap-3 px-4">
    <Brand :site-name="siteName" :logo-url="logoUrl" />
    <div class="flex items-center gap-1 text-highlighted">
      <NuxtLink to="/search" aria-label="搜索影视" class="inline-flex size-9 items-center justify-center rounded-full hover:bg-(--ytv-ink)/6">
        <UIcon name="i-tabler-search" class="size-5" />
      </NuxtLink>
      <SourceTrigger v-if="route.path !== '/me'" compact />
      <YSiteLauncher />
      <div v-if="!loggedIn && route.path === '/'" class="ml-2 [&_button]:min-h-9 [&_button]:rounded-full [&_button]:px-4"><AccountEntry /></div>
    </div>
  </header>
</template>
