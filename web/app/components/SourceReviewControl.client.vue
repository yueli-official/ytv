<script setup lang="ts">
import { adsOptions, qualityOptions, sourceVotes } from '~/utils/source-reviews';
import type { SourceReviewSummary } from '~/types/ytv';
import { ytvFailureMessage } from "~/utils/ytv-failure";
const props = defineProps<{ sourceKey: string; sourceName: string; reviews?: SourceReviewSummary }>();
const expanded = ref(false);
const formId = useId();
const summary = computed(() => {
  if (!props.reviews?.total) return '';
  return sourceVotes(props.reviews, 'default')
    .map(group => group.leaders.map(option => option.label).join(' / '))
    .join(' · ');
});
const api = useYtvApi();
const loading = ref(false);
const saving = ref(false);
const error = ref("");
const saved = ref("");
const loaded = ref(false);
const ads = ref("");
const quality = ref("");
const storedReview = ref({ ads: "", quality: "" });
const editing = ref(true);
const hasReview = computed(() => Boolean(storedReview.value.ads || storedReview.value.quality));
const canSubmit = computed(() => ads.value !== storedReview.value.ads || quality.value !== storedReview.value.quality);
const withdrawing = computed(() => hasReview.value && !ads.value && !quality.value);
const storedLabels = computed(() => [storedReview.value.quality === "normal" ? "画质一般" : qualityOptions.find(option => option.value === storedReview.value.quality)?.label, adsOptions.find(option => option.value === storedReview.value.ads)?.label].filter(Boolean));
function resetDraft() { ads.value = storedReview.value.ads; quality.value = storedReview.value.quality; }
function startEditing() { resetDraft(); editing.value = true; error.value = ""; saved.value = ""; }
function cancelEditing() { resetDraft(); editing.value = false; error.value = ""; saved.value = ""; }
function chooseQuality(value: string) { quality.value = quality.value === value ? "" : value; saved.value = ""; }
function chooseAds(value: string) { ads.value = ads.value === value ? "" : value; saved.value = ""; }
async function load() {
  loading.value = true; loaded.value = false; error.value = ""; saved.value = "";
  try { const result = await api.sourceReview(props.sourceKey); storedReview.value = { ads: result.review.ads, quality: result.review.quality }; resetDraft(); editing.value = !hasReview.value; loaded.value = true; }
  catch (e) { error.value = ytvFailureMessage(e, "读取你的评价失败，请重试。"); }
  finally { loading.value = false; }
}
watch(expanded, open => {
  if (open && !loaded.value && !loading.value) void load();
});
async function submit() {
  if (saving.value || !canSubmit.value) return;
  saving.value = true; error.value = ""; saved.value = "";
  try {
    const result = await api.saveSourceReview(props.sourceKey, { ads: ads.value, quality: quality.value });
    storedReview.value = { ads: result.review.ads, quality: result.review.quality }; resetDraft(); editing.value = !hasReview.value;
    saved.value = hasReview.value ? "已保存评价" : "已撤回评价";
    try { await refreshNuxtData("ytv-public-sources"); } catch { error.value = "评价已保存。刷新页面可查看最新票数。"; }
  } catch (e) { error.value = ytvFailureMessage(e, "保存评价失败，请重试。"); }
  finally { saving.value = false; }
}

// A viewer can answer just one question, so each distribution has its own denominator.
const showResults = ref(false);
const resultsVisible = computed(() => !editing.value || showResults.value);
const groups = computed(() => [
  { name: '画质', value: quality.value, choose: chooseQuality, options: qualityOptions },
  { name: '广告', value: ads.value, choose: chooseAds, options: adsOptions }
].map(group => {
  const options = group.options.map(option => ({ ...option, count: props.reviews?.[option.key] ?? 0 }));
  return { ...group, options, total: options.reduce((sum, option) => sum + option.count, 0) };
}));
</script>

