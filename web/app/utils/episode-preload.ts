import { Hls, type HlsSource } from "@videojs/hlsjs-video";
import type { PlaybackManifest } from "../types/ytv";
import type { PlaybackSelection } from "./playback-session";

type Target = Pick<PlaybackSelection, "sourceKey" | "externalId" | "episodeKey">;
type Load = Parameters<InstanceType<typeof Hls.DefaultConfig.loader>["load"]>;
type Success = Parameters<Load[2]["onSuccess"]>;
type Cached = { url: string; data: string | ArrayBuffer; bytes: number; latency: number; duration: number };
const maxBytes = 12 * 1024 * 1024;
const lifetime = 120_000;
const playlistType = "application/vnd.apple.mpegurl";
// hls.js can otherwise fill up to ten minutes for low advertised bitrates.
// Keep a stable engine identity for reconnecting to the same playlist.
const playbackEngine = { hlsJs: { maxMaxBufferLength: 60 } };

function requestKey(context: Load[0]) {
  return JSON.stringify([context.url, context.responseType, context.rangeStart, context.rangeEnd, context.headers]);
}

// Keep the original playlist response URL so hls.js resolves relative paths
// after redirects. Each response belongs to one episode and is consumed once.
function replayLoader(cache: Map<string, Cached>) {
  return class extends Hls.DefaultConfig.loader {
    private cancelled = false;
    override abort() { this.cancelled = true; super.abort(); }
    override destroy() { this.cancelled = true; super.destroy(); }
    override load(context: Load[0], config: Load[1], callbacks: Load[2]) {
      if (!cache.size) return super.load(context, config, callbacks);
      const key = requestKey(context);
      const hit = cache.get(key);
      if (!hit) return super.load(context, config, callbacks);
      cache.delete(key);
      this.context = context;
      queueMicrotask(() => {
        if (this.cancelled) return;
        const stats = this.stats;
        // Preserve the network sample. A memory hit would inflate adaptive bitrate estimates.
        const end = performance.now();
        stats.loading = { start: end - hit.duration, first: end - hit.duration + hit.latency, end };
        stats.loaded = stats.total = hit.bytes;
        callbacks.onProgress?.(stats, context, hit.data, null);
        if (!this.cancelled) callbacks.onSuccess({ url: hit.url, data: hit.data, code: 200 }, stats, context, null);
      });
    }
  };
}

function warmHls(src: string, cache: Map<string, Cached>) {
  let remaining = maxBytes;
  function remember(response: Success[0], stats: Success[1], context: Load[0]) {
    const data = response.data;
    if ("keyInfo" in context || !(typeof data === "string" || data instanceof ArrayBuffer)) return;
    const size = typeof data === "string" ? data.length * 2 : data.byteLength;
    if (size > remaining) return;
    remaining -= size;
    const { start, first, end } = stats.loading;
    cache.set(requestKey(context), {
      url: response.url, data: data.slice(0), bytes: stats.loaded, latency: first - start, duration: end - start
    });
  }
  class WarmLoader extends Hls.DefaultConfig.loader {
    override load(context: Load[0], config: Load[1], callbacks: Load[2]) {
      // The default non-progressive loader delivers one complete response. Copy
      // it before the demux worker can take ownership of the ArrayBuffer.
      super.load(context, config, {
        ...callbacks, onProgress: undefined,
        onSuccess(response, stats, ctx, network) {
          remember(response, stats, ctx);
          const data = response.data;
          if (typeof data === "string" || data instanceof ArrayBuffer) callbacks.onProgress?.(stats, ctx, data, network);
          callbacks.onSuccess(response, stats, ctx, network);
        }
      });
    }
  }
  // No media is attached. hls.js follows variant playlists and byte ranges,
  // including the initialization segment, without starting another player.
  const hls = new Hls({
    loader: WarmLoader, startFragPrefetch: true, progressive: false,
    xhrSetup(xhr) {
      xhr.addEventListener("progress", event => {
        if (event.loaded > remaining || event.total > remaining) stop();
      });
    }
  });
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    hls.destroy();
  }
  hls.on(Hls.Events.LEVEL_LOADED, (_, { details }) => {
    if (details.live) { cache.clear(); queueMicrotask(stop); }
  });
  hls.on(Hls.Events.FRAG_LOADED, (_, { frag }) => {
    if (frag.type === "main" && frag.sn !== "initSegment") queueMicrotask(stop);
  });
  hls.on(Hls.Events.ERROR, () => { cache.clear(); queueMicrotask(stop); });
  try { hls.loadSource(src); }
  catch (error) { stop(); throw error; }
  return stop;
}

