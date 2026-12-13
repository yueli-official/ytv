import { isSingleFeature, nextInSeries, titleLines, watchPath } from "~/utils/title-lines";
import type { LocalPlaybackProgress } from "~/utils/local-progress";
import { browserProgress, mergeViewerProgress } from "~/utils/viewer-progress";
import { ytvFailureMessage } from "~/utils/ytv-failure";

export function useTitleView() {
  const route = useRoute();
  const api = useYtvApi();
  const watchTitle = useWatchTitle();
  const { loggedIn } = useAuth();
  const { returnTo, withSearch } = useSearchReturn();
  const playbackLink = (episode: string) => withSearch(watchPath(sourceKey.value, externalId.value, episode));
  const sourceKey = computed(() => String(route.params.source || ""));
  const externalId = computed(() => String(route.params.id || ""));
  const { data, pending, error, refresh } = useAsyncData(() => `ytv-title-${sourceKey.value}-${externalId.value}`, () => api.title(sourceKey.value, externalId.value));

  const selectedLine = ref("");
  const rangeStart = ref(0);
  const lines = computed(() => titleLines(data.value));
  const line = computed(() => lines.value.find((item) => item.key === selectedLine.value) || lines.value[0]);
  const movie = computed(() => isSingleFeature(data.value));
  const episodes = computed(() => line.value?.episodes || []);
  const ranges = computed(() => Array.from({ length: Math.ceil(episodes.value.length / 50) }, (_, index) => ({ label: `${index * 50 + 1}–${Math.min((index + 1) * 50, episodes.value.length)} 集`, value: index * 50 })));
  const history = ref<LocalPlaybackProgress | null>(null);
  const episodeProgress = shallowRef(new Map<string, LocalPlaybackProgress>());
  const posterFailed = ref(false);
  let lineChosen = false;
  let historyRequest = 0;

  function selectLine(key: string) { lineChosen = true; selectedLine.value = key; }

  function applyHistory(records: LocalPlaybackProgress[]) {
    const matching = records.filter(item => item.sourceKey === sourceKey.value && item.externalId === externalId.value);
    episodeProgress.value = new Map(matching.map(item => [item.episodeKey, item]));
    const keys = new Set(data.value?.episodes.map(episode => episode.key));
    history.value = matching.find(item => keys.has(item.episodeKey)) ?? null;
    if (!lineChosen && history.value) {
      const previous = lines.value.find(item => item.episodes.some(episode => episode.key === history.value?.episodeKey));
      if (previous) selectedLine.value = previous.key;
      revealResume();
    }
  }

  function revealResume() {
    const index = episodes.value.findIndex(item => item.key === startKey.value);
    rangeStart.value = Math.max(0, Math.floor(index / 50)) * 50;
  }

  async function readHistory() {
    const request = ++historyRequest;
    const local = mergeViewerProgress(browserProgress());
    applyHistory(local);
    if (!loggedIn.value) return;
    const account = await api.listProgress().catch(() => null);
    if (request === historyRequest && account) applyHistory(mergeViewerProgress(local, account.items));
  }

  watch([sourceKey, externalId], () => {
    historyRequest++;
    lineChosen = false;
    selectedLine.value = "";
    rangeStart.value = 0;
    posterFailed.value = false;
    history.value = null;
    episodeProgress.value = new Map();
  });
  watch(selectedLine, revealResume);

  const nextUp = computed(() => {
    const last = history.value;
    if (!last?.completed) return;
    const next = nextInSeries(data.value, last.episodeKey);
    return next && episodes.value.some(item => item.key === next.key) && !episodeProgress.value.get(next.key)?.completed ? next : undefined;
  });
  const resume = computed(() => {
    const last = history.value;
    if (nextUp.value) return episodeProgress.value.get(nextUp.value.key);
    return last && !last.completed && episodes.value.some(item => item.key === last.episodeKey) ? last : null;
  });
  const startKey = computed(() => resume.value?.episodeKey ?? nextUp.value?.key ?? episodes.value[0]?.key);
  const resumeTime = computed(() => resume.value ? `${Math.floor(resume.value.position / 60)}:${String(Math.floor(resume.value.position) % 60).padStart(2, "0")}` : "");

  onMounted(() => {
    watch(data, (title, _, onCleanup) => {
      if (title) onCleanup(watchTitle.share(title));
    }, { immediate: true });
    // A direct visit can resolve the title before the viewer session.
    watch([data, loggedIn], ([title]) => {
      if (title) void readHistory();
    }, { immediate: true });
  });
  onBeforeUnmount(() => { historyRequest++; });
  useSeoMeta({ title: () => data.value?.title.name || "影片详情", description: () => data.value?.title.summary || "查看影片信息和播放线路" });

  return reactive({
    data, pending, error, refresh, ytvFailureMessage, returnTo, playbackLink, posterFailed,
    lines, line, selectLine, movie, episodes, ranges, rangeStart, episodeProgress,
    resume, nextUp, startKey, resumeTime
  });
}
