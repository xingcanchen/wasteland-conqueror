import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { UNIT_DEFS } from "../data/roster";
import { baseSiteTier, siteVisual } from "../data/settlements";
import { TERRAIN_STYLES } from "../styles/palette";
import { runEnemyAiTurn, runEnemyProduction, stepSingleEnemyAi } from "./ai";
import { previewCombat, resolveCombat } from "./combat";
import { advanceTurnAndIncome, attackUnit, createInitialGameState, indexTiles, moveUnit, type GameState } from "./gameState";
import { BUILDABLE_TERRAIN, CITY_UPGRADES, STRUCTURE_DEFS, TECH_LINES, baseCityTier, buildBlockReason, buildStructure,
  cityLevel, cityUpgradeBlockReason, cityUpgradeBonus, combatTechOf, demolishBlockReason, demolishStructure,
  fortificationPct, researchTech, structureCost, techLevelsOf, techResearchBlockReason, tileIncome, upgradeCity } from "./development";
import type { FactionId, HexTile, StructureKind, TechLevels, TerrainType, UnitCategory, UnitInstance } from "./types";

const zero: TechLevels = { infantry: 0, armor: 0, artillery: 0, civic: 0 };
const allTech: TechLevels = { infantry: 3, armor: 3, artillery: 3, civic: 3 };
const origin = { q: 0, r: 0 };
function unit(uid: string, defId = "power_armor", faction: FactionId = "alliance", q = 0, r = 0): UnitInstance {
  return { uid, defId, faction, q, r, hp: UNIT_DEFS[defId].maxHp, maxHp: UNIT_DEFS[defId].maxHp,
    morale: "normal", veterancy: 0, acted: false, hasMoved: false };
}
function fixture(): GameState {
  const tiles: HexTile[] = Array.from({ length: 32 }, (_, i) => ({ q: i % 8, r: Math.floor(i / 8), terrain: "plains", owner: "alliance" }));
  return createInitialGameState({ ...CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!, tiles, units: [unit("p"), unit("e", "raider_mob", "raiders", 7, 3)],
    startingResources: { coins: 3000, alloy: 1000, tech: 1000, respawnPoints: 0 },
    events: [], introDialogues: [], victoryDialogues: [], enemyProduction: undefined,
    objectives: [{ id: "hold", type: "survive", text: "hold", targetCoords: [] }], maxTurns: 100 });
}
function city(state = fixture(), changes: Partial<HexTile> = {}): GameState {
  state.tiles[0] = { ...state.tiles[0], terrain: "city", label: "测试前哨", incomeCoins: 10, incomeAlloy: 2, ...changes };
  return state;
}
function forecast(a: UnitInstance, d: UnitInstance, tile: Partial<HexTile> = {}, tech?: Partial<Record<FactionId, TechLevels>>) {
  const tiles: HexTile[] = [{ q: a.q, r: a.r, owner: a.faction, terrain: "plains" },
    { q: d.q, r: d.r, owner: d.faction, terrain: "plains", ...tile }];
  return previewCombat(a, d, indexTiles(tiles), [a, d], tech);
}
const damage = (a: UnitInstance, d: UnitInstance, tile: Partial<HexTile> = {}, tech?: Partial<Record<FactionId, TechLevels>>) =>
  forecast(a, d, tile, tech).attackerDamageToDefender;

