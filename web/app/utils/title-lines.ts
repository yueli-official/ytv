import type { TitleResponse } from "../types/ytv";

export function episodeNumber(title: string) {
  return title.trim().match(/^(?:第\s*|EP\.?\s*)?(\d{1,4})(?:\s*[集话話期])?$/iu)?.[1];
}

export function episodeList(episodes: TitleResponse["episodes"], movie: boolean) {
  // Decide once for the whole line so changing the visible range keeps the same layout.
  const titled = movie || episodes.some(episode => !episodeNumber(episode.title));
  function label(title: string) {
    if (movie) return title.replace(/^第\s*1\s*集$/u, "正片") || "正片";
    if (titled) return title;
    return episodeNumber(title)!.padStart(2, "0");
  }
  return { titled, label };
}

// Provider IDs and ordering are local to each line. Never guess by position.
export function matchingEpisode(episodes: TitleResponse["episodes"], title: string) {
  const label = title.trim();
  if (!label) return;
  const number = episodeNumber(label);
  const matches = episodes.filter(item => number
    ? Number(episodeNumber(item.title)) === Number(number)
    : item.title.trim() === label);
  if (matches.length === 1) return matches[0];
}

export function titleLines(title?: TitleResponse | null) {
  const lines = new Map<string, { key: string; name: string; episodes: TitleResponse["episodes"] }>();
  for (const episode of title?.episodes || []) {
    const key = episode.lineKey || "0";
    if (!lines.has(key)) lines.set(key, { key, name: episode.lineName || "默认线路", episodes: [] });
    lines.get(key)!.episodes.push(episode);
  }
  return [...lines.values()];
}
export function isSingleFeature(title?: TitleResponse | null) {
  // A film may include a theatrical cut and a special edition on the same line.
  // Category is stronger evidence than the number of playback entries.
  const category = title?.title.category?.trim() || "";
  if (/连续剧|电视剧|国产剧|欧美剧|美剧|英剧|日剧|韩剧|港剧|台剧|泰剧|海外剧|短剧|综艺|动漫/u.test(category)) return false;
  if (/电影|动作片|科幻片|喜剧片|剧情片|爱情片|恐怖片|惊悚片|战争片|动画片|奇幻片|冒险片|犯罪片|纪录片|记录片/u.test(category)) return true;
  const lines = titleLines(title);
  return lines.length > 0 && lines.every((line) => line.episodes.length === 1);
}
export function watchPath(source: string, id: string, episode: string) {
  return `/watch/${encodeURIComponent(source)}/${encodeURIComponent(id)}/${encodeURIComponent(episode)}`;
}

// A source can list more than one cut of a film, or several lines of a series.
// Use the provider's order in the same line, never arithmetic on episode IDs.
export function nextInSeries(title: TitleResponse | null | undefined, key: string) {
  if (!title || isSingleFeature(title)) return;
  const line = titleLines(title).find(line => line.episodes.some(episode => episode.key === key));
  if (!line) return;
  return line.episodes[line.episodes.findIndex(episode => episode.key === key) + 1];
}
