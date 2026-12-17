// 地块画面（围墙、河堤、麦田、营帐）和夜色黄昏的检查：墙和堤要连成一道，画面只放在说得通的地形上。
import { describe, expect, it } from "vitest";
import { coordKey, HEX_DIRECTIONS } from "../../engine/hexMath";
import type { HexTile, TileLook } from "../../engine/types";
import { CAMPAIGN_SCENARIOS } from "./index";

const LOOKS: TileLook[] = ["wall", "gate", "tower", "levee", "sluice", "battery", "wheat", "tent"];
const LINE: TileLook[] = ["wall", "gate", "tower", "levee", "sluice", "battery"];
const neighbors = (tiles: HexTile[], t: HexTile) => {
  const m = new Map(tiles.map((x) => [coordKey(x.q, x.r), x]));
  return HEX_DIRECTIONS.map((d) => m.get(coordKey(t.q + d.q, t.r + d.r))).filter((x): x is HexTile => !!x);
};

describe("地块画面", () => {
  for (const s of CAMPAIGN_SCENARIOS) {
    const looked = s.tiles.filter((t) => t.look);
    if (!looked.length && !s.mapLight) continue;
    it(`${s.id}：墙和堤连成一道，麦田和营帐放在平地上`, () => {
      for (const t of looked) {
        expect(LOOKS, `${t.q},${t.r}`).toContain(t.look);
        if (LINE.includes(t.look!)) {
          // 单独一格的墙画出来只是一根柱子
          expect(neighbors(s.tiles, t).some((n) => n.look && LINE.includes(n.look)), `${t.q},${t.r} 的${t.look}没有连着别的墙`).toBe(true);
        } else {
          expect(["river", "bridge", "mountain"], `${t.q},${t.r} 的${t.look}`).not.toContain(t.terrain);
        }
      }
      if (s.mapLight) expect(["night", "dusk"]).toContain(s.mapLight);
    });
  }

  const byId = (id: string) => CAMPAIGN_SCENARIOS.find((s) => s.id === id)!;

  it("原著里夜里打的仗画成夜里，黄昏的仗画成黄昏", () => {
    expect(byId("all-211-nightraid").mapLight).toBe("night");
    expect(byId("all-211-newyear").mapLight).toBe("night");
    expect(byId("all-212-wanderer").mapLight).toBe("dusk");
    expect(byId("all-211-northgate").mapLight).toBeUndefined();
  });

  it("前哨基地和长久农庄有一圈围墙，丰饶之都有河堤和麦田，地下都市用地下画面", () => {
    const count = (id: string, look: TileLook) => byId(id).tiles.filter((t) => t.look === look).length;
    expect(count("all-211-northgate", "wall")).toBeGreaterThan(20);
    expect(count("all-211-northgate", "gate")).toBe(3);
    expect(count("all-211-newyear", "tower")).toBe(1);
    expect(count("all-212-harvest", "levee")).toBeGreaterThan(8);
    expect(count("all-212-harvest", "wheat")).toBeGreaterThan(30);
    expect(byId("all-212-vault79").mapArtOrder).toBe(28);
  });
});