describe("city development", () => {
  it("deducts each upgrade cost, accumulates only purchased bonuses and preserves visuals/unlocks", () => {
    let s = city(); s.techLevels = { ...zero, civic: 3 };
    const original = structuredClone(s), appearance = siteVisual(s.tiles[0], s.scenario.era);
    expect(baseCityTier(s.tiles[0])).toBe(1);
    for (const level of [2, 3, 4] as const) {
      const before = s, cost = CITY_UPGRADES[level];
      s = upgradeCity(s, origin);
      expect(s.resources).toMatchObject({ coins: before.resources.coins - cost.coins, alloy: before.resources.alloy - cost.alloy });
      expect(s.tiles[0]).toMatchObject({ cityLevel: level, lastUpgradeTurn: s.turn });
      expect(s.combatLog[0].text).toContain("升至繁荣");
      expect(siteVisual(s.tiles[0], s.scenario.era)).toEqual({ ...appearance, tier: level });
      expect(baseSiteTier(s.tiles[0])).toBe(1);
      s = { ...s, turn: s.turn + 1 };
    }
    expect(cityUpgradeBonus(s.tiles[0])).toEqual({ coins: 90, alloy: 10, garrisonPct: 15 });
    expect(tileIncome(s.tiles[0])).toEqual({ coins: 100, alloy: 12 });
    expect(s.scenario.unlockedUnitIds).toEqual(original.scenario.unlockedUnitIds);
    expect(s.scenario.unlockedEliteIds).toEqual(original.scenario.unlockedEliteIds);
    expect(original.tiles[0].cityLevel).toBeUndefined();
    expect(upgradeCity(s, origin)).toBe(s);
    expect(cityUpgradeBlockReason(s, origin)).toBe("已到最高等级");
  });
  it("requires target civic level, prevents a second upgrade that turn and pays income next turn", () => {
    let s = city();
    expect(cityUpgradeBlockReason(s, origin)).toBe("需城建 1 级");
    expect(upgradeCity(s, origin)).toBe(s);
    s.techLevels = { ...zero, civic: 1 };
    s = upgradeCity(s, origin);
    expect(cityUpgradeBlockReason(s, origin)).toBe("本回合已升级");
    expect(upgradeCity(s, origin)).toBe(s);
    expect(s.resources.coins).toBe(2880);
    const next = advanceTurnAndIncome(s);
    expect(next.resources.coins).toBe(2910);
    expect(next.resources.alloy).toBe(s.resources.alloy + 2);
    expect(cityUpgradeBlockReason(next, origin)).toBe("需城建 2 级");
  });
  it.each([
    [{ terrain: "shelter" }, "避难所不能升级"], [{ terrain: "plains" }, "只能升级城市"],
    [{ owner: "raiders" }, "只能升级我方城市"],
  ] as [Partial<HexTile>, string][])("rejects invalid site %j before checking funds", (changes, reason) => {
    const s = city(fixture(), changes); s.resources.coins = 0;
    expect(cityUpgradeBlockReason(s, origin)).toBe(reason); expect(upgradeCity(s, origin)).toBe(s);
  });
  it("validates missing sites, coins and alloy", () => {
    const s = city(); s.techLevels = allTech;
    expect(cityUpgradeBlockReason(s, { q: 99, r: 99 })).toBe("地块不存在");
    s.resources.coins = 119; expect(cityUpgradeBlockReason(s, origin)).toBe("银币不足");
    s.resources.coins = 120; s.resources.alloy = 19; expect(cityUpgradeBlockReason(s, origin)).toBe("合金不足");
  });
  it("map III grants no free income or garrison, then IV adds only its purchased increment", () => {
    const s = city(fixture(), { label: "测试城区" }); s.techLevels = allTech;
    expect(baseCityTier(s.tiles[0])).toBe(3);
    expect(cityUpgradeBonus(s.tiles[0])).toEqual({ coins: 0, alloy: 0, garrisonPct: 0 });
    expect(cityUpgradeBonus(upgradeCity(s, origin).tiles[0])).toEqual({ coins: 40, alloy: 5, garrisonPct: 5 });
    expect(baseCityTier({ ...s.tiles[0], label: "废弃轮胎厂" })).toBe(2);
  });
  it.each(["alliance", "raiders"] as const)("capture by %s drops III to II, never below base", faction => {
    const s = city(fixture(), { owner: faction === "alliance" ? "raiders" : "alliance", cityLevel: 3 });
    s.units = [unit("capturer", "raider_mob", faction, 1, 0), unit("reserve", "power_armor", "alliance", 7, 3)];
    const result = moveUnit(s, "capturer", origin);
    expect(result.tiles[0]).toMatchObject({ owner: faction, cityLevel: 2 });
    const natural = city(fixture(), { owner: faction === "alliance" ? "raiders" : "alliance", label: "测试城区" });
    natural.units = s.units;
    expect(cityLevel(moveUnit(natural, "capturer", origin).tiles[0])).toBe(3);
  });
});

