// 纪年征服模式的规则：亡国、胜负、外交（宣战）、收入（docs/chronicle_conquest_plan.md 第二、八节）。
// 这里只依赖类型和判敌我的函数，不引 gameState，免得循环引用；gameState 在占城、结算时调用这里。
import { hexDistance } from "../hexMath";
import { tileIncome } from "../development";
import { canEngage, conquestRelation, relationKey } from "../sides";
import type {
  AxialCoord,
  ConquestNationState,
  ConquestRelation,
  ConquestRuntime,
  FactionId,
  HexTile,
  ScenarioDef,
  UnitInstance,
} from "../types";

/** 首都所在格子算不算城：城市、避难所 */
export const isSiteTile = (t: Pick<HexTile, "terrain">) => t.terrain === "city" || t.terrain === "shelter";

export function nationOf(s: Pick<ScenarioDef, "conquest">, f: FactionId): ConquestNationState | undefined {
  return s.conquest?.nations.find((n) => n.id === f);
}

/** 还没亡国的势力 */
export function liveNations(s: Pick<ScenarioDef, "conquest">): ConquestNationState[] {
  return s.conquest?.nations.filter((n) => !n.eliminated) ?? [];
}

/** 能不能占下这个归属的城：无主据点谁都能占，别的要和对方交战 */
export function canSeizeFrom(s: ScenarioDef, owner: FactionId, by: FactionId): boolean {
  if (owner === by) return false;
  if (!s.conquest) return canEngage(s, owner, by);
  return owner === "neutral" || conquestRelation(s, owner, by) === "war";
}

/** 设定两个势力的关系（返回新的局内状态；永远交战的势力不变） */
export function withRelation(c: ConquestRuntime, a: FactionId, b: FactionId, rel: ConquestRelation): ConquestRuntime {
  if (a === b) return c;
  const relations = { ...c.relations };
  if (rel === "peace") delete relations[relationKey(a, b)];
  else relations[relationKey(a, b)] = rel;
  return { ...c, relations };
}

/** 能不能宣战：双方都在、此刻中立、都不是永远交战的、不在停战期（传了 turn 才查停战期） */
export function declareWarBlockReason(s: ScenarioDef, by: FactionId, target: FactionId, turn?: number): string | null {
  const a = nationOf(s, by), b = nationOf(s, target);
  if (!a || !b || a.eliminated || b.eliminated) return "这个势力已经不在了";
  if (by === target) return "不能对自己宣战";
  const rel = conquestRelation(s, by, target);
  if (rel === "war") return "已经在交战";
  if (rel === "ally") return "是同盟，不能直接宣战";
  if (turn !== undefined) {
    const left = (s.conquest?.truces?.[relationKey(by, target)] ?? 0) - turn;
    if (left > 0) return `停战期内，还剩 ${left} 回合`;
  }
  return null;
}

/** 玩家要打掉的势力：正在交战的，加上打过我方、现在停战但没结盟的 */
export function playerFoes(state: { scenario: ScenarioDef }): FactionId[] {
  const s = state.scenario;
  const c = s.conquest;
  if (!c) return [];
  const p = s.playerFaction;
  const fought = new Set(c.foughtPlayer ?? []);
  return liveNations(s)
    .filter((n) => n.id !== p && (conquestRelation(s, p, n.id) === "war" || (fought.has(n.id) && conquestRelation(s, p, n.id) !== "ally")))
    .map((n) => n.id);
}

export interface CaptureResult {
  tiles: HexTile[];
  units: UnitInstance[];
  scenario: ScenarioDef;
  /** 写进战报的话 */
  logs: string[];
  /** 灭掉的势力 */
  fallen?: FactionId;
}

/**
 * 占城之后：占的是某个势力的首都，这个势力亡国——剩下的城和领土全归占领方，部队就地解散（《世界征服者4》的规则）。
 * tiles 是已经改好归属的地块。
 */
export function annexOnCapitalCapture(
  s: ScenarioDef,
  tiles: HexTile[],
  units: UnitInstance[],
  coord: AxialCoord,
  captor: FactionId,
  previousOwner: FactionId,
  turn: number
): CaptureResult {
  const c = s.conquest;
  const fallen = c?.nations.find((n) => !n.eliminated && n.id === previousOwner && n.capital.q === coord.q && n.capital.r === coord.r);
  if (!c || !fallen) return { tiles, units, scenario: s, logs: [] };
  const captorName = s.factionLabels?.[captor] ?? captor;
  const disbanded = units.filter((u) => u.faction === fallen.id && u.hp > 0).length;
  const nations = c.nations.map((n) => (n.id === fallen.id ? { ...n, eliminated: true, eliminatedTurn: turn, eliminatedBy: captor } : n));
  const relations = Object.fromEntries(Object.entries(c.relations).filter(([k]) => !k.split("|").includes(fallen.id)));
  const capitalName = tiles.find((t) => t.q === coord.q && t.r === coord.r)?.label ?? "首都";
  const news = `${captorName}攻占了${fallen.name}的首都${capitalName}，${fallen.name}灭亡${disbanded ? `，${disbanded} 支部队就地解散` : ""}。`;
  return {
    tiles: tiles.map((t) => (t.owner === fallen.id ? { ...t, owner: captor } : t)),
    units: units.filter((u) => u.faction !== fallen.id),
    scenario: {
      ...s,
      hostileFactions: s.hostileFactions.filter((f) => f !== fallen.id),
      conquest: { ...c, nations, relations, aiQueue: c.aiQueue.filter((f) => f !== fallen.id), news: [...c.news, news] },
    },
    logs: [news],
    fallen: fallen.id,
  };
}

