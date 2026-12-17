import { createCommentHandler } from "@yueli/nuxt-runtime/comments";
import type { TitleResponse } from "../../../app/types/ytv";
import { commentTarget } from "../../utils/comment-target";

export default createCommentHandler({
  surface: "site",
  origin: event => String(useRuntimeConfig(event).public.publicBase),
  session: event => sessionAuthHeaders(event),
  async resolve(event, key) {
    let parts: unknown;
    try { parts = JSON.parse(key); } catch { return null; }
    if (!Array.isArray(parts) || parts.length !== 3 || parts.some(x => typeof x !== "string" || !x || x.length > 160 || /[/\\?#\x00-\x1f]/.test(x) || x === "." || x === "..")) return null;
    const [source, id, episode] = parts as [string, string, string];
    const response = await fetch(String(useRuntimeConfig(event).downstreamBase).replace(/\/+$/, "") +
      "/api/v1/titles/" + encodeURIComponent(source) + "/" + encodeURIComponent(id), {
      signal: AbortSignal.timeout(4000), redirect: "error",
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error("Title lookup unavailable");
    const data = await response.json() as TitleResponse;
    if (data.title?.sourceKey !== source || data.title.externalId !== id) return null;
    return commentTarget(data, episode);
  },
});