describe("research", () => {
  it.each(TECH_LINES.map(l => l.id))("charges 40/70/100 for %s, caps at III and leaves era/unlocks alone", line => {
    let s = city(); const original = structuredClone(s);
    for (const [level, remaining] of [[1, 960], [2, 890], [3, 790]]) {
      s = researchTech(s, line); expect(techLevelsOf(s)[line]).toBe(level); expect(s.resources.tech).toBe(remaining);
    }
    expect(techResearchBlockReason(s, line)).toBe("已到最高等级"); expect(researchTech(s, line)).toBe(s);
    expect(s.scenario).toEqual(original.scenario);
    expect(siteVisual(s.tiles[0], s.scenario.era)).toEqual(siteVisual(original.tiles[0], original.scenario.era));
    expect(original.techLevels).toEqual(zero);
  });
  it("rejects insufficient shared tech points and defaults old saves to zero", () => {
    const s = fixture(); delete s.techLevels; s.resources.tech = 39;
    expect(techLevelsOf(s)).toEqual(zero); expect(combatTechOf(s)).toEqual({ alliance: zero });
    expect(techResearchBlockReason(s, "infantry")).toBe("科技点不足"); expect(researchTech(s, "infantry")).toBe(s);
  });
  it.each(["infantry", "armor", "artillery", "aa_special"] as UnitCategory[])("boosts attack and independently cuts incoming damage for %s", category => {
    const def = Object.values(UNIT_DEFS).find(d => d.category === category && d.attack >= 40)!;
    const a = unit("a", def.id), d = unit("d", "raider_mob", "raiders", def.rangeMin, 0);
    const line = category === "aa_special" ? "artillery" : category;
    const tech = { alliance: { ...zero, [line]: 3 } };
    expect(damage(a, d, {}, tech)).toBeGreaterThan(damage(a, d));
    const enemy = unit("e", "heavy_artillery_400", "raiders", 2, 0);
    expect(damage(enemy, a, {}, tech)).toBeLessThan(damage(enemy, a));
    expect(forecast(a, d, {}, tech).tags).toContain("科技+18%");
  });
  it.each(["air", "naval"] as const)("never buffs %s", category => {
    const def = Object.values(UNIT_DEFS).find(d => d.category === category)!;
    const a = unit("a", def.id), d = unit("d", def.id, "raiders", def.rangeMin, 0);
    expect(forecast(a, d, {}, { alliance: allTech, raiders: allTech })).toEqual(forecast(a, d));
  });
  it("attackUnit and resolveCombat use the same forecast, including counters", () => {
    const s = fixture(); s.units = [unit("p"), unit("e", "power_armor", "raiders", 1, 0)]; s.techLevels = allTech;
    const [a, d] = s.units, map = indexTiles(s.tiles);
    const fc = previewCombat(a, d, map, s.units, combatTechOf(s));
    const resolution = resolveCombat(a, d, map, s.units, combatTechOf(s));
    expect(resolution.attackerDamageDealt).toBe(fc.attackerDamageToDefender);
    expect(resolution.defenderDamageDealt).toBe(fc.defenderCounterDamage);
    expect(attackUnit(s, "p", "e")).toMatchObject({ dealt: fc.attackerDamageToDefender, countered: fc.defenderCounterDamage });
    expect(fc.defenderCounterDamage).toBeLessThan(previewCombat(a, d, map, s.units).defenderCounterDamage);
  });
});

