<script setup lang="ts">
import { contentWidth, pageTitle, subtleAction } from '~/styles/public';
import TrendingSearches from '~/components/public/shared/TrendingSearches.vue';

const { mobile } = usePublicLayout();
const view = useSearchView();
const feedback = useSiteFeedback();
const {
  query, page, sourceKeys, data, pending, error, showLoading, verificationSources, sourceSettingsOpen
} = toRefs(view);
const skeleton = useMinimumLoading(showLoading, { delayMs: 100 });
const retrying = computed(() => pending.value && !!query.value);
// Video probes contact the provider's CDN directly.
useHead({ meta: [{ name: 'referrer', content: 'no-referrer' }] });
</script>

<template>
  <div :class="[contentWidth, mobile && !query && 'flex flex-col']" class="pt-5 md:pt-8" data-search-workspace :data-mobile-page="mobile ? 'search' : undefined">
    <div v-if="mobile" class="flex items-center gap-2">
      <NuxtLink v-if="query" to="/" aria-label="返回发现" class="-ml-2 grid size-10 shrink-0 place-items-center rounded-full text-highlighted active:bg-muted">
        <UIcon name="i-tabler-chevron-left" class="size-6" />
      </NuxtLink>
      <SearchCommand :show-history="false" :initial-value="query" />
    </div>

    <div data-search-heading :class="mobile && !query && 'order-first mb-5 pt-0!'" class="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 md:mb-3 md:pt-0">
      <h1 :class="[pageTitle, mobile && query ? 'sr-only' : 'min-w-0 max-w-full wrap-anywhere tracking-tight']" :aria-label="query ? `“${query}” 的搜索结果` : '搜索影视'">
        {{ query || '搜索影视' }}
      </h1>
      <div v-if="query" role="status" aria-live="polite" data-search-summary class="text-[13px] text-muted">
        <span v-if="showLoading || skeleton">正在搜索…</span>
        <span v-else-if="data && !data.succeeded && !data.complete">搜索未完成</span>
        <span v-else-if="data">{{ data.groups.length }} 部影片<span v-if="page > 1"> · 第 {{ page }} 页</span></span>
      </div>
      <div class="ml-auto flex items-center gap-1">
        <button :class="subtleAction" class="rounded-full border border-(--ytv-line) bg-muted px-3 text-toned" :aria-label="mobile ? '来源设置' : undefined" aria-haspopup="dialog" :aria-expanded="sourceSettingsOpen" @click="sourceSettingsOpen = true">
          <UIcon name="i-tabler-adjustments-horizontal" class="size-4" />
          {{ sourceKeys.length ? `已选 ${sourceKeys.length} 个来源` : '全部来源' }}
        </button>
        <button v-if="query" :class="subtleAction" aria-label="重新搜索" :disabled="retrying" @click="view.retry">
          <UIcon name="i-tabler-refresh" class="size-4" :class="{ 'motion-safe:animate-spin': retrying }" />
          <span class="hidden sm:inline">重新搜索</span>
        </button>
      </div>
    </div>

    <template v-if="!query">
      <SearchCommand history-only />
      <TrendingSearches />
    </template>

    <template v-else>
      <details v-if="data?.sources.length && !showLoading && !skeleton" :key="`${query}-${page}`"
        :open="verificationSources.length > 0 && !data.groups.length" class="group mb-1 text-xs md:mb-3 md:text-[13px]">
        <summary :aria-label="mobile ? `查看来源状态，${data.succeeded} 个已响应，共 ${data.attempted} 个` : undefined" class="flex w-fit max-w-full list-none flex-wrap items-center gap-x-2 gap-y-1 rounded-md py-1 text-muted hover:text-highlighted">
          <span v-if="!data.complete && data.succeeded > 0" class="flex items-center gap-1.5 text-toned">
            <UIcon name="i-tabler-info-circle" class="size-4 text-primary" />部分来源暂时不可用
          </span>
          <span v-if="mobile">{{ data.succeeded }}/{{ data.attempted }} 已响应</span><span v-else>查看来源状态 · {{ data.succeeded }}/{{ data.attempted }} 个来源已搜完</span>
          <UIcon name="i-tabler-chevron-down" class="size-4 group-open:rotate-180" />
        </summary>
        <ul aria-label="本次搜索来源状态" class="mt-2 grid gap-x-8 gap-y-2.5 rounded-xl bg-muted p-4 sm:grid-cols-2 lg:grid-cols-3">
          <li v-for="source in data.sources" :key="source.key" class="flex min-w-0 items-center justify-between gap-2">
            <span class="truncate text-toned">{{ source.name }}</span>
            <span class="shrink-0 text-xs" :class="source.outcome === 'success' ? 'text-muted' : 'text-primary'">
              {{ source.outcome === 'success' ? source.itemCount ? `${source.itemCount} 条结果` : '没有匹配结果' : source.outcome === 'verification_required' ? source.verificationKind === 'image' ? '需要验证码' : '需要浏览器验证' : source.outcome === 'timeout' ? '请求超时' : '暂时不可用' }}
            </span>
          </li>
        </ul>
      </details>

      <div v-if="skeleton" class="grid gap-x-8 lg:grid-cols-2" aria-label="正在搜索影片">
        <div v-for="n in 4" :key="n" class="flex gap-4 border-b border-(--ytv-line) py-5 first:col-span-full first:rounded-xl first:p-5 md:gap-6">
          <USkeleton class="aspect-2/3 w-[78px] shrink-0 rounded-xl bg-muted md:w-[108px]" />
          <div class="flex-1 space-y-3 py-1">
            <USkeleton class="h-6 w-2/5 bg-muted" /><USkeleton class="h-4 w-3/5 bg-muted" />
            <USkeleton class="hidden h-5 w-4/5 bg-muted md:block" /><USkeleton class="h-7 w-28 bg-muted" />
          </div>
        </div>
      </div>
      <template v-else-if="!showLoading">
        <UAlert v-if="error" color="error" variant="soft" title="搜索暂时不可用" :description="view.ytvFailureMessage(error, '请稍后再搜一次。')">
          <template #actions><UButton label="重试" icon="i-tabler-refresh" @click="view.retry" /></template>
        </UAlert>
        <SearchResultGrid v-else-if="data?.groups.length" :groups="data.groups" :search="view.search" :compact="mobile" />
        <UEmpty v-else-if="verificationSources.length" icon="i-tabler-shield-lock" title="部分来源需要验证" description="换个来源再搜。" class="mt-6 border-0 bg-muted py-10">
          <template #actions>
            <UButton v-if="view.canSearchAll" label="搜索全部来源" icon="i-tabler-search" @click="view.searchAll" />
            <UButton label="来源设置" color="neutral" variant="soft" @click="sourceSettingsOpen = true" />
          </template>
        </UEmpty>
        <UEmpty v-else-if="data && !data.complete" icon="i-tabler-cloud-off"
          :title="data.succeeded ? '已响应的来源中没有匹配结果' : '所有来源暂时不可用'"
          :description="data.succeeded ? '还有来源未能完成搜索，可以再试一次。' : '本次搜索未完成，请重试或更换来源。'" class="mt-6 border-0 bg-muted py-10">
          <template #actions>
            <UButton label="重试" icon="i-tabler-refresh" @click="view.retry" />
            <UButton label="来源设置" color="neutral" variant="soft" @click="sourceSettingsOpen = true" />
          </template>
        </UEmpty>
        <UEmpty v-else icon="i-tabler-search-off" :title="page > 1 ? '这一页没有更多结果' : '没有找到相关影片'"
          :description="page > 1 ? '返回上一页继续挑选，或换个关键词。' : '试试片名中的几个字，或换个来源。'" class="mt-6 border-0 bg-muted py-10">
          <template #actions>
            <UButton v-if="view.canSearchAll" label="搜索全部来源" icon="i-tabler-search" @click="view.searchAll" />
            <UButton to="/" label="去首页看看" color="neutral" variant="soft" />
          </template>
        </UEmpty>
      </template>

      <nav v-if="data && (data.groups.length && data.hasNext || page > 1) && !skeleton && !showLoading"
        class="mt-6 flex flex-wrap items-center justify-center gap-5 border-t border-(--ytv-line) pt-6" aria-label="搜索结果分页">
        <UButton label="上一页" icon="i-tabler-chevron-left" color="neutral" variant="soft" :disabled="page <= 1" :to="page > 1 ? view.pageLink(page - 1) : undefined" />
        <span class="text-sm text-muted tabular-nums">第 {{ page }} / {{ data.totalPages }} 页</span>
        <UButton label="下一页" icon="i-tabler-chevron-right" trailing color="neutral" variant="soft" :disabled="!data.hasNext" :to="data.hasNext ? view.pageLink(page + 1) : undefined" />
      </nav>
    </template>
    <div v-if="query && !skeleton && !showLoading" class="mt-5 flex justify-center">
      <button type="button" :class="subtleAction" @click="feedback({ area: 'search' })">
        <UIcon name="i-tabler-message-circle" class="size-4" />反馈搜索问题
      </button>
    </div>
  </div>
</template>
