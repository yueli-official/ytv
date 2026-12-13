import type { SearchCandidate, TrendingItem } from '~/types/ytv';

// Catalog picks open search. A saved provider entry opens that exact edition.
export type WatchlistItem = { title: string; image: string } & (
  { doubanId: string } |
  { bangumiId: string } |
  { sourceKey: string; externalId: string; sourceName: string; year: string }
);

const storageKey = 'ytv-watchlist-v1';
export function watchlistItem(item: TrendingItem | SearchCandidate): WatchlistItem {
  if ('coverUrl' in item) {
    const key = item.provider === 'bangumi' ? { bangumiId: item.id } : { doubanId: item.id };
    return { title: item.title, image: item.coverUrl, ...key };
  }
  return {
    title: item.name, image: item.imageUrl, sourceKey: item.sourceKey,
    externalId: item.externalId, sourceName: item.sourceName, year: item.year
  };
}

export function watchlistKey(item: WatchlistItem) {
  if ('bangumiId' in item) return 'bangumi:' + item.bangumiId;
  return 'doubanId' in item ? 'pick:' + item.doubanId : JSON.stringify([item.sourceKey, item.externalId]);
}

export function useWatchlist() {
  const items = useState<WatchlistItem[]>('ytv-watchlist', () => []);
  const ready = useState('ytv-watchlist-ready', () => false);
  const issue = useState('ytv-watchlist-issue', () => '');
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      if (!Array.isArray(data) || data.some(item => !item?.title || !(item.doubanId || item.bangumiId || (item.sourceKey && item.externalId)))) {
        throw new Error('Invalid watchlist');
      }
      items.value = data;
      issue.value = '';
      return true;
    } catch {
      issue.value = '无法读取本机片单，请检查浏览器的存储权限。';
      return false;
    }
  }
  function listen() {
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) read();
    }
    onMounted(() => {
      read();
      ready.value = true;
      window.addEventListener('storage', onStorage);
    });
    onBeforeUnmount(() => window.removeEventListener('storage', onStorage));
  }
  const keys = computed(() => new Set(items.value.map(watchlistKey)));
  function has(entry: WatchlistItem) {
    return keys.value.has(watchlistKey(entry));
  }
  function save(list: WatchlistItem[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(list));
      items.value = list;
      return true;
    } catch {
      issue.value = '片单未更新，请检查浏览器的可用空间和存储权限。';
      return false;
    }
  }
  function removeSaved(removeKeys: ReadonlySet<string>) {
    // Another tab may have added films while this selection was being edited.
    if (!read()) return false;
    const remaining = items.value.filter(item => !removeKeys.has(watchlistKey(item)));
    return remaining.length === items.value.length || save(remaining);
  }
  function setSaved(entry: WatchlistItem, saved: boolean) {
    if (!saved) return removeSaved(new Set([watchlistKey(entry)]));
    if (!read()) return false;
    return has(entry) || save([entry, ...items.value]);
  }
  return { items, issue, ready, listen, has, setSaved, removeSaved };
}