describe("construction", () => {
  it.each(BUILDABLE_TERRAIN)("builds on %s, applies discount and demolishes without refund", terrain => {
    const s = fixture(); s.tiles[0].terrain = terrain; s.techLevels = { ...zero, civic: 1 };
    expect(structureCost(s, "trench")).toEqual({ coins: 36, alloy: 0 });
    expect(buildBlockReason(s, origin, "trench")).toBeNull();
    const built = buildStructure(s, origin, "trench");
    expect(built.tiles[0].structure).toEqual({ kind: "trench", faction: "alliance" });
    expect(built.resources.coins).toBe(s.resources.coins - 36);
    expect(s.tiles[0].structure).toBeUndefined();
    const removed = demolishStructure(built, origin);
    expect(removed.tiles[0].structure).toBeUndefined(); expect(removed.resources).toEqual(built.resources);
    expect(removed.combatLog[0].text).toContain("拆除");
  });
  it.each(["trench", "bunker", "depot"] as const)("charges %s rounded civic costs", kind => {
    for (const civic of [0, 1, 2, 3]) {
      const s = fixture(); s.techLevels = { ...zero, civic };
      const expected = { coins: Math.round(STRUCTURE_DEFS[kind].coins * (1 - civic * .1)), alloy: Math.round(STRUCTURE_DEFS[kind].alloy * (1 - civic * .1)) };
      expect(structureCost(s, kind)).toEqual(expected);
      expect(buildStructure(s, origin, kind).resources).toMatchObject({ coins: 3000 - expected.coins, alloy: 1000 - expected.alloy });
    }
  });
  it.each([
    ["mountain", "山地"], ["river", "河流"], ["bridge", "桥梁"], ["city", "城市"], ["shelter", "避难所"],
  ] as [TerrainType, string][])("rejects %s before funds", (terrain, name) => {
    const s = fixture(); s.tiles[0].terrain = terrain; s.resources.coins = 0;
    expect(buildBlockReason(s, origin, "trench")).toBe(`${name}不能建造`); expect(buildStructure(s, origin, "trench")).toBe(s);
  });
  it("rejects enemy ownership, occupants, lack of living support, existing works and insufficient funds", () => {
    const s = fixture(); s.tiles[0].owner = "raiders";
    expect(buildBlockReason(s, origin, "trench")).toBe("只能在我方领土上建造");
    s.tiles[0].owner = "alliance"; s.units[1] = unit("e", "raider_mob", "raiders");
    expect(buildBlockReason(s, origin, "trench")).toBe("本格有敌军");
    s.units.pop(); s.units[0].q = 7;
    expect(buildBlockReason(s, origin, "trench")).toBe("本格及邻格无我方部队");
    s.units[0].q = 1; s.units[0].hp = 0;
    expect(buildBlockReason(s, origin, "trench")).toBe("本格及邻格无我方部队");
    s.units[0].hp = s.units[0].maxHp;
    expect(buildBlockReason(s, origin, "trench")).toBeNull();
    s.tiles[0].structure = { kind: "depot", faction: "alliance" };
    expect(buildBlockReason(s, origin, "trench")).toBe("这里已有工事");
    delete s.tiles[0].structure; s.resources.coins = 39;
    expect(buildBlockReason(s, origin, "trench")).toBe("银币不足");
    s.resources.coins = 100; s.resources.alloy = 19;
    expect(buildBlockReason(s, origin, "bunker")).toBe("合金不足");
    expect(buildBlockReason(s, { q: 99, r: 99 }, "trench")).toBe("地块不存在");
  });
  it("demolishes only own structures, including on lost territory", () => {
    const s = fixture();
    expect(demolishBlockReason(s, origin)).toBe("这里没有工事"); expect(demolishStructure(s, origin)).toBe(s);
    expect(demolishBlockReason(s, { q: 99, r: 99 })).toBe("地块不存在");
    s.tiles[0].structure = { kind: "trench", faction: "raiders" };
    expect(demolishBlockReason(s, origin)).toBe("只能拆除我方工事"); expect(demolishStructure(s, origin)).toBe(s);
    s.tiles[0].structure.faction = "alliance"; s.tiles[0].owner = "raiders";
    expect(demolishBlockReason(s, origin)).toBeNull();
  });
  it("all development actions reject a finished battle with unchanged references", () => {
    const s = city(); s.outcome = "victory";
    expect(cityUpgradeBlockReason(s, origin)).toBe("战斗已结束"); expect(upgradeCity(s, origin)).toBe(s);
    expect(techResearchBlockReason(s, "civic")).toBe("战斗已结束"); expect(researchTech(s, "civic")).toBe(s);
    expect(buildBlockReason(s, origin, "trench")).toBe("战斗已结束"); expect(buildStructure(s, origin, "trench")).toBe(s);
    expect(demolishBlockReason(s, origin)).toBe("战斗已结束"); expect(demolishStructure(s, origin)).toBe(s);
  });
});

