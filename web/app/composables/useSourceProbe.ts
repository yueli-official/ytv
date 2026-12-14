import type { SearchCandidate, TitleResponse } from '~/types/ytv';
import type { SourceMeasurement } from '~/utils/source-probe';

type PickEpisode = (title: TitleResponse) => TitleResponse['episodes'][number] | undefined;
type Sample = SourceMeasurement | string;

export const candidateId = (item: SearchCandidate) => JSON.stringify([item.sourceKey, item.externalId]);

// Only one source at a time. A cancelled or superseded request cannot write into the next list.
export function useSourceProbe() {
  const api = useYtvApi();
  const testing = ref('');
  let controller: AbortController | undefined;
  function stopProbe() {
    controller?.abort();
    controller = undefined;
    testing.value = '';
  }

  async function runProbe(queue: SearchCandidate[], pick: PickEpisode, report: (key: string, sample: Sample) => void, quick = false) {
    stopProbe();
    for (const item of queue) {
      const key = candidateId(item);
      testing.value = key;
      const request = new AbortController();
      controller = request;
      const { signal } = request;
      // Keep catalog / playlist latency separate from the one-second media budget.
      const deadline = setTimeout(() => request.abort(), quick ? 5000 : 12000);
      let result: Sample;
      try {
        const [{ probeSource }, title] = await Promise.all([
          import('~/utils/source-probe'), api.title(item.sourceKey, item.externalId, signal)
        ]);
        signal.throwIfAborted();
        const episode = pick(title);
        if (episode) {
          const manifest = await api.playback(item.sourceKey, item.externalId, episode.key, signal);
          signal.throwIfAborted();
          result = await probeSource(manifest, signal, quick ? () => clearTimeout(deadline) : undefined);
        } else result = '请核对版本';
      } catch {
        result = signal.aborted ? '测速超时' : '未能读取视频';
      } finally {
        clearTimeout(deadline);
      }
      if (controller !== request) return;
      report(key, result);
    }
    stopProbe();
  }

  onBeforeUnmount(stopProbe);
  return { testing, stopProbe, runProbe };
}
