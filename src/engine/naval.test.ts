// 海战：舰船只能从靠水的据点下水，落到据点旁空着的水格；陆军照旧落在据点格
import { describe, expect, it } from "vitest";
import { UNIT_DEFS } from "../data/roster";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { createInitialGameState, indexTiles, recruitUnit, respawnFallenUnit, sitePlacement, siteTouchesWater, type GameState } from "./gameState";
import { coordKey, hexNeighbors } from "./hexMath";
import { getReachableHexes } from "./pathfinding";
import type { AxialCoord, FactionId, HexTile, ScenarioDef, UnitInstance } from "./types";

const key = (c: AxialCoord) => coordKey(c.q, c.r);
const SHIP = "armed_freighter";
const FOOT = Object.values(UNIT_DEFS).find((d) => d.category === "infantry" && !d.isElite && d.minEra === "211")!.id;

function unit(uid: string, defId: string, faction: FactionId, q: number, r: number): UnitInstance {
  const d = UNIT_DEFS[defId];
  return { uid, defId, faction, q, r, hp: d.maxHp, maxHp: d.maxHp, morale: "normal", veterancy: 0, acted: false, hasMoved: false };
}

const PORT = { q: 4, r: 3 };
const INLAND = { q: 1, r: 1 };
// 9×8 平原，东边 q≥5 是海；港口 (4,3) 挨着海，(1,1) 是内陆城市
function fixture(units: UnitInstance[], extraWater: AxialCoord[] = []): GameState {
  const water = new Set(extraWater.map(key));
  const tiles: HexTile[] = Array.from({ length: 72 }, (_, i): HexTile => ({ q: i % 9, r: Math.floor(i / 9), terrain: "plains", owner: "alliance" }))
    .map((t) => (t.q >= 5 || water.has(key(t)) ? { ...t, terrain: "river" as const } : t))
    .map((t) => (key(t) === key(PORT) || key(t) === key(INLAND) ? { ...t, terrain: "city" as const, label: "测试港" } : t));
  const scenario: ScenarioDef = {
    ...CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!, id: "naval-test", width: 9, height: 8, era: "213", tiles, units,
    events: [], introDialogues: [], victoryDialogues: [], deployment: undefined, allowedGeneralIds: undefined,
    objectives: [{ id: "hold", text: "hold", type: "survive", targetCoords: [] }], maxTurns: 100,
    enemyProduction: undefined, hostileFactions: ["raiders"], unlockedUnitIds: [FOOT, SHIP],
  };
  const s = createInitialGameState(scenario);
  return { ...s, resources: { ...s.resources, coins: 5000, alloy: 5000, respawnPoints: 50 } };
}

describe("海战：造船与下水", () => {
  it("靠水的城市造船，船落到城市旁的水格，之后能在海上航行", () => {
    const s = fixture([unit("e", "raider_mob", "raiders", 0, 7)]);
    expect(siteTouchesWater(s, PORT)).toBe(true);
    const after = recruitUnit(s, SHIP, PORT);
    expect(after).not.toBe(s);
    const ship = after.units.find((u) => u.defId === SHIP)!;
    const t = after.tiles.find((x) => key(x) === key(ship))!;
    expect(t.terrain).toBe("river");
    expect(hexNeighbors(PORT).map(key)).toContain(key(ship));
    // 下一回合能在水上走，但上不了岸
    const reach = getReachableHexes({ ...ship, hasMoved: false, acted: false }, indexTiles(after.tiles), after.units, "alliance");
    expect(reach.size).toBeGreaterThan(1);
    for (const k of reach.keys()) expect(after.tiles.find((x) => key(x) === k)!.terrain).toBe("river");
  });

  it("内陆城市造不了船，陆军照常落在城市格", () => {
    const s = fixture([unit("e", "raider_mob", "raiders", 0, 7)]);
    expect(siteTouchesWater(s, INLAND)).toBe(false);
    expect(sitePlacement(s, SHIP, INLAND)).toBeNull();
    expect(recruitUnit(s, SHIP, INLAND)).toBe(s);
    const foot = recruitUnit(s, FOOT, INLAND);
    expect(foot.units.find((u) => u.defId === FOOT)).toMatchObject(INLAND);
  });

  it("港口外的水格全被占满时造不了船", () => {
    const blockers = hexNeighbors(PORT)
      .filter((n) => n.q >= 5)
      .map((n, i) => unit(`b${i}`, SHIP, "raiders", n.q, n.r));
    const s = fixture([...blockers, unit("e", "raider_mob", "raiders", 0, 7)]);
    expect(siteTouchesWater(s, PORT)).toBe(true);
    expect(sitePlacement(s, SHIP, PORT)).toBeNull();
    expect(recruitUnit(s, SHIP, PORT)).toBe(s);
  });

  it("阵亡的船在靠水的避难所复活，也落在水格", () => {
    const s0 = fixture([unit("e", "raider_mob", "raiders", 0, 7)]);
    const tiles = s0.tiles.map((t) => (key(t) === key(PORT) ? { ...t, terrain: "shelter" as const } : t));
    const s: GameState = {
      ...s0,
      tiles,
      fallenRespawnPool: [{ uid: "dead-ship", defId: SHIP, veterancy: 0, respawnCostPoints: 1, respawnCostCoins: 10 }],
    };
    const after = respawnFallenUnit(s, "dead-ship", PORT);
    const ship = after.units.find((u) => u.defId === SHIP)!;
    expect(ship).toBeDefined();
    expect(after.tiles.find((x) => key(x) === key(ship))!.terrain).toBe("river");
  });
});