describe("fortification in combat", () => {
  it.each([
    ["trench", "power_armor", 20], ["trench", "armed_pickup", 0], ["bunker", "power_armor", 25],
    ["bunker", "armed_pickup", 25], ["bunker", "mosquito_bomber", 0], ["depot", "power_armor", 0],
  ] as [StructureKind, string, number][])("%s protects %s by %i points", (kind, defId, pct) => {
    const a = unit("a", "power_armor", "raiders", 1, 0), d = unit("d", defId);
    const tile: HexTile = { ...origin, terrain: "plains", owner: "alliance", structure: { kind, faction: "alliance" } };
    expect(fortificationPct(tile, d)).toBe(pct);
    if (pct) {
      expect(damage(a, d, tile)).toBeLessThan(damage(a, d)); expect(forecast(a, d, tile).tags).toContain("工事掩护");
    } else expect(damage(a, d, tile)).toBe(damage(a, d));
  });
  it("enemy occupiers, including aircraft, cannot benefit from another faction's works", () => {
    for (const defId of ["power_armor", "mosquito_bomber"]) {
      const a = unit("a", "power_armor", "alliance", 1, 0), d = unit("d", defId, "raiders");
      expect(damage(a, d, { structure: { kind: "bunker", faction: "alliance" } })).toBe(damage(a, d));
    }
  });
  it("garrison bonus belongs to city owner and requires standing on that tile", () => {
    const tile: HexTile = { ...origin, owner: "alliance", terrain: "city", label: "测试前哨", cityLevel: 4 };
    const a = unit("a", "power_armor", "raiders", 1, 0), d = unit("d");
    expect(fortificationPct(tile, d)).toBe(15);
    expect(fortificationPct(tile, { ...d, q: 1 })).toBe(0);
    expect(fortificationPct(tile, { ...d, faction: "raiders" })).toBe(0);
    expect(damage(a, d, tile)).toBeLessThan(damage(a, d, { ...tile, cityLevel: undefined }));
    expect(forecast(a, d, tile).tags).toContain("驻军加固");
    expect(damage(a, { ...d, faction: "raiders" }, tile)).toBe(damage(a, { ...d, faction: "raiders" }, { ...tile, cityLevel: undefined }));
  });
  it("caps combined cover at 65% and halves works before applying the cap", () => {
    const a = unit("a", "power_armor", "raiders", 1, 0), d = { ...unit("d"), generalId: "salun" };
    const tile: Partial<HexTile> = { terrain: "city", label: "测试前哨", cityLevel: 4, structure: { kind: "bunker", faction: "alliance" } };
    // city 30 + purchased 15 + bunker 25 + Salun 20 = 90; without bunker = 65.
    expect(damage(a, d, tile)).toBe(damage(a, d, { ...tile, structure: undefined }));
    const rawAttacker = { ...a, generalId: "laobai" }, plainDefender = unit("d");
    const plain = damage(rawAttacker, plainDefender);
    // 25 points of bunker cover rounds to 13 after breach; allow final integer damage rounding.
    expect(Math.abs(damage(rawAttacker, plainDefender, { structure: { kind: "bunker", faction: "alliance" } }) - plain * .87)).toBeLessThanOrEqual(1);
    expect(forecast(rawAttacker, plainDefender, tile).tags).toContain("焦土破防");
    // Technology is a separate multiplier after the cover cap.
    expect(damage(a, d, tile, { alliance: allTech })).toBeLessThan(damage(a, d, tile));
    expect(TERRAIN_STYLES.city.defenseBonus).toBe(30);
  });
  it("orbital breach halves terrain and bunker together", () => {
    const a = unit("a", "orbital_shock", "raiders", 2, 0), d = unit("d");
    const bare = damage(a, d);
    const fortified = forecast(a, d, { terrain: "ruins", structure: { kind: "bunker", faction: "alliance" } });
    expect(fortified.canAttack).toBe(true);
    expect(Math.abs(fortified.attackerDamageToDefender - bare * .75)).toBeLessThanOrEqual(1);
    expect(fortified.tags).toContain("轨道破防");
  });
});

