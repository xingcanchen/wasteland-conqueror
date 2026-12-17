import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS } from "../campaignCatalog";
import { NPC_PORTRAITS } from "../npcPortraits";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "../roster";
import { getReachableHexes } from "../../engine/pathfinding";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, objectiveProgress, type GameState } from "../../engine/gameState";
import { coordKey, hexNeighbors } from "../../engine/hexMath";
import type { AxialCoord, ScenarioDef } from "../../engine/types";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { STAGE_DEPLOYMENT } from "./deployment";
import { CAMPAIGN_SCENARIOS } from "./index";
import { ax } from "./mapBuilder";
import { STAGE_18_BROKENBLADE_213 as blade } from "./stage18BrokenBlade213";

// 第 18 关只做断刃山一张图（737~739），胜利对白交代到 740
const CHAPTER_END = 740;
const key = (c: AxialCoord) => coordKey(c.q, c.r);
const allUnits = (s: ScenarioDef) => [...s.units, ...Object.values(s.difficultyUnits ?? {}).flat(),
  ...(s.events ?? []).flatMap(e => [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()])];
const allLines = (s: ScenarioDef) => [...(s.introDialogues ?? []), ...(s.victoryDialogues ?? []), ...(s.events ?? []).flatMap(e => e.dialogues)];
const unit = (s: GameState, uid: string) => s.units.find(u => u.uid === uid);
const texts = (s: GameState) => s.pendingDialogues.map(l => l.text).join("\n");
const through = (s: GameState, turn: number) => {
  while (s.turn < turn && s.outcome === "ongoing") s = advanceTurnAndIncome(s);
  return s;
};
const without = (s: GameState, ...uids: string[]) => ({ ...s, units: s.units.filter(u => !uids.includes(u.uid)) });
// 只把目标格上的守军挪到空地，再从相邻格真实移动占领，触发占领事件。
function capture(state: GameState, col: number, row: number) {
  const target = ax(col, row);
  const mover = state.units.find(u => u.faction === "alliance")!;
  const tiles = new Map(state.tiles.map(t => [key(t), t]));
  const occupied = new Set(state.units.map(key));
  const from = hexNeighbors(target).find(c => tiles.has(key(c)) && !["river", "mountain"].includes(tiles.get(key(c))!.terrain) && (!occupied.has(key(c)) || key(c) === key(mover)))!;
  expect(from).toBeDefined();
  const free = state.tiles.filter(t => !occupied.has(key(t)) && key(t) !== key(from) && key(t) !== key(target) && !["river", "mountain"].includes(t.terrain));
  const units = state.units.map(u => u.uid === mover.uid ? { ...u, ...from, acted: false, hasMoved: false }
    : key(u) === key(target) || key(u) === key(from) ? { ...u, ...free.pop()! } : u);
  const result = moveUnit({ ...state, units, pendingDialogues: [] }, mover.uid, target);
  expect(result.tiles.find(t => key(t) === key(target))?.owner).toBe("alliance");
  return result;
}

