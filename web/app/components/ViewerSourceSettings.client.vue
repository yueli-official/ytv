<script setup lang="ts">
import { compareVotes, type SourceOrder } from '~/utils/source-reviews';
import { ytvFailureMessage } from "~/utils/ytv-failure";

const emit = defineEmits<{ close: [] }>();
const { sources, selected: applied, ready, status, error, saving, synced, needsSync, persist, reloadPreferences } = useViewerSourcePreferences();
const selected = ref<string[]>([]);
const saveError = ref('');
watch(applied, keys => { selected.value = [...keys]; }, { immediate: true });
const changed = computed(() => selected.value.length !== applied.value.length || selected.value.some(key => !applied.value.includes(key)));
function toggle(key: string) {
  saveError.value = '';
  selected.value = selected.value.includes(key) ? selected.value.filter(item => item !== key) : [...selected.value, key];
}
async function finish() {
  if (saving.value) return;
  saveError.value = '';
  if (needsSync.value) {
    reloadPreferences();
    return;
  }
  try {
    if (!changed.value || await persist(selected.value)) emit('close');
    else saveError.value = '未能保存本次选择，请重试。';
  } catch (e) {
    saveError.value = ytvFailureMessage(e, '未能保存，请重试。');
  }
}
const filters = ['全部', '推荐', '动漫推荐'] as const;
const filter = ref<typeof filters[number]>('全部');
const order = ref<SourceOrder>('default');
const rated = computed(() => sources.value.some(source => source.reviews?.total));
const groups = computed(() => {
  const recommended = sources.value.filter(source => source.recommended);
  // Catalog keys are stable even when an administrator renames a source.
  const anime = recommended.filter(source => source.key.startsWith('kazumi-') || source.key === 'age');
  return { 全部: sources.value, 推荐: recommended, 动漫推荐: anime };
});
const activeFilters = computed(() => filters.filter(item => groups.value[item].length));
const visibleSources = computed(() => groups.value[filter.value]
  .toSorted((a, b) => compareVotes(order.value, a.reviews, b.reviews) || Number(b.recommended) - Number(a.recommended)));
const inactiveKeys = computed(() => visibleSources.value.filter(source => !selected.value.includes(source.key)).map(source => source.key));
const loading = useMinimumLoading(computed(() => !error.value && !ready.value && (status.value !== 'success' || sources.value.length > 0)));
const colors = {
  全部: 'from-[#173466] to-[#3168bc]',
  推荐: 'from-[#6a301d] to-[#b65b24]',
  动漫推荐: 'from-[#452261] to-[#9850bc]',
};
const list = ref<HTMLUListElement>();
watch(groups, value => { if (!value[filter.value].length) filter.value = '全部'; });
watch([filter, order], () => list.value?.scrollTo(0, 0));
</script>

