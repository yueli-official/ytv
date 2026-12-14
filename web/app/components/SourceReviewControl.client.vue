<script setup lang="ts">
import { adsOptions, qualityOptions } from '~/utils/source-reviews';
import type { SourceReview, SourceReviewSummary } from '~/types/ytv';
import { ytvFailureMessage } from '~/utils/ytv-failure';

const props = defineProps<{ sourceKey: string; sourceName: string; compact?: boolean; reviews?: SourceReviewSummary }>();
const api = useYtvApi();
const stored = ref<SourceReview>();
const draft = reactive({ quality: '', ads: '' });
const editing = ref(false);
const open = ref(false);
const cardButton = shallowRef<HTMLElement>();
function openAt(button: HTMLElement) {
  if (saving.value) return;
  cardButton.value = button;
  open.value = true;
}
function returnFocus(event: Event) {
  if (!cardButton.value) return;
  event.preventDefault();
  cardButton.value.focus({ preventScroll: true });
  cardButton.value = undefined;
}
watch(open, visible => {
  if (visible) void openReview();
  else cancelEditing();
});
const loading = ref(false);
const saving = ref(false);
const error = ref('');
const saved = ref('');
const hasReview = computed(() => Boolean(stored.value?.quality || stored.value?.ads));
defineExpose({ openAt, hasReview });
const changed = computed(() => draft.quality !== stored.value?.quality || draft.ads !== stored.value?.ads);
const withdrawing = computed(() => hasReview.value && !draft.quality && !draft.ads);
const storedLabels = computed(() => [
  stored.value?.quality === 'normal' ? '画质一般' : qualityOptions.find(option => option.value === stored.value?.quality)?.label,
  adsOptions.find(option => option.value === stored.value?.ads)?.label,
].filter(Boolean));

// Each question is optional and therefore has its own vote total.
const questions = [
  { key: 'quality', name: '画质', options: qualityOptions },
  { key: 'ads', name: '广告', options: adsOptions },
] as const;
const groups = computed(() => questions.map(group => {
  const options = group.options.map(option => ({
    ...option, count: props.reviews?.[option.key] ?? 0,
    display: option.key === 'adsNormal' ? '一般' : option.key === 'adsMany' ? '较多' : option.key === 'adsFew' ? '较少' : option.text,
  }));
  return { ...group, options, voted: options.filter(option => option.count > 0), total: options.reduce((sum, option) => sum + option.count, 0) };
}));

async function readReview() {
  if (loading.value || saving.value || stored.value) return;
  loading.value = true;
  try {
    stored.value = (await api.sourceReview(props.sourceKey)).review;
    if (open.value) editReview(stored.value);
  } catch (e) {
    error.value = ytvFailureMessage(e, '读取你的评价失败，请重试。');
  } finally {
    loading.value = false;
  }
}
watch(() => props.reviews?.total, total => {
  if (total) void readReview();
}, { immediate: true });
function editReview(review: SourceReview) {
  draft.quality = review.quality;
  draft.ads = review.ads;
  editing.value = true;
}
function openReview() {
  if (saving.value) return;
  error.value = '';
  saved.value = '';
  if (stored.value) editReview(stored.value);
  else void readReview();
}

function cancelEditing() {
  error.value = '';
  editing.value = false;
}