describe("stage 18: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules", () => {
    const s = blade;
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
    for (const id of [...units.map(u => u.defId), ...s.unlockedUnitIds, ...s.unlockedEliteIds, ...(s.enemyProduction ?? []).flatMap(p => p.unitIds)]) {
      expect(UNIT_DEFS[id], id).toBeDefined();
      expect(Number(UNIT_DEFS[id].minEra), id).toBeLessThanOrEqual(Number(s.era));
    }
    for (const u of units) {
      expect(u.maxHp, u.uid).toBe(UNIT_DEFS[u.defId].maxHp);
      expect(u.hp).toBeGreaterThan(0);
      expect(u.hp).toBeLessThanOrEqual(u.maxHp);
      const t = tiles.get(key(u))!;
      expect(t, u.uid).toBeDefined();
      expect(["mountain", "river"], u.uid).not.toContain(t.terrain);
      if (u.generalId) {
        expect(GENERAL_DEFS[u.generalId].debutChapter, u.generalId).toBeLessThanOrEqual(CHAPTER_END);
        if (u.faction === "alliance") expect(s.allowedGeneralIds).toContain(u.generalId);
      }
      if (u.faction === "allies") expect(!!u.anchor || !!u.aiOrder, u.uid).toBe(true);
    }
    for (const id of s.allowedGeneralIds ?? []) expect(GENERAL_DEFS[id].debutChapter, id).toBeLessThanOrEqual(CHAPTER_END);
    for (const id of new Set([...UNIQUE_UNIT_IDS, ...Object.values(UNIT_DEFS).filter(d => d.canonScope?.includes("唯一")).map(d => d.id)])) {
      expect(units.filter(u => u.defId === id).length, id).toBeLessThanOrEqual(1);
      expect([...s.unlockedUnitIds, ...s.unlockedEliteIds, ...(s.enemyProduction ?? []).flatMap(p => p.unitIds)]).not.toContain(id);
    }
    for (const o of s.objectives) for (const c of o.targetCoords ?? []) {
      expect(tiles.has(key(c))).toBe(true);
      if (!o.optional) expect(tiles.get(key(c))?.isKeyObjective, o.id).toBe(true);
    }
    const dep = STAGE_DEPLOYMENT[s.id];
    expect(dep).toEqual({ lockedGeneralIds: ["quanshui"] });
    for (const id of dep.lockedGeneralIds) expect(s.units.some(u => u.faction === "alliance" && u.generalId === id), id).toBe(true);
    for (const p of s.enemyProduction ?? []) for (const id of p.unitIds) expect(units.some(u => u.faction === p.faction && u.defId === id)).toBe(true);
    for (const e of s.events!) for (const uid of [...(e.defectUnitUids ?? []), ...(e.bombard?.targetUnitUids ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    const units = allUnits(blade);
    for (const line of allLines(blade)) {
      expect(line.text.length, line.text).toBeLessThanOrEqual(48);
      for (const uid of [...(line.ifAlive ?? []), ...(line.ifDead ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
      if (line.speaker === "旁白") { expect(line.portraitId).toBeUndefined(); continue; }
      expect(line.portraitId, line.speaker).toBeDefined();
      expect(existsSync(`public/assets/portraits/${line.portraitId}.png`), line.portraitId).toBe(true);
      const general = GENERAL_DEFS[line.portraitId!];
      if (general && NPC_PORTRAITS[line.speaker] !== line.portraitId) {
        expect(general.name).toBe(line.speaker);
        expect(general.debutChapter, general.id).toBeLessThanOrEqual(CHAPTER_END);
      }
    }
  });

  it("forbids future weapons, dead bosses and wrong-scene people (brief §11)", () => {
    const ids = [...allUnits(blade).map(u => u.defId), ...blade.unlockedUnitIds, ...blade.unlockedEliteIds, ...(blade.enemyProduction ?? []).flatMap(p => p.unitIds)];
    // 瘟疫冠军 747 才唤醒；902mm 不拿 400mm 重炮冒充；企业佣兵不用黑天鹅；风暴不用动力装甲；214 以后的兵种
    for (const id of ["plague_champion", "heavy_artillery_400", "g9_blackswan", "power_armor", "thunder_fighter", "spider_drone",
      "beast_ifv", "huonu_spg", "dagger_fighter", "iron_crossbow", "desert_raiders", "orbital_shock", "celestial_mech", "legion_clone", "xilan_conscript"]) expect(ids, id).not.toContain(id);
    expect(allUnits(blade).some(u => ["celestials", "enterprise", "legion", "torch"].includes(u.faction))).toBe(false);
    const generals = new Set([...allUnits(blade).map(u => u.generalId).filter(Boolean), ...allLines(blade).map(l => l.portraitId)]);
    for (const id of ["luyang", "griffin", "jiaen", "huoge", "zhandilao", "laxi", "talan", "kubo"]) expect(generals.has(id), id).toBe(false);
    // 兽王只在对白里出现，不是本关可击杀的实体
    expect(allUnits(blade).some(u => u.generalId === "shouwang")).toBe(false);
    expect(blade.events!.some(e => e.surrenderFactions?.length || e.surrenderUnitUids?.length)).toBe(false);
  });
});

describe("stage 18: 737~740 story synchronization", () => {
  it("is registered with Rock Axe production that ends when the ammo depot falls; nobody joins afterwards", () => {
    expect(blade.hostileFactions).toEqual(["mutants"]);
    expect(blade.enemyProduction).toEqual([expect.objectContaining({ faction: "mutants", unitIds: ["mutant_gunner", "mutant_goblin"] })]);
    expect(blade.events!.find(e => e.id === "evt-18-depot")!.endProductionFactions).toEqual(["mutants"]);
    expect(FREE_RECRUITS_AFTER_STAGE["all-18-tenpeaks-213"]).toBeUndefined();
    // 泉水的重迫击炮是个人火力平台：开局一门，不能成批招
    expect(blade.unlockedUnitIds).not.toContain("mortar_squad");
    expect(blade.units.filter(u => u.defId === "mortar_squad")).toHaveLength(1);
  });

  it("mountains wall off Broken Blade: three passes lead from Black Cloud Peak to the caves and the foundry", () => {
    const start = createInitialGameState(blade);
    const tiles = new Map(start.tiles.map(t => [key(t), t]));
    // 一支没人挡路的步兵，从黑云峰能走到三个洞口和铸造室
    const walker = { ...unit(start, "u18-storm-3")!, ...ax(10, 1) };
    const reach = new Set<string>([key(walker)]);
    let frontier = [ax(10, 1)];
    while (frontier.length) {
      const next: AxialCoord[] = [];
      for (const c of frontier) for (const [k, n] of getReachableHexes({ ...walker, ...c }, tiles, [], "alliance")) if (!reach.has(k)) { reach.add(k); next.push(n.coord); }
      frontier = next;
    }
    for (const [c, r] of [[3, 7], [8, 7], [12, 7], [5, 9], [11, 9], [3, 1]]) expect(reach.has(key(ax(c, r))), `${c},${r}`).toBe(true);
    // 洞口两侧是绝壁
    for (const [c, r] of [[4, 7], [5, 7], [10, 7], [11, 7]]) expect(tiles.get(key(ax(c, r)))!.terrain).toBe("mountain");
    expect(tiles.get(key(ax(10, 1)))).toMatchObject({ label: "黑云峰", owner: "alliance", structure: { kind: "trench" } });
  });

  it("733~738: the 31st holds Black Cloud Peak under Modelin; its second thousand is trapped on the slope", () => {
    const start = createInitialGameState(blade);
    expect(unit(start, "u18-modelin")).toMatchObject({ faction: "allies", generalId: "modelin", anchor: { ...ax(10, 1), radius: 0 } });
    expect(unit(start, "u18-31st-trapped")!.hp).toBeLessThan(UNIT_DEFS.exo_infantry.maxHp / 2);
    expect(unit(start, "u18-31st-trapped")!.anchor?.radius).toBe(0);
    for (const uid of ["u18-merc-1", "u18-merc-2"]) expect(unit(start, uid)).toMatchObject({ defId: "enterprise_mercenary", faction: "allies", aiOrder: { kind: "attack", target: ax(12, 7) } });
  });

  it("738: six cloudwings strike only the Rock Axe pursuers on turn 2; Modelin's line follows the trapped unit's fate", () => {
    const start = createInitialGameState(blade);
    const s = through(start, 2);
    expect(s.triggeredEvents).toContain("evt-18-cloudwing");
    for (const u of s.units.filter(u => u.faction !== "mutants")) expect(u.hp, u.uid).toBe(unit(start, u.uid)?.hp ?? u.hp);
    expect(unit(s, "u18-chase-1")!.hp).toBeLessThan(unit(start, "u18-chase-1")!.hp);
    expect(texts(s)).toContain("欠他们一次");
    const dead = through(without(start, "u18-31st-trapped"), 2);
    expect(texts(dead)).toContain("没撑到");
    expect(texts(dead)).not.toContain("欠他们一次");
  });

  it("738~739: Kakarot's storm echelon arrives on turn 3", () => {
    const s = through(createInitialGameState(blade), 3);
    expect(s.triggeredEvents).toContain("evt-18-storm");
    expect(["u18-kakarot", "u18-storm-5", "u18-storm-6"].map(uid => unit(s, uid)?.faction)).toEqual(["alliance", "alliance", "alliance"]);
  });

  it("737: the Loyalty's rockets on turn 4 hit only Rock Axe at the west cave", () => {
    const s3 = through(createInitialGameState(blade), 3);
    const s4 = through(s3, 4);
    expect(s4.triggeredEvents).toContain("evt-18-loyalty");
    expect(unit(s4, "u18-west-cave")?.hp ?? 0).toBeLessThan(unit(s3, "u18-west-cave")!.hp);
    for (const u of s4.units.filter(u => u.faction !== "mutants")) expect(u.hp, u.uid).toBe(unit(s3, u.uid)?.hp ?? u.hp);
  });

  it("739: Lajijun falls off the cliff in narration only; he is not a unit the event could strand", () => {
    const s = through(createInitialGameState(blade), 6);
    expect(s.triggeredEvents).toContain("evt-18-lajijun");
    expect(texts(s)).toContain("摔下了山崖");
    expect(allUnits(blade).some(u => u.generalId === "lajijun")).toBe(false);
    expect(blade.allowedGeneralIds).not.toContain("lajijun");
  });

  it("739: taking the north-slope cave sends the trapped 31st back to Black Cloud Peak", () => {
    const s = capture(createInitialGameState(blade), 8, 7);
    expect(s.triggeredEvents).toContain("evt-18-rescue");
    expect(unit(s, "u18-31st-trapped")).toMatchObject({ faction: "allies", anchor: { ...ax(10, 1), radius: 1 } });
    expect(texts(s)).toContain("还有人喘气");
    const dead = capture(without(createInitialGameState(blade), "u18-31st-trapped"), 8, 7);
    expect(texts(dead)).toContain("没等到你们");
    expect(texts(dead)).not.toContain("还有人喘气");
  });

  it("739: the ammo depot frees the prisoners and cuts Rock Axe supply", () => {
    const s = capture(createInitialGameState(blade), 5, 9);
    expect(s.triggeredEvents).toContain("evt-18-depot");
    expect(texts(s)).toContain("五百多名幸存者");
    expect(blade.objectives.find(o => o.id === "obj-18-depot")).toMatchObject({ optional: true, targetCoords: [ax(5, 9)] });
  });

  it("739: Oulong holds the foundry, survives the thermobaric volley on turn 8 and must be killed", () => {
    const start = createInitialGameState(blade);
    expect(unit(start, "u18-oulong")).toMatchObject({ defId: "oulong_brute", generalId: "oulong", faction: "mutants", anchor: { ...ax(11, 9), radius: 1 } });
    const s = through(start, 8);
    expect(s.triggeredEvents).toContain("evt-18-oulong");
    expect(unit(s, "u18-oulong")!.hp).toBeGreaterThan(0);
    expect(unit(s, "u18-oulong")!.hp).toBeLessThan(unit(start, "u18-oulong")!.hp);
    expect(texts(s)).toContain("温压弹还在长肉");
    const gone = through(without(start, "u18-oulong"), 8);
    expect(texts(gone)).toContain("欧隆已经倒了");
    expect(blade.objectives.find(o => o.id === "obj-18-oulong")).toMatchObject({ type: "eliminate", targetUnitUids: ["u18-oulong"] });
    expect(blade.objectives.find(o => o.id === "obj-18-oulong")!.optional).toBeFalsy();
  });

  it("victory needs Black Cloud Peak still held, the north cave and the foundry taken, and Oulong dead", () => {
    const start = through(createInitialGameState(blade), 3);
    const own = (s: GameState, cells: [number, number][], owner: "alliance" | "mutants") =>
      ({ ...s, tiles: s.tiles.map(t => cells.some(([c, r]) => key(ax(c, r)) === key(t)) ? { ...t, owner } : t) });
    const won = own(without(start, "u18-oulong"), [[8, 7], [11, 9]], "alliance");
    const obj = blade.objectives.find(o => o.id === "obj-18-mountain")!;
    expect(objectiveProgress(obj, won.scenario, won.tiles, won.units, won.turn, won.triggeredEvents).done).toBe(true);
    const lostPeak = own(won, [[10, 1]], "mutants");
    expect(objectiveProgress(obj, lostPeak.scenario, lostPeak.tiles, lostPeak.units, lostPeak.turn, lostPeak.triggeredEvents).done).toBe(false);
    // 胜利对白：天亮插旗、交给企业第 100 山地师
    expect(blade.victoryDialogues!.map(l => l.text).join("")).toMatch(/第100山地师/);
  });
});
