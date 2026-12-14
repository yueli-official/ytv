import type { AccountMenuAction } from '@yueli/ui/account-menu/pattern';

export function useViewerAccountActions() {
  const { loggedIn } = useAuth();
  const api = useYtvApi();
  const accountOrigin = useRuntimeConfig().public.accountUrl;
  const { data: canManage } = useAsyncData('ytv-account-management', async () =>
    loggedIn.value ? api.adminSession().then(session => session.allowed).catch(() => false) : false,
    { server: false, watch: [loggedIn] }
  );
  const history: AccountMenuAction = { label: '播放历史', icon: 'i-tabler-history', to: '/history' };
  const wallet: AccountMenuAction = { label: '我的钱包', icon: 'i-tabler-wallet', to: new URL('/wallet', accountOrigin).href };
  const management = computed<AccountMenuAction | undefined>(() => loggedIn.value && canManage.value
    ? { label: '控制台', icon: 'i-tabler-layout-dashboard', to: '/manage' }
    : undefined);
  return { accountOrigin, history, wallet, management };
}
