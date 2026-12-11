<script setup lang="ts">
import { primaryButton } from '~/styles/public';
import { ytvFailureMessage } from "~/utils/ytv-failure";
const props = defineProps<{ sourceKey: string; sourceName: string; total?: number }>();
const api = useYtvApi();
const { loggedIn } = useAuth();
const loading = ref(false);
const saving = ref(false);
const error = ref("");
const saved = ref("");
const loaded = ref(false);
const ads = ref("");
const quality = ref("");
const storedReview = ref({ ads: "", quality: "" });
const editing = ref(true);
const adsOptions = [{ value: "few", label: "广告少" }, { value: "normal", label: "广告一般" }, { value: "many", label: "广告多" }];
const qualityOptions = [{ value: "hd", label: "高清" }, { value: "normal", label: "一般" }, { value: "blurry", label: "模糊" }];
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
onMounted(() => { void load(); });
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

const voteButton =
  'min-h-9 cursor-pointer rounded-[7px] border border-default bg-default px-1 py-[7px] text-[13px] ' +
  'text-muted hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-3 ' +
  'focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60 aria-pressed:border-primary ' +
  'aria-pressed:bg-(--ytv-selected) aria-pressed:text-primary';
</script>

<template>
  <section class="grid gap-3 rounded-xl border border-primary/22 bg-(--ytv-panel) bg-[linear-gradient(115deg,color-mix(in_srgb,var(--ui-primary)_4%,transparent),transparent_60%)] p-4 md:gap-4 md:p-5.5" aria-label="评价当前来源">
    <div class="flex items-center gap-3 [&_h3]:text-[15px] [&_h3]:font-semibold [&_h3]:text-highlighted md:[&_h3]:text-[17px] [&_p]:text-[13px] [&_p]:text-muted">
      <span class="grid size-9.5 shrink-0 place-items-center rounded-[10px] bg-(--ytv-selected) text-primary" aria-hidden="true"><UIcon name="i-tabler-message-star" class="size-5" /></span>
      <div><h3>{{ loaded && !editing ? '你的来源评价' : '这个来源的观看体验怎么样？' }}</h3><p>{{ sourceName }}<span class="mx-2">·</span>{{ total ? `${total} 人已评价` : '暂无评价' }}</p></div>
    </div>
    <p v-if="loaded && editing" class="text-[13px] text-muted">{{ loggedIn ? '' : '无需登录，' }}画质和广告可以只评一项。再点一次可取消选择。</p>
    <p v-if="loading" role="status" class="text-sm text-muted">正在读取你的评价…</p>
    <div v-else-if="loaded && !editing" class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap gap-2 [&>span]:rounded-[7px] [&>span]:border [&>span]:border-primary/22 [&>span]:bg-(--ytv-selected) [&>span]:px-3 [&>span]:py-[7px] [&>span]:text-[13px] [&>span]:text-primary" aria-label="已保存的评价"><span v-for="label in storedLabels" :key="label">{{ label }}</span></div>
      <UButton type="button" label="重新评价" icon="i-tabler-edit" size="sm" variant="ghost" color="neutral" @click="startEditing" />
    </div>
    <form v-else-if="loaded" class="grid gap-5" @submit.prevent="submit">
      <div class="flex flex-wrap gap-4 md:gap-x-12 md:gap-y-5.5 [&_fieldset]:w-full [&_fieldset]:min-w-0 [&_fieldset]:max-w-full md:[&_fieldset]:w-[280px] [&_legend]:mb-2.5 [&_legend]:text-[13px] [&_legend]:font-medium">
        <fieldset :disabled="saving"><legend>画质怎么样</legend><div class="grid grid-cols-3 gap-2"><button v-for="option in qualityOptions" :key="option.value" type="button" :class="voteButton" :aria-pressed="quality === option.value" @click="chooseQuality(option.value)">{{ option.label }}</button></div></fieldset>
        <fieldset :disabled="saving"><legend>广告多不多</legend><div class="grid grid-cols-3 gap-2"><button v-for="option in adsOptions" :key="option.value" type="button" :class="voteButton" :aria-pressed="ads === option.value" @click="chooseAds(option.value)">{{ option.label }}</button></div></fieldset>
      </div>
      <div class="flex flex-wrap items-center gap-2 md:gap-3"><UButton type="submit" :label="withdrawing ? '撤回评价' : hasReview ? '更新评价' : '提交评价'" icon="i-tabler-check" :class="primaryButton" :disabled="!canSubmit" :loading="saving" /><UButton v-if="hasReview" type="button" label="取消" size="sm" variant="ghost" color="neutral" :disabled="saving" @click="cancelEditing" /></div>
    </form>
    <p v-if="saved" role="status" class="sr-only">{{ saved }}</p>
    <div v-if="error" class="space-y-2"><p role="alert" class="text-sm text-error">{{ error }}</p><UButton v-if="!loaded" label="重试" size="sm" variant="outline" @click="load" /></div>
  </section>
</template>
