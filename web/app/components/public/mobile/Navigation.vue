<script setup lang="ts">
import { MobileBottomNav, type MobileBottomNavItem } from '@yueli/ui/navigation/mobile-bottom-nav';

const route = useRoute();
const mobileNavigation = computed<MobileBottomNavItem[]>(() => [
  { id: 'home', label: '发现', icon: route.path === '/' ? 'i-tabler-home-filled' : 'i-tabler-home', to: '/', active: route.path === '/' },
  { id: 'browse', label: '搜索', icon: 'i-tabler-search', to: '/search', active: route.path === '/search' },
  { id: 'history', label: '历史', icon: 'i-tabler-history', to: '/history', active: route.path === '/history' },
  { id: 'account', label: '我的', icon: route.path === '/me' ? 'i-tabler-user-filled' : 'i-tabler-user', to: '/me', active: route.path === '/me' },
]);
</script>

<template>
  <MobileBottomNav :items="mobileNavigation" label="移动主导航" />
</template>
