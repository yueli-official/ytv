<script setup lang="ts">
import { AccountPageTemplate } from '@yueli/ui/templates';
import { contentWidth } from '~/styles/public';

const { mobile, ready } = usePublicLayout();
const sourceSettingsOpen = useState('ytv-source-settings-open', () => false);
const { selected, ready: sourcesReady } = useViewerSourcePreferences();
const accountOpen = ref(false);
const { user, loggedIn, renewalIssue, login, logout } = useAuth();
const accountOrigin = useRuntimeConfig().public.accountUrl;
const avatar = computed(() => accountMediaUrl(user.value?.avatar, accountOrigin));
const displayName = computed(() => user.value?.name?.trim());

useSeoMeta({ title: '我的' });
const api = useYtvApi();
const { data: siteMeta } = useNuxtData<Awaited<ReturnType<typeof api.meta>>>('ytv-site-meta');
const { data: canManage } = await useAsyncData('ytv-account-management', async () =>
  loggedIn.value ? api.adminSession().then(session => session.allowed).catch(() => false) : false,
  { server: false, watch: [loggedIn] }
);
const shortcut = 'flex min-h-14 flex-col items-center justify-center gap-1.5 text-[13px] font-medium text-highlighted hover:text-primary lg:flex-row lg:justify-start lg:gap-3 lg:text-[15px]';
const actions = computed(() => [
  { label: '播放历史', icon: 'i-tabler-history', to: '/history' },
  ...(canManage.value ? [{ label: '控制台', description: '管理当前站点的内容', icon: 'i-tabler-layout-dashboard', to: '/manage' }] : []),
]);
const accountActions = [
  { label: '我的钱包', description: '查看余额与消费记录', icon: 'i-tabler-wallet', to: new URL('/wallet', accountOrigin).href },
  { label: '用户设置', description: '管理个人信息与账号安全', icon: 'i-tabler-user-cog', to: accountOrigin },
];
const accountMessages = {
  currentUser: '个人信息', currentSite: '当前站点：', role: '角色：', siteFeatures: '站点功能',
  generalFeatures: '通用功能', logout: '退出登录', actionFailed: '操作未完成，请稍后重试。',
};

function openAccount() {
  if (loggedIn.value) accountOpen.value = true;
  else login();
}
</script>

