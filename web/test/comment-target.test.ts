import { describe, expect, it } from "vitest";
import { commentTarget } from "../server/utils/comment-target";
import type { TitleResponse } from "../app/types/ytv";
function series(source: string, year = "2026") {
  return { title: { name: "一封信", category: "国产剧", year, sourceKey: source, externalId: "01" },
    episodes: [{ key: "a", title: "第01集" }, { key: "b", title: "第02集" }] } as TitleResponse;
}
describe("分集评论", () => {
  it("同一集切换来源共用讨论，不同年份和集数分开", () => {
    const a = commentTarget(series("a"), "a")!;
    const b = series("b");
    b.episodes[0]!.title = "EP1";
    expect(commentTarget(b, "a")!.resourceId).toBe(a.resourceId);
    expect(commentTarget(b, "b")!.resourceId).not.toBe(a.resourceId);
    expect(commentTarget(series("a", "2025"), "a")!.resourceId).not.toBe(a.resourceId);
    expect(commentTarget(b, "missing")).toBeNull();
  });
  it("缺少年份或同线路有重名分集时分开讨论", () => {
    expect(commentTarget(series("a", ""), "a")!.resourceId).not.toBe(commentTarget(series("b", ""), "a")!.resourceId);
    const b = series("a");
    b.episodes[1]!.title = "第01集";
    expect(commentTarget(b, "a")!.resourceId).not.toBe(commentTarget(b, "b")!.resourceId);
  });
});
