import type { InjectionKey } from 'vue';
import { readSelectedSources, writeSelectedSources } from "~/utils/search-preferences";

const preferenceKey: InjectionKey<ReturnType<typeof createPreferences>> = Symbol('ytv-source-preferences');

export function provideViewerSourcePreferences() {
  const preferences = createPreferences();
  provide(preferenceKey, preferences);
  return preferences;
}

export function useViewerSourcePreferences() {
  const preferences = inject(preferenceKey);
  if (!preferences) throw new Error('Public layout is required');
  return preferences;
}

function createPreferences() {
  const api = useYtvApi();
  const { user } = useAuth();
  const { data, status, error } = useAsyncData("ytv-public-sources", () => api.publicSources());
  const sources = computed(() => data.value?.sources || []);
  const available = computed(() => sources.value.map(source => source.key));
  const userKey = computed(() => user.value?.userKey || user.value?.sub || "");
  const selected = ref<string[]>([]);
  const ready = ref(false);
  const saving = ref(false);
  const synced = ref(false);
  const reload = ref(0);
  const needsSync = computed(() => Boolean(userKey.value) && !synced.value);
  let revision = 0;

  function apply(keys: string[], values: string[], version?: number) {
    const chosen = new Set(values);
    const active = keys.filter(key => chosen.has(key));
    selected.value = active.length ? active : keys.slice(0, 1);
    revision = version ?? 0;
    synced.value = version !== undefined;
    ready.value = true;
  }

  // A review refresh changes source totals, not the viewer's preferences.
  const catalog = computed(() => JSON.stringify(available.value.slice().sort()));
  watch([catalog, userKey, reload], async (_, __, onCleanup) => {
    let cancelled = false;
    onCleanup(() => { cancelled = true; });
    ready.value = false;
    synced.value = false;
    const keys = available.value;
    if (!keys.length) return;
    const local = readSelectedSources(keys);
    if (!userKey.value) {
      apply(keys, local);
      return;
    }
    try {
      let { preference } = await api.sourcePreference();
      if (cancelled) return;
      if (!preference.exists) {
        const disabled = keys.filter(key => !local.includes(key));
        ({ preference } = await api.saveSourcePreference(local.length ? disabled : keys.slice(1), 0));
        if (cancelled) return;
      }
      const disabled = new Set(preference.disabledSourceKeys);
      apply(keys, keys.filter(key => !disabled.has(key)), preference.revision);
      writeSelectedSources(selected.value, keys);
    } catch {
      if (!cancelled) apply(keys, local);
    }
  }, { immediate: true });

  async function persist(values: string[]) {
    const keys = available.value;
    const current = keys.filter(key => values.includes(key));
    const account = userKey.value;
    const before = catalog.value;
    if (!ready.value || saving.value || !current.length) return false;
    saving.value = true;
    try {
      if (account) {
        const response = await api.saveSourcePreference(keys.filter(key => !current.includes(key)), revision);
        if (account !== userKey.value || before !== catalog.value) return false;
        apply(keys, current, response.preference.revision);
        writeSelectedSources(current, keys);
      } else {
        if (!writeSelectedSources(current, keys)) return false;
        apply(keys, current);
      }
      return true;
    } catch (cause) {
      if (account && account === userKey.value) synced.value = false;
      throw cause;
    } finally {
      saving.value = false;
    }
  }

  return { sources, selected, ready, status, error, saving, synced, needsSync, persist,
    reloadPreferences: () => { reload.value++; } };
}
