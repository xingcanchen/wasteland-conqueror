import { DIFFICULTIES, enemyDamageMult, scenarioDifficulty } from "./difficulty";
import { focusCombatOf } from "./conquest/focus";
import { baseSiteTier, TIER_NUMERAL } from "../data/settlements";
import { UNIT_DEFS } from "../data/roster";
import { appendLog, type GameState } from "./gameState";
import { hexDistance } from "./hexMath";
import { TERRAIN_STYLES } from "../styles/palette";
import type { AxialCoord, CombatTech, FactionId, HexTile, StructureKind, TechLevels, TechLine, TerrainType, UnitInstance } from "./types";
import { isFriendlySide, sameSide } from "./sides";

export const TECH_MAX_LEVEL = 3;
/** 纪年征服：守自家首都的驻军防御加成 */
export const CAPITAL_GARRISON_PCT = 25;
export const TECH_COSTS = [40, 70, 100];
export const TECH_ATTACK_PER_LEVEL = 0.06;
export const TECH_DAMAGE_CUT_PER_LEVEL = 0.04;
export const TECH_BUILD_DISCOUNT_PER_LEVEL = 0.1;
export const TECH_LINES: Array<{ id: TechLine; name: string; covers: string }> = [
  { id: "infantry", name: "步兵", covers: "步兵" },
  { id: "armor", name: "装甲", covers: "装甲" },
  { id: "artillery", name: "炮兵", covers: "炮兵 / 防空 / 特种车辆" },
  { id: "civic", name: "城建", covers: "城市升级与工事" },
];
export const CITY_UPGRADES: Record<2 | 3 | 4, { coins: number; alloy: number; incomeCoins: number; incomeAlloy: number; garrisonPct: number; civicLevel: number }> = {
  2: { coins: 120, alloy: 20, incomeCoins: 20, incomeAlloy: 0, garrisonPct: 5, civicLevel: 1 },
  3: { coins: 200, alloy: 45, incomeCoins: 30, incomeAlloy: 5, garrisonPct: 5, civicLevel: 2 },
  4: { coins: 300, alloy: 80, incomeCoins: 40, incomeAlloy: 5, garrisonPct: 5, civicLevel: 3 },
};
export const STRUCTURE_DEFS: Record<StructureKind, { name: string; coins: number; alloy: number; summary: string }> = {
  trench: { name: "战壕", coins: 40, alloy: 0, summary: "本格我方步兵减伤 20%" },
  bunker: { name: "碉堡", coins: 80, alloy: 20, summary: "本格我方地面部队减伤 25%" },
  depot: { name: "补给站", coins: 100, alloy: 25, summary: "回合初，本格及邻格我方部队恢复 10% 生命" },
};
export const BUILDABLE_TERRAIN: TerrainType[] = ["plains", "road", "ruins", "forest"];

