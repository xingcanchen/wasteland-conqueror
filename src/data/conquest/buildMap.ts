// 把征服剧本的数据（地形字符、城、公路、驻军）变成地块和部队
import { cityUpgradeBonus } from "../../engine/development";
import { coordKey, hexDistance, hexNeighbors, offsetToAxial } from "../../engine/hexMath";
import type { AxialCoord, FactionId, HexTile, TerrainType, UnitInstance } from "../../engine/types";
import { GENERAL_DEFS, UNIT_DEFS } from "../roster";
import type { ConquestCityDef, ConquestScenarioDef } from "./types";

/** 各繁荣等级一座城每回合的收入 */
export const TIER_INCOME: Record<1 | 2 | 3 | 4, { coins: number; alloy: number }> = {
  // 征服模式要打得热闹：城的收入是最早一版的 1.6 倍左右，小镇也出一点合金
  1: { coins: 25, alloy: 5 },
  2: { coins: 40, alloy: 10 },
  3: { coins: 65, alloy: 18 },
  4: { coins: 95, alloy: 25 },
};
const SHELTER_INCOME = { coins: 65, alloy: 25 };

const CHAR_TERRAIN: Record<string, TerrainType> = { ".": "plains", h: "plains", f: "forest", M: "mountain", "~": "river", r: "ruins" };

