// 纪年征服里玩家和电脑共用的局内操作：宣战、军备升代、战况快报
import { appendLog, type GameState } from "../gameState";
import { conquestRelation } from "../sides";
import type { ConquestNationState, FactionId } from "../types";
import { syncPlayerGen } from "./generals";
import { conquestTechValue } from "../../data/conquestTech";
import { DIFFICULTIES, scenarioDifficulty } from "../difficulty";
import { EARLY_SETTLE_SHARE, GEN_COSTS, MAX_GEN, declareWarBlockReason, nationOf, playerSiteShare, withRelation } from "./rules";

export function nationName(state: GameState, f: FactionId): string {
  if (f === "neutral") return "无主据点";
  return nationOf(state.scenario, f)?.name ?? state.scenario.factionLabels?.[f] ?? f;
}

export function setNation(state: GameState, f: FactionId, patch: Partial<ConquestNationState>): GameState {
  const c = state.scenario.conquest!;
  return { ...state, scenario: { ...state.scenario, conquest: { ...c, nations: c.nations.map((n) => (n.id === f ? { ...n, ...patch } : n)) } } };
}

/** 记一条战况快报（外交面板里能翻），同时进战报 */
export function pushNews(state: GameState, line: string, tone: "system" | "enemy" | "alliance" = "system"): GameState {
  const c = state.scenario.conquest!;
  const next = { ...state, scenario: { ...state.scenario, conquest: { ...c, news: [...c.news, `第 ${state.turn} 回合：${line}`].slice(-60) } } };
  return { ...next, ...appendLog(next, line, tone) };
}

/** 势力间宣战（电脑和玩家都走这里） */
export function declareWar(state: GameState, by: FactionId, target: FactionId): GameState {
  const c = state.scenario.conquest;
  if (!c || conquestRelation(state.scenario, by, target) === "war") return state;
  const player = state.scenario.playerFaction;
  // 和玩家打过仗的势力记下来：之后停战了，胜利时也还要把它打掉
  const other = by === player ? target : target === player ? by : null;
  const fought = other && !(c.foughtPlayer ?? []).includes(other) ? [...(c.foughtPlayer ?? []), other] : c.foughtPlayer;
  const next = { ...state, scenario: { ...state.scenario, conquest: { ...withRelation(c, by, target, "war"), foughtPlayer: fought } } };
  if (by === player) return pushNews(next, `我方向${nationName(state, target)}宣战！`, "alliance");
  const toPlayer = target === player;
  return pushNews(next, `${nationName(state, by)}向${toPlayer ? "我方" : nationName(state, target)}宣战！`, toPlayer ? "enemy" : "system");
}

/** 玩家对一个势力宣战（中立势力宣战后变成敌人，但不会因此加入你的其他敌人一边） */
export function playerDeclareWar(state: GameState, target: FactionId): GameState {
  if (state.outcome !== "ongoing" || declareWarBlockReason(state.scenario, state.scenario.playerFaction, target, state.turn)) return state;
  return declareWar(state, state.scenario.playerFaction, target);
}

/** 玩家升到第 gen 代要花的科技点（局外征服科技“军备规划”打折） */
export function playerGenCost(state: Pick<GameState, "scenario">, gen: number): number {
  return Math.round(GEN_COSTS[gen] * (1 - conquestTechValue(state.scenario.conquest?.cqTech, "cq_arsenal")));
}

/** 玩家升下一代军备：花科技点，解锁下一年份的兵种和将领 */
export function generationBlockReason(state: GameState): string | null {
  const me = nationOf(state.scenario, state.scenario.playerFaction);
  if (!me) return "不是征服模式";
  if (me.gen >= MAX_GEN) return "军备已经是最新一代";
  if (state.resources.tech < playerGenCost(state, me.gen + 1)) return "科技点不足";
  return null;
}

export function researchGeneration(state: GameState): GameState {
  if (state.outcome !== "ongoing" || generationBlockReason(state)) return state;
  const player = state.scenario.playerFaction;
  const me = nationOf(state.scenario, player)!;
  const gen = me.gen + 1;
  let next: GameState = { ...state, resources: { ...state.resources, tech: state.resources.tech - playerGenCost(state, gen) } };
  next = setNation(next, player, { gen });
  next = syncPlayerGen(next);
  return pushNews(next, `我方军备升到第 ${gen} 代，新的兵种和将领可以用了。`, "alliance");
}

/** 大局已定（全图八成的城在手）：可以提前结算胜利 */
export function canSettleConquest(state: GameState): boolean {
  return !!state.scenario.conquest && state.outcome === "ongoing" && playerSiteShare(state.scenario, state.tiles) >= EARLY_SETTLE_SHARE;
}

export function settleConquest(state: GameState): GameState {
  if (!canSettleConquest(state)) return state;
  const pct = Math.round(playerSiteShare(state.scenario, state.tiles) * 100);
  const next = pushNews(state, `大局已定：全图 ${pct}% 的城都在我方手里。`, "alliance");
  return { ...next, outcome: "victory", outcomeReason: `大局已定：全图 ${pct}% 的城都在我方手里，提前结算胜利！` };
}

/** 征服胜利发的军功：基础 300，每灭一国 +120，加上本局战功（合计封顶 1500），再乘难度倍率 */
export const CONQUEST_MERIT_CAP = 1500;
export function conquestMerit(state: GameState): number {
  const c = state.scenario.conquest;
  if (!c) return 0;
  const conquered = c.nations.filter((n) => n.eliminated && n.eliminatedBy === state.scenario.playerFaction).length;
  const base = Math.min(CONQUEST_MERIT_CAP, 300 + conquered * 120 + state.earnedMerit);
  return Math.round(base * DIFFICULTIES[scenarioDifficulty(state.scenario)].meritMult);
}

/** 征服通关记录：剧本 id:势力 → 打通过的最高难度 */
export const STORAGE_CONQUEST_CLEARS_KEY = "wc404_conquest_clears_v1";
