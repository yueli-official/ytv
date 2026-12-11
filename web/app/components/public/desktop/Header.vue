<script setup lang="ts">
import type { AccountMenuAction } from '@yueli/ui/account-menu/pattern';
defineProps<{siteName:string;logoUrl?:string;accountActions:readonly AccountMenuAction[]}>();
const emit=defineEmits<{sources:[]}>();
const route=useRoute();
const navigation=[{label:'发现',to:'/'},{label:'播放历史',to:'/history'}];
function openSourceSettings(){emit('sources');}
const { loggedIn: headerLoggedIn } = useAuth();
</script>
<template>
      <header class="relative z-30 border-b border-(--ytv-line) bg-[#080b10e8]">
        <div data-topbar class="mx-auto w-[calc(100%-32px)] sm:w-[min(92%,1600px)] flex min-h-[70px] flex-wrap items-center gap-x-5 gap-y-3 py-3 md:flex-nowrap md:gap-6 md:py-0 min-[68.8125rem]:gap-12">
          <NuxtLink to="/" class="shrink-0 text-[28px] font-[750] tracking-[-.04em] text-primary no-underline sm:text-[34px] inline-flex items-center gap-2" :aria-label="`${siteName} 首页`"><img v-if="logoUrl" :src="logoUrl" alt="" width="32" height="32" class="size-8 shrink-0 object-contain" />{{ siteName }}</NuxtLink>
          <nav class="flex gap-4 self-stretch sm:gap-5.5 min-[68.8125rem]:gap-8" aria-label="主导航">
            <NuxtLink v-for="item in navigation" :key="item.to" :to="item.to" :aria-current="route.path === item.to ? 'page' : undefined" class="relative flex min-h-11 items-center whitespace-nowrap text-[14px] text-[#d1d9e0] no-underline hover:text-white max-sm:last:hidden sm:text-[16px] aria-[current=page]:text-white aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-0 aria-[current=page]:after:bottom-[5px] aria-[current=page]:after:h-[3px] aria-[current=page]:after:rounded-[3px] aria-[current=page]:after:bg-primary">{{ item.label }}</NuxtLink>
          </nav>
          <div class="order-3 ml-auto min-w-[140px] flex-1 basis-full md:order-none md:max-w-[550px] md:basis-0"><SearchCommand compact history-popover :show-submit="route.path === '/search'" :initial-value="route.path === '/search' ? String(route.query.q || '') : ''" :initial-sources="route.path === '/search' ? String(route.query.sources || '').split(',').filter(Boolean) : undefined" /></div>
          <div class="ml-auto flex items-center gap-0.5 sm:gap-3.5 min-[68.8125rem]:gap-2">
            <button type="button" aria-label="来源设置" class="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap text-[16px] text-[#e1e7ed] max-sm:w-[30px] max-[68.8125rem]:[&>span:last-child]:hidden" @click="openSourceSettings"><UIcon name="i-tabler-adjustments-horizontal" class="size-5" /><span>来源设置</span></button>
            <YSiteLauncher />
            <ConsumerAccountControl :trigger-mode="headerLoggedIn ? 'collapsed' : 'inline'" :context-actions="accountActions" />
          </div>
        </div>
      </header>
</template>
