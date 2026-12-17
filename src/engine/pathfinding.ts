import { effectiveMove } from "./passives";
import { coordKey, hexNeighbors } from "./hexMath";
import { unitBranch } from "./branches";
import { canEngage, sameSide, sameTeam, type SideScope } from "./sides";
import type { AxialCoord, FactionId, HexTile, UnitCategory, UnitInstance } from "./types";

/** 敌我关系的依据：只给玩家阵营时按“玩家与友军一边”；给出整关时，本关各敌对阵营之间也算一边（与 sameTeam 一致） */
export type PathSide = FactionId | SideScope;
import { UNIT_DEFS } from "../data/roster";
import { TERRAIN_STYLES } from "../styles/palette";

export interface ReachableNode {
  coord: AxialCoord;
  cost: number;
  parentKey: string | null;
}

function isAdjacentToEnemyGround(
  coord: AxialCoord,
  faction: FactionId,
  unitMap: Map<string, UnitInstance>,
  playerFaction?: PathSide
): boolean {
  for (const n of hexNeighbors(coord)) {
    const u = unitMap.get(coordKey(n.q, n.r));
    // 按兵不动的内应不封锁周边移动；玩家与友军互不封锁；征服模式里中立势力的部队只占格、不封锁
    if (!u || u.dormant || !engages(u.faction, faction, playerFaction)) continue;
    const def = UNIT_DEFS[u.defId];
    if (def && def.category !== "air") {
      return true;
    }
  }
  return false;
}

export function getMoveCost(terrain: HexTile["terrain"], category: UnitCategory, defId: string): number {
  if (category === "air") return 1;
  // 海军单位可沿水系/桥下水道航行（不可登岸）
  if (category === "naval") {
    return terrain === "river" || terrain === "bridge" ? 1 : Infinity;
  }
  // 215终局「信天翁」空天突击师无视地面地形阻滞（仅不可停于深水河道）
  if (defId === "orbital_shock") {
    return terrain === "river" ? Infinity : 1;
  }
  // 滑翔机空降步兵可飞越深水河道与复杂地形（停留点在最终筛选中排除深水）
  if (defId === "glider_airborne") {
    return 1;
  }
  // 沙海骑兵机动特化：平原与废墟无视地形减速
  if (defId === "desert_raiders" && (terrain === "plains" || terrain === "ruins")) {
    return 1;
  }
  // 「十字蛛」机器人、魔鬼甲壳虫、驯化死爪无视废墟/森林减速
  if (
    (defId === "spider_drone" || defId === "ghost_beetle" || defId === "tamed_deathclaw") &&
    (terrain === "ruins" || terrain === "forest")
  ) {
    return 1;
  }
  // 五大兵种的地形差异：装甲上不了山，装甲和火炮钻森林更慢（步兵不受影响）
  const branch = unitBranch({ id: defId, category });
  if (branch === "armor" && terrain === "mountain") return Infinity;
  if ((branch === "armor" || branch === "artillery") && terrain === "forest") return 3;
  const style = TERRAIN_STYLES[terrain];
  if (!style.passableGround) return Infinity;
  return style.moveCost;
}

/** 交战双方：对方部队封锁周边移动（战役里不同边就是交战；征服模式看关系表） */
function engages(a: FactionId, b: FactionId, side?: PathSide): boolean {
  if (!side) return a !== b;
  return typeof side === "string" ? !sameSide(a, b, side) : canEngage(side, a, b);
}

/** 同阵营；给出玩家阵营时，玩家与友军也算同一边 */
function isFriend(a: FactionId, b: FactionId, side?: PathSide): boolean {
  if (!side) return a === b;
  return typeof side === "string" ? sameSide(a, b, side) : sameTeam(side, a, b);
}

/**
 * 可达格。给出 playerFaction 时，玩家与友军可互相穿过、互不封锁控制区，
 * 但不能停在有对方单位的格子上（所有有单位的格子都不能停）。
 */
export function getReachableHexes(
  unit: UnitInstance,
  tileMap: Map<string, HexTile>,
  units: UnitInstance[],
  playerFaction?: PathSide
): Map<string, ReachableNode> {
  const def = UNIT_DEFS[unit.defId];
  const result = new Map<string, ReachableNode>();
  if (!def || def.move <= 0 || unit.acted || unit.hasMoved) return result;

  const unitMap = new Map<string, UnitInstance>();
  for (const u of units) {
    if (u.hp > 0) unitMap.set(coordKey(u.q, u.r), u);
  }

  const startKey = coordKey(unit.q, unit.r);
  const startCoord: AxialCoord = { q: unit.q, r: unit.r };
  const distMap = new Map<string, number>([[startKey, 0]]);
  const nodeMap = new Map<string, ReachableNode>([
    [startKey, { coord: startCoord, cost: 0, parentKey: null }],
  ]);

  const queue: Array<{ coord: AxialCoord; cost: number }> = [{ coord: startCoord, cost: 0 }];
  const ignoreZoc =
    def.category === "air" ||
    unit.generalId === "yeshi" ||
    unit.defId === "orbital_shock" ||
    unit.defId === "glider_airborne";

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift()!;
    const curKey = coordKey(current.coord.q, current.coord.r);
    if (current.cost > (distMap.get(curKey) ?? Infinity)) continue;

    if (curKey !== startKey && !ignoreZoc && isAdjacentToEnemyGround(current.coord, unit.faction, unitMap, playerFaction)) {
      continue;
    }

    for (const next of hexNeighbors(current.coord)) {
      const nextKey = coordKey(next.q, next.r);
      const tile = tileMap.get(nextKey);
      if (!tile) continue;

      const stepCost = getMoveCost(tile.terrain, def.category, def.id);
      if (!Number.isFinite(stepCost)) continue;

      const occupant = unitMap.get(nextKey);
      if (occupant && !isFriend(occupant.faction, unit.faction, playerFaction) && def.category !== "air") {
        continue;
      }

      const nextCost = current.cost + stepCost;
      if (nextCost > effectiveMove(unit)) continue;

      if (nextCost < (distMap.get(nextKey) ?? Infinity)) {
        distMap.set(nextKey, nextCost);
        nodeMap.set(nextKey, { coord: next, cost: nextCost, parentKey: curKey });
        queue.push({ coord: next, cost: nextCost });
      }
    }
  }

  for (const [k, node] of nodeMap.entries()) {
    if (k === startKey) continue;
    if (unitMap.has(k)) continue;
    if (def.id === "glider_airborne" && tileMap.get(k)?.terrain === "river") continue;
    result.set(k, node);
  }

  return result;
}

export function reconstructPath(
  target: AxialCoord,
  reachable: Map<string, ReachableNode>,
  allTilesStartCoord: AxialCoord
): AxialCoord[] {
  const targetKey = coordKey(target.q, target.r);
  const startKey = coordKey(allTilesStartCoord.q, allTilesStartCoord.r);
  const targetNode = reachable.get(targetKey);
  if (!targetNode) return [];

  const path: AxialCoord[] = [targetNode.coord];
  let curParent = targetNode.parentKey;
  while (curParent && curParent !== startKey) {
    const parentNode = reachable.get(curParent);
    if (!parentNode) break;
    path.unshift(parentNode.coord);
    curParent = parentNode.parentKey;
  }
  return path;
}