<template>
  <section aria-label="评价当前来源" class="@container min-w-0 text-sm">
    <h2>
      <button type="button" aria-label="片源评价" :aria-controls="formId" :aria-expanded="expanded"
        class="flex min-h-14 w-full items-center gap-2.5 text-left text-highlighted hover:text-primary aria-expanded:text-primary"
        @click="expanded = !expanded">
        <span class="shrink-0 text-[15px] font-semibold">片源评价</span>
        <span v-if="!expanded && summary" class="truncate text-[13px] text-muted" :title="summary">{{ summary }}</span>
        <span class="ml-auto inline-flex shrink-0 items-center gap-1 text-[13px] text-muted">
          <template v-if="reviews && !expanded">{{ reviews.total ? reviews.total + ' 人评价' : '暂无评价' }}</template>
          <UIcon name="i-tabler-chevron-down" class="size-4" :class="expanded && 'rotate-180'" />
        </span>
      </button>
    </h2>
    <form v-show="expanded" :id="formId" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 pb-4" @submit.prevent="submit">
      <span class="truncate text-[13px] text-toned" :title="sourceName">{{ sourceName }}</span>
      <p v-if="loading" role="status" class="col-span-full text-muted">正在读取你的评价…</p>
      <template v-else-if="loaded">
        <div v-if="resultsVisible" class="col-span-full space-y-2.5">
          <div v-for="group in groups" :key="group.name" class="flex items-center gap-4">
            <h3 class="shrink-0 text-[13px] text-muted">{{ group.name }}<span class="sr-only">，共 {{ group.total }} 票</span></h3>
            <div class="grid min-w-0 flex-1 grid-cols-3 gap-4">
              <div v-for="option in group.options" :key="option.key">
                <div class="mb-1 flex justify-between gap-1 text-[13px] text-toned">
                  <span>{{ option.text }}</span><span class="tabular-nums">{{ option.count }}</span>
                </div>
                <div class="h-[3px] overflow-hidden rounded-full bg-(--ytv-ink)/10" aria-hidden="true">
                  <span class="block h-full rounded-full bg-primary"
                    :style="{ width: (group.total ? option.count / group.total * 100 : 0) + '%' }" />
                </div>
              </div>
            </div>
          </div>
          <div v-if="!editing" class="flex flex-wrap items-center gap-x-2.5 text-[13px]">
            <span class="text-muted">我的评价</span>
            <span v-for="label in storedLabels" :key="label" class="font-medium text-highlighted">{{ label }}</span>
            <button type="button" class="ml-auto min-h-8 text-primary hover:text-(--ytv-link-hover)" @click="startEditing">重新评价</button>
          </div>
        </div>
        <div v-else class="col-span-full grid grid-cols-1 items-center gap-3 @min-[460px]:grid-cols-2">
          <fieldset v-for="group in groups" :key="group.name" class="min-w-0" :disabled="saving">
            <legend class="sr-only">{{ group.name }}</legend>
            <div class="flex items-center gap-1.5 text-[13px] @min-[380px]:gap-2">
              <span class="shrink-0 text-muted" aria-hidden="true">{{ group.name }}</span>
              <div class="grid min-w-0 flex-1 grid-cols-3 items-center rounded-lg bg-(--ytv-ink)/6 p-0.5">
                <button v-for="option in group.options" :key="option.key" type="button"
                  class="relative inline-flex min-h-8 items-center justify-center rounded-md text-[13px] font-medium whitespace-nowrap text-toned transition-colors hover:bg-(--ytv-ink)/8 hover:text-highlighted aria-pressed:bg-(--ytv-accent) aria-pressed:font-semibold aria-pressed:text-(--ytv-on-accent) pointer-coarse:min-h-9"
                  :aria-label="option.label" :aria-pressed="group.value === option.value" @click="group.choose(option.value)">
                  {{ option.text }}
                </button>
              </div>
            </div>
          </fieldset>
        </div>
        <div class="col-start-2 row-start-1 flex items-center gap-2.5 text-[13px]">
          <template v-if="editing && !showResults && (canSubmit || hasReview)">
            <button v-if="hasReview" type="button" class="min-h-8 text-toned hover:text-highlighted" :disabled="saving" @click="cancelEditing">取消</button>
            <button type="submit" class="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-(--ytv-accent) px-3 font-semibold text-(--ytv-on-accent) transition-colors enabled:hover:opacity-85 disabled:bg-(--ytv-ink)/8 disabled:text-muted" :disabled="saving || !canSubmit">
              <UIcon v-if="saving" name="i-tabler-loader-2" class="size-4 animate-spin" />{{ withdrawing ? '撤回评价' : hasReview ? '更新评价' : '提交评价' }}
            </button>
          </template>
          <button v-else-if="editing && (showResults || reviews?.total)" type="button"
            class="inline-flex min-h-8 items-center gap-1 text-toned hover:text-highlighted"
            :aria-expanded="showResults" :title="showResults ? '返回评价' : '查看投票结果'" @click="showResults = !showResults">
            <UIcon v-if="showResults" name="i-tabler-arrow-left" class="size-4" />
            {{ showResults ? '返回评价' : reviews?.total + ' 人评价' }}
            <UIcon v-if="!showResults" name="i-tabler-chevron-right" class="size-3.5" />
          </button>
          <span v-else-if="reviews" class="text-xs text-muted">{{ reviews.total ? reviews.total + ' 人评价' : '暂无评价' }}</span>
        </div>
        <p v-if="editing && hasReview && !showResults" class="col-span-full text-xs text-muted">再点一次取消选项，清空后可撤回评价</p>
        <p v-if="saved" role="status" :class="editing ? 'col-span-full text-xs text-toned' : 'sr-only'">{{ saved }}</p>
      </template>
    </form>
    <div v-if="error && expanded" class="mt-2 space-y-2">
      <p role="alert" class="text-sm text-error">{{ error }}</p>
      <UButton v-if="!loaded" label="重试" size="sm" variant="outline" @click="load" />
    </div>
  </section>
</template>
