import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { createInitialGameState } from "./gameState";
import { coordKey } from "./hexMath";
import { getReachableHexes } from "./pathfinding";
import type { HexTile, UnitInstance } from "./types";

// 一关里有几个敌对阵营（如掠夺者和变种生物）时，它们同属敌方一队：互相不挡路、不互施控制区（与 sameTeam 一致）
describe("寻路按本关敌我分队", () => {
  it("敌对阵营之间互不封锁移动", () => {
    const sc = CAMPAIGN_SCENARIOS.find((s) => s.hostileFactions.length >= 2)!;
    const [a, b] = sc.hostileFactions;
    const st = createInitialGameState(sc);
    const tiles = new Map<string, HexTile>(st.tiles.map((t) => [coordKey(t.q, t.r), t]));
    const proto = st.units.find((u) => u.faction === a && u.hp > 0)!;
    const mover: UnitInstance = { ...proto, acted: false, hasMoved: false };
    // 在它身边摆一个另一敌对阵营的步兵
    const free = sc.tiles.find((t) => Math.abs(t.q - mover.q) + Math.abs(t.r - mover.r) + Math.abs(t.q + t.r - mover.q - mover.r) === 2 && !st.units.some((u) => u.q === t.q && u.r === t.r))!;
    const other: UnitInstance = { ...mover, uid: "pf-other", faction: b, q: free.q, r: free.r };
    const units = [mover, other];
    const asTeam = getReachableHexes(mover, tiles, units, sc);
    const asStrangers = getReachableHexes(mover, tiles, units, a);
    expect(asTeam.size).toBeGreaterThan(asStrangers.size);
  });
});
