import type { PlaybackManifest } from "../types/ytv";
import { completedPlayback, restorablePosition } from "./progress";
import { progressStorageKey, type LocalPlaybackProgress } from "./local-progress";

export interface PlaybackSelection {
  sourceKey: string;
  externalId: string;
  episodeKey: string;
  titleName: string;
  episodeTitle: string;
}
export type PlaybackState = "idle" | "resolving" | "loading" | "ready" | "playing" | "paused" | "buffering" | "prebuffering" | "ended" | "error";
export interface PlaybackSnapshot { state: PlaybackState; message: string }
export type BufferReason = "start" | "seek" | "stall";
export interface PlaybackMedia extends EventTarget {
  currentTime: number;
  duration: number;
  seekable: TimeRanges;
  readonly seeking?: boolean;
  paused: boolean;
  ended: boolean;
  play(): Promise<void>;
  pause(): void;
}
export interface PlaybackMount {
  media: PlaybackMedia;
  prebuffer?(reason: BufferReason, resume: () => void): (() => void) | undefined;
  destroy(): void;
}
interface Options {
 describeError?(cause: unknown): string;
  resolve(selection: PlaybackSelection): Promise<PlaybackManifest>;
  loadProgress?(selection: PlaybackSelection): Promise<LocalPlaybackProgress | undefined>;
  mount(manifest: PlaybackManifest, autoplay: boolean): PlaybackMount;
  storage(): Pick<Storage, "getItem" | "setItem">;
  onState(snapshot: PlaybackSnapshot): void;
  onProgress(record: LocalPlaybackProgress): void;
  onStarted(selection: PlaybackSelection): void;
  onEnded(): void;
}

