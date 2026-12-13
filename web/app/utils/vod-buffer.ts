import { Hls } from "@videojs/hlsjs-video";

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

/** Wait only on the active MSE VOD timeline. The session owns play/pause intent. */
export function waitForVodBuffer(media: VodMedia, reason: "start" | "stall", resume: () => void) {
  const hls = media.engine;
  const details = hls?.latestLevelDetails;
  if (!hls || !details || details.live || media.seeking || !Number.isFinite(media.duration)) return;
  const remaining = media.duration - media.currentTime;
  const ahead = bufferedAhead(media);
  const rate = media.playbackRate;
  if (remaining <= 5 || ahead >= remaining - 0.25) return;

  // Leave more headroom after starvation than on a moderately slow start.
  let target = 10;
  if (reason === "start") {
    // Use the actual download cost of the fragment at the resume position.
    // The playlist's advertised bitrate can be far below the encoded bitrate.
    const fragment = details.fragments.find(f => f.end > media.currentTime);
    if (!fragment || fragment.duration <= 0) return;
    const { start, end } = fragment.stats.loading;
    const cost = (end - start) * rate / (fragment.duration * 1000);
    if (cost < 0.65) return;
    target = cost >= 0.85 ? 11 : 8;
  } else if (ahead > 0.25) return;

  const goal = Math.min(remaining - 0.25, target * rate, 16);
  if (ahead >= goal) return;
  // A metadata preload stops after the first fragment. Widen its limits without
  // restarting an in-flight request. Only an actual play request gets here.
  if (media.preload !== "auto") media.preload = "auto";
  const check = () => {
    if (bufferedAhead(media) >= goal || hls.bufferedToEnd) resume();
  };
  hls.on(Hls.Events.FRAG_BUFFERED, check);
  const deadline = setTimeout(resume, reason === "start" ? 8000 : 10000);
  return () => {
    clearTimeout(deadline);
    hls.off(Hls.Events.FRAG_BUFFERED, check);
  };
}
