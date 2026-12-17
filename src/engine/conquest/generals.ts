// 纪年征服模式的兵种与将领：按势力的代际解锁（docs/chronicle_conquest_plan.md 第八节第 4、7 条）
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "../../data/roster";
import { hqGeneralIds, isRecruited } from "../progression";
import { conquestTechValue } from "../../data/conquestTech";
import { playerGeneralPool, playerRoster } from "./focus";
import type { FactionId, HqProgression, ScenarioDef } from "../types";
import { ERA_CHAPTER_END, genEra, nationOf } from "./rules";

/** 征服模式同时带兵的将领上限 */
export const CONQUEST_GENERAL_CAP = 10;

/** 这个势力在当前代际能造的兵种（不含特种精英、唯一单位和造不出来的剧情单位） */
export function rosterInGen(s: Pick<ScenarioDef, "conquest" | "era">, f: FactionId, gen?: number): string[] {
  const n = nationOf(s, f);
  if (!n) return [];
  const era = genEra(s.era, gen ?? n.gen);
  return n.roster.filter((id) => {
    const d = UNIT_DEFS[id];
    return !!d && !d.isElite && !UNIQUE_UNIT_IDS.has(id) && d.costCoins > 0 && (Number(d.minEra ?? 211) <= era || !!n.earlyRoster?.includes(id));
  });
}

/** 特种兵（404 的“第四天灾”兵团）：只有 404 有，按最早出现的年份随代际解锁 */
export const ELITE_NATION: FactionId = "alliance";
export function elitesInGen(s: Pick<ScenarioDef, "conquest" | "era">, f: FactionId, gen?: number): string[] {
  const n = nationOf(s, f);
  // 玩家不论哪国都能派特种兵（征服模式全兵种开放）；电脑只有 404 有
  if (!n || (f !== ELITE_NATION && f !== (s as Partial<ScenarioDef>).playerFaction)) return [];
  const era = genEra(s.era, gen ?? n.gen);
  return Object.values(UNIT_DEFS)
    .filter((d) => d.isElite && Number(d.minEra ?? 211) <= era)
    .map((d) => d.id);
}

/** 这一代才解锁的特种兵 */
export function elitesUnlockedAt(s: Pick<ScenarioDef, "conquest" | "era">, f: FactionId, gen: number): string[] {
  const before = new Set(gen > 1 ? elitesInGen(s, f, gen - 1) : []);
  return elitesInGen(s, f, gen).filter((id) => !before.has(id));
}

/** 这一代才解锁的兵种（科技面板上列出来） */
export function rosterUnlockedAt(s: Pick<ScenarioDef, "conquest" | "era">, f: FactionId, gen: number): string[] {
  const before = new Set(gen > 1 ? rosterInGen(s, f, gen - 1) : []);
  return rosterInGen(s, f, gen).filter((id) => !before.has(id));
}

/** 这个势力在当前代际能用的将领（登场章节不晚于这一代对应的年份） */
export function generalsInGen(s: Pick<ScenarioDef, "conquest" | "era">, f: FactionId, gen?: number): string[] {
  const n = nationOf(s, f);
  if (!n) return [];
  const chapter = ERA_CHAPTER_END[genEra(s.era, gen ?? n.gen)] ?? 9999;
  return n.generals.filter((id) => GENERAL_DEFS[id] && GENERAL_DEFS[id].debutChapter <= chapter);
}

/**
 * 玩家能委派的将领：全部将领按登场章节开放（本国还在图上、正为本国打仗的请不来）；
 * 司令部管的将领还要已经入伍。上限 10 人，局外征服科技“前沿指挥部”再加。
 */
export function conquestDeployment(s: ScenarioDef, hq?: HqProgression): { cap: number; generalIds: string[] } {
  const hqIds = new Set(hqGeneralIds());
  const ids = playerGeneralPool(s).filter((id) => !hq || !hqIds.has(id) || isRecruited(hq, id));
  return { cap: CONQUEST_GENERAL_CAP + conquestTechValue(s.conquest?.cqTech, "cq_command"), generalIds: ids };
}

/** 玩家升到第 gen 代之后：能造的兵、能委派的将领跟着换（军备研究和读档时调用） */
export function syncPlayerGen<T extends { scenario: ScenarioDef; hqProgression?: HqProgression; deployment?: { cap: number | null; generalIds: string[] } }>(state: T): T {
  const s = state.scenario;
  if (!s.conquest) return state;
  return {
    ...state,
    scenario: { ...s, unlockedUnitIds: playerRoster(s), unlockedEliteIds: elitesInGen(s, s.playerFaction) },
    deployment: conquestDeployment(s, state.hqProgression),
  };
}
