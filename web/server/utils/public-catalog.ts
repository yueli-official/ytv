import type { DiscoveryResponse, PublicSiteMeta, TitleResponse } from '../../app/types/ytv';

// Only public catalog reads. No browser headers, cookies, playback URLs or
// viewer preferences cross the boundary into indexable HTML or the sitemap.
export function publicCatalog(baseURL: string) {
  const options = { baseURL, timeout: 6000, retry: 0, redirect: 'error' as const };
  return {
    site: () => $fetch<PublicSiteMeta>('/api/v1/meta', options),
    title: (source: string, id: string) => $fetch<TitleResponse>(
      '/api/v1/titles/' + encodeURIComponent(source) + '/' + encodeURIComponent(id), options),
    discover: () => $fetch<DiscoveryResponse>('/api/v1/discover?page=1', options),
  };
}

export function escapeMarkup(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}
