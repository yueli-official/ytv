import type { PublicSiteMeta, SearchCandidate, TitleResponse } from '../app/types/ytv';
import { episodeNumber, isSingleFeature } from '../app/utils/title-lines';

export type PublicPage = { kind: 'home' } | { kind: 'title' | 'watch'; source: string; id: string; episode?: string };

export function publicPage(path: string): PublicPage | undefined {
  if (path === '/') return { kind: 'home' };
  const match = /^\/(title|watch)\/([a-z0-9_-]{1,80})\/([A-Za-z0-9_.~-]{1,2048})(?:\/([A-Za-z0-9_.~-]{1,2048}))?\/?$/u.exec(path);
  if (!match || (match[1] === 'watch') !== !!match[4] || match.some(part => part === '.' || part === '..')) return;
  return { kind: match[1] as 'title' | 'watch', source: match[2]!, id: match[3]!, episode: match[4] };
}

export const publicTitlePath = (title: Pick<SearchCandidate, 'sourceKey' | 'externalId'>) =>
  '/title/' + encodeURIComponent(title.sourceKey) + '/' + encodeURIComponent(title.externalId);

export function publicName(name: string) {
  return name.toUpperCase() === 'YTV' ? '月离TV' : name;
}

export function creditNames(value?: string) {
  return [...new Set(value?.split(/[,，、/|;；]+/u).map(s => s.trim()).filter(s => s && !/^(未知|暂无|不详|N\/A)$/iu.test(s)))];
}

function excerpt(text: string) {
  const chars = [...text.replace(/\s+/gu, ' ').trim()];
  return chars.length > 150 ? chars.slice(0, 149).join('') + '…' : chars.join('');
}

export function publicMetadata(base: string, site: PublicSiteMeta, page: PublicPage, data?: TitleResponse) {
  const origin = new URL(base).origin;
  const name = publicName(site.name);
  if (page.kind === 'home') {
    const url = origin + '/';
    const description = excerpt(site.description);
    return {
      title: name + ' - 电影、电视剧与动漫在线观看', description, url, name,
      type: 'website', image: origin + '/apple-touch-icon.png',
      schema: { '@context': 'https://schema.org', '@type': 'WebSite', url, name, description,
        alternateName: site.name !== name ? site.name : undefined, inLanguage: 'zh-CN' }
    };
  }
  if (!data || data.title.sourceKey !== page.source || data.title.externalId !== page.id) return;
  const film = data.title;
  const episode = page.kind === 'watch' ? data.episodes.find(item => item.key === page.episode) : undefined;
  if (page.kind === 'watch' && !episode) return;
  const movie = isSingleFeature(data);
  const label = episode && (movie ? episode.title.replace(/^第\s*1\s*集$/u, '正片') : episode.title);
  const heading = [film.name, label].filter(Boolean).join(' ');
  const year = /^\d{4}$/u.test(film.year) ? film.year : undefined;
  const title = heading + (year && !episode ? '（' + year + '）' : '') + (episode ? ' 在线观看' : ' 剧情与播放') + ' - ' + name;
  const artists = creditNames(film.actors);
  const info = [year, film.area, film.category, artists.length && artists.slice(0, 3).join('、') + '主演'].filter(Boolean);
  const description = excerpt(['《' + film.name + '》' + (label || ''), info.join(' · '), film.summary].filter(Boolean).join('。'));
  const url = origin + (episode ? '/watch/' + page.source + '/' + page.id + '/' + page.episode : publicTitlePath(film));
  const image = film.imageUrl ? new URL(film.imageUrl, origin).href : undefined;
  const person = (name: string) => ({ '@type': 'Person', name });
  const series = !movie && !!episode;
  const number = series && episodeNumber(label || '');
  return {
    title, description, url, name, image,
    type: movie ? 'video.movie' : series ? 'video.episode' : 'video.tv_show',
    schema: {
      '@context': 'https://schema.org', '@type': movie ? 'Movie' : series ? 'TVEpisode' : 'TVSeries',
      url, name: series ? heading : film.name, description, image, genre: film.category || undefined,
      actor: artists.slice(0, 12).map(person), director: creditNames(film.directors).map(person),
      ...(series && {
        partOfSeries: { '@type': 'TVSeries', name: film.name, url: origin + publicTitlePath(film) },
        episodeNumber: number ? Number(number) : undefined
      })
    }
  };
}

export type Metadata = NonNullable<ReturnType<typeof publicMetadata>>;
export function shareMeta(data: Metadata) {
  return [
    { name: 'description', content: data.description },
    { property: 'og:locale', content: 'zh_CN' },
    { property: 'og:site_name', content: data.name },
    { property: 'og:type', content: data.type },
    { property: 'og:title', content: data.title },
    { property: 'og:description', content: data.description },
    { property: 'og:url', content: data.url },
    { name: 'twitter:card', content: data.image && data.type !== 'website' ? 'summary_large_image' : 'summary' },
    { name: 'twitter:title', content: data.title },
    { name: 'twitter:description', content: data.description },
    ...(data.image ? [
      { property: 'og:image', content: data.image },
      { name: 'twitter:image', content: data.image }
    ] : [])
  ];
}

export function scriptJSON(value: unknown) {
  return JSON.stringify(value).replace(/</gu, '\\u003c').replace(/>/gu, '\\u003e').replace(/&/gu, '\\u0026')
    .replace(/\u2028/gu, '\\u2028').replace(/\u2029/gu, '\\u2029');
}