<template>
  <div :class="contentWidth" class="ytv-surface grid items-start gap-7 pt-3 pb-12 md:gap-9 md:pt-7 lg:grid-cols-[minmax(260px,25%)_minmax(0,1fr)] lg:gap-12" :data-ready="ready">
    <aside class="min-w-0 lg:sticky lg:top-6">
      <div class="mb-4 flex items-center justify-between md:mb-6">
        <h1 class="text-[26px] leading-tight font-bold tracking-tight text-highlighted md:text-[32px]">我的</h1>
        <YSiteLauncher v-if="mobile" />
      </div>
      <ConsumerAccountControl v-if="renewalIssue && !loggedIn" />
      <button v-else type="button" :aria-label="loggedIn ? '账号设置' : '登录'" :aria-haspopup="loggedIn ? 'dialog' : undefined"
        class="ytv-media group relative isolate flex min-h-[130px] w-full items-center gap-4 overflow-hidden rounded-[22px] bg-[#20212b] p-5 text-left text-white lg:min-h-64 lg:flex-col lg:items-start lg:justify-end lg:p-6"
        @click="openAccount">
        <div class="absolute inset-0 -z-10 overflow-hidden bg-[radial-gradient(ellipse_at_100%_0%,var(--ytv-accent)_0%,#73521b_26%,#28231c_54%,#191a20_82%)]">
          <svg class="absolute -top-4 -right-10 h-[125%] rotate-[-21deg] text-white/10 transition-transform duration-500 motion-safe:group-hover:translate-x-2" viewBox="0 0 220 252" fill="none" aria-hidden="true">
            <path d="M105-40v335m0-333V295" stroke="currentColor" stroke-width="144" />
            <path d="M47-35v330M163-35v330" stroke="#17130b" opacity=".25" stroke-width="13" stroke-dasharray="13 11"/>
            <path d="M66 0h78v77H66zm0 87h78v78H66zm0 88h78v78H66z" fill="#17130b" opacity=".29" />
          </svg>
        </div>
        <UAvatar v-if="avatar" :src="avatar" alt="" aria-hidden="true" class="size-16 ring-2 ring-white/40 lg:size-20" />
        <span v-else aria-hidden="true" class="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-[#ffe7a8] ring-2 ring-white/40 lg:size-20">
          <svg viewBox="0 0 72 72" class="size-full" fill="none">
            <path d="M5 75Q10 55 36 55t31 20" class="fill-(--ytv-brand)"/>
            <g transform="rotate(-9 36 37)">
              <path d="M14 39a22 22 0 0 1 44 0v4a22 18 0 0 1-44 0z" fill="#fff7e7"/>
              <path d="M9 32h55" stroke="#15141b" stroke-width="5" stroke-linecap="round"/>
              <path d="M12 32h22q0 15-11 15T12 32m26 0h22q0 15-11 15T38 32" fill="#15141b"/>
              <path d="m18 40 4-4m22 4 4-4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
              <path d="M31 50q6 6 12 0" stroke="#15141b" stroke-linecap="round" stroke-width="2.6"/>
            </g>
          </svg>
        </span>
        <span class="flex min-w-0 flex-col gap-1 lg:max-w-full">
          <span class="inline-flex items-center gap-1">
            <span class="truncate text-[21px] font-bold">{{ loggedIn ? displayName || '账号设置' : '登录' }}</span>
            <UIcon name="i-tabler-chevron-right" class="size-5 shrink-0" />
          </span>
          <span v-if="!loggedIn" class="text-[13px] text-white/80">同步进度和片源偏好</span>
          <span v-else-if="displayName" class="text-[13px] text-white/80">账号设置</span>
        </span>
      </button>
      <div class="mt-3 grid grid-cols-2 divide-x divide-(--ytv-line) rounded-[18px] bg-muted py-3 ring-1 ring-(--ytv-ink)/5 lg:mt-5 lg:grid-cols-1 lg:divide-x-0 lg:divide-y lg:px-4 lg:py-1">
        <NuxtLink to="/history" :class="shortcut">
          <UIcon name="i-tabler-history" class="size-[22px]" />播放历史
          <UIcon name="i-tabler-chevron-right" class="ml-auto hidden size-4 text-muted lg:block" />
        </NuxtLink>
        <button type="button" aria-label="来源设置" aria-haspopup="dialog" :aria-expanded="sourceSettingsOpen" @click="sourceSettingsOpen = true" :class="shortcut">
          <UIcon name="i-tabler-adjustments-horizontal" class="size-[22px]" />来源设置
          <span v-if="sourcesReady" class="ml-auto hidden text-xs text-muted lg:block">已选 {{ selected.length }}</span>
        </button>
      </div>
    </aside>
    <div class="grid min-w-0 gap-8 md:gap-10">
      <HomeContinueWatching personal />
      <WatchlistShelf />
    </div>
    <USlideover v-if="loggedIn" v-model:open="accountOpen" title="账号设置" :side="mobile ? 'bottom' : 'right'"
      :ui="{ content: ['ytv-public bg-default text-default', mobile ? 'max-h-[90dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)]' : 'w-full max-w-[440px]'].join(' ') }">
      <template #body>
        <AccountPageTemplate :name="user?.name" :email="user?.email" :avatar-url="avatar"
          :site="{ label: siteMeta?.name || 'YTV', role: canManage ? '管理员' : '用户' }"
          :context-actions="actions" :utility-actions="accountActions" :logout="logout" :messages="accountMessages" />
      </template>
    </USlideover>
  </div>
</template>
