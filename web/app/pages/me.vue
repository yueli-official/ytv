<script setup lang="ts">
import type { AccountMenuAction } from '@yueli/ui/account-menu/pattern';
import { AccountPageTemplate } from '@yueli/ui/templates';
import AccountEntry from '~/components/public/shared/AccountEntry.vue';
import { contentWidth } from '~/styles/public';

const watchlist = useTemplateRef('watchlist');
const sourceSettingsOpen = useState('ytv-source-settings-open', () => false);
const { selected, ready: sourcesReady } = useViewerSourcePreferences();
const { user, loggedIn, logout } = useAuth();
const accountOrigin = useRuntimeConfig().public.accountUrl;
const avatar = computed(() => accountMediaUrl(user.value?.avatar, accountOrigin));

useSeoMeta({ title: '我的' });
const api = useYtvApi();
const { data: siteMeta } = useNuxtData<Awaited<ReturnType<typeof api.meta>>>('ytv-site-meta');
const { data: canManage } = await useAsyncData('ytv-account-management', async () =>
  loggedIn.value ? api.adminSession().then(session => session.allowed).catch(() => false) : false,
  { server: false, watch: [loggedIn] }
);
const actions = computed<AccountMenuAction[]>(() => [
  { label: '播放历史', icon: 'i-tabler-history', to: '/history' },
  ...(loggedIn.value ? [{ label: '我的片单', icon: 'i-tabler-movie', onSelect: () => watchlist.value?.focusList() }] : []),
  {
    label: '来源设置', icon: 'i-tabler-adjustments-horizontal',
    description: sourcesReady.value ? `已选 ${selected.value.length} 个片源` : undefined,
    onSelect: () => { sourceSettingsOpen.value = true; },
  },
  ...(loggedIn.value && canManage.value ? [{ label: '控制台', description: '管理当前站点的内容', icon: 'i-tabler-layout-dashboard', to: '/manage' }] : []),
]);
const accountActions = [
  { label: '我的钱包', description: '查看余额与消费记录', icon: 'i-tabler-wallet', to: new URL('/wallet', accountOrigin).href },
  { label: '用户设置', description: '管理个人信息与账号安全', icon: 'i-tabler-user-cog', to: accountOrigin },
];
const accountMessages = {
  currentUser: '个人信息', currentSite: '当前站点：', role: '角色：', siteFeatures: '站点功能',
  generalFeatures: '通用功能', logout: '退出登录', actionFailed: '操作未完成，请稍后重试。',
};
</script>

<template>
  <div :class="contentWidth" class="grid items-start gap-6 pt-3 md:pt-7 lg:grid-cols-[minmax(20rem,30%)_minmax(0,1fr)] lg:gap-10">
    <div class="mx-auto w-full min-w-0 max-w-2xl [--ui-bg:var(--ytv-panel)]">
      <AccountPageTemplate v-if="loggedIn" :name="user?.name" :email="user?.email" :avatar-url="avatar"
        :site="{ label: siteMeta?.name || 'YTV', role: canManage ? '管理员' : '用户' }"
        :context-actions="actions" :utility-actions="accountActions" :logout="logout" :messages="accountMessages" />
      <UCard v-else>
        <template #header>
          <div class="flex items-center justify-between gap-3">
            <UUser name="访客" description="登录后同步进度和片源偏好" />
            <AccountEntry />
          </div>
        </template>
        <UButton v-for="action in actions" :key="action.label" :to="action.to" :icon="action.icon"
          trailing-icon="i-tabler-chevron-right" block variant="ghost" color="neutral" class="min-h-11"
          :ui="{ trailingIcon: 'ms-auto' }" @click="action.onSelect?.($event)">
          {{ action.label }}
        </UButton>
      </UCard>
    </div>
    <div class="grid min-w-0 gap-6 md:gap-8">
      <HomeContinueWatching personal />
      <WatchlistShelf ref="watchlist" />
    </div>
  </div>
</template>
