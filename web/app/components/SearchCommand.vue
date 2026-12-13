<script setup lang="ts">
import { clearSearchHistory, readSearchHistory, rememberSearch } from "~/utils/search-preferences";

const props = withDefaults(defineProps<{
  historyOnly?: boolean;
  historyPopover?: boolean;
  initialValue?: string;
  showHistory?: boolean;
}>(), {
  initialValue: "",
  showHistory: true
});

const searchRoot = useTemplateRef<HTMLElement>("searchRoot");
const focused = ref(false);
function leaveSearch(event: FocusEvent) {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) focused.value = false;
}
const route = useRoute();
watch(() => route.fullPath, () => { focused.value = false; if (import.meta.client) history.value = readSearchHistory(); });
const draft = ref(props.initialValue);
watch(() => props.initialValue, value => { draft.value = value; });
const composing = ref(false);
const history = ref<string[]>([]);
const searchEnabled = computed(() => draft.value.trim() !== "" && !composing.value);
const historyHeading = useId();
const field = useTemplateRef<HTMLInputElement>('field');

function clearQuery() {
  draft.value = '';
  field.value?.focus();
}

function focusSearch(event: KeyboardEvent) {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || event.isComposing || event.defaultPrevented) return;
  if ((event.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable], [role="dialog"]') || document.fullscreenElement || document.querySelector('dialog[open], [role="dialog"]')) return;
  event.preventDefault();
  field.value?.select();
}
onBeforeUnmount(() => window.removeEventListener('keydown', focusSearch));

onMounted(() => {
  if (!props.historyOnly) window.addEventListener('keydown', focusSearch);
  history.value = readSearchHistory();
  focused.value = Boolean(searchRoot.value?.contains(document.activeElement));
});

async function submit() {
  if (!searchEnabled.value) return;
  const query = draft.value.trim();
  field.value?.blur();
  history.value = rememberSearch(query);
  await navigateTo(historyTo(query));
}

function clearHistory() {
  clearSearchHistory();
  history.value = [];
}

function historyTo(query: string) {
  return { path: "/search", query: { q: query } };
}
</script>

<template>
  <div v-if="!historyOnly || (showHistory && history.length)" ref="searchRoot" class="relative w-full min-w-0" @focusin="focused = true" @focusout="leaveSearch" @keydown.esc="focused = false">
    <form v-if="!historyOnly" role="search" action="/search" method="get" class="flex h-[50px] w-full items-center gap-1 rounded-full border border-(--ytv-ink)/10 bg-muted pr-1.5 pl-4 transition-shadow focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/10 md:h-11" @submit.prevent="submit">
      <UIcon name="i-tabler-search" class="size-[18px] shrink-0 text-muted" />
      <input ref="field" v-model="draft" name="q" type="text" autocomplete="off" enterkeyhint="search"
        placeholder="搜索电影、剧集、动漫" aria-label="搜索想看的影视"
        class="min-w-0 flex-1 bg-transparent px-1.5 text-[16px] text-highlighted outline-none placeholder:text-dimmed md:text-sm"
        @compositionstart="composing = true" @compositionend="composing = false" />
      <button v-if="draft" type="button" aria-label="清空搜索词" class="grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-(--ytv-ink)/10 hover:text-highlighted" @click="clearQuery">
        <UIcon name="i-tabler-x" class="size-4" />
      </button>
      <kbd v-if="!draft && !focused && historyPopover" class="mr-2 hidden h-5 w-5 place-items-center rounded border border-(--ytv-ink)/15 text-xs text-muted md:grid" aria-label="按斜杠搜索">/</kbd>
      <button type="submit" :aria-label="draft.trim() ? `搜索 ${draft.trim()}` : '开始搜索'" :disabled="!searchEnabled"
        class="h-8 shrink-0 rounded-full px-2 text-sm font-semibold text-primary transition-colors hover:text-(--ytv-link-hover) disabled:text-muted md:bg-(--ytv-accent) md:px-4 md:text-[13px] md:text-(--ytv-on-accent) md:hover:bg-(--ytv-accent-hover) md:disabled:bg-transparent"
        :class="{'md:hidden': !draft && !focused && historyPopover}">搜索</button>
    </form>

    <section v-if="showHistory && history.length && (!historyPopover || focused)" :aria-labelledby="historyHeading"
      :class="historyPopover ? 'absolute inset-x-0 top-[calc(100%+8px)] z-30 rounded-2xl border border-(--ytv-line) bg-muted p-4 shadow-2xl shadow-black/60' : 'mt-6'">
      <div class="mb-2 flex items-center justify-between gap-3">
        <h2 :id="historyHeading" class="text-sm font-semibold text-highlighted">搜索历史</h2>
        <UButton label="清空" icon="i-tabler-trash" color="neutral" variant="ghost" size="xs" @click="clearHistory" />
      </div>
      <ul :class="historyPopover ? 'grid max-h-[min(44dvh,320px)] gap-0.5 overflow-y-auto p-1' : 'flex flex-wrap gap-2'">
        <li v-for="item in history" :key="item" class="min-w-0">
          <NuxtLink :to="historyTo(item)"
            class="flex items-center gap-2.5 py-2 text-[13px] text-toned no-underline hover:bg-(--ytv-ink)/8 hover:text-highlighted focus-visible:bg-(--ytv-ink)/8"
            :class="historyPopover ? 'rounded-lg px-2' : 'rounded-full bg-(--ytv-ink)/6 px-3.5'">
            <UIcon v-if="historyPopover" name="i-tabler-history" class="size-4 shrink-0 text-muted" />
            <span class="min-w-0 flex-1 wrap-anywhere">{{ item }}</span>
            <UIcon v-if="historyPopover" name="i-tabler-arrow-up-left" class="size-4 shrink-0 text-muted" />
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>
