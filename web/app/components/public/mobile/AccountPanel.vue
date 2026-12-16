<script setup lang="ts">
import type { AccountMenuAction } from '@yueli/ui/account-menu/pattern';

const emit = defineEmits<{ watchlist: [] }>();
const { history, management } = useViewerAccountActions();
const { data: siteMeta } = useNuxtData<{ name: string }>('ytv-site-meta');
const sourceSettingsOpen = useState('ytv-source-settings-open', () => false);
const { selected, ready: sourcesReady } = useViewerSourcePreferences();
const sourceSettings = computed<AccountMenuAction>(() => ({
  label: '来源设置', icon: 'i-tabler-adjustments-horizontal',
  description: sourcesReady.value ? `已选 ${selected.value.length} 个片源` : undefined,
  onSelect: () => { sourceSettingsOpen.value = true; },
}));
const actions = computed<AccountMenuAction[]>(() => [
  history,
  { label: '我的片单', icon: 'i-tabler-movie', onSelect: () => emit('watchlist') },
  sourceSettings.value,
]);
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-2xl [--ui-bg:var(--ytv-panel)]">
    <ConsumerAccountPanel
      :site-name="siteMeta?.name || '月离 TV'"
      guest-title="我的影视" guest-description="登录后同步进度和片源偏好"
      :guest-actions="[history, sourceSettings]"
      :can-manage="Boolean(management)" :context-actions="actions"
      manage-to="/manage" hide-appearance
    />
  </div>
</template>
