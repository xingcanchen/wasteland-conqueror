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
import { STAGE_19_BLOODPEAK_213 as peak } from "./stage19BloodPeak213";

// 第 19 关只做血山一张图（743~749），胜利对白交代到血山落幕；卫府那一夜（749~751）单独成关
const CHAPTER_END = 753;
const ALPHA = ["u19-aliu", "u19-alpha-2", "u19-alpha-3"];
const CHAMPIONS = ["u19-vessel", "u19-champion-2", "u19-champion-3"];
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

describe("stage 19: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules", () => {
    const s = peak;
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
    expect(dep).toEqual({ lockedGeneralIds: ["bianyuan"] });
    for (const id of dep.lockedGeneralIds) expect(s.units.some(u => u.faction === "alliance" && u.generalId === id), id).toBe(true);
    for (const p of s.enemyProduction ?? []) for (const id of p.unitIds) expect(units.some(u => u.faction === p.faction && u.defId === id)).toBe(true);
    for (const e of s.events!) for (const uid of [...(e.defectUnitUids ?? []), ...(e.bombard?.targetUnitUids ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
    // 难度加兵：敌对阵营、本关已有的非精英兵种，不放在开局属于玩家的格子上
    const startOwner = new Map(s.tiles.map(t => [key(t), t.owner]));
    for (const u of Object.values(s.difficultyUnits ?? {}).flat()) {
      expect(s.hostileFactions, u.uid).toContain(u.faction);
      expect(UNIT_DEFS[u.defId].isElite, u.uid).toBeFalsy();
      expect(s.units.some(x => x.faction === u.faction && x.defId === u.defId), u.uid).toBe(true);
      expect(startOwner.get(key(u)), u.uid).not.toBe("alliance");
    }
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    const units = allUnits(peak);
    for (const line of allLines(peak)) {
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
    // 落羽是地精航空兵，不是卢扬
    expect(allLines(peak).filter(l => l.speaker === "落羽").every(l => l.portraitId === "luoyu")).toBe(true);
  });

  it("forbids wrong-scene people, Weifu-only forces and surrender (brief §11)", () => {
    const ids = [...allUnits(peak).map(u => u.defId), ...peak.unlockedUnitIds, ...peak.unlockedEliteIds, ...(peak.enemyProduction ?? []).flatMap(p => p.unitIds)];
    // 雷霆、钢铁之心、蝠翼人在卫府上空；坦克与奇美拉不进坑道；风暴回了卫府；学院不用黑天鹅冒充；214 以后的兵种
    for (const id of ["thunder_fighter", "mosquito_bomber", "iron_heart_airship", "batwing", "alliance_tank_1", "alliance_tank_2", "chimera_ifv",
      "storm_shield_squad", "aa_quad_truck", "heavy_artillery_400", "g9_blackswan", "power_armor", "spider_drone", "beast_ifv", "huonu_spg",
      "dagger_fighter", "iron_crossbow", "desert_raiders", "orbital_shock", "celestial_mech", "legion_clone", "xilan_conscript"]) expect(ids, id).not.toContain(id);
    expect(allUnits(peak).some(u => ["celestials", "enterprise", "legion", "institute"].includes(u.faction))).toBe(false);
    const onMap = new Set(allUnits(peak).map(u => u.generalId).filter(Boolean));
    // 方长、老白、杀鸡在南线；战地佬不在这场；垃圾君不是小羽；泉水、鼹鼠、楚光在卫府
    for (const id of ["fangchang", "laobai", "shaji", "zhandilao", "lajijun", "quanshui", "moles", "chuguang", "kubo", "luyang", "jiaen"]) expect(onMap.has(id), id).toBe(false);
    for (const id of ["fangchang", "laobai", "shaji", "zhandilao", "lajijun", "luyang", "jiaen"]) expect(allLines(peak).some(l => l.portraitId === id), id).toBe(false);
    expect(peak.events!.some(e => e.surrenderFactions?.length || e.surrenderUnitUids?.length)).toBe(false);
    // 兽王是火炬先行者，只附在一具瘟疫冠军上；索多是血蹄的先知
    expect(allUnits(peak).filter(u => u.generalId === "shouwang")).toEqual([expect.objectContaining({ uid: "u19-vessel", defId: "plague_champion", faction: "torch" })]);
    expect(allUnits(peak).filter(u => u.generalId === "suoduo")).toEqual([expect.objectContaining({ defId: "plague_monk", faction: "mutants" })]);
    // 阿尔法不会转成玩家部队；小羽的新子实体是新刷的部队，不是阿六复活
    expect(peak.events!.some(e => e.defectToFaction === "alliance")).toBe(false);
    const fruits = peak.events!.flatMap(e => e.spawnUnits ?? []).filter(u => u.defId === "crawler_swarm");
    expect(fruits.length).toBeGreaterThan(0);
    for (const f of fruits) { expect(f.faction).toBe("alliance"); expect(ALPHA).not.toContain(f.uid); expect(f.generalId).toBeUndefined(); }
  });
});

describe("stage 19: 743~753 story synchronization", () => {
  it("Blood Hoof refills plague monks and goblins until the nest is assimilated; champions never refill", () => {
    expect(peak.hostileFactions).toEqual(["mutants", "torch"]);
    expect(peak.enemyProduction).toEqual([expect.objectContaining({ faction: "mutants", unitIds: ["plague_monk", "mutant_goblin"] })]);
    expect(peak.events!.find(e => e.id === "evt-19-nest")!.endProductionFactions).toEqual(["mutants"]);
    expect(allUnits(peak).filter(u => u.defId === "plague_champion").map(u => u.uid)).toEqual(CHAMPIONS);
    expect(FREE_RECRUITS_AFTER_STAGE["all-19-bloodpeak-213"]).toBeUndefined();
    // 补兵在索多熬原汤的宫殿：宫殿等级高于祭坛
    const start = createInitialGameState(peak);
    const level = (label: string) => start.tiles.find(t => t.label === label)!.cityLevel;
    expect(level("索多的宫殿")).toBeGreaterThan(level("血山祭坛")!);
  });

  it("mountains wall the Blood Peak tunnels: from the camp the caves, the palace, the altar and the pit are reachable", () => {
    const start = createInitialGameState(peak);
    const tiles = new Map(start.tiles.map(t => [key(t), t]));
    const walker = { ...unit(start, "u19-death-3")!, ...ax(8, 1) };
    const reach = new Set<string>([key(walker)]);
    let frontier = [ax(8, 1)];
    while (frontier.length) {
      const next: AxialCoord[] = [];
      for (const c of frontier) for (const [k, n] of getReachableHexes({ ...walker, ...c }, tiles, [], "alliance")) if (!reach.has(k)) { reach.add(k); next.push(n.coord); }
      frontier = next;
    }
    for (const [c, r] of [[7, 2], [10, 2], [7, 4], [4, 5], [12, 6], [8, 8], [8, 9]]) expect(reach.has(key(ax(c, r))), `${c},${r}`).toBe(true);
    // 两个洞口之间、深坑两侧与最南是山体
    for (const [c, r] of [[8, 2], [9, 2], [5, 9], [11, 9], [0, 10], [15, 10]]) expect(tiles.get(key(ax(c, r)))!.terrain).toBe("mountain");
    expect(tiles.get(key(ax(8, 8)))).toMatchObject({ label: "血山祭坛", owner: "mutants", isKeyObjective: true });
    expect(tiles.get(key(ax(8, 9)))).toMatchObject({ label: "母巢深坑", terrain: "shelter", isKeyObjective: true });
  });

  it("748: three Alpha squads hold the fork; Aliu (Alpha 1006) introduces herself on turn 2", () => {
    const start = createInitialGameState(peak);
    for (const uid of ALPHA) {
      expect(unit(start, uid)).toMatchObject({ defId: "alpha_commando", faction: "allies", anchor: { radius: 1 } });
      expect(unit(start, uid)!.hp).toBeLessThan(UNIT_DEFS.alpha_commando.maxHp);
    }
    expect(unit(start, "u19-aliu")!.generalId).toBe("aliu");
    expect(GENERAL_DEFS.aliu.debutChapter).toBe(748);
    const s = through(start, 2);
    expect(texts(s)).toContain("阿尔法1006");
    const dead = through(without(start, "u19-aliu"), 2);
    expect(texts(dead)).toContain("没等到我们赶到");
    expect(texts(dead)).not.toContain("阿尔法1006");
  });

  it("747~748: the Death echelon arrives on turn 3 with the second wave of guards", () => {
    const s = through(createInitialGameState(peak), 3);
    expect(s.triggeredEvents).toContain("evt-19-echelon");
    expect(["u19-death-5", "u19-death-6", "u19-death-7"].map(uid => unit(s, uid)?.faction)).toEqual(["alliance", "alliance", "alliance"]);
  });

  it("748: the inhibitor wounds the champions without killing them, and the Alpha turn towards the altar", () => {
    const s3 = through(createInitialGameState(peak), 3);
    const s4 = through(s3, 4);
    expect(s4.triggeredEvents).toContain("evt-19-inhibitor");
    for (const uid of CHAMPIONS) {
      const before = unit(s3, uid), after = unit(s4, uid);
      if (!before) continue;
      expect(after, uid).toBeDefined();
      expect(after!.hp).toBeLessThan(before.hp);
    }
    for (const u of s4.units.filter(u => u.faction !== "torch")) {
      const before = unit(s3, u.uid);
      if (before) expect(u.hp, u.uid).toBeGreaterThanOrEqual(before.hp - 0); // 抑制剂只打冠军
    }
    for (const uid of ALPHA) {
      const a = unit(s4, uid);
      if (a) expect(a).toMatchObject({ faction: "allies", aiOrder: { kind: "attack", target: ax(8, 8) } });
    }
  });

  it("749: Weifu is only a radio call — the four Thunders fly over the base, not into Blood Peak", () => {
    const s = through(createInitialGameState(peak), 6);
    expect(s.triggeredEvents).toContain("evt-19-weifu");
    expect(texts(s)).toContain("雷霆");
    expect(peak.events!.find(e => e.id === "evt-19-weifu")).not.toHaveProperty("bombard");
    expect(s.units.some(u => UNIT_DEFS[u.defId].category === "air" && u.faction !== "torch")).toBe(false);
  });

  it("749: the Beast King calls for the altar from inside his vessel; once the vessel is broken the line changes", () => {
    const start = createInitialGameState(peak);
    expect(unit(start, "u19-vessel")).toMatchObject({ generalId: "shouwang", anchor: { ...ax(4, 5), radius: 2 } });
    const s = through(start, 8);
    expect(texts(s)).toContain("瘟疫之主，回答我");
    const gone = through(without(start, "u19-vessel"), 8);
    expect(texts(gone)).toContain("已经碎了");
    expect(texts(gone)).not.toContain("回答我");
  });

  it("748: at the altar the twenty fruiting bodies are not enough; Aliu and the Alpha remnant go into the pit and die", () => {
    const s = capture(createInitialGameState(peak), 8, 8);
    expect(s.triggeredEvents).toContain("evt-19-altar");
    for (const uid of ALPHA) expect(unit(s, uid), uid).toBeUndefined();
    expect(s.fallenRespawnPool.some(f => ALPHA.includes(f.uid))).toBe(false);
    expect(texts(s)).toContain("二十只远远不够");
    expect(texts(s)).toContain("一百一十二名阿尔法");
    expect(texts(s)).toContain("谢谢你们");
    const lost = capture(without(createInitialGameState(peak), "u19-fuzhai-fruit", "u19-aliu"), 8, 8);
    expect(texts(lost)).toContain("折了大半");
    expect(texts(lost)).not.toContain("谢谢你们");
  });

  it("749: Xiaoyu assimilates the nest only after the altar sacrifice; new fruiting bodies crawl out and Blood Hoof stops refilling", () => {
    // 先占深坑：阿尔法还没投身，不触发同化
    const pitFirst = capture(createInitialGameState(peak), 8, 9);
    expect(pitFirst.triggeredEvents).not.toContain("evt-19-nest");
    // 再拿下祭坛：投身与同化接连发生
    const both = capture(pitFirst, 8, 8);
    expect(both.triggeredEvents).toEqual(expect.arrayContaining(["evt-19-altar", "evt-19-nest"]));
    for (const uid of ["u19-xiaoyu-1", "u19-xiaoyu-2", "u19-xiaoyu-3"]) expect(unit(both, uid)).toMatchObject({ defId: "crawler_swarm", faction: "alliance" });
    expect(texts(both)).toContain("咿唔");
    expect(texts(both)).toContain("别丢下您的孩子们");
    expect(unit(both, "u19-suoduo")!.hp).toBeLessThan(unit(pitFirst, "u19-suoduo")!.hp);
    const noSuoduo = capture(capture(without(createInitialGameState(peak), "u19-suoduo"), 8, 9), 8, 8);
    expect(texts(noSuoduo)).not.toContain("别丢下您的孩子们");
  });

  it("victory needs the nest assimilated and the vessel destroyed; the palace is optional; the vessel's death is not the Beast King's end", () => {
    const start = through(createInitialGameState(peak), 3);
    const nest = peak.objectives.find(o => o.id === "obj-19-nest")!;
    const vessel = peak.objectives.find(o => o.id === "obj-19-vessel")!;
    expect(vessel).toMatchObject({ type: "eliminate", targetUnitUids: ["u19-vessel"] });
    expect(vessel.optional).toBeFalsy();
    expect(peak.objectives.find(o => o.id === "obj-19-palace")).toMatchObject({ optional: true, targetCoords: [ax(12, 6)] });
    // 只占下祭坛与深坑而没有同化事件，不算完成
    const held = { ...start, tiles: start.tiles.map(t => [key(ax(8, 8)), key(ax(8, 9))].includes(key(t)) ? { ...t, owner: "alliance" as const } : t) };
    expect(objectiveProgress(nest, held.scenario, held.tiles, held.units, held.turn, held.triggeredEvents).done).toBe(false);
    expect(objectiveProgress(nest, held.scenario, held.tiles, held.units, held.turn, [...held.triggeredEvents, "evt-19-altar", "evt-19-nest"]).done).toBe(true);
    const victory = peak.victoryDialogues!.map(l => l.text).join("");
    expect(victory).toMatch(/没把命留在这儿/);
    // 卫府那一夜（兽王夺库博身体、楚光锤杀、南撤莱山）是下一关“卫府之夜”，这里只交代到血山落幕
    expect(victory).toMatch(/卫府/);
    expect(victory).not.toMatch(/楚光|莱山/);
  });
});
