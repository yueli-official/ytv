<script setup lang="ts">
import "~/utils/video-player-element";
import type { AdTemplate } from "~/utils/ad-skip";
import { createEpisodePreload } from "~/utils/episode-preload";
import { Hls, type HlsSource } from "@videojs/hlsjs-video";
import { waitForVodBuffer } from "~/utils/vod-buffer";
import { bindVodLookahead } from "~/utils/vod-lookahead";
import { getMediaElement } from '@videojs/media/dom';
import { readMasks, type MaskBox, type MaskMode, type MaskSettings } from '~/utils/video-masks';
import type { YtvVideoPlayerElement } from "~/utils/video-player-element";
import "@videojs/html/video/neutral-skin";
import "@videojs/html/media/hlsjs-video";
import "@videojs/html/i18n";
import "@videojs/html/i18n/locales/zh/register";
import { createPlaybackSession, type PlaybackMedia, type PlaybackSelection, type PlaybackSnapshot } from "~/utils/playback-session";
import type { LocalPlaybackProgress } from "~/utils/local-progress";
import { bindPlayerPreferences } from "~/utils/player-preferences";
import { bindVideoEnhancement, enhancementPreferenceKey, type EnhancementState } from "~/utils/video-enhancement";
import { bindPlayerGestures, type PlayerGestureFeedback } from "~/utils/player-gestures";
import { ytvFailureFeedback } from "~/utils/ytv-failure";
import { browserProgress, mergeViewerProgress } from "~/utils/viewer-progress";
import Playlist from '~/components/public/shared/Playlist.vue';
import type { TitleResponse } from '~/types/ytv';
import type { RouteLocationRaw } from 'vue-router';
import { bindPlayerPicture, defaultPlayerSettings, playerSettingsKey, readPlayerSettings } from '~/utils/player-picture';
import { audioBalanceTarget, createAudioBalance, type AudioBalanceMode } from '~/utils/audio-balance';

