import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GENERAL_DEFS } from "./roster";
import { COVER_LAYOUT, COVER_LEAD_MAX_SIZE, COVER_MENU_HALF_WIDTH, coverArtPath } from "./titleCover";

describe("title cover layout", () => {
  const sides = [COVER_LAYOUT.allies, COVER_LAYOUT.enemies];

  it("every cover commander is a real general with a portrait file", () => {
    for (const c of sides.flat()) {
      expect(GENERAL_DEFS[c.id], c.id).toBeDefined();
      expect(existsSync(`public/assets/portraits/${c.id}.png`), `${c.id}.png`).toBe(true);
    }
  });

  it("both leads use their background-free cover portrait, and the file is there", () => {
    for (const side of sides) {
      const lead = side.find((c) => c.front)!;
      expect(lead.cutout, lead.id).toBe(true);
      const path = coverArtPath(lead, (id) => `./assets/portraits/${id}.png`);
      expect(path).toBe(`./assets/portraits/cover/${lead.id}.png`);
      expect(existsSync(`public${path.slice(1)}`), path).toBe(true);
    }
  });

  it("three against three: left side is our side, right side is the enemy", () => {
    for (const side of sides) expect(side).toHaveLength(3);
    for (const c of COVER_LAYOUT.allies) expect(GENERAL_DEFS[c.id].faction, c.id).toBe("alliance");
    for (const c of COVER_LAYOUT.enemies) expect(GENERAL_DEFS[c.id].faction, c.id).not.toBe("alliance");
  });

  it("each side has exactly one lead commander, drawn on top and larger than the rest", () => {
    for (const side of sides) {
      const fronts = side.filter((c) => c.front);
      expect(fronts).toHaveLength(1);
      expect(side[side.length - 1].front).toBe(true);
      for (const c of side) if (!c.front) expect(c.size).toBeLessThan(fronts[0].size);
    }
  });

  it("portraits stay modest: no lead larger than the cap, and nobody runs off the bottom of the screen", () => {
    for (const c of sides.flat()) {
      expect(c.size, c.id).toBeLessThanOrEqual(COVER_LEAD_MAX_SIZE);
      expect(c.top + c.size, c.id).toBeLessThanOrEqual(100);
    }
  });

  it("both sides mirror each other around the centre line", () => {
    COVER_LAYOUT.allies.forEach((a, i) => {
      const e = COVER_LAYOUT.enemies[i];
      expect([e.edge, e.top, e.size, !!e.front], `${a.id} / ${e.id}`).toEqual([a.edge, a.top, a.size, !!a.front]);
    });
  });

  it("the menu sits in the middle; no portrait's visible part reaches into its column (16:9)", () => {
    const centre = 177.8 / 2;
    // 方形立绘四周渐隐，内侧约 15% 是看不见的；透明底的人像肩膀一直画到边，整张都算
    for (const c of COVER_LAYOUT.allies)
      expect(c.edge + c.size * (c.cutout ? 1 : 0.85), c.id).toBeLessThanOrEqual(centre - COVER_MENU_HALF_WIDTH);
  });
});