describe("movement and depot support", () => {
  it.each(["raider_mob", "mosquito_bomber"])("entering enemy works with %s handles demolition", defId => {
    const s = fixture(); s.tiles[0].structure = { kind: "trench", faction: "alliance" };
    s.units = [unit("p", "power_armor", "alliance", 7, 3), unit("e", defId, "raiders", 1, 0)];
    const moved = moveUnit(s, "e", origin);
    expect(moved.units[1]).toMatchObject(origin);
    expect(moved.tiles[0].structure).toEqual(defId === "raider_mob" ? undefined : s.tiles[0].structure);
    expect(moved.combatLog.some(l => l.text.includes("拆毁") && l.text.includes("战壕"))).toBe(defId === "raider_mob");
    expect(s.tiles[0].structure).toBeDefined();
  });
  it("friendly movement preserves works and air cannot capture or downgrade cities", () => {
    const s = city(fixture(), { cityLevel: 3, structure: { kind: "trench", faction: "alliance" } });
    s.units = [unit("p", "power_armor", "alliance", 7, 3), unit("e", "mosquito_bomber", "raiders", 1, 0)];
    expect(moveUnit(s, "e", origin).tiles[0]).toEqual(s.tiles[0]);
    s.units[1] = unit("e", "power_armor", "alliance", 1, 0);
    expect(moveUnit(s, "e", origin).tiles[0]).toEqual(s.tiles[0]);
  });
  it("batwings land to seize cities and wreck works (608: they climb onto the deck)", () => {
    const s = city(fixture(), { cityLevel: 3, structure: { kind: "trench", faction: "alliance" } });
    s.units = [unit("p", "power_armor", "alliance", 7, 3), unit("e", "batwing", "raiders", 1, 0)];
    const moved = moveUnit(s, "e", origin);
    expect(moved.tiles[0].owner).toBe("raiders");
    expect(moved.tiles[0].structure).toBeUndefined();
  });
  it("heals same-faction on/adjacent units once, caps HP, supports enemies and stacks separately with Heya", () => {
    const s = fixture();
    s.tiles[0].structure = { kind: "depot", faction: "alliance" };
    s.tiles[1].structure = { kind: "depot", faction: "alliance" };
    s.tiles[7].structure = { kind: "depot", faction: "raiders" };
    s.units = [unit("on"), unit("near", "power_armor", "alliance", 0, 1), unit("cap", "power_armor", "alliance", 1, 0),
      unit("far", "power_armor", "alliance", 4, 3), unit("enemy", "raider_mob", "raiders", 7, 0),
      unit("wrong", "raider_mob", "raiders", 1, 1), unit("dead", "power_armor", "alliance", 1, 0)];
    for (const u of s.units) u.hp = 10;
    s.units[2].hp = s.units[2].maxHp - 1; s.units[6].hp = 0;
    const healed = advanceTurnAndIncome(s);
    for (const index of [0, 1, 4]) expect(healed.units[index].hp).toBe(10 + Math.round(s.units[index].maxHp * .1));
    expect(healed.units[2].hp).toBe(s.units[2].maxHp);
    expect(healed.units[3].hp).toBe(10); expect(healed.units[5].hp).toBe(10); expect(healed.units[6].hp).toBe(0);
    expect(healed.combatLog.some(l => l.text.includes("补给站为 4 支部队"))).toBe(true);
    s.units[0].generalId = "heya";
    expect(advanceTurnAndIncome(s).units[0].hp).toBe(10 + 2 * Math.round(s.units[0].maxHp * .1));
  });
});

