import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS } from "../campaignCatalog";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "../roster";
import { applyDifficulty, DIFFICULTY_ORDER } from "../../engine/difficulty";
import { runEnemyAiTurn } from "../../engine/ai";
import { advanceTurnAndIncome, attackUnit, createInitialGameState, moveUnit, type GameState } from "../../engine/gameState";
import { coordKey, hexNeighbors } from "../../engine/hexMath";
import type { AxialCoord, ScenarioDef } from "../../engine/types";
import { CAMPAIGN_SCENARIOS } from "./index";
import { ax } from "./mapBuilder";
import { STAGE_13_FALCONPALACE_212 as palace } from "./stage13FalconPalace212";
import { STAGE_14_BOULDER_212 as boulder } from "./stage14Boulder212";
import { legacyAllianceOrder } from "../../engine/campaignProgress";

const stages = [palace, boulder];
const key = (c: AxialCoord) => coordKey(c.q, c.r);
const allUnits = (s: ScenarioDef) => [...s.units, ...Object.values(s.difficultyUnits ?? {}).flat(),
  ...(s.events ?? []).flatMap(e => [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()])];
const allLines = (s: ScenarioDef) => [...(s.introDialogues ?? []), ...(s.victoryDialogues ?? []), ...(s.events ?? []).flatMap(e => e.dialogues)];
const unit = (s: GameState, uid: string) => s.units.find(u => u.uid === uid);
const texts = (s: GameState) => s.pendingDialogues.map(l => l.text).join("\n");

// 仅布置占领前态；保留所有目标UID，把目标格守军挪开，再通过真实移动触发事件。
function capture(state: GameState, target: AxialCoord) {
  const mover = state.units.find(u => u.faction === "alliance")!;
  const from = hexNeighbors(target).find(c => state.tiles.some(t => key(t) === key(c) && !["river", "mountain"].includes(t.terrain)))!;
  expect(from).toBeDefined();
  const occupied = new Set(state.units.map(key));
  const free = state.tiles.filter(t => !occupied.has(key(t)) && key(t) !== key(from) && key(t) !== key(target));
  const units = state.units.map(u => u.uid === mover.uid ? { ...u, ...from, acted: false, hasMoved: false }
    : key(u) === key(target) || key(u) === key(from) ? { ...u, ...free.pop()! } : u);
  const result = moveUnit({ ...state, units, pendingDialogues: [] }, mover.uid, target);
  expect(result.triggeredEvents.length).toBeGreaterThan(state.triggeredEvents.length);
  return result;
}