/** 全图的城和避难所 */
export function siteTiles(tiles: HexTile[]): HexTile[] {
  return tiles.filter(isSiteTile);
}

/** 大局已定：全图八成的城在玩家手里，可以提前结算胜利 */
export const EARLY_SETTLE_SHARE = 0.8;
export function playerSiteShare(s: ScenarioDef, tiles: HexTile[]): number {
  const sites = siteTiles(tiles);
  return sites.length ? sites.filter((t) => t.owner === s.playerFaction).length / sites.length : 0;
}

/**
 * 征服模式的胜负：玩家首都失守判负；和玩家交战的势力全部亡国（至少灭掉过一个，或者全图过半的城在手里）判胜。
 * 中立势力不算在内，不用打它也能赢。
 */
export function conquestOutcome(s: ScenarioDef, tiles: HexTile[]): { outcome: "ongoing" | "victory" | "defeat"; outcomeReason?: string } {
  const c = s.conquest;
  if (!c) return { outcome: "ongoing" };
  const me = nationOf(s, s.playerFaction);
  if (!me || me.eliminated) {
    const cap = me && tiles.find((t) => t.q === me.capital.q && t.r === me.capital.r);
    return { outcome: "defeat", outcomeReason: `首都${cap?.label ?? ""}失守，${me?.name ?? "我方"}灭亡了。` };
  }
  if (playerFoes({ scenario: s }).length) return { outcome: "ongoing" };
  const conquered = c.nations.some((n) => n.eliminated && n.eliminatedBy === s.playerFaction);
  if (!conquered && playerSiteShare(s, tiles) < 0.5) return { outcome: "ongoing" };
  const allied = (c.foughtPlayer ?? []).some((f) => !nationOf(s, f)?.eliminated);
  return { outcome: "victory", outcomeReason: allied ? "和我方打过仗的势力不是灭亡就是成了盟友！" : "所有和我方打过仗的势力都已灭亡！" };
}

/** 势力的城数 */
export function siteCount(tiles: HexTile[], f: FactionId): number {
  let n = 0;
  for (const t of tiles) if (t.owner === f && isSiteTile(t)) n++;
  return n;
}

/** 科技点收入：每回合 12 + 每座城 5 */
export const TECH_INCOME = { base: 12, perSite: 5 };
export function techIncome(tiles: HexTile[], f: FactionId): number {
  return TECH_INCOME.base + TECH_INCOME.perSite * siteCount(tiles, f);
}

/** 兵种代际：第 gen 代能用 minEra 不晚于（剧本年份 + gen - 1）的兵种 */
export function genEra(startEra: string, gen: number): number {
  return Number(startEra) + gen - 1;
}

/** 升到第 gen 代的科技点 */
export const GEN_COSTS: Record<number, number> = { 2: 160, 3: 300, 4: 460, 5: 640 };
export const MAX_GEN = 5;

/** 各年份在原著里大致到第几章：将领登场章节不晚于它才能在这一代用 */
export const ERA_CHAPTER_END: Record<number, number> = { 211: 227, 212: 560, 213: 800, 214: 1000, 215: 9999 };

/** 一个势力的部队实力（粗估：生命 × 火力），给 AI 比强弱、给排行用 */
export function armyStrength(units: UnitInstance[], f: FactionId, attackOf: (u: UnitInstance) => number): number {
  let sum = 0;
  for (const u of units) if (u.faction === f && u.hp > 0) sum += u.hp * attackOf(u);
  return sum / 1000;
}

/** 两个势力的领土是不是挨着（相邻格分属两方，或者城相距不超过 range） */
export function nationsBorder(tiles: HexTile[], a: FactionId, b: FactionId, range = 6): boolean {
  const sa = tiles.filter((t) => t.owner === a && isSiteTile(t));
  const sb = tiles.filter((t) => t.owner === b && isSiteTile(t));
  return sa.some((x) => sb.some((y) => hexDistance(x, y) <= range));
}

/**
 * 回合推进时 AI 势力的收入：每座城的银币和合金（乘难度倍率），每回合的科技点。
 * 玩家的收入照战役的算法记在 resources 里，这里不管。
 */
export function conquestUpkeep(
  s: ScenarioDef,
  tiles: HexTile[],
  funds: Partial<Record<FactionId, { coins: number; alloy: number }>>
): { scenario: ScenarioDef; enemyFunds: Partial<Record<FactionId, { coins: number; alloy: number }>> } {
  const c = s.conquest;
  if (!c) return { scenario: s, enemyFunds: funds };
  const next = { ...funds };
  const nations = c.nations.map((n) => {
    if (n.eliminated || n.id === s.playerFaction) return n;
    let coins = 0, alloy = 0;
    for (const t of tiles) if (t.owner === n.id) {
      const inc = tileIncome(t);
      coins += inc.coins; alloy += inc.alloy;
    }
    const prev = next[n.id] ?? { coins: 0, alloy: 0 };
    next[n.id] = { coins: prev.coins + Math.round(coins * c.aiIncomeMult), alloy: prev.alloy + Math.round(alloy * c.aiIncomeMult) };
    return { ...n, techPoints: (n.techPoints ?? 0) + techIncome(tiles, n.id) };
  });
  // 下一个电脑回合：还在的势力按剧本顺序重新排队
  const aiQueue = nations.filter((n) => !n.eliminated && n.id !== s.playerFaction).map((n) => n.id);
  return { scenario: { ...s, conquest: { ...c, nations, aiQueue, aiPrepared: [] } }, enemyFunds: next };
}
