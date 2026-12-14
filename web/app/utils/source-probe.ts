import { Hls } from '@videojs/hlsjs-video';
import type { PlaybackManifest } from '~/types/ytv';

interface DecodedSample {
  width: number;
  height: number;
  firstFrame: number;
  /** Seconds of video downloaded per second of network time. */
  speed?: number;
}
// A one-second sample measures throughput without claiming the video has decoded.
export type SourceMeasurement = DecodedSample | { speed: number; estimated: boolean };
export type SourceMeasurements = Record<string, SourceMeasurement | string>;

// Measure what this browser can decode. Do not invoke the watch session, start
// playback, save progress, or report a view for the detached video.
export function probeSource(manifest: PlaybackManifest, signal: AbortSignal, onMediaStart?: () => void): Promise<SourceMeasurement | string> {
  signal.throwIfAborted();
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const blob = manifest.playlistText
    ? URL.createObjectURL(new Blob([manifest.playlistText], { type: 'application/vnd.apple.mpegurl' }))
    : undefined;
  const src = blob || manifest.url;
  let engine: Hls | undefined;
  let speed: number | undefined;
  let sampleTimer: ReturnType<typeof setTimeout> | undefined;
  let cancel: () => void;
  const started = performance.now();
  return new Promise<SourceMeasurement | string>((resolve, reject) => {
    function sampleMedia(sample?: () => number | undefined) {
      if (!onMediaStart || sampleTimer !== undefined) return;
      onMediaStart();
      sampleTimer = setTimeout(() => {
        const rate = speed ?? sample?.();
        resolve(rate == null ? '1 秒内未测完' : { speed: rate, estimated: speed == null });
      }, 1000);
    }
    cancel = () => reject(signal.reason);
    signal.addEventListener('abort', cancel, { once: true });
    video.onerror = () => reject(new Error('Media unavailable'));
    video.onloadeddata = () => {
      if (!video.videoWidth || !video.videoHeight) return reject(new Error('Missing video track'));
      resolve({
        width: video.videoWidth, height: video.videoHeight,
        firstFrame: (performance.now() - started) / 1000, speed
      });
    };
    if (manifest.engine === 'hls' && Hls.isSupported()) {
      engine = new Hls({
        maxBufferLength: 1, maxMaxBufferLength: 1, maxBufferSize: 1, backBufferLength: 0,
        startFragPrefetch: false, testBandwidth: false
      });
      if (onMediaStart) engine.on(Hls.Events.FRAG_LOADING, (_, { frag }) => {
        if (frag.type !== 'main' || typeof frag.sn !== 'number') return;
        // Use the fraction of this segment actually delivered. No length or no
        // bytes means the sample cannot support a throughput estimate.
        sampleMedia(() => {
          const { loaded, total, loading, aborted } = frag.stats;
          const seconds = (performance.now() - loading.start) / 1000;
          if (aborted || !(seconds > 0 && frag.duration > 0 && loaded > 0 && total >= loaded)) return;
          return frag.duration * (loaded / total) / seconds;
        });
      });
      engine.on(Hls.Events.FRAG_LOADED, (_, { frag }) => {
        if (frag.type !== 'main' || typeof frag.sn !== 'number' || !frag.duration) return;
        const cost = (frag.stats.loading.end - frag.stats.loading.start) / 1000;
        if (cost > 0) speed = frag.duration / cost;
      });
      engine.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) reject(new Error('Stream unavailable'));
      });
      engine.loadSource(src);
      engine.attachMedia(video);
    } else {
      sampleMedia();
      video.src = src;
    }
  }).finally(() => {
    clearTimeout(sampleTimer);
    signal.removeEventListener('abort', cancel);
    video.onerror = video.onloadeddata = null;
    engine?.destroy();
    video.removeAttribute('src');
    video.load();
    if (blob) URL.revokeObjectURL(blob);
  });
}