describe("stages 13~14: map and canon contracts", () => {
  it.each(stages)("$id matches its blueprint and has valid distinct deployments", s => {
    expect(CAMPAIGN_SCENARIOS).toContain(s);
    const bp = CAMPAIGN_BLUEPRINTS.find(b => b.id === s.id)!;
    for (const f of ["id", "order", "campaignLine", "theaterId", "era", "chapterRef", "title", "subtitle", "briefing"] as const) expect(s[f]).toEqual(bp[f]);
    expect(s.mapPosition).toEqual({ xPct: bp.xPct, yPct: bp.yPct, regionName: bp.regionName });
    expect([s.width, s.height]).toEqual([16, 11]);
    const tiles = new Map(s.tiles.map(t => [key(t), t]));
    expect(tiles.size).toBe(176);
    for (let row = 0; row < 11; row++) for (let col = 0; col < 16; col++) expect(tiles.has(key(ax(col, row)))).toBe(true);
    const units = allUnits(s);
    expect(new Set(units.map(u => u.uid)).size).toBe(units.length);
    expect(new Set(units.map(key)).size).toBe(units.length);
    const ids = [...units.map(u => u.defId), ...s.unlockedUnitIds, ...s.unlockedEliteIds, ...(s.enemyProduction ?? []).flatMap(p => p.unitIds)];
    for (const id of ids) {
      expect(UNIT_DEFS[id], id).toBeDefined();
      expect(Number(UNIT_DEFS[id].minEra), id).toBeLessThanOrEqual(Number(s.era));
    }
    for (const u of units) {
      expect(u.maxHp, u.uid).toBe(UNIT_DEFS[u.defId].maxHp);
      expect(u.hp).toBeGreaterThan(0);
      expect(u.hp).toBeLessThanOrEqual(u.maxHp);
      expect(tiles.has(key(u)), u.uid).toBe(true);
      expect(["river", "mountain"]).not.toContain(tiles.get(key(u))!.terrain);
      if (u.generalId) {
        expect(GENERAL_DEFS[u.generalId].debutChapter).toBeLessThanOrEqual(legacyAllianceOrder(s.id) === 13 ? 501 : 554);
        if (u.faction === "alliance") expect(s.allowedGeneralIds).toContain(u.generalId);
      }
    }
    for (const id of s.allowedGeneralIds ?? []) expect(GENERAL_DEFS[id].debutChapter).toBeLessThanOrEqual(legacyAllianceOrder(s.id) === 13 ? 501 : 554);
    for (const id of new Set([...UNIQUE_UNIT_IDS, ...Object.values(UNIT_DEFS).filter(d => d.canonScope?.includes("唯一")).map(d => d.id)])) {
      expect(units.filter(u => u.defId === id).length, id).toBeLessThanOrEqual(1);
      expect([...s.unlockedUnitIds, ...s.unlockedEliteIds, ...(s.enemyProduction ?? []).flatMap(p => p.unitIds)]).not.toContain(id);
    }
    for (const o of s.objectives) for (const c of o.targetCoords ?? []) {
      expect(tiles.has(key(c))).toBe(true);
      if (!o.optional) expect(tiles.get(key(c))?.isKeyObjective).toBe(true);
    }
    expect(s.enemyProduction?.length).toBeGreaterThan(0);
    for (const p of s.enemyProduction!) for (const id of p.unitIds) expect(units.some(u => u.faction === p.faction && u.defId === id)).toBe(true);
    for (const line of allLines(s)) {
      expect(line.text.length).toBeLessThanOrEqual(48);
      for (const uid of [...(line.ifAlive ?? []), ...(line.ifDead ?? [])]) expect(units.some(u => u.uid === uid)).toBe(true);
    }
    for (const e of s.events!) for (const uid of [...(e.surrenderUnitUids ?? []), ...(e.bombard?.targetUnitUids ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
  });

  it.each(stages)("$id forbids future weapons and off-site commanders", s => {
    const ids = [...allUnits(s).map(u => u.defId), ...s.unlockedUnitIds, ...s.unlockedEliteIds, ...s.enemyProduction!.flatMap(p => p.unitIds)];
    for (const id of ["spider_drone", "thunder_fighter", "chimera_ifv", "desert_raiders", "huonu_spg", "dagger_fighter", "heavy_artillery_400",
      "mutant_cyborg", "ghost_beetle", "zombie_mutant", "plague_champion", "beast_ifv", "iron_crossbow", "orbital_shock", "celestial_mech", "enlightenment_turret"]) expect(ids).not.toContain(id);
    const generals = allUnits(s).map(u => u.generalId).filter(Boolean);
    for (const id of ["fangchang", "xiayan", "chuguang", "salun", "kewei", "griffin", "mcclen", "quanshui", "moles", "bianyuan", "zhandilao"]) expect(generals).not.toContain(id);
    expect(allUnits(s).every(u => UNIT_DEFS[u.defId].category !== "air")).toBe(true);
    if (legacyAllianceOrder(s.id) === 13) {
      expect(ids).not.toContain("power_armor");
      expect(ids).not.toContain("g9_blackswan");
      expect(generals).toContain("midar");
      expect(s.objectives.every(o => o.type === "capture")).toBe(true);
      expect(allLines(s).some(l => /攻破号角堡|击毙格里芬|穿山甲刺杀成功/.test(l.text))).toBe(false);
    } else {
      for (const id of ["death_corps_guard", "g9_blackswan", "hyena_apc", "scorpion_ifv", "conqueror_10", "iron_heart_airship", "orca_gunship", "cloudwing_gunship", "mosquito_bomber"]) expect(ids).not.toContain(id);
      // 敌方只有贫民窟帮派；巨石城民兵归友军
      expect(allUnits(s).filter(u => u.faction !== "alliance" && u.faction !== "allies").every(u => u.faction === "raiders" && u.defId === "slum_gang_gunmen")).toBe(true);
      expect(allUnits(s).filter(u => u.faction === "allies").every(u => u.defId === "boulder_exo_militia")).toBe(true);
      expect(allUnits(s).filter(u => u.defId === "x16_android")).toHaveLength(1);
      expect(allUnits(s).find(u => u.generalId === "yeshi")?.defId).toBe("power_armor");
      expect(s.events!.every(e => !e.bombard)).toBe(true); // 飞弹救援已发生；155mm仅待命，核弹/轨道炮未使用。
      expect(allLines(s).some(l => /攻陷大厦|炸死希德|斯伯格民兵团|X-17部队/.test(l.text))).toBe(false);
    }
  });
});

describe("stage 13: 491~501 story synchronization", () => {
  it("491: glider landing is finite infantry deployment and tower suppression uses bombard", () => {
    const initial = createInitialGameState(palace);
    expect(unit(initial, "city13-5")!.hp).toBeLessThan(UNIT_DEFS.falcon_infantry.maxHp);
    let state = advanceTurnAndIncome(initial);
    expect(state.triggeredEvents).toContain("evt-13-E2");
    expect(state.units.filter(u => u.uid.startsWith("glider13-"))).toHaveLength(10);
    expect(unit(state, "city13-0")!.hp).toBe(60);
    for (let i = 0; i < 3; i++) state = advanceTurnAndIncome(state);
    expect(state.units.filter(u => u.uid.startsWith("glider13-"))).toHaveLength(10);
    expect(state.units.every(u => UNIT_DEFS[u.defId].category !== "air")).toBe(true);
  });
  it("492: Adam has no repeating reinforcements and dead commander dialogue branches", () => {
    const initial = createInitialGameState(palace);
    expect(texts(advanceTurnAndIncome(initial))).toContain("阿德姆带着两百近卫");
    let state = advanceTurnAndIncome({ ...initial, units: initial.units.filter(u => u.uid !== "adam13") });
    expect(texts(state)).toContain("阿德姆已经当场毙命");
    expect(texts(state)).not.toContain("阿德姆带着两百近卫");
    for (let i = 0; i < 3; i++) state = advanceTurnAndIncome(state);
    expect(unit(state, "adam13")).toBeUndefined();
  });
  it("492: clock tower sniping removes both named gate sappers", () => {
    const state = capture(createInitialGameState(palace), ax(8, 6));
    expect(state.triggeredEvents).toContain("evt-13-E3");
    for (const uid of ["gate-sapper13-1", "gate-sapper13-2"]) expect(unit(state, uid)).toBeUndefined();
  });
  it.each(DIFFICULTY_ORDER)("492~494: %s nationwide surrender clears every falcon and stops all later production/spawns", difficulty => {
    const initial = createInitialGameState(applyDifficulty(palace, difficulty));
    const falcons = initial.units.filter(u => u.faction === "falcon").map(u => u.uid);
    // 故意第一回合占宫廷，覆盖还未到达的脚本援军与提前受降漏洞。
    let state = capture(initial, ax(6, 3));
    expect(state.triggeredEvents).toContain("evt-13-E4");
    expect(state.surrenderedUids).toEqual(expect.arrayContaining(falcons));
    expect(texts(state)).toContain("蒙哥特签完字了");
    expect(unit(state, "midal13")).toBeUndefined();
    for (let i = 0; i < 6; i++) {
      expect(state.units.some(u => u.faction === "falcon")).toBe(false);
      state = advanceTurnAndIncome(runEnemyAiTurn(state).state);
    }
    expect(state.units.some(u => u.faction === "falcon")).toBe(false);
    expect(state.fallenRespawnPool.some(u => falcons.includes(u.uid))).toBe(false);
  });
  it("492~494: falcon troops raised mid-battle surrender with the nation and production stops", () => {
    let state = createInitialGameState(palace);
    for (let i = 0; i < 3; i++) state = advanceTurnAndIncome(runEnemyAiTurn(state).state);
    const raised = state.units.filter(u => u.faction === "falcon" && !palace.units.some(p => p.uid === u.uid));
    expect(raised.length).toBeGreaterThan(0);
    state = capture(state, ax(6, 3));
    expect(state.surrenderedUids).toEqual(expect.arrayContaining(raised.map(u => u.uid)));
    expect(state.units.some(u => u.faction === "falcon")).toBe(false);
    for (let i = 0; i < 3; i++) state = advanceTurnAndIncome(runEnemyAiTurn(state).state);
    expect(state.units.some(u => u.faction === "falcon")).toBe(false);
  });
  it("492~493: taking communications first cannot announce surrender before the king signs", () => {
    const state = createInitialGameState(palace);
    // 塔楼没有独立广播事件；先改变owner并推进真实回合不会投降。
    const target = ax(7, 3);
    const changed = { ...state, tiles: state.tiles.map(t => key(t) === key(target) ? { ...t, owner: "alliance" as const } : t) };
    const after = advanceTurnAndIncome(changed);
    expect(after.triggeredEvents).not.toContain("evt-13-E4");
    expect(after.units.some(u => u.faction === "falcon")).toBe(true);
  });
  it("492: Midar killed before capture does not speak at surrender", () => {
    const initial = createInitialGameState(palace);
    const state = capture({ ...initial, units: initial.units.filter(u => u.uid !== "midal13") }, ax(6, 3));
    expect(texts(state)).toContain("近卫队长已经战死");
    expect(state.pendingDialogues.some(l => l.speaker === "米达尔")).toBe(false);
  });
  it("493: south gate disarmament removes its garrison", () => {
    const state = capture(createInitialGameState(palace), ax(8, 10));
    expect(state.surrenderedUids).toContain("city13-7");
    expect(unit(state, "city13-7")).toBeUndefined();
  });
  it("496~501: Horn Fort suicide, withdrawal and ceasefire stay off the palace map", () => {
    const state = capture(createInitialGameState(palace), ax(6, 3));
    expect(texts(state)).toContain("格里芬奉约瑟夫之命服毒自尽");
    expect(texts(state)).toContain("穿山甲并未动手");
    expect(texts(state)).toContain("五万主力全部卸械北撤");
    expect(allUnits(palace).some(u => u.faction === "legion")).toBe(false);
    expect(allLines(palace).some(l => l.portraitId === "griffin")).toBe(false);
  });
});

describe("stage 14: B-plan story synchronization", () => {
  it("538~548,552~553: uprising, AI collapse and orphanage rescue are completed before play", () => {
    const state = createInitialGameState(boulder);
    expect(texts(state)).toContain("民兵倒戈");
    expect(texts(state)).toContain("安全条款，自毁坍塌");
    expect(texts(state)).toContain("霍拉卡也降了");
    // 倒戈的巨石城民兵由友军 AI 带，守外围封锁线
    expect(state.units.filter(u => u.defId === "boulder_exo_militia").every(u => u.faction === "allies" && !!u.anchor)).toBe(true);
    expect(allUnits(boulder).some(u => /holaka|myers|joy|sid|rhine|russell|haosi/.test(u.uid))).toBe(false);
    expect(unit(state, "u14-x16")?.generalId).toBeUndefined();
  });
  it("553~554: first21, northern tank and militia reinforcements arrive once", () => {
    let state = createInitialGameState(boulder);
    for (const uid of ["u14-first21", "u14-tank", "u14-militia-3"]) expect(unit(state, uid)).toBeUndefined();
    for (const [uid, turn] of [["u14-first21", 2], ["u14-tank", 3], ["u14-militia-3", 4]] as const) {
      state = advanceTurnAndIncome(state);
      expect(state.turn).toBe(turn);
      expect(state.units.filter(u => u.uid === uid)).toHaveLength(1);
    }
    for (let i = 0; i < 3; i++) state = advanceTurnAndIncome(state);
    expect(state.units.filter(u => u.defId === "x16_android")).toHaveLength(1);
    expect(state.units.filter(u => u.defId === "alliance_tank_1")).toHaveLength(1);
  });
  it.each([["u14-west", 3, 7, "evt-14-E5"], ["u14-jeff", 2, 9, "evt-14-E6"]] as const)("553: %s is dormant until captured, then leaves alive without becoming an ally", (uid, c, r, event) => {
    const initial = createInitialGameState(boulder);
    expect(unit(initial, uid)?.dormant).toBe(true);
    expect(attackUnit(initial, "u14-x16", uid).dealt).toBe(0);
    const state = capture(initial, ax(c, r));
    expect(state.triggeredEvents).toContain(event);
    expect(unit(state, uid)).toBeUndefined();
    expect(state.surrenderedUids).toContain(uid);
    expect(state.fallenRespawnPool.some(u => u.uid === uid)).toBe(false);
    expect(state.units.some(u => u.faction !== "raiders" && u.defId === "slum_gang_gunmen")).toBe(false);
  });
  it.each([[9, 7, "gang14-6", "gang14-7"], [10, 9, "gang14-8", "gang14-9"]] as const)("553~554: gang at %i,%i surrenders off map", (c, r, a, b) => {
    const state = capture(createInitialGameState(boulder), ax(c, r));
    for (const uid of [a, b]) {
      expect(state.surrenderedUids).toContain(uid);
      expect(unit(state, uid)).toBeUndefined();
    }
  });
  it("553~554: captured bosses do not produce reinforcements or speak after next-day disposal", () => {
    let state = capture(createInitialGameState(boulder), ax(3, 7));
    state = capture(state, ax(2, 9));
    for (let i = 0; i < 5; i++) state = advanceTurnAndIncome(state);
    expect(state.units.filter(u => u.faction === "raiders").every(u => u.uid.startsWith("gang14-"))).toBe(true);
    expect(boulder.victoryDialogues!.every(l => !/杰夫|韦斯特/.test(l.speaker))).toBe(true);
  });
  it("553: rescuing 97 victims is optional and creates no attackable civilians", () => {
    const state = capture(createInitialGameState(boulder), ax(7, 6));
    expect(texts(state)).toContain("九十七人已经交接完毕");
    expect(boulder.objectives.find(o => o.id === "obj-14-victims")?.optional).toBe(true);
    expect(state.units).toHaveLength(boulder.units.length);
  });
});