export function techLevelsOf(state: GameState): TechLevels {
  return { infantry: 0, armor: 0, artillery: 0, civic: 0, ...state.techLevels };
}
export function combatTechOf(state: GameState): Partial<Record<FactionId, CombatTech>> {
  const result: Partial<Record<FactionId, CombatTech>> = { [state.scenario.playerFaction]: { ...techLevelsOf(state), ...focusCombatOf(state.scenario, state.scenario.playerFaction) } };
  const id = scenarioDifficulty(state.scenario);
  const level = DIFFICULTIES[id].enemyTechLevel, damageMult = enemyDamageMult(state.scenario, id);
  // 征服模式：各 AI 势力自己研究的战斗科技，再加难度给的等级（封顶 3 级）
  const nations = state.scenario.conquest?.nations;
  if (nations) {
    for (const n of nations) if (n.id !== state.scenario.playerFaction && !n.eliminated) {
      const own = n.techLevels ?? { infantry: 0, armor: 0, artillery: 0, civic: 0 };
      result[n.id] = { infantry: Math.min(TECH_MAX_LEVEL, own.infantry + level), armor: Math.min(TECH_MAX_LEVEL, own.armor + level),
        artillery: Math.min(TECH_MAX_LEVEL, own.artillery + level), civic: own.civic, ...(damageMult !== 1 ? { damageMult } : {}),
        ...focusCombatOf(state.scenario, n.id) };
    }
    return result;
  }
  if (level || damageMult !== 1) for (const faction of state.scenario.hostileFactions)
    result[faction] = { infantry: level, armor: level, artillery: level, civic: 0, ...(damageMult !== 1 ? { damageMult } : {}) };
  return result;
}
export function baseCityTier(tile: HexTile): 1 | 2 | 3 | 4 { return baseSiteTier(tile); }
export function cityLevel(tile: HexTile): 1 | 2 | 3 | 4 { return tile.cityLevel ?? baseCityTier(tile); }
export function cityUpgradeBonus(tile: HexTile): { coins: number; alloy: number; garrisonPct: number } {
  const bonus = { coins: 0, alloy: 0, garrisonPct: 0 };
  if (tile.terrain !== "city") return bonus;
  for (let level = baseCityTier(tile) + 1; level <= cityLevel(tile); level++) {
    const d = CITY_UPGRADES[level as 2 | 3 | 4];
    bonus.coins += d.incomeCoins; bonus.alloy += d.incomeAlloy; bonus.garrisonPct += d.garrisonPct;
  }
  return bonus;
}
export function tileIncome(tile: HexTile): { coins: number; alloy: number } {
  const b = cityUpgradeBonus(tile);
  return { coins: (tile.incomeCoins ?? 0) + b.coins, alloy: (tile.incomeAlloy ?? 0) + b.alloy };
}
const tileAt = (s: GameState, c: AxialCoord) => s.tiles.find(t => t.q === c.q && t.r === c.r);
/** 战报里的地点：有地名用地名，没有就写地形（不写坐标） */
export const placeName = (t: HexTile) => t.label ?? TERRAIN_STYLES[t.terrain].label;
function fundsReason(s: GameState, cost: { coins: number; alloy: number }): string | null {
  if (s.resources.coins < cost.coins) return "银币不足";
  if (s.resources.alloy < cost.alloy) return "合金不足";
  return null;
}
export function cityUpgradeBlockReason(state: GameState, coord: AxialCoord): string | null {
  if (state.outcome !== "ongoing") return "战斗已结束";
  const t = tileAt(state, coord);
  if (!t) return "地块不存在";
  if (t.terrain === "shelter") return "避难所不能升级";
  if (t.terrain !== "city") return "只能升级城市";
  if (t.owner !== state.scenario.playerFaction) return "只能升级我方城市";
  const level = cityLevel(t);
  if (level >= 4) return "已到最高等级";
  if (t.lastUpgradeTurn === state.turn) return "本回合已升级";
  const cost = CITY_UPGRADES[(level + 1) as 2 | 3 | 4];
  if (techLevelsOf(state).civic < cost.civicLevel) return `需城建 ${cost.civicLevel} 级`;
  return fundsReason(state, cost);
}
export function upgradeCity(state: GameState, coord: AxialCoord): GameState {
  if (cityUpgradeBlockReason(state, coord)) return state;
  const t = tileAt(state, coord)!;
  const level = (cityLevel(t) + 1) as 2 | 3 | 4;
  const cost = CITY_UPGRADES[level];
  return { ...state,
    tiles: state.tiles.map(tile => tile === t ? { ...tile, cityLevel: level, lastUpgradeTurn: state.turn } : tile),
    resources: { ...state.resources, coins: state.resources.coins - cost.coins, alloy: state.resources.alloy - cost.alloy },
    ...appendLog(state, `${t.label ?? "城市"}升至繁荣 ${TIER_NUMERAL[level]}`, "alliance") };
}
export function techResearchBlockReason(state: GameState, line: TechLine): string | null {
  if (state.outcome !== "ongoing") return "战斗已结束";
  if (!TECH_LINES.some(l => l.id === line)) return "未知科技路线";
  const level = techLevelsOf(state)[line];
  if (level >= TECH_MAX_LEVEL) return "已到最高等级";
  if (state.resources.tech < TECH_COSTS[level]) return "科技点不足";
  return null;
}
export function researchTech(state: GameState, line: TechLine): GameState {
  if (techResearchBlockReason(state, line)) return state;
  const levels = techLevelsOf(state), level = levels[line];
  return { ...state, techLevels: { ...levels, [line]: level + 1 },
    resources: { ...state.resources, tech: state.resources.tech - TECH_COSTS[level] },
    ...appendLog(state, `${TECH_LINES.find(l => l.id === line)!.name}科技提升至 ${level + 1} 级`, "alliance") };
}
export function structureCost(state: GameState, kind: StructureKind): { coins: number; alloy: number } {
  const discount = 1 - TECH_BUILD_DISCOUNT_PER_LEVEL * techLevelsOf(state).civic;
  return { coins: Math.round(STRUCTURE_DEFS[kind].coins * discount), alloy: Math.round(STRUCTURE_DEFS[kind].alloy * discount) };
}
export function buildBlockReason(state: GameState, coord: AxialCoord, kind: StructureKind): string | null {
  if (state.outcome !== "ongoing") return "战斗已结束";
  const t = tileAt(state, coord), player = state.scenario.playerFaction;
  if (!t) return "地块不存在";
  if (t.owner !== player) return "只能在我方领土上建造";
  if (!BUILDABLE_TERRAIN.includes(t.terrain)) {
    const names: Partial<Record<TerrainType, string>> = { mountain: "山地", river: "河流", bridge: "桥梁", city: "城市", shelter: "避难所" };
    return `${names[t.terrain] ?? "该地形"}不能建造`;
  }
  if (state.units.some(u => u.hp > 0 && !isFriendlySide(state.scenario, u.faction) && hexDistance(u, t) === 0)) return "本格有敌军";
  if (t.structure) return "这里已有工事";
  if (!state.units.some(u => u.hp > 0 && u.faction === player && hexDistance(u, t) <= 1)) return "本格及邻格无我方部队";
  if (!STRUCTURE_DEFS[kind]) return "未知工事类型";
  return fundsReason(state, structureCost(state, kind));
}
export function buildStructure(state: GameState, coord: AxialCoord, kind: StructureKind): GameState {
  if (buildBlockReason(state, coord, kind)) return state;
  const t = tileAt(state, coord)!, cost = structureCost(state, kind);
  return { ...state, tiles: state.tiles.map(tile => tile === t ? { ...tile, structure: { kind, faction: state.scenario.playerFaction } } : tile),
    resources: { ...state.resources, coins: state.resources.coins - cost.coins, alloy: state.resources.alloy - cost.alloy },
    ...appendLog(state, `在${placeName(t)}建成${STRUCTURE_DEFS[kind].name}`, "alliance") };
}
export function demolishBlockReason(state: GameState, coord: AxialCoord): string | null {
  if (state.outcome !== "ongoing") return "战斗已结束";
  const t = tileAt(state, coord);
  if (!t) return "地块不存在";
  if (!t.structure) return "这里没有工事";
  if (t.structure.faction !== state.scenario.playerFaction) return "只能拆除我方工事";
  return null;
}
export function demolishStructure(state: GameState, coord: AxialCoord): GameState {
  if (demolishBlockReason(state, coord)) return state;
  const t = tileAt(state, coord)!;
  return { ...state, tiles: state.tiles.map(tile => {
    if (tile !== t) return tile;
    const copy = { ...tile }; delete copy.structure; return copy;
  }), ...appendLog(state, `拆除了${placeName(t)}的${STRUCTURE_DEFS[t.structure!.kind].name}`, "alliance") };
}
/** 城或工事算不算这支部队自己的：同阵营；给了玩家阵营时，玩家与友军也互用对方的城和工事 */
export function holdsAsOwn(owner: FactionId, unit: Pick<UnitInstance, "faction">, playerFaction?: FactionId): boolean {
  return playerFaction ? sameSide(owner, unit.faction, playerFaction) : owner === unit.faction;
}
export function fortificationPct(tile: HexTile, unit: UnitInstance, playerFaction?: FactionId): number {
  if (tile.q !== unit.q || tile.r !== unit.r) return 0;
  const category = UNIT_DEFS[unit.defId]?.category;
  let pct = tile.terrain === "city" && holdsAsOwn(tile.owner, unit, playerFaction) ? cityUpgradeBonus(tile).garrisonPct : 0;
  // 纪年征服：守自家首都
  if (tile.capitalOf && tile.owner === tile.capitalOf && unit.faction === tile.owner && category !== "air") pct += CAPITAL_GARRISON_PCT;
  if (tile.structure && holdsAsOwn(tile.structure.faction, unit, playerFaction)) {
    if (tile.structure.kind === "trench" && category === "infantry") pct += 20;
    if (tile.structure.kind === "bunker" && category && category !== "air") pct += 25;
  }
  return pct;
}
