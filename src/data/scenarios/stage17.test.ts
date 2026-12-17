import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS } from "../campaignCatalog";
import { NPC_PORTRAITS } from "../npcPortraits";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "../roster";
import { getReachableHexes } from "../../engine/pathfinding";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, objectiveProgress, type GameState } from "../../engine/gameState";
import { coordKey, hexNeighbors } from "../../engine/hexMath";
import { factionDisplayName } from "../../engine/sides";
import type { AxialCoord, ScenarioDef } from "../../engine/types";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { STAGE_DEPLOYMENT } from "./deployment";
import { CAMPAIGN_SCENARIOS } from "./index";
import { ax } from "./mapBuilder";
import { STAGE_17_GOLDGALLON_213 as port } from "./stage17GoldGallon213";

// 第 17 关只做金加仑港港区一张图（696~699），胜利对白只引出灰狼军；灰狼反扑（704~708）、停火和南海政变在下一关
const CHAPTER_END = 726;
const MILITIA = ["u17-laxi", "u17-militia-2", "u17-militia-3", "u17-militia-4"];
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

describe("stage 17: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules", () => {
    const s = port;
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
      // 本关没有舰船：所有部队都在岸上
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
    expect(dep).toEqual({ lockedGeneralIds: ["laobai", "fangchang"] });
    for (const id of dep.lockedGeneralIds) expect(s.units.some(u => u.faction === "alliance" && u.generalId === id), id).toBe(true);
    for (const p of s.enemyProduction ?? []) for (const id of p.unitIds) expect(units.some(u => u.faction === p.faction && u.defId === id)).toBe(true);
    for (const e of s.events!) for (const uid of [...(e.defectUnitUids ?? []), ...(e.surrenderUnitUids ?? []), ...(e.bombard?.targetUnitUids ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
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
    const units = allUnits(port);
    for (const line of allLines(port)) {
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

  it("forbids wrong-scene people, ships and later units (brief §11)", () => {
    const ids = [...allUnits(port).map(u => u.defId), ...port.unlockedUnitIds, ...port.unlockedEliteIds, ...(port.enemyProduction ?? []).flatMap(p => p.unitIds)];
    // 海豚号是无武装货运潜艇、肉肉号不在港内、海涯号 726 才出现；帝王蟹 705 才到；北线与 214 以后的兵种
    for (const id of ["dolphin_sub", "armed_freighter", "kraken_cruiser", "haiya_battleship", "thunder_fighter", "mosquito_bomber", "iron_heart_airship",
      "storm_shield_squad", "alpha_commando", "mutant_goblin", "plague_monk", "plague_champion", "spider_drone", "legion_clone", "death_corps_guard",
      "alliance_tank_1", "alliance_tank_2", "chimera_ifv", "beast_ifv", "huonu_spg", "dagger_fighter", "iron_crossbow", "desert_raiders",
      "enlightenment_turret", "celestial_mech", "orbital_shock"]) expect(ids, id).not.toContain(id);
    expect(allUnits(port).some(u => UNIT_DEFS[u.defId].category === "naval")).toBe(false);
    // 敌人只有西岚帝国（借 falcon 阵营槽），界面显示原著名字
    expect(port.hostileFactions).toEqual(["falcon"]);
    expect(factionDisplayName(port, "falcon")).toBe("西岚帝国港防军");
    expect(allUnits(port).some(u => !["alliance", "allies", "falcon"].includes(u.faction))).toBe(false);
    const onMap = new Set(allUnits(port).map(u => u.generalId).filter(Boolean));
    // 楚光在后方接战报，边缘不在婆罗；白熊、杀鸡、蚊子不在港区；尼哈克被捕不带兵；李明辉 722 才出场；查拉斯、巫驮、麦克伦不在港口
    for (const id of ["chuguang", "bianyuan", "sisi", "weiba", "shaji", "wenzi", "nihake", "liminghui", "charles", "wutuo", "mcclen"]) expect(onMap.has(id), id).toBe(false);
    for (const id of ["chuguang", "bianyuan", "sisi", "weiba", "shaji", "wenzi", "liminghui", "charles"]) expect(allLines(port).some(l => l.portraitId === id), id).toBe(false);
    // 拉西开局不在场：699 在奴隶船上获释后才领兵，是友军，不转成玩家部队
    expect(port.units.some(u => u.generalId === "laxi")).toBe(false);
    expect(allUnits(port).filter(u => u.generalId === "laxi")).toEqual([expect.objectContaining({ uid: "u17-laxi", faction: "allies" })]);
    expect(port.events!.some(e => e.defectToFaction)).toBe(false);
    // 不是整个帝国投降：只有总督府卫队与营地狱卒放下武器
    expect(port.events!.some(e => e.surrenderFactions?.length || e.endProductionFactions?.length)).toBe(false);
  });
});

describe("stage 17: 696~699 story synchronization", () => {
  it("the empire refills reserves from the North barracks only, and never builds ships", () => {
    expect(port.enemyProduction).toEqual([expect.objectContaining({ faction: "falcon", unitIds: ["xilan_conscript", "town_guard"] })]);
    const start = createInitialGameState(port);
    const cities = start.tiles.filter(t => t.terrain === "city");
    const barracks = cities.find(t => t.label === "北城区兵营")!;
    for (const c of cities) if (c !== barracks) expect(c.cityLevel!, c.label).toBeLessThan(barracks.cityLevel!);
    expect(start.tiles.find(t => t.label === "钟楼与警卫局")!.owner).toBe("alliance");
    // 拉西本关通关后入伍
    expect(FREE_RECRUITS_AFTER_STAGE["all-17-goldgallon-213"]).toEqual(["laxi"]);
  });

  it("the harbour district connects the docks, the palace, the camp and the North barracks over land; the east and south are sea", () => {
    const start = createInitialGameState(port);
    const tiles = new Map(start.tiles.map(t => [key(t), t]));
    const walker = { ...unit(start, "u17-liulao")!, ...ax(9, 8) };
    const reach = new Set<string>([key(walker)]);
    let frontier = [ax(9, 8)];
    while (frontier.length) {
      const next: AxialCoord[] = [];
      for (const c of frontier) for (const [k, n] of getReachableHexes({ ...walker, ...c }, tiles, [], "alliance")) if (!reach.has(k)) { reach.add(k); next.push(n.coord); }
      frontier = next;
    }
    for (const [c, r] of [[7, 7], [9, 7], [4, 4], [9, 3], [6, 5], [5, 0]]) expect(reach.has(key(ax(c, r))), `${c},${r}`).toBe(true);
    for (const [c, r] of [[13, 0], [12, 5], [14, 7], [5, 8], [0, 9], [15, 10]]) expect(tiles.get(key(ax(c, r)))!.terrain).toBe("river");
    // 港口挨着海，营地大门前有工事
    expect(hexNeighbors(ax(7, 7)).some(n => tiles.get(key(n))?.terrain === "river")).toBe(true);
    expect(tiles.get(key(ax(9, 4)))!.structure).toEqual({ kind: "bunker", faction: "falcon" });
  });

  it("696~697: on turn 2 the city guns shell the bell tower and the Dolphin docks with the second wave", () => {
    const start = createInitialGameState(port);
    const s = through(start, 2);
    expect(s.triggeredEvents).toEqual(expect.arrayContaining(["evt-17-dawn", "evt-17-landing"]));
    for (const uid of ["u17-landing-1", "u17-landing-2", "u17-landing-3"]) {
      const u = unit(s, uid)!;
      expect(u).toMatchObject({ defId: "exo_infantry", faction: "alliance" });
      expect(u.r).toBe(8);
    }
    expect(texts(s)).toContain("海豚号上浮");
    // 城防炮只打燃烧
    for (const u of s.units.filter(u => u.faction === "falcon")) {
      const before = unit(start, u.uid);
      if (before) expect(u.hp, u.uid).toBeGreaterThanOrEqual(before.hp);
    }
    expect(unit(s, "u17-laobai")!.hp).toBeLessThan(unit(start, "u17-laobai")!.hp);
    expect(texts(through(without(start, "u17-abinan"), 2))).not.toContain("给我轰钟楼");
  });

  it("699: the slaves are freed from the ship only after the landing; Laxi leads four militia squads at the camp", () => {
    const early = capture(createInitialGameState(port), 9, 7);
    expect(early.triggeredEvents).not.toContain("evt-17-laxi");
    // 登陆一到，已拿下的泊位接着放人
    const landed = through(early, 2);
    expect(landed.triggeredEvents).toContain("evt-17-laxi");
    const s = capture(through(createInitialGameState(port), 2), 9, 7);
    expect(s.triggeredEvents).toContain("evt-17-laxi");
    for (const uid of MILITIA) expect(unit(s, uid)).toMatchObject({ defId: "scavenger_militia", faction: "allies", aiOrder: { kind: "attack", target: ax(9, 3) } });
    expect(unit(s, "u17-laxi")!.generalId).toBe("laxi");
    expect(texts(s)).toContain("我叫拉西");
    expect(texts(s)).toContain("塔楼准备");
    const noWarden = capture(through(without(createInitialGameState(port), "u17-warden"), 2), 9, 7);
    expect(texts(noWarden)).not.toContain("塔楼准备");
  });

  it("697: the governor surrenders in his palace; only the palace guard lays down arms; Abinan falls back if alive", () => {
    const start = createInitialGameState(port);
    const s = capture(start, 4, 4);
    expect(s.triggeredEvents).toContain("evt-17-palace");
    for (const uid of ["u17-palace-2", "u17-palace-gun"]) {
      expect(unit(s, uid), uid).toBeUndefined();
      expect(s.surrenderedUids).toContain(uid);
    }
    expect(s.fallenRespawnPool).toEqual(start.fallenRespawnPool);
    expect(unit(s, "u17-abinan")).toBeDefined();
    expect(texts(s)).toContain("我投降");
    expect(texts(s)).toContain("退进贫民窟");
    expect(texts(capture(without(start, "u17-abinan"), 4, 4))).not.toContain("退进贫民窟");
  });

  it("699: captured city guns go to the militia once Laxi is free, whichever comes first", () => {
    const freed = capture(through(createInitialGameState(port), 2), 9, 7);
    const after = capture(freed, 4, 4);
    expect(after.triggeredEvents).toContain("evt-17-guns");
    expect(unit(after, "u17-militia-gun")).toMatchObject({ defId: "howitzer_100mm", faction: "allies" });
    const palaceFirst = capture(through(createInitialGameState(port), 2), 4, 4);
    expect(palaceFirst.triggeredEvents).not.toContain("evt-17-guns");
    const then = capture(palaceFirst, 9, 7);
    expect(then.triggeredEvents).toEqual(expect.arrayContaining(["evt-17-laxi", "evt-17-guns"]));
  });

  it("699: the camp gate falls, the warden is dead, the jailers throw down their guns", () => {
    // 拉西还没获释时先打进营地：营地事件等着，拉西那边一触发就接着播，不让还没登场的拉西先说话
    const early = capture(createInitialGameState(port), 9, 3);
    expect(early.triggeredEvents).not.toContain("evt-17-camp");
    expect(texts(early)).not.toContain("你们自由了");
    const s = capture(through(early, 2), 9, 7);
    expect(s.triggeredEvents).toEqual(expect.arrayContaining(["evt-17-laxi", "evt-17-camp"]));
    expect(unit(s, "u17-warden")).toBeUndefined();
    expect(s.surrenderedUids).not.toContain("u17-warden");
    for (const uid of ["u17-camp-w", "u17-camp-e", "u17-camp-gate"]) expect(s.surrenderedUids, uid).toContain(uid);
    expect(texts(s)).toContain("你们自由了");
  });

  it("victory needs the landing, the uprising and the camp; the militia taking the camp counts; the barracks is optional", () => {
    const main = port.objectives.find(o => o.id === "obj-17-port")!;
    expect(main).toMatchObject({ type: "capture", targetCoords: [ax(7, 7), ax(4, 4), ax(9, 3)] });
    expect(port.objectives.find(o => o.id === "obj-17-barracks")).toMatchObject({ optional: true, targetCoords: [ax(5, 0)] });
    const start = through(createInitialGameState(port), 2);
    const held = { ...start, tiles: start.tiles.map(t => [key(ax(7, 7)), key(ax(4, 4)), key(ax(9, 3))].includes(key(t)) ? { ...t, owner: "alliance" as const } : t) };
    expect(objectiveProgress(main, held.scenario, held.tiles, held.units, held.turn, held.triggeredEvents).done).toBe(false);
    const militia = { ...held, tiles: held.tiles.map(t => key(t) === key(ax(9, 3)) ? { ...t, owner: "allies" as const } : t) };
    expect(objectiveProgress(main, militia.scenario, militia.tiles, militia.units, militia.turn, [...militia.triggeredEvents, "evt-17-laxi", "evt-17-camp"]).done).toBe(true);
    const victory = port.victoryDialogues!.map(l => l.text).join("");
    expect(victory).toMatch(/五万人/);
    expect(victory).toMatch(/灰狼/);
    expect(victory).not.toMatch(/停火|查拉斯|十峰山/);
  });
});
