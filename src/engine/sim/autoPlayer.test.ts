import { expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "../../data/scenarios";
import { createInitialGameState } from "../gameState";
import { UNIT_DEFS } from "../../data/roster";
import type { HexTile, ScenarioDef, UnitInstance } from "../types";
import { runAutoPlayerTurn, seededRandom } from "./autoPlayer";

it("reproducibly captures an open objective without attacking a dormant opponent", () => {
  const tiles: HexTile[] = Array.from({ length: 25 }, (_, i) => ({ q: i % 5, r: Math.floor(i/5), terrain: "plains", owner: "alliance" }));
  tiles[12] = { ...tiles[12], terrain: "city", owner: "raiders" };
  const d = UNIT_DEFS.scavenger_militia;
  const unit: UnitInstance = { uid: "player", defId: d.id, faction: "alliance", q: 1, r: 2, hp: d.maxHp, maxHp: d.maxHp, morale: "normal", veterancy: 0, acted: false };
  const scenario: ScenarioDef = { ...CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!, tiles, units: [unit, { ...unit, uid: "sleeper", faction: "raiders", q: 1, r: 1, hp: 1, dormant: true }], events: [], enemyProduction: [],
    startingResources: { coins: 0, alloy: 0, tech: 0, respawnPoints: 1 }, allowedGeneralIds: [], objectives: [{ id: "cap", type: "capture", text: "capture", targetCoords: [{ q: 2, r: 2 }] }] };
  const initial = createInitialGameState(scenario), before = structuredClone(initial);
  const a = runAutoPlayerTurn(initial, seededRandom(17)), b = runAutoPlayerTurn(initial, seededRandom(17));
  expect(a).toEqual(b); expect(initial).toEqual(before);
  expect(a.outcome).toBe("victory"); expect(a.units.find(u => u.uid === "sleeper")?.hp).toBe(1);
});