async function submit() {
  if (!editing.value || saving.value || !changed.value) return;
  saving.value = true;
  error.value = '';
  try {
    const result = await api.saveSourceReview(props.sourceKey, { quality: draft.quality, ads: draft.ads });
    stored.value = result.review;
    editing.value = false;
    saved.value = hasReview.value ? '已保存评价' : '已撤回评价';
    try {
      await refreshNuxtData('ytv-public-sources');
    } catch {
      error.value = '评价已保存。刷新页面可查看最新票数。';
    }
  } catch (e) {
    error.value = ytvFailureMessage(e, '保存评价失败，请重试。');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section aria-label="评价当前来源" class="min-w-0 shrink-0 text-sm">
    <UPopover v-model:open="open" :reference="cardButton" :portal="false" :dismissible="!saving"
      :content="{ side: cardButton ? 'top' : compact ? 'bottom' : 'top', align: cardButton ? 'end' : compact ? 'center' : 'start', collisionPadding: 12, sideOffset: 10, onCloseAutoFocus: returnFocus }"
      :ui="{ content: 'ytv-public z-50 max-h-[min(85dvh,var(--reka-popover-content-available-height))] w-[min(360px,calc(100vw-24px))] overflow-y-auto rounded-2xl bg-muted p-5 text-sm text-default shadow-2xl ring-white/10' }">
      <button type="button" aria-label="片源评价" :title="'评价 ' + sourceName"
        class="inline-flex items-center justify-center gap-1.5 font-medium text-toned hover:bg-white/6 hover:text-highlighted aria-expanded:text-primary"
        :class="compact ? 'min-h-11 rounded-md text-sm' : 'h-10 rounded-lg px-2'">
        <UIcon name="i-tabler-message-star" class="size-[18px]" />
        {{ compact ? '评价' : '片源评价' }}
        <span v-if="!compact && reviews?.total" class="text-[13px] text-muted tabular-nums">{{ reviews.total }} 人</span>
      </button>
      <template #content>
        <div class="mb-4 flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-lg font-semibold text-highlighted">片源评价</h2>
            <p class="mt-1 truncate text-[13px] text-muted" :title="sourceName">{{ sourceName }}<span v-if="reviews?.total"> · {{ reviews.total }} 人参与</span></p>
          </div>
          <button type="button" aria-label="关闭评价" :disabled="saving" class="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-white/10 hover:text-highlighted" @click="open = false">
            <UIcon name="i-tabler-x" class="size-[18px]" />
          </button>
        </div>
        <p v-if="loading" role="status" class="py-4 text-center text-muted">正在读取评价…</p>
        <form v-else-if="editing" class="space-y-3" @submit.prevent="submit">
          <fieldset v-for="group in groups" :key="group.key" class="min-w-0" :disabled="saving">
            <legend class="sr-only">{{ group.name }}</legend>
            <div class="flex items-center gap-3">
              <span aria-hidden="true" class="shrink-0 text-muted">{{ group.name }}</span>
              <div class="grid min-w-0 flex-1 grid-cols-3 gap-1.5">
                <button v-for="option in group.options" :key="option.key" type="button"
                  class="flex min-h-12 flex-col items-center justify-center rounded-lg bg-white/5 py-1.5 text-[13px] font-medium text-toned ring-1 ring-white/5 transition-colors hover:bg-white/10 aria-pressed:bg-primary/10 aria-pressed:text-primary aria-pressed:ring-primary"
                  :aria-label="option.label" :aria-pressed="draft[group.key] === option.value"
                  @click="draft[group.key] = draft[group.key] === option.value ? '' : option.value">
                  {{ option.display }}
                  <span v-if="group.total" class="text-xs font-normal tabular-nums opacity-80">{{ option.count }} 票</span>
                </button>
              </div>
            </div>
          </fieldset>
          <p v-if="hasReview" class="text-xs text-muted">再次点击可取消选中，清空后可撤回评价。</p>
          <div class="flex items-center justify-end gap-5 pt-2">
            <button type="button" class="min-h-10 text-toned hover:text-highlighted" :disabled="saving" @click="cancelEditing">取消</button>
            <button type="submit" class="inline-flex min-h-10 items-center rounded-full bg-primary px-5 font-semibold text-inverted enabled:hover:bg-(--ytv-accent-hover) disabled:bg-white/5 disabled:text-muted" :disabled="saving || !changed">
              {{ saving ? '保存中' : withdrawing ? '撤回评价' : hasReview ? '更新评价' : '提交评价' }}
            </button>
          </div>
        </form>
        <template v-else>
          <dl v-if="reviews?.total" class="space-y-2">
            <div v-for="group in groups" :key="group.key" class="flex items-start gap-4">
              <dt class="shrink-0 text-muted">{{ group.name }}</dt>
              <dd class="flex flex-wrap gap-x-3 gap-y-1">
                <span v-for="option in group.voted" :key="option.key">{{ option.display }} <span class="text-xs text-muted">{{ option.count }} 票</span></span>
                <span v-if="!group.total" class="text-muted">暂无评价</span>
              </dd>
            </div>
          </dl>
          <div v-if="hasReview" class="mt-3 flex flex-wrap gap-x-2 text-[13px] text-muted">
            我的评价<span v-for="label in storedLabels" :key="label" class="font-medium text-highlighted">{{ label }}</span>
          </div>
          <div class="mt-4 flex items-center justify-end gap-3">
            <span v-if="saved" role="status" class="mr-auto text-[13px] text-toned">{{ saved }}</span>
            <button type="button" class="min-h-10 rounded-full bg-(--ytv-selected) px-4 font-semibold text-primary hover:bg-primary/20" :disabled="saving" @click="openReview">
              {{ hasReview ? '重新评价' : '写评价' }}
            </button>
          </div>
        </template>
        <p v-if="error" role="alert" class="mt-2 text-sm text-error">{{ error }}</p>
      </template>
    </UPopover>
  </section>
</template>
