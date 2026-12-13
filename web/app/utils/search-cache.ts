import type { DiscoveryResponse } from '~/types/ytv';
// Only reuse complete results within this tab. A timeout must be retried on
// the next visit, and browser storage must never be required to search.
const pages = new Map<string, { key: string; expires: number; result: DiscoveryResponse }>();
const lifetime = 5 * 60_000;
const limit = 20;

export function clearCachedSearch(key: string) {
  for (const [id, entry] of pages) if (entry.key === key) pages.delete(id);
}

export function searchCacheKey(query: string, sources: string[]) {
  return JSON.stringify([query, [...new Set(sources)].sort()]);
}

export async function cachedPage(key: string, page: number, get: () => Promise<DiscoveryResponse>) {
  const id = JSON.stringify([key, page]);
  const cached = pages.get(id);
  if (cached && cached.expires > Date.now()) return cached.result;
  pages.delete(id);
  const result = await get();
  if (result.complete && result.succeeded > 0) {
    pages.set(id, { key, result, expires: Date.now() + lifetime });
    if (pages.size > limit) pages.delete(pages.keys().next().value!);
  }
  return result;
}
