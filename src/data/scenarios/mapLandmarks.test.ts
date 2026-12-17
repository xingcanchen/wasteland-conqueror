import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "./index";

describe("跨格大地标", () => {
  it("贴图文件都在 public 下，位置和要清掉的格子都在地图里", () => {
    const withMarks = CAMPAIGN_SCENARIOS.filter((s) => s.mapLandmarks?.length);
    expect(withMarks.map((s) => s.id)).toContain("all-212-jungle");
    for (const s of withMarks) {
      for (const l of s.mapLandmarks!) {
        expect(existsSync(`public/${l.image}`), `${s.id} ${l.image}`).toBe(true);
        for (const [c, r] of [[l.col, l.row], ...(l.clearCells ?? [])]) {
          expect(c >= 0 && c < s.width && r >= 0 && r < s.height, `${s.id} ${c},${r}`).toBe(true);
        }
      }
    }
  });
});
