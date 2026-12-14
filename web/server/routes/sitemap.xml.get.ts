import { publicPage, publicTitlePath } from '../../shared/seo';
import { escapeMarkup, publicCatalog } from '../utils/public-catalog';

// The feed follows the public discovery shelf. Episode links live on each
// detail page. A crawler request must not fan out across the entire catalog.
export default defineCachedEventHandler(async event => {
  const config = useRuntimeConfig(event);
  const origin = new URL(String(config.public.publicBase)).origin;
  const feed = await publicCatalog(String(config.downstreamBase)).discover();
  if (!feed.succeeded) throw createError({ statusCode: 503 });
  const paths = new Set(['/']);
  for (const group of feed.groups) {
    for (const film of group.candidates) {
      const path = publicTitlePath(film);
      if (publicPage(path)) paths.add(path);
    }
  }
  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[...paths].map(path => '  <url><loc>' + escapeMarkup(origin + path) + '</loc></url>'),
    '</urlset>'
  ].join('\n');
}, { maxAge: 900, swr: false, getKey: () => 'public-sitemap' });