const props = withDefaults(defineProps<{ dock?: string; noticeInView: boolean; sourceKey: string; externalId: string; episodeKey: string; nextEpisodeKey?: string; title: string; episodeLabel: string; poster?: string; playlistTitle?: TitleResponse['title']; episodes?: TitleResponse['episodes']; lineOptions?: {label: string; value: string}[]; lineKey?: string; playlistLineKey?: string; movie?: boolean; playbackLink?: (key: string) => RouteLocationRaw }>(), { episodes: () => [], lineOptions: () => [] });
const emit = defineEmits<{ capture: [active: boolean]; docked: [visible: boolean]; ended: []; started: [selection: PlaybackSelection]; progress: [record: LocalPlaybackProgress]; line: [key: string]; closePlaylist: []; lights: [off: boolean] }>();
const { mobile, narrowPlayer } = usePublicLayout();
const launchFeedback = useSiteFeedback();
const feedbackPortal = useTemplateRef<HTMLElement>('feedbackPortal');
function feedback() {
  const details: Record<string, string | number | boolean> = { fullscreen: !!document.fullscreenElement };
  // Capture stable catalogue keys only. Never pass a source URL, title text or stream identifier.
  if (/^[a-zA-Z0-9_-]{1,48}$/.test(props.sourceKey)) details.source = props.sourceKey;
  if (/^[a-zA-Z0-9_-]{1,48}$/.test(props.externalId)) details.video = props.externalId;
  const position = props.episodes.findIndex(item => item.key === props.episodeKey);
  if (!props.movie && position >= 0) details.episode = position + 1;
  if (currentMedia && Number.isFinite(currentMedia.currentTime)) details.seconds = Math.max(0, Math.floor(currentMedia.currentTime));
  panelOpen.value = false;
  launchFeedback({ area: 'playback', details, labels: { source: props.playlistTitle?.sourceName || '' } },
    document.fullscreenElement ? feedbackPortal.value ?? undefined : undefined);
}
const settings = ref(defaultPlayerSettings());
const storageError = ref('');
const sections = {
  playback: { title: '播放设置', icon: 'i-tabler-player-play' },
  picture: { title: '画面设置', icon: 'i-tabler-photo' },
  audio: { title: '声音设置', icon: 'i-tabler-volume' }
} as const;
const shortcuts = {
  playback: sections.playback,
  ads: { title: '广告处理', icon: 'i-tabler-ad-off' }
} as const;
type Panel = keyof typeof sections | 'episodes' | 'sources' | 'ads';
const panelOpen = ref(false), panelMode = ref<Panel>('ads');
const fullscreenActive = ref(false);
const hasPlaylist = computed(() => props.episodes.length > 1 || props.lineOptions.length > 1);
const browsing = computed(() => panelMode.value === 'episodes' || panelMode.value === 'sources');
const generalSettings = computed(() => panelMode.value in sections);
const floating = computed(() => generalSettings.value && !narrowPlayer.value);
const docked = computed(() => !!props.dock && !fullscreenActive.value && panelMode.value === 'ads');
const dockEvents = {
  // Interacting with the video must not dismiss the adjacent controls.
  onInteractOutside(event: Event) { event.preventDefault(); },
};
const settingsSheet = computed(() => !browsing.value && narrowPlayer.value && !fullscreenActive.value);
const panelTitle = computed(() => {
  if (panelMode.value === 'episodes') return props.movie ? '版本' : '选集';
  if (panelMode.value === 'sources') return '切换片源';
  return panelMode.value === 'ads' ? shortcuts.ads.title : sections.playback.title;
});
const panelUI = computed(() => ({
  overlay: settingsSheet.value ? 'fixed inset-0 bg-black/60' : 'absolute inset-0 bg-black/25',
  content: [
    'ytv-public ytv-media divide-y-0 text-default',
    panelMode.value === 'sources' ? 'bg-default' : 'bg-muted',
    docked.value ? 'absolute inset-0 size-full max-h-full max-w-none rounded-none ring-0 shadow-none' :
    floating.value ? 'absolute inset-auto right-3 bottom-[4.25rem] h-72 max-h-[calc(100%-5rem)] w-[min(340px,calc(100%-1.5rem))] rounded-xl border border-white/10 shadow-2xl' :
    settingsSheet.value ? 'fixed inset-x-0 bottom-0 mx-auto max-h-[88dvh] w-full max-w-lg rounded-t-2xl pb-[env(safe-area-inset-bottom)]' :
    'absolute inset-y-0 right-0 h-full max-h-full rounded-none border-l border-white/10 shadow-2xl',
    settingsSheet.value && (generalSettings.value ? 'h-80' : 'h-auto'),
    !docked.value && !floating.value && !settingsSheet.value && (panelMode.value === 'episodes' ? 'w-[min(21rem,88%)]' : panelMode.value === 'sources' ? 'w-[min(24rem,92%)]' : 'w-[min(23rem,92%)]'),
    // The skin scales its own button spacing on touch devices. Keep app panels at the page scale.
    browsing.value && '[--spacing:0.25rem] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]'
  ].filter(Boolean).join(' '),
  wrapper: generalSettings.value ? 'sr-only' : 'min-w-0',
  header: browsing.value ? 'min-h-0 shrink-0 gap-2 px-4 pt-1 pb-1 sm:px-4 sm:py-1' : generalSettings.value
    ? 'min-h-0 shrink-0 gap-2 px-4 py-2 sm:px-4 sm:py-2'
    : 'min-h-0 shrink-0 gap-2 px-5 pt-4 pb-2 sm:px-5 sm:pt-4 sm:pb-2',
  title: browsing.value ? 'flex min-w-0 items-center gap-2 text-lg font-bold whitespace-nowrap text-highlighted' : 'flex items-center gap-2 font-(family-name:--ytv-display) text-[20px] font-black text-highlighted',
  body: browsing.value ? 'flex min-h-0 flex-col overflow-hidden px-4 pt-0 pb-2 sm:px-4 sm:pt-0 sm:pb-2' : generalSettings.value
    ? 'min-h-0 overflow-y-auto overscroll-contain px-4 pt-0 pb-2 sm:px-4 sm:pt-0 sm:pb-2'
    : 'min-h-0 overflow-y-auto overscroll-contain px-5 pt-0 pb-5 sm:px-5 sm:pt-0 sm:pb-5'
}));
const rangeStart = ref(0);
const line = computed({ get: () => props.playlistLineKey || '0', set: value => emit('line', value) });
const ranges = computed(() => Array.from({ length: Math.ceil(props.episodes.length / 50) }, (_, index) => ({ label: `${index * 50 + 1}–${Math.min((index + 1) * 50, props.episodes.length)} 集`, value: index * 50 })));
const volume = ref(1), volumeSupported = ref(true), pipAvailable = ref(false);
const audioMode = ref<AudioBalanceMode>('off'), audioAvailable = ref(false), audioBusy = ref(false), audioError = ref('');
type PlayerMedia = HTMLElement & PlaybackMedia & {
  src: string;
  source?: HlsSource | null;
  buffered: TimeRanges;
  preload: string;
  seeking: boolean;
  load(): void;
  playbackRate: number; volume: number; muted: boolean; loop: boolean;
  engine?: Hls | null;
};
let currentMedia: PlayerMedia | null = null;
const frameRatio = ref<number>();
const resolution = ref('');
const streamSpeed = ref<number>();
const recentLoads: Array<{ sn: number; duration: number; cost: number }> = [];
type StreamFragment = Pick<NonNullable<Hls['latestLevelDetails']>['fragments'][number], 'type' | 'duration' | 'stats'> & { sn: number | 'initSegment' };
function measureStream(fragment: StreamFragment) {
  if (fragment.type !== 'main' || typeof fragment.sn !== 'number' || fragment.duration <= 0 ||
    !fragment.stats.loaded || fragment.stats.loading.end <= fragment.stats.loading.start) return;
  const last = recentLoads.at(-1);
  if (last?.sn === fragment.sn) return;
  if (last && Math.abs(last.sn - fragment.sn) > 1) recentLoads.length = 0;
  const cost = (fragment.stats.loading.end - fragment.stats.loading.start) / 1000;
  recentLoads.push({ sn: fragment.sn, duration: fragment.duration, cost });
  if (recentLoads.length > 5) recentLoads.shift();
  streamSpeed.value = recentLoads.reduce((sum, item) => sum + item.duration, 0)
    / recentLoads.reduce((sum, item) => sum + item.cost, 0);
}
function measureFrame() {
  const video = currentMedia && getMediaElement(currentMedia);
  if (video instanceof HTMLVideoElement && video.videoWidth && video.videoHeight) {
    frameRatio.value = video.videoWidth / video.videoHeight;
    resolution.value = video.videoWidth + ' × ' + video.videoHeight;
  }
}
const maskMedia = shallowRef<PlayerMedia | null>(null);
const playbackKey = computed(() => JSON.stringify([props.sourceKey, props.externalId, props.lineKey, props.episodeKey]));
const adSkip = useAdSkip(maskMedia, playbackKey);
const { notice: adSkipNotice } = adSkip;
const editor = shallowRef<{ frame: ReturnType<typeof adSkip.snapshot>; rule?: AdTemplate }>();
const editorTarget = computed(() => fullscreenActive.value ? undefined : props.dock || (narrowPlayer.value ? '#ytv-watch-editor' : undefined));
watch(() => docked.value && (panelOpen.value || !!editor.value), visible => emit('docked', visible));
watch(() => !!editor.value, active => emit('capture', active));
const inlineSkipSeconds = computed(() => {
  const notice = adSkipNotice.value;
  if (!notice || !props.noticeInView || fullscreenActive.value || settings.value.lightsOff || panelOpen.value || editor.value) return 0;
  return Math.round(notice.after - notice.before);
});
function startCapture(rule?: AdTemplate) {
  adSkip.error.value = '';
  try {
    if (snapshot.value.state === 'prebuffering') session?.pause();
    editor.value = { frame: adSkip.snapshot(), rule };
    panelOpen.value = false;
  } catch (e) { adSkip.error.value = (e as Error).message; }
}
function finishCapture(saved: boolean) {
  editor.value = undefined;
  if (saved) play();
  else openPanel('ads');
}
const maskKey = computed(() => 'ytv:masks:' + JSON.stringify([props.sourceKey, props.externalId, props.lineKey || '']));
const masks = ref<MaskSettings>({ mode: 'off', boxes: [] });
const editingMasks = ref(false), maskUnavailable = ref(false), maskStorageError = ref('');
let resumeAfterEdit = false;
watch(maskKey, key => {
  editingMasks.value = false;
  maskUnavailable.value = false;
  maskStorageError.value = '';
  try { masks.value = readMasks(localStorage.getItem(key)); }
  catch { masks.value = { mode: 'off', boxes: [] }; maskStorageError.value = '无法读取本机遮挡设置。'; }
}, { immediate: true });
function setMasks(mode: MaskMode, boxes = masks.value.boxes) {
  masks.value = { mode, boxes };
  maskUnavailable.value = false;
  try { localStorage.setItem(maskKey.value, JSON.stringify(masks.value)); maskStorageError.value = ''; }
  catch { maskStorageError.value = '本次遮挡已生效，重新打开影片后需再设置。'; }
}
function editMasks() {
  if (!currentMedia) return;
  resumeAfterEdit = !currentMedia.paused;
  session?.pause();
  panelOpen.value = false;
  editingMasks.value = true;
}
function selectMasks(mode: MaskMode) {
  if (mode === 'manual' && !masks.value.boxes.length) editMasks();
  else setMasks(mode);
}
function finishMasks(boxes?: MaskBox[]) {
  if (boxes) setMasks(boxes.length ? 'manual' : 'off', boxes);
  editingMasks.value = false;
  if (resumeAfterEdit) play();
}
let picture: ReturnType<typeof bindPlayerPicture> | null = null;
let audio: ReturnType<typeof createAudioBalance> | null = null;
// Fullscreen, playback permission and the Web Audio graph belong to the media element.
// Keep it attached across episodes. Only changing engines or leaving the page replaces it.
function releaseMedia() {
  audio?.dispose();
  audio = null;
  audioMode.value = 'off';
  audioBusy.value = false;
  audioError.value = '';
  currentMedia?.remove();
  currentMedia = null;
}
function mediaFor(engine: 'hls' | 'direct') {
  const tag = engine === 'hls' ? 'hlsjs-video' : 'video';
  if (currentMedia?.localName === tag) return currentMedia;
  releaseMedia();
  const element = document.createElement(tag) as PlayerMedia;
  element.setAttribute('playsinline', '');
  element.className = 'absolute top-1/2 left-1/2 block size-full object-contain';
  skin.value!.append(element);
  currentMedia = element;
  return element;
}
let saveTimer: ReturnType<typeof setTimeout> | undefined, panelTimer: ReturnType<typeof setTimeout> | undefined;
function saveSettings() { clearTimeout(saveTimer);try { localStorage.setItem(playerSettingsKey, JSON.stringify(settings.value));storageError.value = ''; } catch { storageError.value = '这次设置仅对当前播放有效。'; } }
function openPanel(mode: Panel) { clearTimeout(panelTimer);panelTimer = setTimeout(() => { panelMode.value = mode;panelOpen.value = true; }, 0); }
function openAds() {
  openPanel('ads');
}
function switchEpisode(key: string) {
  if (props.playbackLink) void navigateTo(props.playbackLink(key), { replace: true });
}
function openSources() { openPanel('sources'); }
watch(() => panelOpen.value && browsing.value, (open) => {
  if (!open) emit('closePlaylist');
});
function selectEpisode(key: string) { panelOpen.value = false;if (key === props.episodeKey) play(); }
function updateMediaControls() { volume.value = currentMedia?.muted ? 0 : currentMedia?.volume ?? 1;audioAvailable.value = Boolean(currentMedia && audioBalanceTarget(currentMedia));pipAvailable.value = player.value?.store?.state.pictureInPictureAvailability === 'available'; }
function setVolume(value: number) { if (!currentMedia) return;currentMedia.volume = value;currentMedia.muted = value === 0;volumeSupported.value = Math.abs(currentMedia.volume - value) < 0.01;updateMediaControls(); }
async function setAudioMode(mode: AudioBalanceMode) {
  const media = currentMedia, target = media && audioBalanceTarget(media);
  if (!target || audioBusy.value) return;
  audioBusy.value = true;audioError.value = '';
  const controller = audio ||= createAudioBalance(target);
  try { await controller.setMode(mode);if (currentMedia === media) audioMode.value = mode; }
  catch { if (currentMedia === media) audioError.value = '音量均衡没能打开，请再试一次。'; }
  finally { if (currentMedia === media) audioBusy.value = false; }
}
async function enterPiP() { panelOpen.value = false;try { await player.value?.store?.requestPictureInPicture(); } catch { fullscreenMessage.value = '未能开启画中画，请再试一次。'; } }
async function exitFullscreen() {
  fullscreenMessage.value = '';
  try {
    // The fullscreen container survives episode changes, including the interval
    // when the player has released its old media and cannot resolve a target.
    if (document.fullscreenElement) await document.exitFullscreen();
    else await player.value?.store?.exitFullscreen();
  } catch { fullscreenMessage.value = '未能退出全屏，请使用浏览器返回。'; }
}
watch(settings, () => { picture?.apply();emit('lights', settings.value.lightsOff);clearTimeout(saveTimer);saveTimer = setTimeout(saveSettings, 300); }, { deep: true });
watch([() => props.episodeKey, () => props.episodes], () => { const index = props.episodes.findIndex(item => item.key === props.episodeKey);rangeStart.value = Math.max(0, Math.floor(index / 50)) * 50; }, { immediate: true });
const api = useYtvApi();
const { loggedIn, refresh: refreshSession } = useAuth();
// A direct SPA visit can mount the player before Identity finishes restoring
// the viewer. Share its initial request instead of treating them as a guest.
const initialViewer = useNuxtApp().isHydrating && !loggedIn.value
  ? new Promise<void>(resolve => onNuxtReady(resolve)).then(() => loggedIn.value ? undefined : refreshSession())
  : undefined;
