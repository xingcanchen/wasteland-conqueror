import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS } from "../campaignCatalog";
import { NPC_PORTRAITS } from "../npcPortraits";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "../roster";
import { getReachableHexes } from "../../engine/pathfinding";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, objectiveProgress, type GameState } from "../../engine/gameState";
import { runEnemyProduction } from "../../engine/ai";
import { coordKey, hexNeighbors } from "../../engine/hexMath";
import { factionDisplayName } from "../../engine/sides";
import type { AxialCoord, ScenarioDef } from "../../engine/types";
import { STAGE_DEPLOYMENT } from "./deployment";
import { CAMPAIGN_SCENARIOS } from "./index";
import { ax } from "./mapBuilder";
import { STAGE_21_DEATHCOAST_213 as coast, STAGE_21_EXECUTIONERS as EXEC } from "./stage21DeathCoast213";

// 第 21 关只做死亡海岸抢滩到 182 号研究所一张图（786~789），胜利对白交代到 802（20 号、军团会师、罗松山）
const CHAPTER_END = 802;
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
/** 拿下第一道防线，撑到第 5 回合舰炮开火：码头搭好、方长上岸 */
const docked = () => through(capture(createInitialGameState(coast), 8, 5), 5);

describe("stage 21: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules", () => {
    const s = coast;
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
    // 开局与剧情增援各占一格（老玩家与硬核加兵不同场，可以共用格子，另由难度测试检查）
    const placed = [...s.units, ...s.events!.flatMap(e => e.spawnUnits ?? [])];
    expect(new Set(placed.map(key)).size).toBe(placed.length);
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
      // 本关没有舰船上图：登陆舰、鱼叉号、护航驱逐舰都在场外
      expect(["mountain", "river"], u.uid).not.toContain(t.terrain);
      if (u.generalId) {
        expect(GENERAL_DEFS[u.generalId].debutChapter, u.generalId).toBeLessThanOrEqual(CHAPTER_END);
        if (u.faction === "alliance") expect(s.allowedGeneralIds).toContain(u.generalId);
      }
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
    expect(STAGE_DEPLOYMENT[s.id]).toEqual({ lockedGeneralIds: ["laobai"] });
    expect(s.units.some(u => u.faction === "alliance" && u.generalId === "laobai")).toBe(true);
    for (const p of s.enemyProduction ?? []) for (const id of p.unitIds) expect(units.some(u => u.faction === p.faction && u.defId === id)).toBe(true);
    for (const e of s.events!) for (const uid of [...(e.defectUnitUids ?? []), ...(e.surrenderUnitUids ?? []), ...(e.withdrawUnitUids ?? []), ...(e.bombard?.targetUnitUids ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
    const startOwner = new Map(s.tiles.map(t => [key(t), t.owner]));
    for (const u of Object.values(s.difficultyUnits ?? {}).flat()) {
      expect(s.hostileFactions, u.uid).toContain(u.faction);
      expect(UNIT_DEFS[u.defId].isElite, u.uid).toBeFalsy();
      expect(s.units.some(x => x.faction === u.faction && x.defId === u.defId), u.uid).toBe(true);
      expect(startOwner.get(key(u)), u.uid).not.toBe("alliance");
    }
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    const units = allUnits(coast);
    for (const line of allLines(coast)) {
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
    const ids = [...allUnits(coast).map(u => u.defId), ...coast.unlockedUnitIds, ...coast.unlockedEliteIds, ...(coast.enemyProduction ?? []).flatMap(p => p.unitIds)];
    // 海涯号 775 已沉；鱼叉号、驱逐舰、登陆舰、钢铁之心都在场外；帝王蟹只在海底截鱼人；北线和 214/215 的兵种都不上滩
    for (const id of ["haiya_battleship", "kraken_cruiser", "federal_destroyer", "dolphin_sub", "armed_freighter", "iron_heart_airship", "orca_gunship",
      "cloudwing_gunship", "thunder_fighter", "king_crab", "k10_heavy_infantry", "spider_drone", "legion_clone", "conqueror_5", "plague_champion",
      "alpha_commando", "g9_blackswan", "mutant_cyborg", "heavy_artillery_400", "beast_ifv", "huonu_spg", "dagger_fighter", "iron_crossbow",
      "desert_raiders", "orbital_shock", "enlightenment_turret", "celestial_mech"]) expect(ids, id).not.toContain(id);
    expect(allUnits(coast).some(u => UNIT_DEFS[u.defId].category === "naval")).toBe(false);
    // 敌人：火炬控制的海岸变种人（mutants 槽）与火炬教会（torch 槽），没有天人，没有查拉斯
    expect(coast.hostileFactions).toEqual(["mutants", "torch"]);
    expect(factionDisplayName(coast, "mutants")).toBe("死亡海岸变种人守军");
    expect(factionDisplayName(coast, "torch")).toBe("火炬教会裁判庭与182号研究所");
    expect(allUnits(coast).some(u => !["alliance", "mutants", "torch"].includes(u.faction))).toBe(false);
    // 坦克、无后坐力炮与裁判庭只按批次出现，不量产
    expect(coast.enemyProduction).toEqual([expect.objectContaining({ faction: "mutants", unitIds: ["mutant_gunner", "zombie_mutant"] })]);
    const onMap = new Set(allUnits(coast).map(u => u.generalId).filter(Boolean));
    // 楚光、吕北在北线舰上；泉水在北线；科尔威、战地佬在海北；拉西在婆罗；杀鸡 801 才冲山；格里芬 498 已死；圣子在 20 号
    for (const id of ["chuguang", "lvbei", "quanshui", "kewei", "zhandilao", "laxi", "shaji", "griffin", "heya", "yinfang", "liminghui", "nihake", "shengzi"]) expect(onMap.has(id), id).toBe(false);
    for (const id of ["chuguang", "quanshui", "kewei", "zhandilao", "laxi", "griffin", "shengzi"]) expect(allLines(coast).some(l => l.portraitId === id), id).toBe(false);
    // EMP 不让变种人倒戈；只有研究所守卫投降，裁判庭撤走而不是投降
    expect(coast.events!.some(e => e.defectToFaction || e.defectGeneralId)).toBe(false);
    expect(coast.events!.some(e => e.surrenderFactions?.length)).toBe(false);
    expect(coast.events!.flatMap(e => e.surrenderUnitUids ?? [])).toEqual(["u21-lab-1", "u21-lab-2"]);
    expect(coast.events!.flatMap(e => e.withdrawUnitUids ?? [])).toEqual(EXEC);
  });
});

describe("stage 21: 786~789 story synchronization", () => {
  it("786: the first wave is ashore after the EMP and the naval preparation; reserves come only from the second-line depot", () => {
    const start = createInitialGameState(coast);
    expect(unit(start, "u21-laobai")).toMatchObject({ defId: "power_armor", generalId: "laobai", ...ax(7, 6) });
    expect(start.units.filter(u => u.faction === "alliance").map(u => u.defId).sort()).toEqual(["alligator_apc", "alligator_apc", "exo_infantry", "exo_infantry", "power_armor"]);
    // 方长等码头搭好才上岸
    expect(start.units.some(u => u.generalId === "fangchang")).toBe(false);
    // 第一道防线挨过火力准备
    for (const uid of ["u21-line-1", "u21-line-cp", "u21-line-3"]) expect(unit(start, uid)!.hp, uid).toBeLessThan(unit(start, uid)!.maxHp);
    const cities = start.tiles.filter(t => t.terrain === "city" && t.owner === "mutants");
    const depot = cities.find(t => t.label === "第二道防线兵站")!;
    for (const c of cities) if (c !== depot) expect(c.cityLevel!, c.label).toBeLessThan(depot.cityLevel!);
    expect(start.tiles.find(t => t.label === "182号研究所入口")!.owner).toBe("torch");
    // 海岸没有天国菌毯，不扣血：整关没有持续伤害的事件
    expect(coast.events!.filter(e => e.bombard && e.bombard.coords.length)).toEqual([]);
  });

  it("the beach connects inland to the depot, the pass, the town and the lab entrance; the south is open sea", () => {
    const start = createInitialGameState(coast);
    const tiles = new Map(start.tiles.map(t => [key(t), t]));
    const walker = { ...unit(start, "u21-burn-1")!, ...ax(7, 7) };
    const reach = new Set<string>([key(walker)]);
    let frontier = [ax(7, 7)];
    while (frontier.length) {
      const next: AxialCoord[] = [];
      for (const c of frontier) for (const [k, n] of getReachableHexes({ ...walker, ...c }, tiles, [], "alliance")) if (!reach.has(k)) { reach.add(k); next.push(n.coord); }
      frontier = next;
    }
    for (const [c, r] of [[8, 5], [7, 4], [8, 3], [8, 2], [8, 1], [7, 0], [8, 7]]) expect(reach.has(key(ax(c, r))), `${c},${r}`).toBe(true);
    for (let col = 0; col < 16; col++) for (const row of [8, 9, 10]) expect(tiles.get(key(ax(col, row)))!.terrain).toBe("river");
    // 夹道两侧是丘陵，码头挨着海
    expect(tiles.get(key(ax(6, 3)))!.terrain).toBe("mountain");
    expect(tiles.get(key(ax(9, 3)))!.terrain).toBe("mountain");
    expect(hexNeighbors(ax(8, 7)).some(n => tiles.get(key(n))?.terrain === "river")).toBe(true);
  });

  it("787: breaking the first line brings the second and third battalions ashore; the crabs fight the fishmen underwater", () => {
    const s = capture(createInitialGameState(coast), 8, 5);
    expect(s.triggeredEvents).toContain("evt-21-wave2");
    for (const uid of ["u21-wave2-1", "u21-wave2-2", "u21-wave2-3", "u21-wave2-mortar"]) expect(unit(s, uid)!.r, uid).toBe(7);
    expect(texts(s)).toContain("帝王蟹截住");
    // 鱼人只在水下，不上图：这一波只有我方部队上岸
    expect(coast.events!.find(e => e.id === "evt-21-wave2")!.spawnUnits!.every(u => u.faction === "alliance")).toBe(true);
  });

  it("787: the counterattack comes on turn 4 with a North Island tank; on turn 5 the destroyers' guns kill it and the cloudwings strafe the rest", () => {
    const start = createInitialGameState(coast);
    const s4 = through(start, 4);
    expect(unit(s4, "u21-counter-tank")).toMatchObject({ defId: "mutant_heavy_tank", faction: "mutants" });
    const counter = s4.units.filter(u => u.uid.startsWith("u21-counter"));
    expect(counter).toHaveLength(8);
    for (const u of counter) expect(s4.tiles.find(t => key(t) === key(u))!.owner, u.uid).toBe("mutants");
    const s5 = through(s4, 5);
    expect(unit(s5, "u21-counter-tank")).toBeUndefined();
    expect(texts(s5)).toContain("歪倒在沙地里");
    for (const uid of ["u21-counter-1", "u21-counter-4"]) expect(unit(s5, uid)!.hp, uid).toBe(unit(s4, uid)!.hp - 50);
    for (const u of s5.units.filter(u => u.faction === "alliance")) expect(u.hp, u.uid).toBe(unit(s4, u.uid)!.hp);
    // 坦克先被打掉时换一句
    expect(texts(through(without(s4, "u21-counter-tank"), 5))).toContain("转去轰击后面的反击队");
  });

  it("788: the floating dock unloads Fangchang's chimeras only after the second wave and the naval guns", () => {
    const early = through(createInitialGameState(coast), 5);
    expect(early.triggeredEvents).not.toContain("evt-21-dock");
    const beforeGuns = through(capture(createInitialGameState(coast), 8, 5), 4);
    expect(beforeGuns.triggeredEvents).not.toContain("evt-21-dock");
    const s = docked();
    expect(s.triggeredEvents).toEqual(expect.arrayContaining(["evt-21-naval-guns", "evt-21-dock"]));
    expect(unit(s, "u21-fangchang")).toMatchObject({ defId: "power_armor", generalId: "fangchang", faction: "alliance" });
    for (const uid of ["u21-chimera-1", "u21-chimera-2"]) expect(unit(s, uid)).toMatchObject({ defId: "chimera_ifv", faction: "alliance" });
  });

  it("788: the inquisition ambushes the search platoons at the pass, then withdraws alive when the town falls; the lab door opens", () => {
    const amb = capture(docked(), 8, 3);
    expect(amb.triggeredEvents).toContain("evt-21-ambush");
    for (const uid of EXEC) expect(unit(amb, uid)).toMatchObject({ defId: "inquisitor_executioner", faction: "torch" });
    expect(texts(amb)).toContain("裁判庭在此");
    const town = capture(amb, 8, 1);
    expect(town.triggeredEvents).toContain("evt-21-town");
    for (const uid of EXEC) expect(unit(town, uid), uid).toBeUndefined();
    // 撤走的人还活着：不进阵亡，不是投降者被俘
    expect(town.surrenderedUids).toEqual(expect.arrayContaining(EXEC));
    expect(town.fallenRespawnPool).toEqual(amb.fallenRespawnPool);
    expect(texts(town)).toContain("退进了内陆的林子");
    expect(texts(town)).toContain("从里面打开了");
    expect(town.combatLog.some(l => l.text.includes("撤离战场"))).toBe(true);
    // 绿皮预备队到此为止
    expect(runEnemyProduction(town).produced ?? []).toEqual([]);
    // 伏击小组被打光时换一句
    const wiped = capture(without(amb, ...EXEC), 8, 1);
    expect(texts(wiped)).toContain("被打光了");
    expect(texts(wiped)).not.toContain("退进了内陆的林子");
    // 先拿镇子不行：要先在夹道遇上伏击
    expect(capture(docked(), 8, 1).triggeredEvents).not.toContain("evt-21-town");
  });

  it("789: Arzu surrenders in lab 182 and only the lab guard lays down arms", () => {
    const town = capture(capture(docked(), 8, 3), 8, 1);
    const lab = capture(town, 8, 2);
    expect(lab.triggeredEvents).toContain("evt-21-lab");
    expect(texts(lab)).toContain("我投降");
    expect(lab.pendingDialogues.find(l => l.speaker === "阿尔祖")?.portraitId).toBe("aerzu");
    expect(lab.surrenderedUids).toContain("u21-lab-2");
    expect(lab.units.some(u => u.faction === "mutants")).toBe(true);
  });

  it("victory needs the first line, the dock, the town and the lab, each after its story beat", () => {
    const main = coast.objectives.find(o => o.id === "obj-21-coast")!;
    expect(main).toMatchObject({ type: "capture", targetCoords: [ax(8, 5), ax(8, 7), ax(8, 1), ax(8, 2)],
      afterEventIds: ["evt-21-wave2", "evt-21-dock", "evt-21-town", "evt-21-lab"] });
    expect(coast.objectives.find(o => o.id === "obj-21-depot")).toMatchObject({ optional: true, targetCoords: [ax(7, 4)] });
    const start = createInitialGameState(coast);
    const held = { ...start, tiles: start.tiles.map(t => [key(ax(8, 5)), key(ax(8, 1)), key(ax(8, 2))].includes(key(t)) ? { ...t, owner: "alliance" as const } : t) };
    const done = (s: GameState, extra: string[] = []) => objectiveProgress(main, s.scenario, s.tiles, s.units, s.turn, [...s.triggeredEvents, ...extra]).done;
    expect(done(held)).toBe(false);
    expect(done(held, ["evt-21-wave2", "evt-21-dock", "evt-21-town", "evt-21-lab"])).toBe(true);
    const victory = coast.victoryDialogues!.map(l => l.text).join("");
    expect(victory).toMatch(/20号避难所/);
    expect(victory).toMatch(/五十余人/);
    expect(victory).toMatch(/意识早已上传/);
    expect(victory).toMatch(/科尔威/);
    expect(victory).toMatch(/罗松山/);
    expect(victory).toMatch(/地表战争胜利/);
  });
});
