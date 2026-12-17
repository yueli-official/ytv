import { createHash } from "node:crypto";
import { episodeNumber, isSingleFeature, titleLines } from "../../app/utils/title-lines";
import type { TitleResponse } from "../../app/types/ytv";

// Source episode IDs are local to a line. Share a thread only for an
// unambiguous numbered episode of a named, dated work or a single film.
export function commentTarget(data: TitleResponse, episodeKey: string) {
  const { title, episodes } = data;
  const episode = episodes.find(item => item.key === episodeKey);
  if (!title || !episode || !title.name.trim()) return null;
  const movie = isSingleFeature(data);
  const name = title.name.normalize("NFKC").trim().replace(/(?:国语版|粤语版|国语|粤语)$/u, "").trim().toLowerCase();
  const year = title.year.trim();
  const category = title.category.trim();
  const kind = /动漫|动画/u.test(category) ? "动画" : /短剧/u.test(category) ? "短剧"
    : /综艺/u.test(category) ? "综艺" : /剧$/u.test(category) ? "剧" : /片$|电影/u.test(category) ? "电影" : "";
  const no = episodeNumber(episode.title);
  const lines = titleLines(data);
  const unambiguous = movie ? lines.every(line => line.episodes.length === 1) :
    no && lines.every(line => line.episodes.filter(ep => Number(episodeNumber(ep.title)) === Number(no)).length <= 1);
  const key = name && /^\d{4}$/.test(year) && kind && unambiguous
    ? ["work", kind, name, year, movie ? "film" : Number(no)]
    : ["edition", title.sourceKey, title.externalId, episodeKey];
  return {
    resourceType: movie ? "movie" : "episode",
    resourceId: createHash("sha256").update(JSON.stringify(key)).digest("base64url"),
    resourcePath: "/watch/" + [title.sourceKey, title.externalId, episodeKey].map(encodeURIComponent).join("/"),
    resourceTitle: [title.name, year && "（" + year + "）", !movie && episode.title].filter(Boolean).join(" ").slice(0, 512),
  };
}