const skin = ref<HTMLElement | null>(null);
const player = ref<YtvVideoPlayerElement | null>(null);
const fullscreenMessage = ref("");
const gestureFeedback = ref<PlayerGestureFeedback | null>(null);
function gestureTime(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60), tail = String(whole % 60).padStart(2, '0');
  return whole >= 3600 ? `${Math.floor(whole / 3600)}:${String(minutes % 60).padStart(2, '0')}:${tail}` : `${minutes}:${tail}`;
}
const gestureLabel = computed(() => {
  const feedback = gestureFeedback.value;
  if (!feedback) return '';
  if (feedback.kind === 'speed') return '2 倍速播放 · 松开恢复';
  if (feedback.kind === 'seek') return `${feedback.offset >= 0 ? '快进' : '快退'} ${gestureTime(Math.abs(feedback.offset))}`;
  if (feedback.kind === 'brightness') return `画面亮度 ${Math.round(feedback.value * 100)}%`;
  return feedback.supported ? `音量 ${Math.round(feedback.value * 100)}%` : '请使用设备音量键';
});
// Retain the implementation, but suspend the feature on every device until
// its per-frame GPU cost is suitable for playback, including mobile.
const enhancementAvailable = false;
const enhancementEnabled = ref(enhancementAvailable);
const enhancementState = ref<EnhancementState>('waiting');
const preferenceError = ref('');
const enhancementFailure = ref('');
const enhancementHelpOpen = ref(false);
let enhancement: ReturnType<typeof bindVideoEnhancement> | null = null;
const enhancementLabel = computed(() => enhancementEnabled.value && enhancementState.value === 'unavailable' ? '超分辨率暂不可用' : `超分辨率：${enhancementEnabled.value ? '开启' : '关闭'}`);
function activateEnhancement() {
  if (enhancementEnabled.value && enhancementState.value === 'unavailable') { enhancementHelpOpen.value = !enhancementHelpOpen.value; return; }
  toggleEnhancement();
}
function toggleEnhancement() {
  if (!enhancementAvailable) return;
  enhancementHelpOpen.value = false;
  enhancementEnabled.value = !enhancementEnabled.value;
  preferenceError.value = '';
  try { localStorage.setItem(enhancementPreferenceKey, String(enhancementEnabled.value)); }
  catch { preferenceError.value = '本次观看已应用设置，重新打开后需再设置。'; }
  enhancement?.setEnabled(enhancementEnabled.value);
}
const snapshot = ref<PlaybackSnapshot>({ state: "idle", message: "" });
const prolongedWait = ref(false);
const buffering = computed(() => ['buffering', 'prebuffering', 'loading', 'resolving'].includes(snapshot.value.state));
watch([buffering, playbackKey], ([waiting], _, onCleanup) => {
  prolongedWait.value = false;
  if (!waiting) return;
  const timer = setTimeout(() => { prolongedWait.value = true; }, 6500);
  onCleanup(() => clearTimeout(timer));
});
let session: ReturnType<typeof createPlaybackSession> | null = null;
const preload = createEpisodePreload((value, signal) => api.playback(value.sourceKey, value.externalId, value.episodeKey, signal));
function warmNext() {
  const media = currentMedia;
  if (!media) return;
  const episodeKey = props.nextEpisodeKey;
  const remaining = media.duration - media.currentTime;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (!episodeKey || settings.value.endAction !== 'next' || connection?.saveData || remaining > 60) {
    preload.clear();
    return;
  }
  if (media.paused || media.ended || snapshot.value.state !== 'playing' || !(remaining > 0)) return;
  // Give the current episode priority on slow connections.
  const buffered = media.buffered;
  for (let i = 0; i < buffered.length; i++) {
    if (buffered.start(i) <= media.currentTime && buffered.end(i) >= Math.min(media.duration - 0.25, media.currentTime + 5)) {
      preload.warm({ sourceKey: props.sourceKey, externalId: props.externalId, episodeKey });
      return;
    }
  }
}
watch(() => settings.value.endAction, warmNext);
const selection = () => ({ sourceKey: props.sourceKey, externalId: props.externalId, episodeKey: props.episodeKey, titleName: props.title, episodeTitle: props.episodeLabel });
function persist() { session?.save(); }
function retryPlayback() { void session?.retry(); }
function play() { void session?.play(); }
function pause() { session?.pause(); }
function undoSkip() {
  if (snapshot.value.state === 'prebuffering') session?.pause();
  adSkip.undo();
}
function updateFullscreen() {
  fullscreenActive.value = Boolean(document.fullscreenElement);
  if (!fullscreenActive.value && browsing.value) panelOpen.value = false;
}
// Index the histories already used for resume, without another account request.
const episodeProgress = shallowReactive(new Map<string, LocalPlaybackProgress>());
function remember(record: LocalPlaybackProgress) {
  if (record.sourceKey !== props.sourceKey || record.externalId !== props.externalId) return;
  const previous = episodeProgress.get(record.episodeKey);
  if (!previous || previous.updatedAt <= record.updatedAt) episodeProgress.set(record.episodeKey, record);
}
defineExpose({
  feedback,
  play, openAds, openSources, inlineSkipSeconds, episodeProgress, frameRatio, resolution, streamSpeed,
  closeSettings() { clearTimeout(panelTimer); panelOpen.value = false; },
  undoSkip,
  turnLightsOn: () => { settings.value.lightsOff = false; },
});

