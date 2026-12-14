import { publicMetadata, publicPage, publicTitlePath, scriptJSON, shareMeta, type Metadata } from '../../shared/seo';
import { escapeMarkup as escape, publicCatalog } from '../utils/public-catalog';
import type { TitleResponse } from '../../app/types/ytv';

function headTags(data: Metadata) {
  return [
    '<title data-ytv-head>' + escape(data.title) + '</title>',
    '<link data-ytv-head rel="canonical" href="' + escape(data.url) + '">',
    ...shareMeta(data).map(tag => '<meta data-ytv-head ' +
      ('property' in tag ? 'property="' + tag.property : 'name="' + tag.name) +
      '" content="' + escape(tag.content) + '">'),
    '<script data-ytv-head type="application/ld+json">' + scriptJSON(data.schema) + '</script>'
  ];
}

// A normal link graph is useful even before the SPA and its player have loaded.
function readingView(meta: Metadata, film?: TitleResponse) {
  const links = film?.episodes.slice(0, 100).map(episode =>
    '<a href="/watch/' + encodeURIComponent(film.title.sourceKey) + '/' + encodeURIComponent(film.title.externalId) +
    '/' + encodeURIComponent(episode.key) + '">' + escape(episode.title) + '</a>').join(' · ');
  return '<noscript><style>.ytv-boot{display:none} .ytv-index{max-width:56rem;margin:3rem auto;padding:1rem;line-height:1.8}.ytv-index a{color:inherit;text-decoration:underline}</style>' +
    '<main class="ytv-index"><a href="/">' + escape(meta.name) + '</a>' +
    '<h1>' + escape(meta.schema.name) + '</h1><p>' + escape(film?.title.summary || meta.description) + '</p>' +
    (film ? '<p><a href="' + escape(publicTitlePath(film.title)) + '">影片详情</a></p><nav>' + links + '</nav>' : '') +
    '<p>请启用 JavaScript 以搜索和播放影片。</p></main></noscript>';
}

export default defineNitroPlugin(nitro => {
  nitro.hooks.hook('render:html', async (html, { event }) => {
    const config = useRuntimeConfig(event);
    const page = publicPage(getRequestURL(event).pathname);
    const noIndex = () => html.head.push(
      '<title data-ytv-head>' + escape(String(config.public.siteBrand)) + '</title>',
      '<meta data-ytv-head name="robots" content="noindex">'
    );
    if (!page || getResponseStatus(event) >= 400) {
      noIndex();
      return;
    }
    const api = publicCatalog(String(config.downstreamBase));
    const [profile, film] = await Promise.allSettled([
      api.site(), page.kind === 'home' ? undefined : api.title(page.source, page.id)
    ]);
    const site = profile.status === 'fulfilled' ? profile.value : undefined;
    const detail = film.status === 'fulfilled' ? film.value : undefined;
    const metadata = site && publicMetadata(String(config.public.publicBase), site, page, detail);
    if (metadata) {
      html.head.push(...headTags(metadata));
      html.bodyPrepend.push(readingView(metadata, detail));
    } else {
      if ((film.status === 'rejected' && film.reason?.statusCode === 404) ||
        (page.kind === 'watch' && detail && !detail.episodes.some(e => e.key === page.episode))) {
        setResponseStatus(event, 404);
      }
      noIndex();
    }

    // Reuse these exact DTOs on the initial navigation. Never include the
    // playback manifest, user-specific data or query parameters here.
    const initial: Record<string, unknown> = {};
    if (site) initial['ytv-site-meta'] = site;
    if (detail && page.kind !== 'home') initial['ytv-' + (page.kind === 'watch' ? 'watch-' : '') +
      'title-' + page.source + '-' + page.id] = detail;
    html.head.push('<script type="application/json" id="ytv-public-data">' + scriptJSON(initial) + '</script>');
  });
});