function prepareSource(manifest: PlaybackManifest) {
  const blob = manifest.playlistText
    ? URL.createObjectURL(new Blob([manifest.playlistText], { type: playlistType })) : undefined;
  const src = blob || manifest.url;
  const cache = new Map<string, Cached>();
  let stop: (() => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function finish() {
    clearTimeout(timer);
    stop?.();
    stop = undefined;
  }
  function dispose() {
    finish();
    cache.clear();
    if (blob) URL.revokeObjectURL(blob);
  }
  return {
    manifest,
    warm() {
      if (manifest.engine === "hls" && Hls.isSupported()) {
        stop = warmHls(src, cache);
      } else {
        const video = document.createElement("video");
        video.preload = "metadata";
        video.src = src;
        stop = () => { video.removeAttribute("src"); video.load(); };
      }
      timer = setTimeout(finish, 15_000);
    },
    mount() {
      finish();
      const source: HlsSource = {
        src, type: playlistType, ...(blob && { preferPlayback: "mse" }),
        engine: cache.size
          ? { hlsJs: { ...playbackEngine.hlsJs, loader: replayLoader(cache) } }
          : playbackEngine
      };
      // Drop unselected variants and skipped fragments when resuming mid-episode.
      if (cache.size) timer = setTimeout(() => cache.clear(), 15_000);
      return { source, dispose };
    },
    dispose
  };
}

export function createEpisodePreload(resolve: (target: Target, signal?: AbortSignal) => Promise<PlaybackManifest>) {
  let pending: {
    key: string;
    controller: AbortController;
    result: Promise<PlaybackManifest>;
    source?: ReturnType<typeof prepareSource>;
    timer?: ReturnType<typeof setTimeout>;
    claimed: boolean;
  } | undefined;
  const keyOf = (t: Target) => JSON.stringify([t.sourceKey, t.externalId, t.episodeKey]);
  function clear() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.controller.abort();
    pending.source?.dispose();
    pending = undefined;
  }
  return {
    clear,
    warm(target: Target) {
      const key = keyOf(target);
      if (pending?.key === key) return;
      clear();
      const controller = new AbortController();
      const result = resolve(target, controller.signal);
      pending = { key, controller, result, timer: setTimeout(clear, lifetime), claimed: false };
      void result.then(manifest => {
        if (pending?.controller !== controller || pending.claimed) return;
        pending.source = prepareSource(manifest);
        pending.source.warm();
      }).catch(() => {
        // Keep the attempted key until expiry so timeupdate cannot flood a failing source.
        if (pending?.controller === controller) { pending.source?.dispose(); pending.source = undefined; }
      });
    },
    resolve(target: Target) {
      if (pending?.key === keyOf(target) && !pending.claimed) {
        const entry = pending;
        pending.claimed = true;
        clearTimeout(pending.timer);
        return pending.result.catch(error => {
          if (pending !== entry) throw error;
          clear();
          return resolve(target);
        });
      }
      clear();
      return resolve(target);
    },
    mount(manifest: PlaybackManifest) {
      const prepared = pending?.source;
      if (pending && prepared?.manifest === manifest) pending.source = undefined;
      clear();
      return (prepared?.manifest === manifest ? prepared : prepareSource(manifest)).mount();
    }
  };
}
