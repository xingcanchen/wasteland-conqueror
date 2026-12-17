import { coordKey, offsetToAxial } from "../../engine/hexMath";
import type { AxialCoord, FactionId, HexTile, TerrainType, TileLook } from "../../engine/types";

export interface GridBrush {
  structure?: HexTile["structure"];
  col: number;
  row: number;
  terrain: TerrainType;
  owner?: FactionId;
  label?: string;
  isKeyObjective?: boolean;
  incomeCoins?: number;
  incomeAlloy?: number;
  supplyRoad?: boolean;
  territoryRadius?: number;
}

/** 快捷将 (col, row) 偏移坐标转换为尖顶六边形 axial 坐标 */
export function ax(col: number, row: number): AxialCoord {
  return offsetToAxial(col, row);
}

/**
 * 构建规整矩形六角格沙盘，默认左半区归玩家、右半区归主敌方（零 neutral 漏格）。
 */
export function buildScenarioGrid(
  width: number,
  height: number,
  playerFaction: FactionId,
  defaultEnemyFaction: FactionId,
  brushes: GridBrush[],
  ownerDivider?: (col: number, row: number) => FactionId
): HexTile[] {
  const brushMap = new Map<string, GridBrush>();
  for (const b of brushes) {
    brushMap.set(`${b.col},${b.row}`, b);
  }

  const tiles: HexTile[] = [];
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const { q, r } = offsetToAxial(col, row);
      const b = brushMap.get(`${col},${row}`);
      const defaultOwner = ownerDivider
        ? ownerDivider(col, row)
        : col < Math.floor(width / 2)
        ? playerFaction
        : defaultEnemyFaction;

      const terrain: TerrainType = b?.terrain ?? "plains";
      const tile: HexTile = {
        q,
        r,
        terrain,
        owner: b?.owner ?? defaultOwner,
      };
      if (b?.label !== undefined) tile.label = b.label;
      if (b?.structure !== undefined) tile.structure = { ...b.structure };
      if (b?.isKeyObjective !== undefined) tile.isKeyObjective = b.isKeyObjective;
      if (b?.incomeCoins !== undefined) tile.incomeCoins = b.incomeCoins;
      if (b?.incomeAlloy !== undefined) tile.incomeAlloy = b.incomeAlloy;
      if (b?.supplyRoad !== undefined) tile.supplyRoad = b.supplyRoad;
      if (b?.territoryRadius !== undefined) tile.territoryRadius = b.territoryRadius;
      tiles.push(tile);
    }
  }

  // 保证同轴坐标字典序不重不漏（开发期兜底断言用）
  const seen = new Set<string>();
  for (const t of tiles) {
    const k = coordKey(t.q, t.r);
    if (seen.has(k)) throw new Error(`Duplicate hex coord in scenario grid: ${k}`);
    seen.add(k);
  }
  return tiles;
}

/**
 * 给地块标上画面（围墙、河堤、麦田、营帐等，见 TileLook）：只改地图上画成什么样，不改地形规则。
 * looks 的键是 (col, row) 偏移坐标 "col,row"。
 */
export function withLooks(tiles: HexTile[], looks: Record<string, TileLook>): HexTile[] {
  const byAxial = new Map(Object.entries(looks).map(([k, look]) => {
    const [col, row] = k.split(",").map(Number);
    const { q, r } = offsetToAxial(col, row);
    return [coordKey(q, r), look] as const;
  }));
  return tiles.map((t) => {
    const look = byAxial.get(coordKey(t.q, t.r));
    return look ? { ...t, look } : t;
  });
}

/** 按地图字符串挑出某些字符所在的格子（只看 rows 行、cols 列范围内），标成同一种画面 */
export function looksFromMap(map: string[], chars: string, look: TileLook, area?: { rows?: [number, number]; cols?: [number, number] }): Record<string, TileLook> {
  const out: Record<string, TileLook> = {};
  map.forEach((line, row) => [...line].forEach((ch, col) => {
    if (!chars.includes(ch)) return;
    if (area?.rows && (row < area.rows[0] || row > area.rows[1])) return;
    if (area?.cols && (col < area.cols[0] || col > area.cols[1])) return;
    out[`${col},${row}`] = look;
  }));
  return out;
}
