/**
 * 据点外观分类：地图上的城市/据点按“类型 × 繁荣等级 × 占领方科技等级”拼出建筑群。
 * - 类型：由地名推断（城镇、哨所阵地、营地、仓库、指挥部、工厂、农庄、医院、空港、避难所），原著重要地点在 OVERRIDES 里单独指定。
 * - 繁荣等级 1~4：村落/小镇/城市/大城市，决定建筑数量、高度和占地。
 * - 科技等级 1~4：随占领方与年代变化（拾荒废料 → 战后重建工业 → 现代军事化 → 高科技），据点易手后外观随之改变。
 * 只影响画面，不影响收入与规则。
 */
import type { FactionId, HexTile } from "../engine/types";

export type SiteKind =
  | "town"
  | "outpost"
  | "camp"
  | "depot"
  | "command"
  | "factory"
  | "farm"
  | "hospital"
  | "airbase"
  | "shelter";
export type CityTier = 1 | 2 | 3 | 4;
export type TechLevel = 1 | 2 | 3 | 4;

export interface SiteVisual {
  kind: SiteKind;
  tier: CityTier;
  tech: TechLevel;
}

/** 按顺序匹配，先命中先用（“马蹄镇军火交接点”是仓库而不是城镇） */
const KIND_RULES: Array<[RegExp, SiteKind]> = [
  [/避难所/, "shelter"],
  [/锚地|机场|空港|航空/, "airbase"],
  [/医院|诊所/, "hospital"],
  [/农庄|农场/, "farm"],
  [/工厂|轮胎厂|水泥厂|钢铁厂|实验基地/, "factory"],
  [/弹药库|军火库|仓库|辎重|车库|缴获点|补给站|交接点/, "depot"],
  [/指挥部|指挥所|城堡|总部/, "command"],
  [/营地|驻地|集结地|营$/, "camp"],
  [/哨|阵地|战壕|防线|堡垒|掩体|据点|路口|林缘|门$/, "outpost"],
  [/城|市|区|镇|街/, "town"],
];

/** 原著里有明确规模的地点（键为地块 label；测试会检查每个键都真实存在） */
export const SITE_OVERRIDES: Record<string, Partial<Pick<SiteVisual, "kind" | "tier">>> = {
  // 213 年锦河市：“冠军”生物制药研究所地上四栋百层高楼，地下还有研究设施（第 561 章）
  "“冠军”生物制药研究所": { kind: "factory", tier: 3 },
  // 第1关 211 秋：血手氏族在湿地与轮胎厂的老巢
  "废弃轮胎厂": { tier: 2 },
  "404避难所前哨": { tier: 2 },
  // 第2关：贝特街是有城墙和镇长城堡的小镇
  "贝特街北门": { kind: "town", tier: 2 },
  "镇长中央城堡": { tier: 2 },
  // 第3关：117 号避难所与生态实验基地
  "117号避难所": { tier: 3 },
  "中洲生态实验基地": { tier: 2 },
  "404前方总指挥所": { kind: "command", tier: 2 },
  // 第5关：红河镇是河谷商贸重镇，垃圾城是大片棚户区
  "红河镇商会区": { tier: 3 },
  "垃圾城北口": { kind: "town", tier: 3 },
  // 第7关：西洲是战前大城市，四新区为市中心
  "四新区中央指挥部": { tier: 4 },
  "废弃商业中心 · 地下车库弹药库": { tier: 3 },
  "指挥部栅栏门 · 炮楼": { kind: "outpost", tier: 2 },
  "希望镇地下据点": { kind: "town", tier: 2 },
  // 第8关：瑞谷
  "钢铁之心锚地 · 航空陆战队营地": { tier: 3 },
  "417号小镇医院": { tier: 2 },
  "79号避难所": { tier: 2 },
  // 第9关：530 基地是军团前线弹药库
  "指挥所与防炮掩体": { tier: 3 },
  // 浪潮再临：06号防区后方挂满喇叭的“保镖”战地电台（第 630 章），整条防线都听它的
  "“保镖”战地电台": { kind: "command" },
  "军火库与后勤仓库": { tier: 3 },
};

export function inferSiteKind(tile: Pick<HexTile, "terrain" | "label">): SiteKind {
  if (tile.terrain === "shelter") return "shelter";
  const label = tile.label ?? "";
  for (const [re, kind] of KIND_RULES) if (re.test(label)) return kind;
  return "town";
}

function inferTier(kind: SiteKind, tile: Pick<HexTile, "label" | "isKeyObjective">): CityTier {
  const label = tile.label ?? "";
  if (kind === "town") return /城|市|区/.test(label) ? 3 : 2;
  const base: CityTier = kind === "command" || kind === "factory" || kind === "airbase" || kind === "shelter" ? 2 : 1;
  return (tile.isKeyObjective && base < 3 ? base + 1 : base) as CityTier;
}

/** 占领方在该年代的科技等级：404 从 211 年的拾荒棚屋一路发展到 215 年的高科技城市 */
export function factionTech(owner: FactionId, era: string): TechLevel {
  const year = Number.parseInt(era, 10) || 212;
  switch (owner) {
    case "alliance":
      return year <= 211 ? 1 : year === 212 ? 2 : year <= 214 ? 3 : 4;
    case "legion":
      return 3;
    case "enterprise":
    case "institute":
    case "celestials":
      return 4;
    default:
      return 1; // 掠夺者部落、变异体、中立：拾荒废料
  }
}

export function baseSiteTier(tile: HexTile): CityTier {
  const o = (tile.label && SITE_OVERRIDES[tile.label]) || {};
  return o.tier ?? inferTier(o.kind ?? inferSiteKind(tile), tile);
}

export function siteVisual(tile: HexTile, era: string): SiteVisual {
  const o = (tile.label && SITE_OVERRIDES[tile.label]) || {};
  const kind = o.kind ?? inferSiteKind(tile);
  const tier = tile.cityLevel ?? baseSiteTier(tile);
  return { kind, tier, tech: factionTech(tile.owner, era) };
}

export const TIER_NUMERAL: Record<CityTier, string> = { 1: "I", 2: "II", 3: "III", 4: "IV" };
