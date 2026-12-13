import { cachedPage, searchCacheKey, clearCachedSearch } from '~/utils/search-cache';
import { ytvFailureMessage } from "~/utils/ytv-failure";
import { rememberSearch } from "~/utils/search-preferences";
export function useSearchView() {
const route = useRoute();
const api = useYtvApi();
const sourceSettingsOpen = useState("ytv-source-settings-open", () => false);
const query = computed(() => String(route.query.q || "").trim());
const page = computed(() => Math.max(1, Math.floor(Number(route.query.page)) || 1));
const router = useRouter();
const { selected, sources, ready, status: sourceStatus, error: sourceError } = useViewerSourcePreferences();
const all = computed(() => router.currentRoute.value.path === "/search" && router.options.history.state.ytvAll === true);
const sourceKeys = computed(() => all.value ? [] : selected.value);
const canSearchAll = computed(() => sourceKeys.value.length > 0 && sourceKeys.value.length < sources.value.length);
const search = computed(() => ({ q: query.value, page: page.value, explicitPage: route.query.page !== undefined, all: all.value }));
const waiting = computed(() => !ready.value && !sourceError.value &&
  (sourceStatus.value !== "success" || sources.value.length > 0));

const searchKey = computed(() => searchCacheKey(query.value, sourceKeys.value));
const { data, status, pending, error: searchError, refresh } = useAsyncData(
  () => waiting.value ? "ytv-search-waiting" : `ytv-search-${searchKey.value}-${page.value}`,
  async () => {
    if (!query.value || waiting.value || sourceError.value) return null;
    const key = searchKey.value, requestedPage = page.value;
    return cachedPage(key, requestedPage, () => api.search(query.value, requestedPage, sourceKeys.value));
  },
  { server: false }
);
const error = computed(() => sourceError.value || searchError.value);
// Idle means the browser has not read its cache yet, not an empty result.
// Cache hits should render immediately, without a minimum loading duration.
const showLoading = computed(() => Boolean(query.value) && !error.value && (waiting.value || status.value === 'idle' || pending.value));
const verificationSources = computed(() => data.value?.sources.filter(source => source.outcome === "verification_required") || []);
const pageLink = (value: number) => ({
  path: "/search",
  query: { q: query.value, ...(value > 1 ? { page: value } : {}) },
  state: { ytvAll: all.value }
});
function searchAll() {
  return router.push({ ...pageLink(1), state: { ytvAll: true }, force: true });
}
watch(selected, (_, previous) => {
  if (previous.length && all.value) {
    void router.replace({ ...pageLink(1), state: { ytvAll: false }, force: true });
  }
});
watch(query, (value) => {
  if (import.meta.client && value) rememberSearch(value);
}, { immediate: true });
async function retry() {
  if (sourceError.value) return refreshNuxtData("ytv-public-sources");
  clearCachedSearch(searchKey.value);
  await refresh();
}
useSeoMeta({ title: () => query.value ? `搜索：${query.value}` : "搜索" });
return reactive({ ytvFailureMessage, rememberSearch, route, api, sourceSettingsOpen, query, page, sourceKeys, search, canSearchAll, searchAll, data, pending, error, refresh, showLoading, verificationSources, pageLink, retry });
}
