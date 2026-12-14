import type { Hls } from '@videojs/hlsjs-video';

type FragmentLoader = InstanceType<NonNullable<Hls['config']['fLoader']>>;
type Load = Parameters<FragmentLoader['load']>;
type Callbacks = Load[2];
type Transfer = InstanceType<Hls['config']['loader']>;

// hls.js normally issues a single media request at a time. On a high-latency
// VOD server a seek can leave less playable video than the next round trip.
// Pipeline just the next file, retaining hls.js's transport and retry policy.
export function bindVodLookahead(hls: Hls, playing: () => boolean) {
  const config = hls.config;
  if (config.fLoader || config.progressive) return;
  type Request = {
    fragment: Load[0]['frag'];
    transfer: Transfer;
    deliver: (context: Load[0], callbacks: Callbacks) => void;
  };
  let pending: Request | undefined;
  function discard() {
    pending?.transfer.destroy();
    pending = undefined;
  }
  function start(context: Load[0], options: Load[1]) {
    const { frag } = context;
    const details = hls.latestLevelDetails;
    const video = hls.media;
    if (!video || !details || details.live || hls.levels.length !== 1 || !playing() ||
      frag.type !== 'main' || typeof frag.sn !== 'number' || frag.encrypted ||
      context.part || context.rangeEnd || Object.keys(context.headers || {}).length) return;
    const next = details.fragments[frag.sn - details.startSN + 1];
    if (!next || next.sn !== frag.sn + 1 || !next.url || next.encrypted || next.gap ||
      next.initSegment || next.byteRange.length || next.duration > 10 || next.stats.loaded ||
      next.start < video.currentTime || next.start - video.currentTime > 12 * video.playbackRate) return;
    const transfer = new config.loader(config);
    // It is valid for the second download to finish before the first. Hand
    // its result to the demuxer only when the engine requests this fragment.
    let result: ((callbacks: Callbacks, context: Load[0]) => void) | undefined;
    let recipient: ((deliver: NonNullable<typeof result>) => void) | undefined;
    const finish = (deliver: NonNullable<typeof result>) => {
      if (recipient) recipient(deliver);
      else result = deliver;
    };
    pending = {
      fragment: next, transfer,
      deliver(ctx, callbacks) {
        recipient = fn => fn(callbacks, ctx);
        if (result) recipient(result);
      }
    };
    transfer.load({ responseType: 'arraybuffer', url: next.url, headers: {}, rangeStart: 0, rangeEnd: 0 }, options, {
      onSuccess: (response, stats, _, network) => finish((cb, ctx) => cb.onSuccess(response, stats, ctx, network)),
      onError: (error, _, network, stats) => finish((cb, ctx) => cb.onError(error, ctx, network, stats)),
      onTimeout: (stats, _, network) => finish((cb, ctx) => cb.onTimeout(stats, ctx, network)),
      onAbort: (stats, _, network) => finish((cb, ctx) => cb.onAbort?.(stats, ctx, network))
    });
  }

  class PipelinedLoader implements FragmentLoader {
    private transfer = new config.loader(config);
    context: Load[0] | null = null;
    get stats() { return this.transfer.stats; }
    load(context: Load[0], options: Load[1], callbacks: Callbacks) {
      this.context = context;
      if (context.frag.type === 'main') {
        if (pending && pending.fragment === context.frag && pending.fragment.url === context.url) {
          const request = pending;
          pending = undefined;
          this.transfer.destroy();
          this.transfer = request.transfer;
          context.frag.stats = this.stats;
          request.deliver(context, callbacks);
          return;
        }
        discard();
      }
      // Bind the actual context, including byte ranges and crypto information,
      // to the transport used for this stream (including episode preloads).
      const loader: FragmentLoader = this.transfer as FragmentLoader;
      loader.load(context, options, callbacks);
      start(context, options);
    }
    abort() { this.transfer.abort(); }
    destroy() { this.transfer.destroy(); }
  }

  config.fLoader = PipelinedLoader;
  return () => {
    discard();
    if (config.fLoader === PipelinedLoader) delete config.fLoader;
  };
}
