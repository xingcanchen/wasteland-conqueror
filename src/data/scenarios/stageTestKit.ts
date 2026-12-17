// 关卡测试共用的检查（第 22 关起）：蓝图、地图、部队、年代、对白立绘，以及占领、推回合等小工具。只给测试用。
import { existsSync } from "node:fs";
import { expect } from "vitest";
import { CAMPAIGN_BLUEPRINTS } from "../campaignCatalog";
import { NPC_PORTRAITS } from "../npcPortraits";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "../roster";
import { advanceTurnAndIncome, moveUnit, type GameState } from "../../engine/gameState";
import { coordKey, hexNeighbors } from "../../engine/hexMath";
import type { AxialCoord, ScenarioDef } from "../../engine/types";
import { deploymentEntry } from "./deployment";
import { CAMPAIGN_SCENARIOS } from "./index";
import { ax } from "./mapBuilder";

export const key = (c: AxialCoord) => coordKey(c.q, c.r);
export const allUnits = (s: ScenarioDef) => [...s.units, ...Object.values(s.difficultyUnits ?? {}).flat(),
  ...(s.events ?? []).flatMap(e => [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()])];
export const allLines = (s: ScenarioDef) => [...(s.introDialogues ?? []), ...(s.victoryDialogues ?? []), ...(s.events ?? []).flatMap(e => e.dialogues)];
export const unit = (s: GameState, uid: string) => s.units.find(u => u.uid === uid);
export const texts = (s: GameState) => s.pendingDialogues.map(l => l.text).join("\n");
export const through = (s: GameState, turn: number) => {
  while (s.turn < turn && s.outcome === "ongoing") s = advanceTurnAndIncome(s);
  return s;
};
export const without = (s: GameState, ...uids: string[]) => ({ ...s, units: s.units.filter(u => !uids.includes(u.uid)) });

/** 只把目标格上的守军挪到空地，再从相邻格真实移动占领，触发占领事件 */
export function capture(state: GameState, col: number, row: number, mover = state.units.find(u => u.faction === state.scenario.playerFaction && u.defId !== "thunder_fighter")!) {
  const target = ax(col, row);
  const tiles = new Map(state.tiles.map(t => [key(t), t]));
  const occupied = new Set(state.units.map(key));
  const from = hexNeighbors(target).find(c => tiles.has(key(c)) && !["river", "mountain"].includes(tiles.get(key(c))!.terrain) && (!occupied.has(key(c)) || key(c) === key(mover)))!;
  expect(from).toBeDefined();
  const free = state.tiles.filter(t => !occupied.has(key(t)) && key(t) !== key(from) && key(t) !== key(target) && !["river", "mountain"].includes(t.terrain));
  const units = state.units.map(u => u.uid === mover.uid ? { ...u, ...from, acted: false, hasMoved: false }
    : key(u) === key(target) || key(u) === key(from) ? { ...u, ...free.pop()! } : u);
  const result = moveUnit({ ...state, units, pendingDialogues: [] }, mover.uid, target);
  expect(result.tiles.find(t => key(t) === key(target))?.owner).toBe(mover.faction);
  return result;
}

/** 蓝图、地图、部队、年代、名额与剧情指定 uid 的通用约定 */
/** 两关都在这条线上，且 earlier 排在 later 前面（只查先后，不要求紧挨着：以后在中间插关不会弄坏这条测试） */
export function expectOrder(line: readonly string[], earlier: string, later: string) {
  expect(line.indexOf(earlier), earlier).toBeGreaterThanOrEqual(0);
  expect(line.indexOf(later), later).toBeGreaterThan(line.indexOf(earlier));
}