/** Resolution, recovery and progress without leaking player-library objects to pages. */
export function createPlaybackSession(options: Options) {
  let generation = 0;
  let disposed = false;
  let selection: PlaybackSelection | null = null;
  let active: PlaybackMount | null = null;
  let removeListeners = () => {};
  let timer: ReturnType<typeof setInterval> | undefined;
  let memoryProgress: LocalPlaybackProgress | null = null;
  let metadataReady = false;
  let restorePending = false;
  let autoplayPending = false;
  let started = false;
  let firstPlay = true;
  let cancelBuffer: (() => void) | undefined;
  let stallTimer: ReturnType<typeof setTimeout> | undefined;
  function clearBuffer() {
    clearTimeout(stallTimer);
    cancelBuffer?.();
    cancelBuffer = undefined;
  }
  function prebuffer(reason: BufferReason) {
    firstPlay = false;
    clearTimeout(stallTimer);
    const cancel = active?.prebuffer?.(reason, () => {
      if (cancelBuffer === cancel) void play();
    });
    if (!cancel) return false;
    cancelBuffer = cancel;
    autoplayPending = false;
    state("prebuffering", "正在缓冲");
    if (active && !active.media.paused) active.media.pause();
    return true;
  }
  async function accountProgress(next: PlaybackSelection) {
    if (!options.loadProgress) return undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        options.loadProgress(next),
        new Promise<undefined>(resolve => { timeout = setTimeout(() => resolve(undefined), 2500); })
      ]);
    } catch { return undefined; }
    finally { clearTimeout(timeout); }
  }
  function state(value: PlaybackState, message = "") {
    if (disposed) return;
    if (value === "playing") {
      timer ??= setInterval(save, 10_000);
    } else {
      stopSaving();
    }
    options.onState({ state: value, message });
  }
  function stopSaving() {
    clearInterval(timer);
    timer = undefined;
  }
  function save() {
    const media = active?.media;
    if (!selection || !media || !metadataReady || restorePending || !Number.isFinite(media.duration) || media.duration <= 0 || !Number.isFinite(media.currentTime)) return;
    // A poster/metadata load is not a viewing session. Some HLS timelines
    // correct the timestamp by a fraction of a second before the first play.
    if (!started && media.currentTime < 1) return;
    const record: LocalPlaybackProgress = { ...selection, position: Math.floor(media.currentTime), duration: Math.floor(media.duration),
      updatedAt: Date.now(), completed: completedPlayback(media.currentTime, media.duration) };
    memoryProgress = record;
    try { options.storage().setItem(progressStorageKey(selection.sourceKey, selection.externalId, selection.episodeKey), JSON.stringify(record)); } catch { /* Full or disabled storage must not interrupt playback. */ }
    options.onProgress(record);
  }
  function release() {
    clearBuffer();
    firstPlay = true;
    save();
    started = false;
    removeListeners();
    removeListeners = () => {};
    stopSaving();
    metadataReady = false;
    restorePending = false;
    active?.destroy();
    active = null;
  }
  async function play() {
    autoplayPending = false;
    clearBuffer();
    if (firstPlay && active && prebuffer("start")) return;
    const request = generation;
    try { await active?.media.play(); } catch {
      if (request === generation && !cancelBuffer) state("ready", "请再次点击播放");
    }
  }
  function pause() {
    autoplayPending = false;
    // An internal pause has no second native pause event when cancelled.
    if (cancelBuffer) state("paused");
    clearBuffer();
    active?.media.pause();
  }
  async function open(next: PlaybackSelection, { autoplay = false } = {}) {
    if (disposed) return;
    const request = ++generation;
    release(); // Save against the old locator before replacing it.
    autoplayPending = autoplay;
    const same = selection && selection.sourceKey === next.sourceKey && selection.externalId === next.externalId && selection.episodeKey === next.episodeKey;
    if (!same) memoryProgress = null;
    selection = { ...next };
    state("resolving", "正在连接播放线路");
    try {
      const [manifest, remoteRecord] = await Promise.all([options.resolve({ ...next }), accountProgress({ ...next })]);
      if (disposed || request !== generation) return;
      active = options.mount(manifest, autoplayPending);
      const media = active.media;
      let restored = false;
      let savedRecord = memoryProgress;
      if (!savedRecord) {
        try { savedRecord = JSON.parse(options.storage().getItem(progressStorageKey(next.sourceKey, next.externalId, next.episodeKey)) || "null"); } catch { /* Invalid records are ignored. */ }
      }
      if (remoteRecord && remoteRecord.sourceKey === next.sourceKey && remoteRecord.externalId === next.externalId && remoteRecord.episodeKey === next.episodeKey
        && (!savedRecord || remoteRecord.updatedAt > savedRecord.updatedAt)) savedRecord = remoteRecord;
      restorePending = !!savedRecord && !savedRecord.completed && Number.isFinite(savedRecord.position) && savedRecord.position > 5;
      const listeners: Array<[string, EventListener]> = [];
      const listen = (name: string, callback: () => void) => {
        const handler = () => { if (!disposed && request === generation) callback(); };
        media.addEventListener(name, handler);
        listeners.push([name, handler]);
      };
      const restore = () => {
        if (restored) return;
        const target = restorablePosition(savedRecord, media.duration, media.seekable);
        if (target > 0) { media.currentTime = target; restored = true; restorePending = false; }
      };
      listen("loadedmetadata", () => { metadataReady = true; restore(); state("ready"); });
      listen("canplay", () => {
        if (cancelBuffer) return;
        restore();
        state(media.paused ? "ready" : "playing");
        if (autoplayPending && media.paused) void play();
      });
      // A new play request from the skin or a gesture overrides a pending wait.
      listen("play", clearBuffer);
      listen("playing", () => {
        if (cancelBuffer || media.paused) return;
        // Native controls bypass play(). Pausing before "playing" rejects their
        // pending HTMLMediaElement.play() promise with AbortError.
        if (firstPlay && prebuffer("start")) return;
        clearTimeout(stallTimer);
        autoplayPending = false;
        restore();
        restorePending = false;
        restored = true;
        state("playing");
        if (!started) { started = true; options.onStarted({ ...next }); }
      });
      listen("pause", () => {
        clearTimeout(stallTimer);
        if (!cancelBuffer && !media.ended && media.paused) { state("paused"); save(); }
      });
      listen("waiting", () => {
        if (cancelBuffer || media.paused) return;
        state("buffering", "正在缓冲");
        // Ignore brief decoder transitions and the initial timestamp adjustment.
        if (!started || !active?.prebuffer || media.seeking || media.currentTime < 0.5) return;
        clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
          if (!media.paused && !media.ended) prebuffer("stall");
        }, 250);
      });
      listen("seeking", () => {
        clearTimeout(stallTimer);
        if (cancelBuffer) void play();
      });
      listen("seeked", () => {
        if (cancelBuffer || media.seeking) return;
        save();
        // A seek can land just before the next segment, even on a fast CDN.
        // Do not restart a paused video or turn an initial timestamp fix into a seek.
        if (started && !media.paused && prebuffer("seek")) return;
        state(media.paused ? "paused" : "playing");
      });
      listen("ended", () => { clearBuffer(); state("ended"); save(); options.onEnded(); });
      listen("error", () => { clearBuffer(); save(); state("error", "这条线路暂时无法播放，可以重新连接或选择其他线路。"); });
      removeListeners = () => listeners.forEach(([name, handler]) => media.removeEventListener(name, handler));
      state("loading", "正在载入影片");
    } catch (cause) {
      if (!disposed && request === generation) state("error", options.describeError?.(cause) || "这条线路暂时无法播放，请重试或换一条线路。");
    }
  }
  return {
    open,
    async retry() { if (selection) await open(selection, { autoplay: autoplayPending }); },
    play,
    pause,
    seek(seconds: number) { if (active && Number.isFinite(seconds)) active.media.currentTime = Math.max(0, Math.min(seconds, active.media.duration || 0)); },
    save,
    dispose() { if (disposed) return; generation++; release(); disposed = true; }
  };
}