function readEpisodeProgress() {
  episodeProgress.clear();
  if (hasPlaylist.value) browserProgress().forEach(remember);
}
onMounted(() => {
  readEpisodeProgress();
  try { settings.value = readPlayerSettings(localStorage); } catch { /* Use the initial settings when storage is unavailable. */ }
  emit('lights', settings.value.lightsOff);
  if (enhancementAvailable) {
    try { enhancementEnabled.value = localStorage.getItem(enhancementPreferenceKey) !== 'false'; } catch { /* Keep the default preference. */ }
  }
  session = createPlaybackSession({
    describeError: cause => ytvFailureFeedback(cause, "这条线路暂时无法播放，请重试或换一条线路。").message,
    resolve: preload.resolve,
    loadProgress: async (value) => {
      if (initialViewer) await initialViewer;
      if (!loggedIn.value) return undefined;
      const records = mergeViewerProgress([], (await api.listProgress()).items);
      records.forEach(remember);
      return records.find(item => item.sourceKey === value.sourceKey && item.externalId === value.externalId && item.episodeKey === value.episodeKey);
    },
    mount: (manifest, autoplay) => {
      const element = mediaFor(manifest.engine);
      resolution.value = '';
      streamSpeed.value = undefined;
      recentLoads.length = 0;
      element.setAttribute("preload", autoplay ? "auto" : "metadata");
      const prepared = preload.mount(manifest);
      element.addEventListener('loadedmetadata', measureFrame);
      element.addEventListener('resize', measureFrame);
      element.addEventListener('timeupdate', warmNext);
      let measuredEngine: Hls | null = null;
      let stopLookahead: (() => void) | undefined;
      const onFragment = (_event: unknown, { frag }: { frag: StreamFragment }) => measureStream(frag);
      const startMeasuring = () => {
        const engine = element.engine;
        if (!engine || measuredEngine === engine) return;
        measuredEngine?.off(Hls.Events.FRAG_LOADED, onFragment);
        stopLookahead?.();
        measuredEngine = engine;
        stopLookahead = bindVodLookahead(engine, () => !element.paused || snapshot.value.state === 'prebuffering');
        engine.on(Hls.Events.FRAG_LOADED, onFragment);
        const first = engine.latestLevelDetails?.fragments.find(part => part.stats.loaded > 0);
        if (first) measureStream(first);
      };
      element.addEventListener('loadedmetadata', startMeasuring);
      element.setAttribute("aria-label", `${props.title} ${props.episodeLabel}`);
      maskMedia.value = element;
      const currentPicture = bindPlayerPicture(element, skin.value!, () => settings.value);
      picture = currentPicture;
      element.addEventListener('volumechange', updateMediaControls);
      const currentEnhancement = enhancementAvailable ? bindVideoEnhancement(element, skin.value!, (state, reason) => { enhancementState.value = state; enhancementFailure.value = reason || ''; if (state !== 'unavailable') enhancementHelpOpen.value = false; }) : null;
      enhancement = currentEnhancement;
      currentEnhancement?.setEnabled(enhancementEnabled.value);
      const gestures = bindPlayerGestures(skin.value!, element, feedback => { gestureFeedback.value = feedback;if (feedback?.kind === 'volume') volumeSupported.value = feedback.supported; }, { brightness: () => settings.value.brightness, setBrightness: value => { settings.value.brightness = value; } });
      let releasePreferences = () => {};
      try { releasePreferences = bindPlayerPreferences(element as unknown as HTMLMediaElement, localStorage, gestures.preferredRate); } catch { /* Playback works without browser storage. */ }
      const mediaRequest = new AbortController();
      let released = false;
      queueMicrotask(async () => {
        if (released) return;
        // Canvas templates and WebGPU both need readable cross-origin frames.
        // Probe only headers/a byte range; never proxy or retain the video stream.
        if (manifest.engine === 'direct' && new URL(manifest.url, location.href).origin !== location.origin) {
          const timeout = setTimeout(() => mediaRequest.abort(), 3000);
          try {
            const response = await fetch(manifest.url, { headers: { Range: 'bytes=0-0' }, credentials: 'omit', signal: mediaRequest.signal });
            if (response.ok && !released) element.setAttribute('crossorigin', 'anonymous');
            await response.body?.cancel();
          } catch { /* Approved: keep original playback when frames cannot be read. */ }
          finally { clearTimeout(timeout); }
        }
        if (!released) {
          if (manifest.engine === "hls") {
            const previous = element.source;
            element.source = prepared.source;
            // Video.js ignores an unchanged source. Reconnecting to the same
            // URL must restart loading, unless a new preload loader already did.
            if (previous?.src === prepared.source.src && previous?.engine === prepared.source.engine) {
              element.load();
            }
          } else element.src = manifest.url;
        }
      });
      const destroy = () => {
        released = true;
        mediaRequest.abort();
        element.removeEventListener('loadedmetadata', measureFrame);
        element.removeEventListener('resize', measureFrame);
        element.removeEventListener('timeupdate', warmNext);
        element.removeEventListener('loadedmetadata', startMeasuring);
        stopLookahead?.();
        measuredEngine?.off(Hls.Events.FRAG_LOADED, onFragment);
        maskMedia.value = null;
        editingMasks.value = false;
        maskUnavailable.value = false;
        audioAvailable.value = false;
        volumeSupported.value = true;
        currentPicture.dispose();
        picture = null;
        element.removeEventListener('volumechange', updateMediaControls);
        currentEnhancement?.dispose();
        enhancement = null;
        gestures.dispose();
        releasePreferences();
        element.pause();
        if (manifest.engine === "hls") {
          // Keep the attached player until the next source is ready. Clearing
          // source makes hls.js resolve the empty URL to the watch page.
          element.engine?.stopLoad();
        } else {
          element.removeAttribute("src");
          element.removeAttribute("crossorigin");
          element.load();
        }
        prepared.dispose();
      };
      return {
        media: element, destroy,
        prebuffer: manifest.engine === "hls" ? (reason, resume) => waitForVodBuffer(element, reason, resume) : undefined
      };
    },
    storage: () => localStorage,
    onState: (value) => { snapshot.value = value;updateMediaControls(); },
    onStarted: (value) => emit("started", value),
    onProgress: (value) => {
      remember(value);
      emit("progress", value);
    },
    onEnded: () => { if (settings.value.endAction === 'next') emit('ended'); }
  });
  void session.open(selection());
  document.addEventListener("visibilitychange", persist);
  window.addEventListener("pagehide", persist);
  document.addEventListener("fullscreenchange", updateFullscreen);
});
watch([() => props.sourceKey, () => props.externalId, () => props.episodeKey], ([source, id], [previousSource, previousId]) => {
  if (source !== previousSource || id !== previousId) {
    preload.clear();
    readEpisodeProgress();
  }
  panelOpen.value = false;
  editor.value = undefined;
  void session?.open(selection(), { autoplay: true });
});
onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", persist);
  window.removeEventListener("pagehide", persist);
  document.removeEventListener("fullscreenchange", updateFullscreen);
  session?.dispose();
  preload.clear();
  releaseMedia();
  clearTimeout(panelTimer);saveSettings();emit('lights', false);
});