/** 确定性的格子噪声（同一张图每次生成都一样） */
function cellHash(col: number, row: number, salt: number): number {
  let h = (Math.imul(col + 101, 374761393) + Math.imul(row + 7, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const cellKey = (col: number, row: number) => `${col},${row}`;

/** 偏移坐标的邻格 */
function offsetNeighbors(col: number, row: number): Array<[number, number]> {
  const { q, r } = offsetToAxial(col, row);
  return hexNeighbors({ q, r }).map((n) => {
    const c = n.q + Math.floor((n.r - (n.r & 1)) / 2);
    return [c, n.r] as [number, number];
  });
}

export function cityByLabel(def: ConquestScenarioDef, label: string): ConquestCityDef {
  const c = def.cities.find((x) => x.label === label);
  if (!c) throw new Error(`征服剧本 ${def.id} 没有城：${label}`);
  return c;
}

/** 两个格子之间的六角格直线（含两端），格格相邻 */
export function hexLine(from: [number, number], to: [number, number]): Array<[number, number]> {
  const a = offsetToAxial(from[0], from[1]), b = offsetToAxial(to[0], to[1]);
  const n = hexDistance(a, b);
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    // 立方坐标插值后取整（加一点偏移，避免正好落在两格交界上时左右摇摆）
    const t = n === 0 ? 0 : i / n;
    const x = a.q + (b.q - a.q) * t + 1e-6, z = a.r + (b.r - a.r) * t + 2e-6, y = -x - z;
    let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
    const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
    if (dx > dy && dx > dz) rx = -ry - rz;
    else if (dy <= dz) rz = -rx - ry;
    out.push([rx + Math.floor((rz - (rz & 1)) / 2), rz]);
  }
  return out;
}

/** 生成地形格（还没有归属） */
function terrainGrid(def: ConquestScenarioDef): Map<string, TerrainType> {
  const grid = new Map<string, TerrainType>();
  for (let row = 0; row < def.rows; row++) {
    const line = def.terrain[row] ?? "";
    for (let col = 0; col < def.cols; col++) {
      let t = CHAR_TERRAIN[line[col] ?? "."] ?? "plains";
      // 空旷的平原上撒一点树林和废墟，地面不至于一片平
      if (t === "plains") {
        const n = cellHash(col, row, 3);
        if (n < (def.scatter?.forest ?? 0.07)) t = "forest";
        else if (n > 1 - (def.scatter?.ruins ?? 0.025)) t = "ruins";
      }
      grid.set(cellKey(col, row), t);
    }
  }
  // 河道按六角格连成一条不断的线（相邻两格都挨着），陆军只能过桥
  for (const line of def.rivers ?? []) {
    for (let i = 0; i + 1 < line.length; i++) {
      for (const [c, r] of hexLine(line[i], line[i + 1])) if (grid.has(cellKey(c, r))) grid.set(cellKey(c, r), "river");
    }
  }
  for (const ru of def.ruins ?? []) {
    const city = cityByLabel(def, ru.near);
    const center = offsetToAxial(city.col, city.row);
    for (const [k, t] of grid) {
      const [c, r] = k.split(",").map(Number);
      if (t !== "plains" && t !== "forest") continue;
      if (hexDistance(offsetToAxial(c, r), center) <= ru.radius && cellHash(c, r, 11) < 0.75) grid.set(k, "ruins");
    }
  }
  return grid;
}

/** 修路：在途经点之间按地形找最省力的路，河上架桥 */
function layRoads(def: ConquestScenarioDef, grid: Map<string, TerrainType>, sites: Set<string>): Set<string> {
  const road = new Set<string>();
  const cost = (k: string) => {
    if (road.has(k) || sites.has(k)) return 0.6;
    const t = grid.get(k);
    return t === "mountain" ? 5 : t === "river" ? 6 : t === "forest" ? 2 : 1;
  };
  const point = (p: string | [number, number]): [number, number] => {
    if (Array.isArray(p)) return p;
    const c = cityByLabel(def, p);
    return [c.col, c.row];
  };
  for (const chain of def.roads) {
    for (let i = 0; i + 1 < chain.length; i++) {
      const [sc, sr] = point(chain[i]), [tc, tr] = point(chain[i + 1]);
      const start = cellKey(sc, sr), goal = cellKey(tc, tr);
      const dist = new Map<string, number>([[start, 0]]);
      const prev = new Map<string, string>();
      const open: Array<[number, string]> = [[0, start]];
      while (open.length) {
        open.sort((a, b) => a[0] - b[0]);
        const [d, k] = open.shift()!;
        if (k === goal) break;
        if (d > (dist.get(k) ?? Infinity)) continue;
        const [c, r] = k.split(",").map(Number);
        for (const [nc, nr] of offsetNeighbors(c, r)) {
          const nk = cellKey(nc, nr);
          if (!grid.has(nk)) continue;
          const nd = d + cost(nk);
          if (nd < (dist.get(nk) ?? Infinity)) {
            dist.set(nk, nd);
            prev.set(nk, k);
            open.push([nd, nk]);
          }
        }
      }
      let k: string | undefined = goal;
      while (k && k !== start) {
        if (!sites.has(k)) road.add(k);
        k = prev.get(k);
      }
    }
  }
  return road;
}

/** 生成地块：地形、城、公路，非城格子归最近的城（无主据点不算） */
export function buildConquestTiles(def: ConquestScenarioDef): HexTile[] {
  const grid = terrainGrid(def);
  const sites = new Set(def.cities.map((c) => cellKey(c.col, c.row)));
  const road = layRoads(def, grid, sites);
  const owned = def.cities.filter((c) => c.owner !== "neutral").map((c) => ({ ...offsetToAxial(c.col, c.row), owner: c.owner, tier: c.tier }));
  const tiles: HexTile[] = [];
  for (let row = 0; row < def.rows; row++) {
    for (let col = 0; col < def.cols; col++) {
      const k = cellKey(col, row);
      const { q, r } = offsetToAxial(col, row);
      const city = def.cities.find((c) => c.col === col && c.row === row);
      if (city) {
        const tile: HexTile = { q, r, terrain: city.shelter ? "shelter" : "city", owner: city.owner, label: city.label, territoryRadius: 2 };
        const capitalOf = def.nations.find((n) => n.capital === city.label)?.id;
        if (capitalOf) tile.capitalOf = capitalOf;
        if (city.shelter) {
          tile.incomeCoins = SHELTER_INCOME.coins;
          tile.incomeAlloy = SHELTER_INCOME.alloy;
        } else {
          tile.cityLevel = city.tier;
          // 地名推出来的基础等级以上的部分已经按升级加了收入，这里扣掉，免得重复
          const bonus = cityUpgradeBonus(tile);
          tile.incomeCoins = Math.max(5, TIER_INCOME[city.tier].coins - bonus.coins);
          tile.incomeAlloy = Math.max(0, TIER_INCOME[city.tier].alloy - bonus.alloy);
        }
        tiles.push(tile);
        continue;
      }
      let terrain = grid.get(k) ?? "plains";
      if (road.has(k)) terrain = terrain === "river" ? "bridge" : "road";
      let owner: FactionId = "neutral";
      let best = Infinity;
      for (const o of owned) {
        const d = hexDistance({ q, r }, o);
        if (d < best || (d === best && o.tier > 0)) { best = d; owner = o.owner; }
      }
      const tile: HexTile = { q, r, terrain, owner };
      if (road.has(k)) tile.supplyRoad = true;
      tiles.push(tile);
    }
  }
  return tiles;
}

/** 部队能不能站这一格 */
function canStand(t: HexTile | undefined, defId: string): boolean {
  if (!t) return false;
  const cat = UNIT_DEFS[defId]?.category;
  if (cat === "air") return true;
  if (cat === "naval") return t.terrain === "river" || t.terrain === "bridge";
  return t.terrain !== "river" && t.terrain !== "mountain";
}

/**
 * 开局驻军：先站城格，站满了往外一圈一圈找空格。
 * 将领写成 "兵种@将领"；keepGeneral 返回 false 的将领不上场（还没登场的、玩家没入伍的由开局逻辑另外处理）。
 */
export function buildGarrisons(def: ConquestScenarioDef, tiles: HexTile[], keepGeneral: (faction: FactionId, generalId: string) => boolean): UnitInstance[] {
  const byKey = new Map(tiles.map((t) => [coordKey(t.q, t.r), t]));
  const taken = new Set<string>();
  const units: UnitInstance[] = [];
  for (const nation of def.nations) {
    let seq = 0;
    for (const [label, list] of Object.entries(nation.garrison)) {
      const city = cityByLabel(def, label);
      const center: AxialCoord = offsetToAxial(city.col, city.row);
      // 这座城周围 4 格内的格子，按“由近到远、同一圈按地图顺序”排好（每座城只扫一遍全图，大地图上快很多）
      const ring = tiles
        .map((t, i) => ({ t, i, d: hexDistance(t, center) }))
        .filter((x) => x.d <= 4)
        .sort((a, b) => a.d - b.d || a.i - b.i);
      for (const entry of list) {
        const [defId, generalId] = entry.split("@");
        const d = UNIT_DEFS[defId];
        if (!d) throw new Error(`征服剧本 ${def.id}：没有兵种 ${defId}`);
        // 由近到远找空格
        let spot: AxialCoord | null = null;
        for (const { t } of ring) {
          const k = coordKey(t.q, t.r);
          if (taken.has(k) || !canStand(byKey.get(k), defId)) continue;
          spot = { q: t.q, r: t.r };
          break;
        }
        if (!spot) throw new Error(`征服剧本 ${def.id}：${label} 周围放不下 ${defId}`);
        taken.add(coordKey(spot.q, spot.r));
        const u: UnitInstance = {
          uid: `cq-${nation.id}-${++seq}`,
          defId,
          faction: nation.id,
          q: spot.q,
          r: spot.r,
          hp: d.maxHp,
          maxHp: d.maxHp,
          morale: "normal",
          veterancy: 0,
          acted: false,
        };
        if (generalId && GENERAL_DEFS[generalId] && keepGeneral(nation.id, generalId)) u.generalId = generalId;
        units.push(u);
      }
    }
  }
  return units;
}