export function expectStageContracts(s: ScenarioDef, opts: { chapterEnd: number; deployment: NonNullable<ScenarioDef["deployment"]> }) {
  expect(CAMPAIGN_SCENARIOS).toContain(s);
  const bp = CAMPAIGN_BLUEPRINTS.find(b => b.id === s.id)!;
  for (const f of ["id", "order", "campaignLine", "theaterId", "era", "chapterRef", "title", "subtitle", "briefing"] as const) expect(s[f]).toEqual(bp[f]);
  expect(s.mapPosition).toEqual({ xPct: bp.xPct, yPct: bp.yPct, regionName: bp.regionName });
  // 选关简介不写章节号
  expect(s.briefing).not.toMatch(/第\s*\d+\s*章/);
  expect([s.width, s.height]).toEqual([16, 11]);
  const tiles = new Map(s.tiles.map(t => [key(t), t]));
  expect(tiles.size).toBe(176);
  for (let row = 0; row < 11; row++) for (let col = 0; col < 16; col++) expect(tiles.has(key(ax(col, row)))).toBe(true);
  const units = allUnits(s);
  expect(new Set(units.map(u => u.uid)).size).toBe(units.length);
  // 开局与剧情增援各占一格（老玩家与硬核加兵不同场，可以共用格子）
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
    // 海军只能待在水上；其他地面部队不上山、不下水
    if (UNIT_DEFS[u.defId].category === "naval") expect(["river", "bridge"], u.uid).toContain(t.terrain);
    else if (UNIT_DEFS[u.defId].category !== "air") expect(["mountain", "river"], u.uid).not.toContain(t.terrain);
    if (u.generalId) {
      expect(GENERAL_DEFS[u.generalId].debutChapter, u.generalId).toBeLessThanOrEqual(opts.chapterEnd);
      if (u.faction === s.playerFaction) expect(s.allowedGeneralIds).toContain(u.generalId);
    }
  }
  for (const id of s.allowedGeneralIds ?? []) expect(GENERAL_DEFS[id].debutChapter, id).toBeLessThanOrEqual(opts.chapterEnd);
  for (const id of new Set([...UNIQUE_UNIT_IDS, ...Object.values(UNIT_DEFS).filter(d => d.canonScope?.includes("唯一")).map(d => d.id)])) {
    expect(units.filter(u => u.defId === id).length, id).toBeLessThanOrEqual(1);
    expect([...s.unlockedUnitIds, ...s.unlockedEliteIds, ...(s.enemyProduction ?? []).flatMap(p => p.unitIds)]).not.toContain(id);
  }
  for (const o of s.objectives) for (const c of o.targetCoords ?? []) {
    expect(tiles.has(key(c))).toBe(true);
    if (!o.optional) expect(tiles.get(key(c))?.isKeyObjective, o.id).toBe(true);
  }
  expect(deploymentEntry(s)).toEqual(opts.deployment);
  for (const id of opts.deployment.lockedGeneralIds ?? []) expect(s.units.some(u => u.faction === s.playerFaction && u.generalId === id), id).toBe(true);
  // 支线的序号和主线重号：画面必须写明沿用主线哪一关，免得拿到同号主线关的地区画面
  if ((s.campaignLine ?? "alliance") !== "alliance") expect(s.mapArtOrder, "支线关要写 mapArtOrder").toBeDefined();
  for (const p of s.enemyProduction ?? []) for (const id of p.unitIds) expect(units.some(u => u.faction === p.faction && u.defId === id)).toBe(true);
  for (const e of s.events!) for (const uid of [...(e.defectUnitUids ?? []), ...(e.surrenderUnitUids ?? []), ...(e.withdrawUnitUids ?? []), ...(e.bombard?.targetUnitUids ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
  const startOwner = new Map(s.tiles.map(t => [key(t), t.owner]));
  for (const u of Object.values(s.difficultyUnits ?? {}).flat()) {
    expect(s.hostileFactions, u.uid).toContain(u.faction);
    expect(UNIT_DEFS[u.defId].isElite, u.uid).toBeFalsy();
    expect(s.units.some(x => x.faction === u.faction && x.defId === u.defId), u.uid).toBe(true);
    expect(startOwner.get(key(u)), u.uid).not.toBe(s.playerFaction);
  }
}

/** 对白：短句、不写章节号、有立绘、说话的人已经出场 */
export function expectDialogueRules(s: ScenarioDef, chapterEnd: number) {
  const units = allUnits(s);
  for (const line of allLines(s)) {
    expect(line.text.length, line.text).toBeLessThanOrEqual(48);
    expect(line.text).not.toMatch(/第\s*\d+\s*章/);
    for (const uid of [...(line.ifAlive ?? []), ...(line.ifDead ?? [])]) expect(units.some(u => u.uid === uid), uid).toBe(true);
    if (line.speaker === "旁白") { expect(line.portraitId).toBeUndefined(); continue; }
    expect(line.portraitId, line.speaker).toBeDefined();
    expect(existsSync(`public/assets/portraits/${line.portraitId}.png`), line.portraitId).toBe(true);
    const general = GENERAL_DEFS[line.portraitId!];
    if (general && NPC_PORTRAITS[line.speaker] !== line.portraitId) {
      expect(general.name).toBe(line.speaker);
      expect(general.debutChapter, general.id).toBeLessThanOrEqual(chapterEnd);
    }
  }
}
