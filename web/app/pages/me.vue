<script setup lang="ts">
import { contentWidth } from '~/styles/public';

const MobileAccountPanel = defineAsyncComponent(() => import('~/components/public/mobile/AccountPanel.vue'));
const { mobile } = usePublicLayout();
const watchlist = useTemplateRef('watchlist');
useSeoMeta({ title: '我的' });
</script>

<template>
  <div :class="[contentWidth, mobile ? 'gap-6 pt-3' : 'gap-10 pt-7']" class="grid min-w-0">
    <MobileAccountPanel v-if="mobile" @watchlist="watchlist?.focusList()" />
    <h1 v-else class="sr-only">我的</h1>
    <HomeContinueWatching personal />
    <WatchlistShelf ref="watchlist" />
  </div>
</template>