const episodeButton =
  'inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center gap-1 rounded-md border-0 ' +
  'bg-transparent p-1.5 font-sans text-[14px] leading-[1.4] font-medium whitespace-nowrap text-white ' +
  'drop-shadow-[0_1px_2px_#0008] focus-visible:outline-2 focus-visible:outline-offset-2 ' +
  'focus-visible:outline-primary';
</script>

<template>
  <div class="absolute inset-0 bg-black" :data-player-state="snapshot.state">
    <media-i18n lang="zh" class="block size-full">
      <component :is="'ytv-video-player'" ref="player" orientation-lock-type="landscape" :poster="poster || undefined" class="block size-full">
        <ytv-video-skin ref="skin"
          class="block size-full select-none [-webkit-touch-callout:none] [--media-accent-color:var(--ui-primary)] [--media-accent-text-color:var(--ytv-on-accent)] [--media-object-fit:contain] [--media-border-radius:0] pointer-coarse:[--media-scale-unit:20px]"
          :class="editor ? 'touch-auto' : (fullscreenActive && !panelOpen) || editingMasks ? 'touch-none' : 'touch-pan-y'"
          :data-recovering="snapshot.state === 'error' || undefined" :data-mobile="mobile || undefined" :data-editing="editingMasks || !!editor || undefined">
          <VideoMaskLayer v-if="maskMedia && (editingMasks || masks.mode !== 'off')" :key="JSON.stringify([maskKey, episodeKey])" slot="masks"
            :media="maskMedia" :settings="masks" :editing="editingMasks" :mirror="settings.mirror"
            @save="finishMasks" @cancel="finishMasks()" @unavailable="maskUnavailable = $event" />
          <component :is="'media-menu-item'" v-for="(section, key) in shortcuts" :key="key" slot="picture-settings"
            class="flex min-h-9 cursor-pointer items-center gap-[7px] rounded-lg px-2 py-1.5 text-[13px] text-white hover:bg-white/15 focus-visible:bg-white/15 min-[641px]:min-h-10 min-[641px]:gap-2.5 min-[641px]:px-3 min-[641px]:py-2 min-[641px]:text-[14px]" @select="openPanel(key)">
            <UIcon :name="section.icon" class="size-5" />
            <span class="mr-auto">{{ section.title }}</span>
            <UIcon name="i-tabler-chevron-right" class="max-[641px]:hidden size-4 text-white/55" />
          </component>
          <component :is="'media-menu-item'" slot="picture-settings"
            class="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] text-white hover:bg-white/15 focus-visible:bg-white/15 sm:min-h-10 sm:px-3 sm:text-sm"
            @select="feedback">
            <UIcon name="i-tabler-messages" class="size-5" />
            <span>反馈播放问题</span>
          </component>
          <div ref="feedbackPortal" data-interactive class="ytv-public absolute inset-0 z-90 empty:pointer-events-none empty:hidden select-text touch-auto"
            @keydown.stop @keyup.stop @click.stop @pointerdown.stop @pointerup.stop />
          <button v-if="fullscreenActive && playbackLink && nextEpisodeKey" slot="next-episode" type="button" :class="episodeButton" aria-label="下一集" title="下一集" @click="switchEpisode(nextEpisodeKey)">
            <UIcon name="i-tabler-player-skip-forward-filled" class="size-5" />
          </button>
          <button v-if="fullscreenActive" slot="episodes-control" type="button" :class="episodeButton" @click="openPanel(hasPlaylist ? 'episodes' : 'sources')">
            <UIcon :name="hasPlaylist ? 'i-tabler-layout-grid' : 'i-tabler-switch-horizontal'" class="size-4" />
            <span>{{ hasPlaylist ? (movie ? '版本' : '选集') : '换源' }}</span>
          </button>
          <div v-if="fullscreenActive && !editingMasks && !editor && !panelOpen && (mobile || snapshot.state === 'error')" slot="fullscreen-heading" class="pointer-events-none absolute top-[max(8px,env(safe-area-inset-top))] right-3 left-[max(8px,env(safe-area-inset-left))] z-25 flex items-center gap-2.5 text-[13px] text-white text-shadow-[0_1px_3px_black] [&>button]:pointer-events-auto [&>span]:truncate"><button type="button" class="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-md border-0 bg-black/60 p-1.5 font-sans text-[12px] leading-[1.4] font-medium whitespace-nowrap text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" aria-label="退出全屏返回播放页" @click="exitFullscreen"><UIcon name="i-tabler-chevron-left" class="size-5" /></button><span>{{ title }} · {{ episodeLabel }}</span></div>
          <button v-if="enhancementAvailable" slot="enhancement" type="button" class="shrink-0 cursor-pointer rounded-md border-0 bg-black/65 p-1.5 font-sans text-[12px] leading-[1.4] font-medium whitespace-nowrap text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary aria-pressed:not-data-[enhancement-state=unavailable]:text-primary" :aria-pressed="enhancementEnabled" :data-enhancement-state="enhancementState" :aria-label="enhancementState === 'unavailable' && enhancementEnabled ? '超分辨率暂不可用，查看原因' : enhancementLabel" @click.stop="activateEnhancement">{{ enhancementLabel }}</button>
          <div data-player-panels class="absolute inset-0 z-80" data-interactive :class="panelOpen && !docked ? 'pointer-events-auto' : 'pointer-events-none'" @keydown.stop>
            <USlideover v-model:open="panelOpen" :key="docked ? 'dock' : settingsSheet ? 'sheet' : 'player'" :portal="docked ? dock : settingsSheet"
              :content="docked ? dockEvents : undefined" :modal="!docked && !floating" :overlay="!docked && !floating" :transition="false" :close="false" :side="settingsSheet ? 'bottom' : 'right'" :title="panelTitle" :ui="panelUI">
              <template #title>
                <span v-if="!browsing" aria-hidden="true" class="h-4 w-1 -skew-x-12 bg-(--ytv-brand)" />
                <span>{{ panelTitle }}</span>
                <span v-if="panelMode === 'episodes'" class="text-[13px] font-normal text-muted tabular-nums">{{ episodes.length }} {{ movie ? '个' : '集' }}</span>
                <span v-if="panelMode === 'sources' && playlistTitle" class="max-w-40 truncate text-[13px] font-normal text-toned">{{ playlistTitle.sourceName }} · {{ episodeLabel }}</span>
              </template>
              <template #actions>
                <button v-if="panelMode === 'sources' && hasPlaylist" type="button" :aria-label="movie ? '返回版本' : '返回选集'" class="order-first -ml-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/8" @click="panelMode = 'episodes'">
                  <UIcon name="i-tabler-chevron-left" class="size-5" />
                </button>
                <div v-if="generalSettings" class="flex min-w-0 flex-1 gap-1 border-b border-(--ytv-line)" role="group" aria-label="播放器设置">
                  <button v-for="(section, key) in sections" :key="key" type="button" class="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 border-b-2 border-transparent text-[13px] font-semibold text-muted transition-colors hover:text-white aria-pressed:border-(--ytv-brand) aria-pressed:text-white" :aria-label="section.title" :aria-pressed="panelMode === key" @click="panelMode = key">
                    <UIcon :name="section.icon" class="size-[17px]" />{{ section.title.slice(0, 2) }}
                  </button>
                </div>
                <button type="button" aria-label="关闭面板" class="ml-auto grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-white/8 hover:text-white" @click="panelOpen = false">
                  <UIcon name="i-tabler-x" class="size-5" />
                </button>
              </template>
              <template #body>
                <div v-if="adSkipNotice" role="status" class="mb-4 flex items-center justify-between rounded-lg bg-(--ytv-selected) px-3 py-2 text-[13px] text-white">
                  已跳过 {{ Math.round(adSkipNotice.after - adSkipNotice.before) }} 秒
                  <button type="button" class="min-h-7 cursor-pointer font-semibold text-primary" @click.stop="undoSkip">撤销</button>
                </div>
                <PlayerSettingsContent v-if="panelMode !== 'episodes' && panelMode !== 'sources'" :section="panelMode" v-model="settings" :volume="volume" :volume-supported="volumeSupported" :audio-mode="audioMode" :audio-available="audioAvailable" :audio-busy="audioBusy" :audio-error="audioError" :storage-error="storageError" :pip-available="pipAvailable" @volume="setVolume" @audio="setAudioMode" @pip="enterPiP"
                  :mask-mode="masks.mode" :mask-error="maskUnavailable ? '这条线路无法自动遮挡，请选「手动」框住广告。' : maskStorageError"
                  @mask="selectMasks" @edit-masks="editMasks">
                  <AdSkipSettings :key="playbackKey" :manager="adSkip" :playing="snapshot.state === 'playing'" @capture="startCapture" />
                </PlayerSettingsContent>
                <Playlist v-else-if="hasPlaylist && playlistTitle && playbackLink" v-show="panelMode === 'episodes'" contained :progress="episodeProgress" v-model:line="line" v-model:range="rangeStart" :title="playlistTitle" :movie="movie || false" :episodes="episodes" :line-options="lineOptions" :ranges="ranges" :episode-key="episodeKey" :playback-link="playbackLink" @select="selectEpisode" @switch-source="panelMode = 'sources'" />
                <slot v-if="panelMode === 'sources'" name="sources" />
              </template>
            </USlideover>
          </div>
          <SkipFrameEditor v-if="editor" :target="editorTarget" :docked="docked" :manager="adSkip" :frame="editor.frame" :rule="editor.rule" @close="finishCapture" />
          <div v-if="adSkipNotice && !inlineSkipSeconds && !panelOpen && !editor" data-interactive role="status" class="absolute bottom-14 left-3 z-45 flex items-center gap-3 rounded-lg bg-muted/95 px-3 py-[.35rem] text-sm text-white [&>button]:cursor-pointer [&>button]:p-1 [&>button]:text-primary" @keydown.stop>
            已跳过 {{ Math.round(adSkipNotice.after - adSkipNotice.before) }} 秒
            <button type="button" @click.stop="undoSkip">撤销</button>
          </div>
          <div class="pointer-events-none absolute inset-0 z-20 flex items-start justify-center [&>span]:rounded-xl [&>span]:bg-black/75 [&>span]:px-4 [&>span]:py-2 [&>span]:text-center [&>span]:text-white [&>span]:tabular-nums [&_small]:mt-1 [&_small]:block [&_small]:text-[11px] [&_small]:text-white/75" :class="fullscreenActive ? 'pt-16 [&>span]:text-[14px]' : 'pt-4 pointer-coarse:pt-[max(12px,env(safe-area-inset-top))] [&>span]:text-[12px]'" role="status" aria-live="polite" aria-atomic="true">
            <span v-if="gestureFeedback" :data-gesture="gestureFeedback.kind" :data-hold-speed="gestureFeedback.kind === 'speed' ? '' : undefined">
              {{ gestureLabel }}
              <small v-if="gestureFeedback.kind === 'seek'">{{ gestureTime(gestureFeedback.target) }} / {{ gestureTime(gestureFeedback.duration) }} · 松开跳转</small>
            </span>
          </div>
          <div v-if="prolongedWait && buffering && !panelOpen && !editor" data-interactive class="absolute top-1/2 left-1/2 z-30 grid max-w-[95%] -translate-x-1/2 -translate-y-1/2 justify-items-center gap-2 rounded-xl bg-black/85 px-4 py-3 text-sm whitespace-nowrap text-white" @click.stop @keydown.stop>
            <span role="status" class="flex items-center gap-2"><UIcon name="i-tabler-loader-2" class="size-4 animate-spin text-primary motion-reduce:animate-none" />线路较慢，正在加载</span>
            <div class="flex items-center justify-center gap-3">
              <button v-if="snapshot.state === 'prebuffering' || snapshot.state === 'buffering'" type="button" class="min-h-9 px-1" @click="pause">暂停</button>
              <slot name="slow" />
            </div>
          </div>
          <div v-else-if="snapshot.state === 'prebuffering'" data-interactive class="absolute top-1/2 left-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center rounded-full bg-black/80 pl-4 text-sm whitespace-nowrap text-white" @click.stop>
            <span role="status" class="flex items-center gap-2"><UIcon name="i-tabler-loader-2" class="size-5 animate-spin text-(--ytv-accent) motion-reduce:animate-none" />{{ snapshot.message }}</span>
            <button type="button" class="ml-3 min-h-11 cursor-pointer rounded-r-full pr-4 font-medium text-(--ytv-accent) hover:text-white focus-visible:outline-2 focus-visible:outline-(--ytv-accent)" aria-label="暂停播放" @click="pause">
              <span class="border-l border-white/25 pl-3">暂停</span>
            </button>
          </div>
          <div v-else-if="snapshot.state === 'resolving' || snapshot.state === 'loading'" class="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-black/60">
            <div class="grid justify-items-center gap-3 text-sm text-white/70" role="status"><UIcon name="i-tabler-loader-2" class="size-6 animate-spin text-[var(--ui-primary)] motion-reduce:animate-none" />{{ snapshot.message }}</div>
          </div>
          <div v-else-if="snapshot.state === 'error'" data-interactive class="absolute inset-0 z-20 grid place-items-center overflow-y-auto bg-black/95 px-3 py-3" :class="fullscreenActive && 'pt-14'" @keydown.stop>
            <div class="max-w-sm space-y-3 text-center" role="alert">
              <UIcon name="i-tabler-player-pause" class="mx-auto hidden size-8 md:block text-[var(--ui-primary)]" />
              <div><h2 class="text-lg font-semibold">播放暂时中断</h2><p class="mt-1 text-sm leading-5 text-white/75">{{ snapshot.message }}</p></div>
              <div class="flex flex-wrap justify-center gap-2">
                <UButton label="重新连接" icon="i-tabler-refresh" @click="retryPlayback" />
                <slot name="recovery" />
                <UButton label="反馈播放问题" color="neutral" variant="soft" @click="feedback" />
              </div>
            </div>
          </div>
        </ytv-video-skin>
      </component>
    </media-i18n>
    <div v-if="enhancementAvailable && enhancementHelpOpen" role="status" class="absolute bottom-14 right-3 z-30 max-w-[min(22rem,calc(100%-1.5rem))] rounded-lg border border-white/20 bg-black/95 p-3 text-xs leading-5 text-white">
      <p>{{ enhancementFailure }}</p>
      <div class="mt-2 flex justify-end gap-4">
        <button type="button" class="text-white/70" @click="enhancementHelpOpen = false">收起</button>
        <button type="button" class="text-[var(--ui-primary)]" @click="toggleEnhancement">关闭超分辨率</button>
      </div>
    </div>
    <p v-if="enhancementAvailable && preferenceError" role="status" class="absolute inset-x-3 top-3 z-30 rounded-lg bg-black/80 px-3 py-2 text-center text-xs text-white">{{ preferenceError }}</p>
    <p v-if="fullscreenMessage" role="status" class="absolute inset-x-3 top-3 z-30 rounded-lg bg-black/80 px-3 py-2 text-center text-xs text-white">{{ fullscreenMessage }}</p>
    <button v-if="!panelOpen && !editor && !editingMasks && ['ready', 'paused', 'ended'].includes(snapshot.state)" type="button" data-primary-play :aria-label="snapshot.state === 'ended' ? '重新播放' : '播放'" class="absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/35 bg-black/55 text-white shadow-lg backdrop-blur-md transition-colors hover:border-(--ytv-accent) hover:bg-(--ytv-accent) hover:text-(--ytv-on-accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ui-primary)] sm:size-[60px]" @click="play"><UIcon :name="snapshot.state === 'ended' ? 'i-tabler-refresh' : 'i-tabler-player-play-filled'" class="size-5 sm:size-6" /></button>
  </div>
</template>
