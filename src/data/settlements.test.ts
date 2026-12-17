import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "./scenarios";
import { factionTech, inferSiteKind, SITE_OVERRIDES, siteVisual } from "./settlements";

const sites = CAMPAIGN_SCENARIOS.flatMap((sc) =>
  sc.tiles.filter((t) => t.terrain === "city" || t.terrain === "shelter").map((t) => ({ sc, t })),
);

describe("据点外观分类", () => {
  it("单独指定的地点在战役地图里都真实存在", () => {
    const labels = new Set(sites.map(({ t }) => t.label));
    const missing = Object.keys(SITE_OVERRIDES).filter((k) => !labels.has(k));
    expect(missing).toEqual([]);
  });

  it("每个城市和避难所都能得到合法的类型、等级和科技", () => {
    for (const { sc, t } of sites) {
      const v = siteVisual(t, sc.era);
      expect(v.tier).toBeGreaterThanOrEqual(1);
      expect(v.tier).toBeLessThanOrEqual(4);
      expect(v.tech).toBeGreaterThanOrEqual(1);
      expect(v.tech).toBeLessThanOrEqual(4);
    }
  });

  it("名字里同时有城镇和功能设施时，按设施算", () => {
    expect(inferSiteKind({ terrain: "city", label: "马蹄镇军火交接点" })).toBe("depot");
    expect(inferSiteKind({ terrain: "city", label: "花园街哨所" })).toBe("outpost");
    expect(inferSiteKind({ terrain: "shelter", label: "任意名字" })).toBe("shelter");
    expect(inferSiteKind({ terrain: "city", label: "红河镇商会区" })).toBe("town");
  });

  it("404 的科技随年代升级，敌对势力按各自底子", () => {
    expect(factionTech("alliance", "211")).toBe(1);
    expect(factionTech("alliance", "212")).toBe(2);
    expect(factionTech("alliance", "214")).toBe(3);
    expect(factionTech("alliance", "215")).toBe(4);
    expect(factionTech("raiders", "215")).toBe(1);
    expect(factionTech("legion", "212")).toBe(3);
    expect(factionTech("enterprise", "212")).toBe(4);
  });

  it("每关至少有两种不同外观的据点，地图不千篇一律", () => {
    for (const sc of CAMPAIGN_SCENARIOS) {
      const looks = new Set(
        sc.tiles
          .filter((t) => t.terrain === "city" || t.terrain === "shelter")
          .map((t) => {
            const v = siteVisual(t, sc.era);
            return `${v.kind}-${v.tier}-${v.tech}`;
          }),
      );
      expect(looks.size, sc.id).toBeGreaterThanOrEqual(2);
    }
  });
});
