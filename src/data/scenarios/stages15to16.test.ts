import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS } from "../campaignCatalog";
import { NPC_PORTRAITS } from "../npcPortraits";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "../roster";
import { applyDifficulty } from "../../engine/difficulty";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, type GameState } from "../../engine/gameState";
import { coordKey, hexNeighbors } from "../../engine/hexMath";
import type { AxialCoord, ScenarioDef } from "../../engine/types";
import { STAGE_DEPLOYMENT } from "./deployment";
import { CAMPAIGN_SCENARIOS } from "./index";
import { ax } from "./mapBuilder";
import { STAGE_15_JINHE_213 as jinhe } from "./stage15Jinhe213";
import { DECK_HULL, onDeck, STAGE_16_IRONHEART_NIGHT_213 as deck } from "./stage16IronHeartNight213";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { legacyAllianceOrder } from "../../engine/campaignProgress";

const stages = [jinhe, deck];
// 第 15 关主战止于 605 章；第 16 关甲板战 606~610，胜利对白交代到 614
const chapterEnd = (s: ScenarioDef) => (legacyAllianceOrder(s.id) === 15 ? 605 : 614);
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
// 只把目标格上的守军挪到空地，再从相邻格真实移动占领，触发占领事件。
function capture(state: GameState, col: number, row: number, moverUid?: string) {
  const target = ax(col, row);
  const mover = moverUid ? unit(state, moverUid)! : state.units.find(u => u.faction === "alliance")!;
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

describe("stages 15~16: map and canon contracts", () => {
  it.each(stages)("$id matches its blueprint, deployment and placement rules", s => {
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
      expect(t.terrain, u.uid).not.toBe("mountain");
      if (UNIT_DEFS[u.defId].category !== "air") expect(t.terrain, u.uid).not.toBe("river");
      if (u.generalId) {
        expect(GENERAL_DEFS[u.generalId].debutChapter, u.generalId).toBeLessThanOrEqual(chapterEnd(s));
        if (u.faction === "alliance") expect(s.allowedGeneralIds).toContain(u.generalId);
      }
      // 不归联盟指挥的友方部队都要有任务
      if (u.faction === "allies") expect(!!u.anchor || !!u.aiOrder, u.uid).toBe(true);
    }
    for (const id of s.allowedGeneralIds ?? []) expect(GENERAL_DEFS[id].debutChapter, id).toBeLessThanOrEqual(chapterEnd(s));
    for (const id of new Set([...UNIQUE_UNIT_IDS, ...Object.values(UNIT_DEFS).filter(d => d.canonScope?.includes("唯一")).map(d => d.id)])) {
      expect(units.filter(u => u.defId === id).length, id).toBeLessThanOrEqual(1);
      expect([...s.unlockedUnitIds, ...s.unlockedEliteIds, ...(s.enemyProduction ?? []).flatMap(p => p.unitIds)]).not.toContain(id);
    }
    for (const o of s.objectives) for (const c of o.targetCoords ?? []) {
      expect(tiles.has(key(c))).toBe(true);
      if (!o.optional) expect(tiles.get(key(c))?.isKeyObjective, o.id).toBe(true);
    }
    // 锁定主将在开局部队里带兵
    const dep = STAGE_DEPLOYMENT[s.id];
    expect(dep).toBeDefined();
    for (const id of dep.lockedGeneralIds) expect(s.units.some(u => u.faction === "alliance" && u.generalId === id), id).toBe(true);
    for (const p of s.enemyProduction ?? []) for (const id of p.unitIds) expect(units.some(u => u.faction === p.faction && u.defId === id)).toBe(true);
    for (const e of s.events!) for (const uid of [...(e.surrenderUnitUids ?? []), ...(e.bombard?.targetUnitUids ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
  });

  it.each(stages)("$id dialogue: short lines, real portraits, speakers already debuted", s => {
    const units = allUnits(s);
    for (const line of allLines(s)) {
      expect(line.text.length, line.text).toBeLessThanOrEqual(48);
      for (const uid of [...(line.ifAlive ?? []), ...(line.ifDead ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
      if (line.speaker === "旁白") { expect(line.portraitId).toBeUndefined(); continue; }
      expect(line.portraitId, line.speaker).toBeDefined();
      expect(existsSync(`public/assets/portraits/${line.portraitId}.png`), line.portraitId).toBe(true);
      const general = GENERAL_DEFS[line.portraitId!];
      if (general && NPC_PORTRAITS[line.speaker] !== line.portraitId) {
        expect(general.name).toBe(line.speaker);
        expect(general.debutChapter, general.id).toBeLessThanOrEqual(chapterEnd(s));
      }
    }
  });

  it.each(stages)("$id forbids future weapons and wrong-era people (brief §11)", s => {
    const ids = [...allUnits(s).map(u => u.defId), ...s.unlockedUnitIds, ...s.unlockedEliteIds, ...(s.enemyProduction ?? []).flatMap(p => p.unitIds)];
    for (const id of ["zombie_mutant", "plague_champion", "heavy_artillery_400", "thunder_fighter", "spider_drone", "ghost_beetle",
      "beast_ifv", "huonu_spg", "dagger_fighter", "iron_crossbow", "desert_raiders", "orbital_shock", "celestial_mech", "enlightenment_turret"]) expect(ids, id).not.toContain(id);
    expect(allUnits(s).some(u => u.faction === "celestials" || u.faction === "enterprise")).toBe(false);
    const generals = new Set([...allUnits(s).map(u => u.generalId).filter(Boolean), ...allLines(s).map(l => l.portraitId)]);
    for (const id of ["luyang", "laxi", "liumu", "shouwang", "talan"]) expect(generals.has(id), id).toBe(false);
    expect(s.events!.some(e => e.surrenderFactions?.length || e.defectUnitUids?.length)).toBe(false);
  });
});

describe("stage 15: 598~605 story synchronization", () => {
  it("is registered with locks, recruits and Qi tribe production that stops when the nest falls", () => {
    expect(STAGE_DEPLOYMENT["all-15-jinhe-213"]).toEqual({ lockedGeneralIds: ["shaji"] });
    expect(FREE_RECRUITS_AFTER_STAGE["all-15-jinhe-213"]).toEqual(["lajijun"]);
    expect(jinhe.enemyProduction).toHaveLength(1);
    expect(jinhe.enemyProduction![0]).toMatchObject({ faction: "mutants", unitIds: ["mutant_gunner"] });
    // 伽恩本关不上图（602 后方指挥、606 才登舰）
    expect(allUnits(jinhe).some(u => u.generalId === "jiaen" || u.defId === "nightmare_armor")).toBe(false);
    // 银爹、银剑已牺牲，只剩银手残部
    expect(jinhe.units.filter(u => u.uid.startsWith("u15-silver"))).toHaveLength(1);
    expect(unit(createInitialGameState(jinhe), "u15-silver-hand")!.hp).toBeLessThan(UNIT_DEFS.exo_infantry.maxHp);
  });

  it("600: Skeleton armor arrives on turn 2 with Moles", () => {
    const s = through(createInitialGameState(jinhe), 2);
    expect(s.triggeredEvents).toContain("evt-15-armor");
    expect(unit(s, "u15-chimera-moles")).toMatchObject({ generalId: "moles", defId: "chimera_ifv", faction: "alliance" });
    expect(s.units.filter(u => u.defId === "chimera_ifv")).toHaveLength(3);
  });

  it("603: retaking the department store strands car 3; Beta and Shuke die saving it", () => {
    let s = capture(createInitialGameState(jinhe), 9, 4);
    expect(s.triggeredEvents).toContain("evt-15-store");
    expect(unit(s, "u15-car3")!.hp).toBeLessThan(UNIT_DEFS.chimera_ifv.maxHp);
    const alive = capture(s, 4, 5);
    expect(texts(alive)).toMatch(/贝塔.*舒克/);
    s = { ...s, units: s.units.filter(u => u.uid !== "u15-car3") };
    const dead = capture(s, 4, 5);
    expect(texts(dead)).toContain("3号车还是没撑住");
    expect(texts(dead)).not.toContain("保住了");
  });

  it("603~604: the bombers only hit the Qi tribe near the sniper tower; the two snipers are not units", () => {
    const start = createInitialGameState(jinhe);
    const s = through(start, 4);
    expect(s.triggeredEvents).toContain("evt-15-bomb");
    expect(unit(s, "u15-sniper-tower")?.hp ?? 0).toBeLessThan(unit(start, "u15-sniper-tower")!.hp);
    for (const u of s.units.filter(u => u.faction === "alliance")) expect(u.hp, u.uid).toBe(unit(start, u.uid)?.hp ?? u.hp);
    expect(allUnits(jinhe).some(u => /tanghe|chimo/.test(u.uid))).toBe(false);
    expect(texts(s)).toContain("楼梯间");
  });

  it("603~604: Goliaths come from the church on turn 6, one more on hardcore", () => {
    expect(through(createInitialGameState(jinhe), 6).units.filter(u => u.defId === "goliath_bioweapon" && u.faction === "torch")).toHaveLength(2);
    expect(through(createInitialGameState(applyDifficulty(jinhe, "hardcore")), 6).units.filter(u => u.defId === "goliath_bioweapon")).toHaveLength(3);
  });

  it("604: the EMP must fire before the front objective can complete", () => {
    expect(jinhe.objectives.find(o => o.id === "obj-15-front")!.afterEventIds).toEqual(["evt-15-armor", "evt-15-emp"]);
    const s = through(createInitialGameState(jinhe), 7);
    expect(s.triggeredEvents).toContain("evt-15-emp");
  });

  it("604~605: the surface nest falls, production stops and Delu's line follows his fate", () => {
    const alive = capture(createInitialGameState(jinhe), 11, 8);
    expect(alive.triggeredEvents).toContain("evt-15-nest");
    expect(jinhe.events!.find(e => e.id === "evt-15-nest")!.endProductionFactions).toEqual(["mutants"]);
    expect(texts(alive)).toContain("撤到研究所");
    // 地下与研究所残军仍敌对：没有整阵营投降
    expect(alive.units.some(u => u.faction === "mutants")).toBe(true);
    const start = createInitialGameState(jinhe);
    const dead = capture({ ...start, units: start.units.filter(u => u.uid !== "u15-delu") }, 11, 8);
    expect(texts(dead)).toContain("德禄已经被干掉");
  });

  it("605: Lajijun is in the story so he can join after the stage", () => {
    expect(jinhe.allowedGeneralIds).toContain("lajijun");
    expect(allLines(jinhe).some(l => l.portraitId === "lajijun")).toBe(true);
  });
});

describe("stage 16: 606~610 deck battle synchronization", () => {
  it("draws a hull: deck tiles carry no forest, mountain or river; the sky around is river owned by the enemy", () => {
    for (const t of deck.tiles) {
      const col = t.q + Math.floor(t.r / 2);
      if (onDeck(col, t.r)) {
        expect(["forest", "mountain", "river"], `${col},${t.r}`).not.toContain(t.terrain);
        expect(t.owner).toBe("alliance");
      } else {
        expect(t.terrain).toBe("river");
        expect(t.owner).toBe("torch");
      }
    }
    expect(Object.keys(DECK_HULL).map(Number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // 蝠翼人开局与剧情刷出都在甲板上；只有高难度追加的在舰外夜空
    const boarding = [...deck.units, ...deck.events!.flatMap(e => e.spawnUnits ?? [])].filter(u => u.defId === "batwing");
    for (const u of boarding) expect(onDeck(u.q + Math.floor(u.r / 2), u.r), u.uid).toBe(true);
  });

  it("is registered without enemy production, locks Chu Guang and recruits Lv Bei afterwards", () => {
    expect(deck.enemyProduction ?? []).toHaveLength(0);
    expect(STAGE_DEPLOYMENT["all-16-singularity-213"]).toEqual({ lockedGeneralIds: ["chuguang"] });
    expect(FREE_RECRUITS_AFTER_STAGE["all-16-singularity-213"]).toEqual(["lvbei"]);
    expect(deck.allowedGeneralIds).not.toContain("luoyu");
    expect(allUnits(deck).some(u => u.generalId === "luoyu")).toBe(false);
    expect(allUnits(deck).filter(u => u.defId === "nightmare_armor")).toEqual([expect.objectContaining({ uid: "u16-jiaen", generalId: "jiaen", faction: "mutants" })]);
    // 企业第 26 突击队战后才到：不上图
    expect(allUnits(deck).filter(u => u.faction === "allies").every(u => u.defId === "graycoat_infantry" && u.anchor?.radius === 0)).toBe(true);
  });

  it("608: batwings that climb onto the deck can seize the main gun, which loses the stage", () => {
    const start = createInitialGameState(deck);
    const gun = ax(7, 5);
    const bat = start.units.find(u => u.defId === "batwing")!;
    const from = hexNeighbors(gun).find(c => !start.units.some(u => key(u) === key(c)))!;
    const units = start.units.filter(u => key(u) !== key(gun)).map(u => u.uid === bat.uid ? { ...u, ...from, acted: false, hasMoved: false } : u);
    const s = moveUnit({ ...start, units, currentFaction: "torch" } as GameState, bat.uid, gun);
    expect(s.tiles.find(t => key(t) === key(gun))!.owner).toBe("torch");
    expect(s.outcome).toBe("defeat");
  });

  it("608: W-2 and Wenzi's airship only hit batwings", () => {
    const start = createInitialGameState(deck);
    const s2 = through(start, 2);
    expect(s2.triggeredEvents).toContain("evt-16-w2");
    for (const u of s2.units.filter(u => u.faction === "alliance" || u.faction === "allies")) expect(u.hp, u.uid).toBe(unit(start, u.uid)!.hp);
    expect(unit(s2, "u16-batwing-0")!.hp).toBeLessThan(UNIT_DEFS.batwing.maxHp);
    expect(unit(s2, "u16-jiaen")!.hp).toBe(unit(start, "u16-jiaen")!.hp);
    const s4 = through(s2, 4);
    expect(s4.triggeredEvents).toContain("evt-16-wenzi");
    expect(texts(s4)).toContain("蚊子当场下线");
  });

  it("608~609: two Vipers land Laobai in power armor and Fangchang at the north end on turn 5", () => {
    const s = through(createInitialGameState(deck), 5);
    expect(unit(s, "u16-burning-laobai")).toMatchObject({ generalId: "laobai", defId: "power_armor", faction: "alliance" });
    expect(unit(s, "u16-burning-fang")).toMatchObject({ generalId: "fangchang", faction: "alliance" });
    expect(s.units.filter(u => u.uid.startsWith("u16-batwing-w3-"))).toHaveLength(3);
  });

  it("609~610: Jiaen dies on turn 9 by name only; his batwings keep fighting", () => {
    const s = through(createInitialGameState(deck), 9);
    expect(s.triggeredEvents).toContain("evt-16-jiaen");
    expect(unit(s, "u16-jiaen")).toBeUndefined();
    expect(texts(s)).toContain("楚光一锤砸碎");
    expect(s.units.some(u => u.defId === "batwing" && u.faction === "torch")).toBe(true);
    // 楚光先倒下：换吕北的说法
    const start = createInitialGameState(deck);
    const noChu = through({ ...start, units: start.units.filter(u => u.uid !== "u16-chuguang") }, 9);
    expect(texts(noChu)).toContain("近卫一拥而上");
    expect(texts(noChu)).not.toContain("楚光一锤");
    // 伽恩已被玩家打死：不再播他冲锋
    const noJiaen = through({ ...start, units: start.units.filter(u => u.uid !== "u16-jiaen") }, 9);
    expect(texts(noJiaen)).toContain("伽恩已经倒下了");
    expect(texts(noJiaen)).not.toContain("我先拿你的脑袋");
  });

  it("holding both decks to the end after Jiaen falls wins", () => {
    const obj = deck.objectives.find(o => o.id === "obj-16-hold")!;
    expect(obj).toMatchObject({ type: "survive", afterEventIds: ["evt-16-jiaen"] });
    expect(obj.targetCoords).toEqual([ax(7, 5), ax(8, 7)]);
  });
});
