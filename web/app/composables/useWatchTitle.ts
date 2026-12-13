import type { TitleResponse } from '~/types/ytv';
import type { RouteLocationRaw } from 'vue-router';

// A mounted detail page or a verified source switch already has the episode
// list. Keep it for the transition, never as a persistent title cache.
export function useWatchTitle() {
  const api = useYtvApi();
  const opening = useState<TitleResponse | null>('ytv-opening-title', () => shallowRef(null));
  function share(title: TitleResponse) {
    opening.value = title;
    const shared = opening.value;
    return () => {
      if (opening.value === shared) opening.value = null;
    };
  }

  async function load(source: string, id: string) {
    const result = opening.value;
    if (result && result.title.sourceKey === source && result.title.externalId === id) return result;
    return api.title(source, id);
  }
  async function open(title: TitleResponse, to: RouteLocationRaw) {
    const release = share(title);
    try {
      await navigateTo(to);
    } finally {
      release();
    }
  }
  return { load, open, share };
}
