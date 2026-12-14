import { Hls } from '@videojs/hlsjs-video';
import type { PlaybackManifest } from '~/types/ytv';

export interface SourceMeasurement {
  width: number;
  height: number;
  firstFrame: number;
  secondsPerSecond?: number;
}

// Measure what this browser can decode. Do not invoke the watch session, start
// playback, save progress, or report a view for the detached video.
export function probeSource(manifest: PlaybackManifest, signal: AbortSignal): Promise<SourceMeasurement> {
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
  let secondsPerSecond: number | undefined;
  let cancel: () => void;
  const started = performance.now();
  return new Promise<SourceMeasurement>((resolve, reject) => {
    cancel = () => reject(signal.reason);
    signal.addEventListener('abort', cancel, { once: true });
    video.onerror = () => reject(new Error('Media unavailable'));
    video.onloadeddata = () => {
      if (!video.videoWidth || !video.videoHeight) return reject(new Error('Missing video track'));
      resolve({
        width: video.videoWidth, height: video.videoHeight,
        firstFrame: (performance.now() - started) / 1000, secondsPerSecond
      });
    };
    if (manifest.engine === 'hls' && Hls.isSupported()) {
      engine = new Hls({
        maxBufferLength: 1, maxMaxBufferLength: 1, maxBufferSize: 1, backBufferLength: 0,
        startFragPrefetch: false, testBandwidth: false
      });
      engine.on(Hls.Events.FRAG_LOADED, (_, { frag }) => {
        if (frag.type !== 'main' || typeof frag.sn !== 'number' || !frag.duration) return;
        const cost = (frag.stats.loading.end - frag.stats.loading.start) / 1000;
        if (cost > 0) secondsPerSecond = cost / frag.duration;
      });
      engine.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) reject(new Error('Stream unavailable'));
      });
      engine.loadSource(src);
      engine.attachMedia(video);
    } else {
      video.src = src;
    }
  }).finally(() => {
    signal.removeEventListener('abort', cancel);
    video.onerror = video.onloadeddata = null;
    engine?.destroy();
    video.removeAttribute('src');
    video.load();
    if (blob) URL.revokeObjectURL(blob);
  });
}