<template>
  <div class="flex min-h-0 flex-1 min-w-0 flex-col">
    <div v-if="error" role="alert" class="flex justify-between gap-3 px-5 py-5 text-sm text-toned">
      来源列表加载失败
      <button class="text-primary" @click="refreshNuxtData('ytv-public-sources')">重试</button>
    </div>
    <div v-else-if="loading" class="grid gap-3 px-5 py-4 md:grid-cols-2" aria-label="正在读取设置">
      <USkeleton v-for="n in 6" :key="n" class="h-12 rounded-lg bg-(--ytv-ink)/5" />
    </div>
    <template v-else>
      <div class="shrink-0 px-4 pt-1.5 sm:px-7">
        <div v-if="groups['推荐'].length" role="group" aria-label="筛选来源" class="grid auto-cols-fr grid-flow-col gap-2 sm:gap-4">
          <button v-for="tag in activeFilters" :key="tag" type="button" :class="colors[tag]"
            class="group relative isolate flex h-[85px] min-w-0 flex-col items-start overflow-hidden rounded-[14px] bg-linear-115 px-3 pt-3 text-left text-white ring-(--ytv-ink) ring-offset-2 ring-offset-(--ytv-canvas) transition-shadow aria-pressed:ring-2 sm:h-25 sm:justify-center sm:rounded-2xl sm:px-5 sm:pt-0 [@media(max-height:520px)]:h-12 [@media(max-height:520px)]:justify-center [@media(max-height:520px)]:py-0"
            :aria-label="tag" :aria-pressed="filter === tag" @click="filter = tag">
            <SourceCollectionArt :kind="tag" class="absolute -right-1.5 -bottom-1.5 -z-10 w-16 drop-shadow-md transition-transform motion-safe:group-hover:-translate-y-1 sm:-right-1 sm:-bottom-1 sm:w-[53%] [@media(max-height:520px)]:w-12" />
            <span class="text-[14px] font-bold whitespace-nowrap drop-shadow-sm min-[375px]:text-[15px] sm:text-lg">{{ tag }}</span>
            <span class="mt-1 text-[12px] font-semibold text-white/85 tabular-nums sm:text-sm [@media(max-height:520px)]:hidden">{{ groups[tag].length }} 个</span>
          </button>
        </div>
        <div v-if="visibleSources.length" class="flex flex-wrap items-center justify-between gap-x-1 pb-2" :class="groups['推荐'].length > 0 && 'pt-4'">
          <span v-if="!groups['推荐'].length && !rated" class="text-sm font-semibold text-toned">搜索来源</span>
          <SourceOrderControl v-if="rated" v-model="order" class="-ml-1 [&_button]:min-h-9 [&_button]:rounded-full [&_button]:px-2.5 max-[360px]:[&_button]:px-1.5" />
          <button type="button" class="ml-auto inline-flex min-h-9 shrink-0 items-center gap-1 text-[13px] font-medium text-primary hover:text-(--ytv-link-hover) disabled:text-muted"
            :aria-label="filter === '全部' ? '全选' : '全选' + filter" :disabled="saving || needsSync || !inactiveKeys.length" @click="selected.push(...inactiveKeys)">
            <UIcon name="i-tabler-check" v-if="!inactiveKeys.length" class="size-[17px]" />{{ inactiveKeys.length ? '全选' : '已全选' }}<span v-if="filter !== '全部'" class="max-sm:sr-only">{{ filter }}</span>
          </button>
        </div>
      </div>
      <ul ref="list" class="grid min-h-0 flex-1 content-start gap-x-3 gap-y-2 overflow-y-auto overscroll-contain px-4 pt-1 pb-4 sm:grid-cols-2 sm:px-7">
        <li v-if="!visibleSources.length" class="col-span-full py-10 text-center text-sm text-muted">{{ filter === '全部' ? '暂无可选来源' : `暂无${filter}来源` }}</li>
        <li v-for="source in visibleSources" :key="source.key" class="min-w-0">
          <button type="button" role="switch" :aria-checked="selected.includes(source.key)" :aria-label="'使用来源 ' + source.name"
            :disabled="saving || needsSync || (selected.includes(source.key) && selected.length === 1)"
            class="group flex h-full min-h-[70px] w-full items-center gap-3 rounded-2xl bg-muted px-3 py-3 text-left ring-1 ring-(--ytv-ink)/5 ring-inset transition-colors hover:bg-(--ytv-ink)/[.065] focus-visible:-outline-offset-2 sm:min-h-[76px] sm:px-4"
            @click="toggle(source.key)">
            <SourceMark :source="source.key" />
            <span class="flex min-w-0 flex-1 flex-col justify-center gap-1">
              <span class="inline-flex items-center gap-1.5 text-[15px] font-semibold text-toned group-aria-checked:text-highlighted">
                <span class="min-w-0 wrap-anywhere">{{ source.name }}</span>
                <UIcon v-if="source.recommended" name="i-tabler-star-filled" title="推荐" class="size-3.5 shrink-0 text-(--ytv-star)" />
              </span>
              <SourceBadges :reviews="source.reviews" :order="order" class="gap-x-2 text-[11px] leading-4" />
            </span>
            <span aria-hidden="true" class="flex h-[23px] w-[39px] shrink-0 items-center rounded-full bg-(--ytv-ink)/22 p-[3px] transition-colors group-aria-checked:bg-(--ytv-brand)">
              <span class="size-[17px] rounded-full bg-white shadow-sm transition-transform group-aria-checked:translate-x-4 group-aria-checked:bg-(--ytv-on-accent) motion-reduce:transition-none" />
            </span>
          </button>
        </li>
      </ul>
      <div class="flex max-h-[40%] shrink-0 items-center justify-between gap-3 overflow-y-auto border-t border-(--ytv-line) bg-default px-4 py-3 sm:px-7 sm:py-4">
        <div role="status" class="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-muted max-sm:flex-col max-sm:items-start">
          <span v-if="sources.length" class="text-[14px] font-semibold text-highlighted tabular-nums">已选 {{ selected.length }} / {{ sources.length }}</span>
          <span v-if="saveError || needsSync" role="alert" class="text-toned">{{ saveError || '未能同步到账号' }}{{ needsSync && changed ? ' 重新读取将放弃本次修改。' : '' }}</span>
          <span v-else-if="selected.length === 1" class="text-toned">至少保留一个来源</span>
          <span v-else class="inline-flex items-center gap-1.5">
            <UIcon :name="saving ? 'i-tabler-loader-2' : synced ? 'i-tabler-check' : 'i-tabler-device-desktop'" class="size-4" :class="saving && 'animate-spin'" />
            {{ saving ? '正在保存…' : changed ? '尚未保存' : synced ? '已同步到账号' : '保存在此浏览器' }}
          </span>
        </div>
        <button type="button" class="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-(--ytv-accent) px-10 text-[15px] font-semibold text-(--ytv-on-accent) transition-colors hover:bg-(--ytv-accent-hover)" :disabled="saving" @click="finish">{{ needsSync ? '重新读取' : changed ? '保存' : '完成' }}</button>
      </div>
    </template>
  </div>
</template>
