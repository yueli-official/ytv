<script setup lang="ts">
import { UModal, USlideover } from '#components';
import DesktopHeader from '~/components/public/desktop/Header.vue';
import MobileHeader from '~/components/public/mobile/Header.vue';
import MobileNavigation from '~/components/public/mobile/Navigation.vue';
import { pageWidth } from '~/styles/public';
import { publicName } from '../../shared/seo';
const launch = useSiteFeedback();

const route = useRoute();
useWatchlist().listen();
const { mobile } = providePublicLayout();
const { saving } = provideViewerSourcePreferences();
const main = useTemplateRef<HTMLElement>('main');
watch(() => route.fullPath, () => {
  if (mobile.value && !route.hash) main.value?.scrollTo({ top: 0 });
}, { flush: 'post' });
const immersive = computed(() => route.path.startsWith('/watch/') || route.path.startsWith('/title/'));
const sourceSettingsOpen = useState('ytv-source-settings-open', () => false);
const api = useYtvApi();
const { data: siteMeta } = await useAsyncData('ytv-site-meta', () => api.meta());
const siteName = computed(() => siteMeta.value?.name || 'YTV');
const displayName = computed(() => publicName(siteName.value));
const { data: branding } = useNuxtData<{ logoUrl: string }>('ytv-branding');
const logoUrl = computed(() => branding.value?.logoUrl === '/favicon.svg' ? '' : branding.value?.logoUrl);
</script>

<template>
  <div :class="mobile && 'h-dvh overflow-clip'" class="ytv-public [--ytv-header:60px] md:[--ytv-header:76px] flex min-h-dvh flex-col bg-(--ytv-canvas) font-sans text-[15px] leading-relaxed text-default antialiased">
    <a href="#page-content" class="fixed top-2 left-4 z-100 not-focus:sr-only rounded-lg bg-(--ytv-accent) px-3 py-2 text-(--ytv-on-accent)">跳到内容</a>
    <main ref="main" id="main-content" class="min-h-0 min-w-0 flex-1"
      :class="[mobile && 'overflow-y-auto', !immersive && (mobile ? 'pb-9' : 'pb-14')]">
      <DesktopHeader v-if="!mobile" :site-name="siteName" :logo-url="logoUrl" />
      <MobileHeader v-else-if="!immersive && !['/search', '/history'].includes(route.path)" :site-name="siteName" :logo-url="logoUrl" />
      <div id="page-content" tabindex="-1"><slot /></div>
      <footer v-if="mobile && route.path === '/'" :class="pageWidth" class="mt-7 border-t border-(--ytv-line) pt-5 text-[13px] leading-6 text-muted">
        <strong class="font-bold text-toned">{{ displayName }}</strong>
        <p v-if="siteMeta?.description" class="mt-1">{{ siteMeta.description }}</p>
      </footer>
    </main>
    <MobileNavigation v-if="mobile" />
    <footer v-if="!mobile" :class="pageWidth" class="flex items-center justify-between gap-8 border-t border-(--ytv-line) py-7 text-[13px] text-muted">
      <div class="max-w-2xl">
        <NuxtLink to="/" class="text-base font-bold tracking-tight text-toned hover:text-highlighted">{{ displayName }}</NuxtLink>
        <p v-if="siteMeta?.description" class="mt-1 leading-6 wrap-anywhere">{{ siteMeta.description }}</p>
      </div>
      <div class="flex shrink-0 items-center gap-6">
        <NuxtLink to="/history" class="hover:text-highlighted">播放历史</NuxtLink>
        <button @click="sourceSettingsOpen = true" class="hover:text-highlighted">选择来源</button>
        <button type="button" class="hover:text-highlighted" @click="launch()">意见反馈</button>
      </div>
    </footer>
    <component :is="mobile ? USlideover : UModal" :open="sourceSettingsOpen" :dismissible="!saving" :close="!saving" @update:open="!saving && (sourceSettingsOpen = $event)" v-bind="mobile ? { side: 'bottom' as const } : {}"
      title="来源设置" description="选择搜索时使用的片源。"
      :ui="{
        overlay: 'bg-black/55 backdrop-blur-sm',
        content: ['ytv-public divide-y-0 bg-default text-default shadow-2xl ring-(--ytv-line)', mobile ? 'h-[90dvh] max-h-[94dvh] rounded-t-[26px] pb-[env(safe-area-inset-bottom)]' : 'h-[min(750px,92dvh)] max-w-[790px] rounded-[26px] sm:max-h-[92dvh]'].join(' '),
        header: 'min-h-0 shrink-0 px-4 pt-5 pb-4 sm:px-7 sm:pt-6 sm:pb-5',
        title: 'text-[22px] font-bold tracking-tight sm:text-[25px]',
        description: 'sr-only',
        body: 'flex min-h-0 flex-1 flex-col overflow-hidden p-0 sm:p-0'
      }">
      <template #body><ViewerSourceSettings @close="sourceSettingsOpen = false" /></template>
    </component>
  </div>
</template>
