import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { FACTION_COLORS } from "../styles/palette";
import { factionDisplayName } from "./sides";

describe("阵营显示名", () => {
  it("关卡给敌对阵营起的名字优先于阵营默认名，友军仍显示友军名", () => {
    const s = { alliesLabel: "复仇者民兵", factionLabels: { falcon: "西岚帝国港防军" } };
    expect(factionDisplayName(s, "falcon")).toBe("西岚帝国港防军");
    expect(factionDisplayName(s, "torch")).toBe(FACTION_COLORS.torch.name);
    expect(factionDisplayName(s, "allies")).toBe("友军 · 复仇者民兵");
    expect(factionDisplayName({}, "falcon")).toBe(FACTION_COLORS.falcon.name);
  });

  it("关卡起的阵营名只用在本关会出现的阵营上", () => {
    for (const s of CAMPAIGN_SCENARIOS) {
      for (const f of Object.keys(s.factionLabels ?? {})) {
        const present = s.hostileFactions.includes(f as never) || s.units.some((u) => u.faction === f) || s.tiles.some((t) => t.owner === f);
        expect(present, `${s.id} 的 ${f}`).toBe(true);
      }
    }
  });
});
