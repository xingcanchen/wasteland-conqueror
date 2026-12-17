import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS } from "../campaignCatalog";
import { NPC_PORTRAITS } from "../npcPortraits";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "../roster";
import { getReachableHexes } from "../../engine/pathfinding";
import { applyDifficulty } from "../../engine/difficulty";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { coordKey } from "../../engine/hexMath";
import { factionDisplayName } from "../../engine/sides";
import type { AxialCoord, ScenarioDef } from "../../engine/types";
import { STAGE_DEPLOYMENT } from "./deployment";
import { CAMPAIGN_SCENARIOS } from "./index";
import { ax } from "./mapBuilder";
import { STAGE_20_GREEN_UIDS as GREEN, STAGE_20_SHAZHOU_213 as isle } from "./stage20Shazhou213";

// 第 20 关只做沙洲岛一张图（761~763），胜利对白交代到拉西去婆罗；北岛决战（774~776）单独成关
const CHAPTER_END = 783;
const REEF = "u20-reef";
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
const SHORE = [[6, 8], [7, 8], [8, 8], [9, 8], [8, 7], [9, 7]].map(([c, r]) => ax(c, r));

describe("stage 20: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules", () => {
    const s = isle;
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
    // 开局部队各占一格；三批登陆艇都冲向同一片南滩，落点被占时就近上岸
    expect(new Set(s.units.map(key)).size).toBe(s.units.length);
    for (const id of [...units.map(u => u.defId), ...s.unlockedUnitIds, ...s.unlockedEliteIds]) {
      expect(UNIT_DEFS[id], id).toBeDefined();
      expect(Number(UNIT_DEFS[id].minEra), id).toBeLessThanOrEqual(Number(s.era));
    }
    for (const u of units) {
      expect(u.maxHp, u.uid).toBe(UNIT_DEFS[u.defId].maxHp);
      expect(u.hp).toBe(u.maxHp);
      const t = tiles.get(key(u))!;
      expect(t, u.uid).toBeDefined();
      // 只有礁石号在海上，其余都在岸上
      if (UNIT_DEFS[u.defId].category === "naval") expect(t.terrain, u.uid).toBe("river");
      else expect(["mountain", "river"], u.uid).not.toContain(t.terrain);
      if (u.generalId) {
        expect(GENERAL_DEFS[u.generalId].debutChapter, u.generalId).toBeLessThanOrEqual(CHAPTER_END);
        if (u.faction === "alliance") expect(s.allowedGeneralIds).toContain(u.generalId);
      }
      if (u.faction === "allies") expect(!!u.anchor || !!u.aiOrder, u.uid).toBe(true);
    }
    for (const id of s.allowedGeneralIds ?? []) expect(GENERAL_DEFS[id].debutChapter, id).toBeLessThanOrEqual(CHAPTER_END);
    for (const id of new Set([...UNIQUE_UNIT_IDS, ...Object.values(UNIT_DEFS).filter(d => d.canonScope?.includes("唯一")).map(d => d.id)])) {
      expect(units.filter(u => u.defId === id).length, id).toBeLessThanOrEqual(1);
      expect([...s.unlockedUnitIds, ...s.unlockedEliteIds]).not.toContain(id);
    }
    for (const o of s.objectives) for (const c of o.targetCoords ?? []) {
      expect(tiles.has(key(c))).toBe(true);
      if (!o.optional) expect(tiles.get(key(c))?.isKeyObjective, o.id).toBe(true);
    }
    const dep = STAGE_DEPLOYMENT[s.id];
    expect(dep).toEqual({ lockedGeneralIds: ["laobai", "fangchang"] });
    for (const id of dep.lockedGeneralIds) expect(s.units.some(u => u.faction === "alliance" && u.generalId === id), id).toBe(true);
    for (const e of s.events!) for (const uid of [...(e.defectUnitUids ?? []), ...(e.surrenderUnitUids ?? []), ...(e.bombard?.targetUnitUids ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
    // 难度加的都是同一支登陆队的绿皮
    for (const e of s.events!) for (const u of Object.values(e.difficultySpawns ?? {}).flat()) expect(u).toMatchObject({ defId: "mutant_gunner", faction: "mutants" });
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    const units = allUnits(isle);
    for (const line of allLines(isle)) {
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
    const ids = [...allUnits(isle).map(u => u.defId), ...isle.unlockedUnitIds, ...isle.unlockedEliteIds];
    // 拉肯、海涯是北岛决战的敌舰，海豚号无武装，肉肉号在西帆港；北岛战果（奇美拉）与 214/215 以后的兵种都不上岛
    for (const id of ["kraken_cruiser", "haiya_battleship", "dolphin_sub", "armed_freighter", "orca_gunship", "thunder_fighter", "chimera_ifv",
      "mutant_cyborg", "plague_champion", "plague_monk", "spider_drone", "legion_clone", "beast_ifv", "huonu_spg", "dagger_fighter",
      "iron_crossbow", "desert_raiders", "enlightenment_turret", "celestial_mech", "orbital_shock"]) expect(ids, id).not.toContain(id);
    // 唯一一艘舰是礁石号，开局属北联邦、按兵不动，玩家也造不了船
    const ships = allUnits(isle).filter(u => UNIT_DEFS[u.defId].category === "naval");
    expect(ships).toEqual([expect.objectContaining({ uid: REEF, defId: "federal_destroyer", faction: "raiders", dormant: true, anchor: { ...ax(12, 8), radius: 0 } })]);
    expect(isle.unlockedUnitIds.some(id => UNIT_DEFS[id].category === "naval")).toBe(false);
    expect(isle.enemyProduction ?? []).toEqual([]);
    // 敌人：教会绿皮（mutants 槽）与查拉斯北联邦（raiders 槽），界面显示原著名字
    expect(isle.hostileFactions).toEqual(["mutants", "raiders"]);
    expect(factionDisplayName(isle, "mutants")).toBe("火炬教会绿皮登陆队");
    expect(factionDisplayName(isle, "raiders")).toBe("查拉斯北联邦");
    expect(allUnits(isle).filter(u => u.faction === "mutants").every(u => u.defId === "mutant_gunner")).toBe(true);
    expect(allUnits(isle).some(u => !["alliance", "allies", "mutants", "raiders"].includes(u.faction))).toBe(false);
    const onMap = new Set(allUnits(isle).map(u => u.generalId).filter(Boolean));
    // 楚光在后方、李明辉在安乐岛、查拉斯在北岛；白熊商队在西帆港；蚊子不在沙洲空域；拉西已在金加仑港民防办
    for (const id of ["chuguang", "liminghui", "charles", "sisi", "weiba", "wenzi", "laxi", "luoyu"]) expect(onMap.has(id), id).toBe(false);
    for (const id of ["chuguang", "charles", "sisi", "weiba", "wenzi", "laxi"]) expect(allLines(isle).some(l => l.portraitId === id), id).toBe(false);
    // 只有礁石号投降转属；绿皮不降，整个北联邦也不降
    expect(isle.events!.filter(e => e.defectToFaction)).toEqual([expect.objectContaining({ id: "evt-20-reef", defectToFaction: "allies", defectUnitUids: [REEF] })]);
    expect(isle.events!.some(e => e.surrenderFactions?.length || e.surrenderUnitUids?.length || e.endProductionFactions?.length)).toBe(false);
  });
});

describe("stage 20: 761~763 story synchronization", () => {
  it("761: the island rose without bloodshed; both companies are ashore and the island guards are allies", () => {
    const start = createInitialGameState(isle);
    for (const t of start.tiles.filter(t => t.terrain === "city")) expect(t.owner, t.label).toBe("alliance");
    expect(unit(start, "u20-laobai")).toMatchObject({ defId: "power_armor", generalId: "laobai", ...ax(7, 7) });
    expect(unit(start, "u20-fangchang")).toMatchObject({ generalId: "fangchang", ...ax(7, 2) });
    const guards = start.units.filter(u => u.faction === "allies" && u.defId === "town_guard");
    expect(guards).toHaveLength(4);
    expect(guards.filter(u => u.r <= 3)).toHaveLength(2);
    // 开局岛上没有敌人：绿皮全部从南滩上岸
    expect(start.units.filter(u => isle.hostileFactions.includes(u.faction)).map(u => u.uid)).toEqual([REEF]);
    // 杀鸡不在开局：随帝王蟹登舰后才上岸
    expect(start.units.some(u => u.generalId === "shaji")).toBe(false);
  });

  it("the island connects the north beach, the refuge, the residential quarter and the cannery over land; it is ringed by sea", () => {
    const start = createInitialGameState(isle);
    const tiles = new Map(start.tiles.map(t => [key(t), t]));
    const walker = { ...unit(start, "u20-south-2")!, ...ax(7, 8) };
    const reach = new Set<string>([key(walker)]);
    let frontier = [ax(7, 8)];
    while (frontier.length) {
      const next: AxialCoord[] = [];
      for (const c of frontier) for (const [k, n] of getReachableHexes({ ...walker, ...c }, tiles, [], "alliance")) if (!reach.has(k)) { reach.add(k); next.push(n.coord); }
      frontier = next;
    }
    for (const [c, r] of [[7, 2], [8, 2], [9, 3], [7, 4], [7, 6], [6, 7], [10, 7]]) expect(reach.has(key(ax(c, r))), `${c},${r}`).toBe(true);
    for (let col = 0; col < 16; col++) for (const row of [0, 1, 9, 10]) expect(tiles.get(key(ax(col, row)))!.terrain).toBe("river");
    for (let row = 0; row < 11; row++) for (const col of [0, 1, 2, 13, 14, 15]) expect(tiles.get(key(ax(col, row)))!.terrain).toBe("river");
    // 北滩有沙袋阵地；战前没有港口能修船造船
    expect(tiles.get(key(ax(7, 2)))!.structure).toEqual({ kind: "trench", faction: "alliance" });
    expect(isle.unlockedUnitIds).toEqual(["exo_infantry", "mortar_squad"]);
  });

  it("762: the Reef shells only the beach and the coast street, never the residential quarter; then the first boats land", () => {
    const start = createInitialGameState(isle);
    // 有人站在滩头和居民区
    const posed = { ...start, units: start.units.map(u => u.uid === "u20-south-4" ? { ...u, ...ax(8, 7) } : u) };
    const s = through(posed, 2);
    expect(s.triggeredEvents).toEqual(expect.arrayContaining(["evt-20-reef-fire", "evt-20-wave-1"]));
    expect(unit(s, "u20-south-4")!.hp).toBe(unit(start, "u20-south-4")!.hp - 30);
    expect(unit(s, "u20-guard-s1")!.hp).toBe(unit(start, "u20-guard-s1")!.hp);
    expect(unit(s, "u20-laobai")!.hp).toBe(unit(start, "u20-laobai")!.hp);
    expect(texts(s)).toContain("没打居民区");
    const landed = s.units.filter(u => u.faction === "mutants");
    expect(landed).toHaveLength(4);
    for (const u of landed) expect(u.r, u.uid).toBe(8);
    // 礁石号此时按兵不动、不能被攻击
    expect(unit(s, REEF)).toMatchObject({ faction: "raiders", dormant: true });
    for (const c of SHORE) expect(isle.events!.find(e => e.id === "evt-20-reef-fire")!.bombard!.coords).toContainEqual(c);
    expect(isle.events!.find(e => e.id === "evt-20-reef-fire")!.bombard!.coords).not.toContainEqual(ax(7, 6));
  });

  it("762: the two Thunders fail against the point defence; the EMP blinds the Reef on turn 4; all three boat groups land", () => {
    const s3 = through(createInitialGameState(isle), 3);
    expect(texts(s3)).toContain("近防炮拦住");
    expect(texts(s3)).toContain("二十七个信号");
    const s4 = through(s3, 4);
    expect(s4.triggeredEvents).toEqual(expect.arrayContaining(["evt-20-emp", "evt-20-wave-3"]));
    expect(texts(s4)).toContain("电磁脉冲");
    expect(isle.events!.find(e => e.id === "evt-20-emp")!.bombard!.coords).not.toContainEqual(ax(7, 6));
    // 名单含老玩家 3 艇、硬核 2 艇；萌新局只出现基础 12 艇
    expect(GREEN).toHaveLength(17);
    expect(GREEN.filter(uid => unit(s4, uid))).toHaveLength(12);
    expect(unit(s4, REEF)).toMatchObject({ faction: "raiders", dormant: true });
  });

  it("763: the crabs board the Reef, Zhang Ruowen surrenders, the ship turns ally at sea and the crabs come ashore", () => {
    const s = through(createInitialGameState(isle), 5);
    expect(s.triggeredEvents).toContain("evt-20-reef");
    const reef = unit(s, REEF)!;
    expect(reef).toMatchObject({ faction: "allies", anchor: { ...ax(12, 8), radius: 0 } });
    expect(reef.dormant).toBeFalsy();
    expect(texts(s)).toContain("章若文举手投降");
    expect(unit(s, "u20-shaji")).toMatchObject({ defId: "king_crab", faction: "alliance", generalId: "shaji" });
    expect(unit(s, "u20-crab-2")).toMatchObject({ defId: "king_crab", faction: "alliance" });
    // 投降后不再有礁石号的炮击
    const reefTurn = isle.events!.find(e => e.id === "evt-20-reef")!.turn!;
    expect(isle.events!.filter(e => e.bombard).every(e => e.trigger === "turn" && e.turn! < reefTurn)).toBe(true);
  });

  it("victory needs every landing greenskin dead and both shelters held, and only after the Reef is taken", () => {
    const landing = isle.objectives.find(o => o.id === "obj-20-landing")!;
    const hold = isle.objectives.find(o => o.id === "obj-20-hold")!;
    expect(landing).toMatchObject({ type: "eliminate", targetUnitUids: GREEN, afterEventIds: ["evt-20-reef"] });
    expect(hold).toMatchObject({ type: "capture", targetCoords: [ax(7, 6), ax(7, 4)], afterEventIds: ["evt-20-reef"] });
    expect(isle.objectives.find(o => o.id === "obj-20-coast")).toMatchObject({ optional: true, targetCoords: [ax(6, 7), ax(10, 7)] });
    const s4 = through(createInitialGameState(isle), 4);
    const cleared = { ...s4, units: s4.units.filter(u => u.faction !== "mutants") };
    const done = (s: GameState, o = landing) => objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents).done;
    expect(done(cleared)).toBe(false);
    expect(done({ ...cleared, triggeredEvents: [...cleared.triggeredEvents, "evt-20-reef"] })).toBe(true);
    // 居民区被绿皮占了就不算守住
    const lost = { ...cleared, triggeredEvents: [...cleared.triggeredEvents, "evt-20-reef"],
      tiles: cleared.tiles.map(t => key(t) === key(ax(7, 6)) ? { ...t, owner: "mutants" as const } : t) };
    expect(done(lost, hold)).toBe(false);
    const victory = isle.victoryDialogues!.map(l => l.text).join("");
    // 北岛那一仗（拉肯号沉没、机场、总统府、查拉斯之死）是下一关“登陆北岛”，这里只交代到查拉斯只剩北岛
    expect(victory).toMatch(/北岛/);
    expect(victory).not.toMatch(/查拉斯的遗体|海涯号/);
    expect(victory).toMatch(/婆罗/);
    expect(victory).toMatch(/十个人/);
  });

  it("on veteran and hardcore the extra boats belong to the landing party: killing only the twelve base boats does not win", () => {
    const landing = isle.objectives.find(o => o.id === "obj-20-landing")!;
    for (const [diff, extra] of [["veteran", 3], ["hardcore", 2]] as const) {
      const s4 = through(createInitialGameState(applyDifficulty(isle, diff)), 4);
      const greens = s4.units.filter(u => u.faction === "mutants");
      expect(greens.length, diff).toBeGreaterThanOrEqual(12);
      const reef = { ...s4, triggeredEvents: [...s4.triggeredEvents, "evt-20-reef"] };
      const prog = (s: GameState) => objectiveProgress(landing, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents);
      expect(prog(reef).total, diff).toBe(12 + extra);
      const baseOnly = { ...reef, units: reef.units.filter(u => !(u.faction === "mutants" && !/-(vog|hg)-/.test(u.uid))) };
      expect(baseOnly.units.some(u => /-(vog|hg)-/.test(u.uid)), diff).toBe(true);
      expect(prog(baseOnly).done, diff).toBe(false);
      expect(prog({ ...reef, units: reef.units.filter(u => u.faction !== "mutants") }).done, diff).toBe(true);
    }
  });

  it("harder difficulties land more boats of the same landing party; rookie lands exactly twelve", () => {
    expect(through(createInitialGameState(isle), 4).units.filter(u => u.faction === "mutants")).toHaveLength(12);
    const boats = (s: ScenarioDef) => s.events!.flatMap(e => e.spawnUnits ?? []).filter(u => u.faction === "mutants");
    expect(boats(applyDifficulty(isle, "rookie"))).toHaveLength(12);
    expect(boats(applyDifficulty(isle, "veteran"))).toHaveLength(15);
    expect(boats(applyDifficulty(isle, "hardcore"))).toHaveLength(14);
    for (const u of boats(applyDifficulty(isle, "hardcore"))) expect(u.defId).toBe("mutant_gunner");
  });

  it("the blueprints keep the Kraken an enemy ship (brief §0)", () => {
    const bp = (id: string) => CAMPAIGN_BLUEPRINTS.find(b => b.id === id)!;
    expect(bp("all-20-shazhou-213").featuredGeneralIds).toEqual(["laobai", "fangchang", "shaji"]);
    expect(bp("all-20-shazhou-213").briefing).not.toContain("拉肯");
    expect(bp("tn-05-shazhou-213").briefing).toContain("击沉北联邦的拉肯号");
    expect(bp("tn-05-shazhou-213").featuredGeneralIds).not.toContain("weiba");
    expect(UNIT_DEFS.kraken_cruiser.canonScope).toContain("北联邦的拉肯号被鲨齿号击沉");
  });
});
