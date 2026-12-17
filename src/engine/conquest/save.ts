// 纪年征服的存档：一局一千多格、要打几十回合，整张地图不进存档。
// 存档只记“和开局不一样的格子”（归属、城市等级、工事、炸平），读档时按剧本重新生成地图再盖上去。
import { conquestScenarioById } from "../../data/conquest";
import { scenarioDifficulty } from "../difficulty";
import type { GameState } from "../gameState";
import { coordKey } from "../hexMath";
import type { HexTile } from "../types";
import { buildConquestScenario } from "./setup";

/** 存档里会变的地块字段 */
const DYNAMIC_FIELDS = ["owner", "cityLevel", "lastUpgradeTurn", "structure", "razed"] as const;
type DynamicField = (typeof DYNAMIC_FIELDS)[number];
/** 一格的变化：字段值为 null 表示开局有、现在没有 */
export type TileDiff = { [K in DynamicField]?: HexTile[K] | null };
export interface PackedConquestTiles {
  v: 1;
  diffs: Record<string, TileDiff>;
}

/** 开局地图只和剧本、玩家势力、难度、种子有关：每回合自动存档都要比对，算一次记住（只读，不要改它） */
let baseCache: { key: string; base: ReturnType<typeof buildConquestScenario> } | null = null;
function baseScenario(state: GameState) {
  const c = state.scenario.conquest;
  if (!c) throw new Error("不是征服模式的战局");
  const def = conquestScenarioById(c.scenarioId);
  if (!def) throw new Error(`找不到征服剧本 ${c.scenarioId}`);
  const key = `${c.scenarioId}|${state.scenario.playerFaction}|${scenarioDifficulty(state.scenario)}|${c.seed ?? 0}`;
  if (baseCache?.key !== key) baseCache = { key, base: buildConquestScenario(def, state.scenario.playerFaction, scenarioDifficulty(state.scenario), c.seed ?? 0) };
  return baseCache.base;
}

/** 压缩：地图和开局部队清空，只留变化 */
export function packConquestState(state: GameState): { state: GameState; tiles: PackedConquestTiles } {
  const base = baseScenario(state);
  const byKey = new Map(base.tiles.map((t) => [coordKey(t.q, t.r), t]));
  const diffs: Record<string, TileDiff> = {};
  for (const t of state.tiles) {
    const k = coordKey(t.q, t.r);
    const b = byKey.get(k);
    const d: TileDiff = {};
    for (const f of DYNAMIC_FIELDS) {
      const now = t[f], was = b?.[f];
      if (JSON.stringify(now) === JSON.stringify(was)) continue;
      (d as Record<string, unknown>)[f] = now === undefined ? null : now;
    }
    if (Object.keys(d).length) diffs[k] = d;
  }
  return {
    state: { ...state, tiles: [], scenario: { ...state.scenario, tiles: [], units: [] } },
    tiles: { v: 1, diffs },
  };
}

/** 解压：按剧本重建地图，盖上存档里的变化 */
export function unpackConquestState(state: GameState, packed: PackedConquestTiles): GameState {
  const base = baseScenario(state);
  const tiles = base.tiles.map((t) => {
    const d = packed.diffs[coordKey(t.q, t.r)];
    if (!d) return { ...t };
    const next: HexTile = { ...t };
    for (const [f, v] of Object.entries(d)) {
      if (v === null) delete (next as unknown as Record<string, unknown>)[f];
      else (next as unknown as Record<string, unknown>)[f] = v;
    }
    return next;
  });
  // 缓存里的开局地图是共用的：交出去的都是复制品
  return { ...state, tiles, scenario: { ...state.scenario, tiles: base.tiles.map((t) => ({ ...t })), units: base.units.map((u) => ({ ...u })) } };
}
