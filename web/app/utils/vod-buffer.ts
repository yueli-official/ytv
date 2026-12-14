import { Hls } from "@videojs/hlsjs-video";
import type { BufferReason } from "./playback-session";

interface VodMedia {
  engine?: Hls | null;
  buffered: TimeRanges;
  currentTime: number;
  duration: number;
  playbackRate: number;
  preload: string;
  seeking: boolean;
}

// A discontinuity or a previous seek can leave a second, unreachable range.
function bufferedAhead({ buffered, currentTime }: VodMedia) {
  for (let i = 0; i < buffered.length; i++) {
    if (buffered.start(i) > currentTime + 0.25) break;
    if (buffered.end(i) > currentTime) return buffered.end(i) - currentTime;
  }
  return 0;
}

// Time spent downloading one second of this stream, including TTFB. Use only
// neighbouring, completed fragments. A seek invalidates distant samples and
// manifest BANDWIDTH often bears little relation to the actual encode.
function bufferGoal(hls: Hls, media: VodMedia, reason: BufferReason) {
  const fragments = hls.latestLevelDetails!.fragments;
  const index = fragments.findIndex(f => f.end > media.currentTime + 0.05);
  if (index < 0) return 0;
  const rate = media.playbackRate;
  const samples = fragments.slice(Math.max(0, index - 2), index + 1)
    .filter(f => f.duration > 0 && f.stats.loaded > 0 && f.stats.loading.end > f.stats.loading.start)
    .map(f => (f.stats.loading.end - f.stats.loading.start) / (1000 * f.duration));
  if (!samples.length) return reason === "start" ? 0 : 2 * rate;
  const latest = samples.at(-1)!;
  const cost = (latest + samples.reduce((a, b) => a + b) / samples.length) / 2;
  const pressure = cost * rate;
  if (reason === "start" && pressure < 0.65) return 0;
  const next = fragments[index + 1];
  const reserve = pressure >= 0.95 ? 9 : pressure >= 0.72 ? 6 : 2;
  const required = Math.max(reserve, (next?.duration ?? 0) * cost + 0.45);
  return Math.min(12, required * rate);
}

/** Wait only on the active MSE VOD timeline. The session owns play/pause intent. */
export function waitForVodBuffer(media: VodMedia, reason: BufferReason, resume: () => void) {
  const hls = media.engine;
  const details = hls?.latestLevelDetails;
  if (!hls || !details || details.live || media.seeking || !Number.isFinite(media.duration)) return;
  const remaining = media.duration - media.currentTime;
  const ahead = bufferedAhead(media);
  const rate = media.playbackRate;
  if (remaining <= 1 || ahead >= remaining - 0.25) return;
  if (reason === "stall" && ahead > 0.25) return;
  const goal = Math.min(remaining - 0.25, bufferGoal(hls, media, reason));
  if (ahead >= goal) return;
  // A metadata preload stops after the first fragment. Widen its limits without
  // restarting an in-flight request. Only an actual play request gets here.
  if (media.preload !== "auto") media.preload = "auto";
  // After an actual stall, resume as soon as the next playable segment is
  // buffered. For a seek avoid a second stall at the edge of the first one.
  const minimum = Math.min(goal, 2 * rate);
  const check = () => {
    const available = bufferedAhead(media);
    if (available >= goal || (available > ahead && available >= minimum) ||
        (hls.bufferedToEnd && available > 0.25)) resume();
  };
  hls.on(Hls.Events.FRAG_BUFFERED, check);
  const deadline = ahead >= minimum ? setTimeout(resume, 1200) : undefined;
  return () => {
    clearTimeout(deadline);
    hls.off(Hls.Events.FRAG_BUFFERED, check);
  };
}