function enemyCity(): GameState {
  const s = fixture(); s.tiles[7] = { ...s.tiles[7], terrain: "city", label: "敌方前哨", owner: "raiders", incomeCoins: 10, incomeAlloy: 1 };
  s.scenario = { ...s.scenario, enemyProduction: [{ faction: "raiders", unitIds: ["raider_mob"], startingFunds: { coins: 1000, alloy: 500 } }] };
  return s;
}
describe("enemy development", () => {
  function moveFixture(): GameState {
    const s = fixture();
    s.tiles = [{ ...origin, terrain: "plains", owner: "raiders" },
      { q: 1, r: 0, terrain: "plains", owner: "raiders" },
      { q: 0, r: 1, terrain: "plains", owner: "raiders" },
      { q: 5, r: 5, terrain: "plains", owner: "alliance" }];
    s.units = [unit("p", "power_armor", "alliance", 5, 5), unit("e", "raider_mob", "raiders")];
    return s;
  }
  it("prefers matching fortification and demolition when moves otherwise tie", () => {
    const plain = moveFixture();
    const baseline = stepSingleEnemyAi(plain);
    expect(baseline.movedTo).toBeDefined();
    const alternative = baseline.movedTo!.q === 1 ? 2 : 1;
    const fortified = moveFixture();
    fortified.tiles[alternative].structure = { kind: "bunker", faction: "raiders" };
    expect(stepSingleEnemyAi(fortified).movedTo).toEqual({ q: fortified.tiles[alternative].q, r: fortified.tiles[alternative].r });
    const demolition = moveFixture();
    demolition.tiles[alternative].structure = { kind: "trench", faction: "alliance" };
    const result = stepSingleEnemyAi(demolition);
    expect(result.movedTo).toEqual({ q: demolition.tiles[alternative].q, r: demolition.tiles[alternative].r });
    expect(result.state.tiles[alternative].structure).toBeUndefined();
  });
  it("prioritizes firing and capture over a demolition detour", () => {
    const s = moveFixture();
    s.units[0] = unit("p", "power_armor", "alliance", 2, 0);
    s.tiles[3] = { q: 2, r: 0, terrain: "plains", owner: "alliance" };
    s.tiles[2].structure = { kind: "trench", faction: "alliance" };
    expect(stepSingleEnemyAi(s).movedTo).toEqual({ q: 1, r: 0 });
    const capture = moveFixture(); capture.tiles[1] = { ...capture.tiles[1], terrain: "city", owner: "alliance" };
    capture.tiles[2].structure = { kind: "trench", faction: "alliance" };
    expect(stepSingleEnemyAi(capture).movedTo).toEqual({ q: 1, r: 0 });
  });
  it("upgrades after income, before recruitment, reports the coordinate, and stays pure/idempotent", () => {
    const s = enemyCity(), original = structuredClone(s), result = runEnemyProduction(s);
    expect(result.upgraded).toEqual([{ faction: "raiders", coord: { q: 7, r: 0 }, level: 2 }]);
    expect(result.state.enemyFunds?.raiders).toEqual({ coins: 1010 - 120 - UNIT_DEFS.raider_mob.costCoins, alloy: 501 - 20 });
    expect(result.produced).toHaveLength(1);
    expect(result.state.techLevels).toEqual(s.techLevels); expect(s).toEqual(original);
    expect(stepSingleEnemyAi(s).upgraded).toEqual(result.upgraded);
    expect(runEnemyProduction(result.state).state).toBe(result.state);
    expect(runEnemyProduction({ ...result.state, enemyProductionTurn: undefined }).upgraded).toBeUndefined();
    expect(runEnemyProduction({ ...result.state, turn: 2 }).state.enemyFunds?.raiders?.coins).toBe(1010 - 120 - UNIT_DEFS.raider_mob.costCoins + 30 - 200);
  });
  it.each([0, 1, 2, 3])("does not upgrade with a player ground unit %i hexes from capital", distance => {
    const s = enemyCity(); s.units[0] = unit("p", "power_armor", "alliance", 7 - distance, 0);
    expect(runEnemyProduction(s).upgraded).toBeUndefined();
  });
  it("ignores aircraft threat, allows distant ground units and never creates enemy tech", () => {
    const s = enemyCity(); s.units[0] = unit("p", "mosquito_bomber", "alliance", 6, 0); delete s.techLevels;
    const result = runEnemyProduction(s);
    expect(result.upgraded).toHaveLength(1); expect(result.state.techLevels).toBeUndefined();
    expect(runEnemyAiTurn(s).state.techLevels).toBeUndefined();
  });
  it.each([
    { coins: 120, alloy: 500 }, { coins: 1000, alloy: 19 },
  ])("preserves recruitment reserves for funds %j", funds => {
    const s = enemyCity(); s.scenario.enemyProduction![0].startingFunds = funds; s.tiles[7].incomeCoins = 0; s.tiles[7].incomeAlloy = 0;
    expect(runEnemyProduction(s).upgraded).toBeUndefined();
  });
  it("reserves the most expensive option's coins and alloy, not just cheapest infantry", () => {
    const s = enemyCity(), expensive = UNIT_DEFS.armed_pickup;
    s.scenario.units = [...s.scenario.units, unit("appeared", expensive.id, "raiders", 7, 3)];
    s.scenario.enemyProduction![0].unitIds.push(expensive.id);
    s.scenario.enemyProduction![0].startingFunds = { coins: 120 + expensive.costCoins - 11, alloy: 500 };
    expect(runEnemyProduction(s).upgraded).toBeUndefined();
    s.scenario.enemyProduction![0].startingFunds = { coins: 1000, alloy: 20 + expensive.costAlloy - 2 };
    expect(runEnemyProduction(s).upgraded).toBeUndefined();
  });
  it("selects highest city, then objective, then q/r, only once per faction", () => {
    const s = enemyCity();
    s.tiles[6] = { ...s.tiles[7], q: 6, cityLevel: 2 };
    s.tiles[15] = { ...s.tiles[7], r: 1, cityLevel: 2, isKeyObjective: true };
    s.tiles[14] = { ...s.tiles[6], r: 1, isKeyObjective: true };
    s.tiles[22] = { ...s.tiles[14], r: 2 };
    expect(runEnemyProduction(s).upgraded).toEqual([{ faction: "raiders", coord: { q: 6, r: 1 }, level: 3 }]);
    s.tiles[14].cityLevel = 4;
    expect(runEnemyProduction(s).upgraded).toBeUndefined(); // no fallback from a maxed capital
  });
  it("does not upgrade shelters or inactive rules, and applies upgraded income multiplier", () => {
    const s = enemyCity(); s.tiles[7].terrain = "shelter";
    expect(runEnemyProduction(s).upgraded).toBeUndefined();
    s.tiles[7].terrain = "city"; s.scenario.enemyProduction![0].fromTurn = 2;
    expect(runEnemyProduction(s).upgraded).toBeUndefined();
    s.scenario.enemyProduction![0].fromTurn = 1; s.scenario.enemyProduction![0].maxProduced = 0;
    s.scenario.enemyProduction![0].incomeMultiplier = 2; s.tiles[7].cityLevel = 4;
    expect(runEnemyProduction(s).state.enemyFunds?.raiders).toEqual({ coins: 1200, alloy: 522 });
  });
});

