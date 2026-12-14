<script setup lang="ts">
import type { AccountMenuAction } from '@yueli/ui/account-menu/pattern';
import AccountEntry from '~/components/public/shared/AccountEntry.vue';
import SourceTrigger from '~/components/public/shared/SourceTrigger.vue';
import Brand from '~/components/public/shared/Brand.vue';
import { pageWidth } from '~/styles/public';

defineProps<{ siteName: string; logoUrl?: string }>();
const { history, wallet, management } = useViewerAccountActions();
const accountActions = computed<AccountMenuAction[]>(() => [
  { label: '我的片单', icon: 'i-tabler-movie', to: '/me', shortcut: 'collection' },
  { ...history, shortcut: 'history' },
  { ...wallet, shortcut: 'wallet' },
  ...(management.value ? [management.value] : []),
]);
const route = useRoute();
const navigation = [{ label: '发现', to: '/' }, { label: '播放历史', to: '/history' }, { label: '我的', to: '/me' }];
</script>

<template>
  <header class="relative z-30">
    <div data-topbar :class="pageWidth" class="flex h-[var(--ytv-header)] items-center gap-5 lg:grid lg:grid-cols-[auto_minmax(190px,440px)_auto] lg:justify-between lg:gap-6">
      <div class="flex shrink-0 items-center gap-4 lg:gap-7 xl:gap-11">
        <Brand :site-name="siteName" :logo-url="logoUrl" />
        <nav class="flex shrink-0 items-center gap-4 lg:gap-6 xl:gap-8" aria-label="主导航">
          <NuxtLink v-for="item in navigation" :key="item.to" :to="item.to"
            class="relative inline-flex h-10 items-center whitespace-nowrap text-sm font-medium xl:text-[15px] text-toned transition-colors hover:text-highlighted aria-[current=page]:font-bold aria-[current=page]:text-highlighted aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-[30%] aria-[current=page]:after:bottom-0 aria-[current=page]:after:h-[3px] aria-[current=page]:after:rounded-full aria-[current=page]:after:bg-(--ytv-brand)">
            {{ item.label }}
          </NuxtLink>
        </nav>
      </div>
      <div class="mx-auto w-full min-w-0 max-w-[442px] flex-1">
        <SearchCommand history-popover :initial-value="route.path === '/search' ? String(route.query.q || '') : ''" />
      </div>
      <div class="flex shrink-0 items-center justify-end gap-2 lg:gap-3">
        <AccountEntry :actions="accountActions" />
        <YSiteLauncher />
        <SourceTrigger />
      </div>
    </div>
  </header>
</template>