describe("old saves and scenario data", () => {
  it("old saves match explicit defaults in income, full enemy AI and combat", () => {
    const old = fixture(); old.units = [unit("p"), unit("e", "raider_mob", "raiders", 1, 0)];
    delete old.techLevels;
    for (const t of old.tiles) { delete t.structure; delete t.cityLevel; delete t.lastUpgradeTurn; }
    const defaults = structuredClone(old); defaults.techLevels = { ...zero };
    for (const t of defaults.tiles) t.cityLevel = baseCityTier(t);
    const normalize = (s: GameState) => ({ ...s, techLevels: techLevelsOf(s), tiles: s.tiles.map(t => ({ ...t, cityLevel: cityLevel(t) })) });
    expect(normalize(advanceTurnAndIncome(old))).toEqual(normalize(advanceTurnAndIncome(defaults)));
    expect(normalize(runEnemyAiTurn(old).state)).toEqual(normalize(runEnemyAiTurn(defaults).state));
    expect(normalize(attackUnit(old, "p", "e").state)).toEqual(normalize(attackUnit(defaults, "p", "e").state));
  });
  it("initializes technology each scenario and gives park trench its alliance structure", () => {
    const s = createInitialGameState(CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!);
    expect(s.techLevels).toEqual(zero);
    expect(s.tiles.find(t => t.label === "公园战壕阵地")).toMatchObject({ terrain: "ruins", owner: "alliance", structure: { kind: "trench", faction: "alliance" } });
  });
});
