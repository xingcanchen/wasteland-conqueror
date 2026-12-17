/**
 * 战斗地图美术（方向一 · 重钢战图）：连续地表、柔和河流与国界、按地区生态摆放的地物、按等级与科技拼出的城市。
 * 样稿页 mockups/artDirections.ts 与正式地图 HexMapCanvas 共用这一份画法。
 * 坐标：本模块内部以地图左上角留白 MARGIN 为原点（center(t)）；正式地图用 originX/originY 换算回世界坐标。
 */
import { axialToPixel, coordKey, HEX_DIRECTIONS } from "../engine/hexMath";
import type { FactionId, HexTile, TerrainType } from "../engine/types";
import { siteVisual, type SiteVisual } from "../data/settlements";
import { layoutSettlement, paintSettlementGround, SETTLEMENT_ATLASES, type SettlementLayout } from "./settlementArt";
import { STRUCTURE_ATLASES, structureSprites } from "./structureArt";
import { FACTION_COLORS } from "../styles/palette";

export type MapArtStyle = "a" | "b" | "c";
type Style = MapArtStyle;

export interface MapArtOptions {
  tiles: HexTile[];
  /** 关卡序号：决定地区生态（季节、树种、积雪） */
  order: number;
  /** 年代：决定各势力科技等级，进而决定城市外观 */
  era: string;
  style?: Style;
  hexSize?: number;
  /** false 时不用手绘贴图，全部用代码绘制（对照用） */
  sprites?: boolean;
  /** 贴图根路径：游戏内为 "./"，样稿页为 "/" */
  assetBase?: string;
  /** 样稿页对照用：覆盖本关的环境雾（null 为关掉） */
  fog?: Fog | null;
  /** 光照：night 夜里、dusk 黄昏；不填 = 白天 */
  light?: "night" | "dusk";
}

export const images = new Map<string, HTMLImageElement>();
export function load(src: string) {
  return new Promise<void>((res) => {
    if (images.has(src)) return res();
    const im = new Image(); im.onload = () => { images.set(src, im); res(); }; im.onerror = () => res(); im.src = src;
  });
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export type MapArt = ReturnType<typeof createMapArt>;

export type RGB = [number, number, number];
type TreeKind = "pine" | "birch" | "broadleaf" | "autumn" | "poplar" | "dead";
interface Biome {
  name: string;
  tint?: RGB; tintAmt?: number;
  snow: number;              // 地表与植被积雪 0~1
  forest: TreeKind[];        // 林地树种（重复即权重）
  lone: TreeKind[];          // 平原零星孤树
  shrub: { body: string; lit: string; dark: string };
  shrubAtlas: string;        // 灌木手绘贴图集名
  grass: string[];
  reeds: boolean;            // 水边芦苇
  wrecks: number;            // 废车、电线杆等人造残骸密度
  rocks: number;             // 岩块密度
  fields: boolean;           // 据点周边农田
  mountainGreen: number;     // 山坡植被比例
  peakSnow: number;          // 主峰顶有残雪的概率
  tires?: boolean;           // 轮胎厂废胎堆
  fog?: Fog;                 // 原著环境雾（锦河菌雾、血山红雾）
  deck?: boolean;            // 飞艇甲板：平原画钢板、河画舰外夜空、不长草木
  space?: boolean;           // 配合 deck：空间站舱室，河画成漆黑太空（满天星、地球边缘），舱体按格子外缘围，不画船形和雾
  sea?: boolean;             // 海战关：水格画成海（海岸线、近岸浅水、浪花、沙滩、码头），海面不画领土
  underground?: boolean;     // 地下都市：山地格画成大楼之间的空处，公路格画成横跨空处的天桥，楼层是混凝土地面
}
/** 环境雾：color 雾色，alpha 最浓处不透明度，urban 城/废墟格相对平原的浓度倍数，specks 孢子亮点密度（0 为无） */
/** veil 全图均匀薄纱的不透明度（能见度整体下降） */
export interface Fog { color: RGB; alpha: number; urban: number; specks: number; speck?: RGB; veil?: number }
const SHRUB_DRY = { body: "#6b6a3a", lit: "#a39d5a", dark: "#363620" };
const SHRUB_GREEN = { body: "#4f6436", lit: "#8aa158", dark: "#26321b" };
const SHRUB_FROST = { body: "#5b6352", lit: "#c3cbc4", dark: "#2c3229" };
const SHRUB_STEPPE = { body: "#646847", lit: "#9da26c", dark: "#30331f" };
const SHRUB_DESERT = { body: "#7a7046", lit: "#b3a76c", dark: "#403a24" };
// 关卡序号 → 原著中的地理与季节
const BIOMES: Record<number, Biome> = {
  1: { name: "清泉北郊湿地 · 211 秋", tint: [104, 108, 70], tintAmt: 0.22, snow: 0, forest: ["autumn", "autumn", "broadleaf", "dead"], lone: ["autumn", "dead", "dead"],
    shrub: SHRUB_DRY, shrubAtlas: "shrub_dry", grass: ["#a39558", "#8d8a4c", "#bba86a"], reeds: true, wrecks: 0.35, rocks: 0.15, fields: false, mountainGreen: 0.25, peakSnow: 0.3, tires: true },
  2: { name: "贝特街镇郊 · 211 秋", tint: [112, 104, 74], tintAmt: 0.2, snow: 0, forest: ["autumn", "autumn", "dead"], lone: ["autumn", "dead"],
    shrub: SHRUB_DRY, shrubAtlas: "shrub_dry", grass: ["#a89a62", "#958a55", "#bcae78"], reeds: false, wrecks: 0.55, rocks: 0.2, fields: true, mountainGreen: 0.15, peakSnow: 0.3 },
  3: { name: "117 号避难所 · 211 冬", tint: [140, 140, 134], tintAmt: 0.22, snow: 0.55, forest: ["pine", "pine", "dead"], lone: ["dead", "pine"],
    shrub: SHRUB_FROST, shrubAtlas: "shrub_frost", grass: ["#a79f84", "#8f8b78"], reeds: false, wrecks: 0.25, rocks: 0.4, fields: false, mountainGreen: 0, peakSnow: 1 },
  4: { name: "省际公路口雪原 · 212 元月", tint: [150, 150, 146], tintAmt: 0.25, snow: 0.85, forest: ["pine", "pine", "birch"], lone: ["pine", "dead"],
    shrub: SHRUB_FROST, shrubAtlas: "shrub_frost", grass: ["#b0aa94"], reeds: false, wrecks: 0.35, rocks: 0.3, fields: false, mountainGreen: 0, peakSnow: 1 },
  5: { name: "红河镇 · 鹿头山 · 212 春", tint: [94, 110, 64], tintAmt: 0.3, snow: 0, forest: ["broadleaf", "broadleaf", "pine"], lone: ["broadleaf", "broadleaf", "dead"],
    shrub: SHRUB_GREEN, shrubAtlas: "shrub_green", grass: ["#8fa052", "#a3a95e", "#7b8c45"], reeds: true, wrecks: 0.15, rocks: 0.25, fields: true, mountainGreen: 0.5, peakSnow: 0.35 },
  6: { name: "65 号街城郊 · 212 春", tint: [108, 104, 94], tintAmt: 0.22, snow: 0, forest: ["dead", "broadleaf", "dead"], lone: ["dead"],
    shrub: SHRUB_STEPPE, shrubAtlas: "shrub_steppe", grass: ["#8d8f55", "#a09a62"], reeds: false, wrecks: 0.9, rocks: 0.45, fields: false, mountainGreen: 0.1, peakSnow: 0.3 },
  7: { name: "天水南岸 · 松林峪 · 212 四月", tint: [100, 104, 72], tintAmt: 0.18, snow: 0, forest: ["pine", "pine", "pine", "birch"], lone: ["pine", "birch", "dead"],
    shrub: SHRUB_STEPPE, shrubAtlas: "shrub_steppe", grass: ["#a49a62", "#8e9152", "#b5a872"], reeds: true, wrecks: 0.3, rocks: 0.55, fields: true, mountainGreen: 0.45, peakSnow: 0.45 },
  8: { name: "瑞谷 · 212 夏", tint: [88, 112, 62], tintAmt: 0.34, snow: 0, forest: ["broadleaf", "pine", "broadleaf"], lone: ["broadleaf", "pine"],
    shrub: SHRUB_GREEN, shrubAtlas: "shrub_green", grass: ["#86a04c", "#9bab58", "#728a40"], reeds: true, wrecks: 0.3, rocks: 0.3, fields: true, mountainGreen: 0.6, peakSnow: 0.3 },
  9: { name: "落霞行省绿洲 · 212 秋", tint: [150, 124, 84], tintAmt: 0.34, snow: 0, forest: ["poplar", "poplar", "dead"], lone: ["dead", "poplar"],
    shrub: SHRUB_DESERT, shrubAtlas: "shrub_desert", grass: ["#b8a26a", "#a08c58"], reeds: false, wrecks: 0.35, rocks: 0.6, fields: false, mountainGreen: 0, peakSnow: 0 },
  10: { name: "失落谷 · 戈壁机场 · 212 八月", tint: [158, 128, 84], tintAmt: 0.36, snow: 0, forest: ["poplar", "dead", "dead"], lone: ["dead", "dead", "poplar"],
    shrub: SHRUB_DESERT, shrubAtlas: "shrub_desert", grass: ["#bca66c", "#a8905a"], reeds: false, wrecks: 0.45, rocks: 0.75, fields: false, mountainGreen: 0, peakSnow: 0 },
  11: { name: "G40 防线 · 330 高地 · 212 九月", tint: [154, 126, 86], tintAmt: 0.34, snow: 0, forest: ["poplar", "poplar", "dead"], lone: ["dead", "poplar"],
    shrub: SHRUB_DESERT, shrubAtlas: "shrub_desert", grass: ["#b8a26a", "#a08c58"], reeds: false, wrecks: 0.55, rocks: 0.6, fields: false, mountainGreen: 0, peakSnow: 0 },
  12: { name: "蜜獾城与比斯特 · 3 号绿洲 · 212 十月", tint: [146, 126, 82], tintAmt: 0.3, snow: 0, forest: ["poplar", "poplar", "poplar", "dead"], lone: ["poplar", "dead"],
    shrub: SHRUB_DESERT, shrubAtlas: "shrub_desert", grass: ["#b3a266", "#9f9656", "#c0ad72"], reeds: true, wrecks: 0.3, rocks: 0.45, fields: true, mountainGreen: 0, peakSnow: 0 },
  13: { name: "猎鹰王都 · 2 号绿洲 · 212 十月", tint: [152, 128, 86], tintAmt: 0.32, snow: 0, forest: ["poplar", "poplar", "dead"], lone: ["poplar", "dead"],
    shrub: SHRUB_DESERT, shrubAtlas: "shrub_desert", grass: ["#b8a26a", "#a39258", "#c4b07a"], reeds: true, wrecks: 0.3, rocks: 0.5, fields: true, mountainGreen: 0, peakSnow: 0 },
  14: { name: "巨石城巨壁外贫民窟 · 212 十二月大雪", tint: [138, 138, 134], tintAmt: 0.26, snow: 0.6, forest: ["dead", "dead", "pine"], lone: ["dead"],
    shrub: SHRUB_FROST, shrubAtlas: "shrub_frost", grass: ["#a7a08a", "#908b7a"], reeds: false, wrecks: 0.95, rocks: 0.25, fields: false, mountainGreen: 0, peakSnow: 1 },
  15: { name: "锦河市北城区 · 213 元月菌雾", tint: [112, 120, 104], tintAmt: 0.3, snow: 0, forest: ["dead", "broadleaf", "dead"], lone: ["dead", "dead", "broadleaf"],
    shrub: SHRUB_STEPPE, shrubAtlas: "shrub_steppe", grass: ["#7f8a62", "#8e9470", "#6f7a58"], reeds: true, wrecks: 1, rocks: 0.2, fields: false, mountainGreen: 0.2, peakSnow: 0,
    fog: { color: [124, 138, 104], alpha: 0.65, urban: 2.2, specks: 0.8, speck: [206, 220, 146], veil: 0.14 } },
  // 钢铁之心号甲板：平原是钢甲板、河是舰外夜空，没有植被
  16: { name: "钢铁之心号甲板 · 213 元月夜", tint: [70, 78, 96], tintAmt: 0.45, snow: 0, forest: ["dead"], lone: [],
    shrub: SHRUB_FROST, shrubAtlas: "shrub_frost", grass: ["#5d636b", "#535960", "#666c74"], reeds: false, wrecks: 0.6, rocks: 0, fields: false, mountainGreen: 0, peakSnow: 0, deck: true },
  // 婆罗行省东岸（658~726）：213 年年中，湿热的河口港，林木茂密；水格画成海
  17: { name: "婆罗行省东岸 · 金加仑港 · 213 夏", tint: [92, 114, 72], tintAmt: 0.26, snow: 0, forest: ["broadleaf", "broadleaf", "broadleaf", "poplar"], lone: ["broadleaf", "poplar"],
    shrub: SHRUB_GREEN, shrubAtlas: "shrub_green", grass: ["#7e9a4a", "#90a856", "#6b8640"], reeds: false, wrecks: 0.4, rocks: 0.2, fields: true, mountainGreen: 0.65, peakSnow: 0, sea: true },
  // 十峰山北段（737~739）：盛夏山地，炮火烧过的植被，岩体是主要掩护；高处远望有残雪，没有菌雾
  18: { name: "十峰山 · 断刃山 · 213 夏", tint: [96, 104, 70], tintAmt: 0.24, snow: 0, forest: ["pine", "pine", "broadleaf", "dead"], lone: ["pine", "dead", "broadleaf"],
    shrub: SHRUB_GREEN, shrubAtlas: "shrub_green", grass: ["#7f9248", "#93a058", "#6d7a40", "#8a8350"], reeds: false, wrecks: 0.25, rocks: 0.85, fields: false, mountainGreen: 0.4, peakSnow: 0.7 },
  // 血山（743~749）：十峰山最高峰，约 3000 米，山顶积雪；洞口与祭坛深坑涌出暗红雾（原虫），越往洞里越浓
  19: { name: "血山 · 祭坛洞穴 · 213 夏", tint: [118, 98, 92], tintAmt: 0.28, snow: 0.2, forest: ["pine", "dead", "dead"], lone: ["dead", "pine"],
    shrub: SHRUB_FROST, shrubAtlas: "shrub_frost", grass: ["#8a7d62", "#7a6b58", "#958a70"], reeds: false, wrecks: 0.15, rocks: 0.95, fields: false, mountainGreen: 0.12, peakSnow: 1,
    fog: { color: [124, 44, 40], alpha: 0.55, urban: 2.4, specks: 0.5, speck: [226, 110, 92], veil: 0.12 } },
  // 沙洲岛（761~763）：八月的热带海岛，金黄沙滩、阔叶林，夜里乌云压海；水格画成海，不画积雪和菌毯
  20: { name: "南部海域 · 沙洲岛 · 213 八月夜", tint: [78, 98, 104], tintAmt: 0.3, snow: 0, forest: ["broadleaf", "broadleaf", "broadleaf", "poplar"], lone: ["broadleaf"],
    shrub: SHRUB_GREEN, shrubAtlas: "shrub_green", grass: ["#86a052", "#9aab5c", "#a8a466"], reeds: false, wrecks: 0.2, rocks: 0.25, fields: false, mountainGreen: 0.7, peakSnow: 0, sea: true },
  // 死亡海岸（786~789）：冬季的盐碱沙岸，海岸没铺天国菌毯；内陆两座丘陵夹着林密的堡垒镇。不画积雪；水格画成海
  21: { name: "死亡海岸 · 堡垒镇 · 213 冬", tint: [112, 108, 92], tintAmt: 0.28, snow: 0, forest: ["pine", "broadleaf", "dead", "pine"], lone: ["dead", "pine"],
    shrub: SHRUB_DRY, shrubAtlas: "shrub_dry", grass: ["#a09a72", "#8f8a64", "#b0a77c"], reeds: false, wrecks: 0.55, rocks: 0.45, fields: false, mountainGreen: 0.35, peakSnow: 0, sea: true },
  // 狮州里德布尔南部（861）：214 年春的热带雨季，乌云压着林田交界的缓坡，农田泥泞、散兵坑和弹坑，不画荒漠和积雪
  22: { name: "狮州 · 里德布尔林田 · 214 春雨季", tint: [84, 100, 70], tintAmt: 0.3, snow: 0, forest: ["broadleaf", "broadleaf", "poplar", "broadleaf"], lone: ["broadleaf", "dead"],
    shrub: SHRUB_GREEN, shrubAtlas: "shrub_green", grass: ["#6f8a46", "#80964e", "#8a8a52", "#6a7a40"], reeds: true, wrecks: 0.5, rocks: 0.15, fields: true, mountainGreen: 0.6, peakSnow: 0 },
  // 阿卡勒永流河湾（867~869）：214 年夏的雨季，河漫滩泥软、东岸林地丘陵、西岸田埂；水是河不是海，不画积雪
  23: { name: "婆罗腹地 · 阿卡勒永流河湾 · 214 夏雨季", tint: [80, 98, 74], tintAmt: 0.3, snow: 0, forest: ["broadleaf", "broadleaf", "broadleaf", "poplar"], lone: ["broadleaf", "poplar"],
    shrub: SHRUB_GREEN, shrubAtlas: "shrub_green", grass: ["#6b8744", "#7c9450", "#86844e", "#64763e"], reeds: true, wrecks: 0.35, rocks: 0.15, fields: true, mountainGreen: 0.65, peakSnow: 0 },
  // 拉文卡河东南岸工业区（944）：南半球十一月，干燥的温带沙漠和沙丘反斜面，工厂废墟和弹坑；不按北半球深秋画，不画积雪
  24: { name: "巴托亚 · 拉文卡河东南岸工业区 · 214 十一月", tint: [156, 130, 88], tintAmt: 0.34, snow: 0, forest: ["poplar", "dead", "dead"], lone: ["dead", "poplar"],
    shrub: SHRUB_DESERT, shrubAtlas: "shrub_desert", grass: ["#bda76e", "#a99259", "#b39c64"], reeds: false, wrecks: 0.6, rocks: 0.5, fields: false, mountainGreen: 0, peakSnow: 0 },
  // 亚文特南入口（964~966）：215 年二月的海边城市，乌云压城、低空烟雾、钢铁和混凝土残垣；气温没写，不画积雪
  25: { name: "巴托亚西北 · 亚文特南入口 · 215 二月", tint: [104, 100, 96], tintAmt: 0.32, snow: 0, forest: ["dead", "dead", "poplar"], lone: ["dead"],
    shrub: SHRUB_DRY, shrubAtlas: "shrub_dry", grass: ["#8a8470", "#7a7562", "#958e76"], reeds: false, wrecks: 0.75, rocks: 0.4, fields: false, mountainGreen: 0.1, peakSnow: 0,
    fog: { color: [86, 82, 78], alpha: 0.3, urban: 1.8, specks: 0, veil: 0.08 } },
  // 13 号避难所地表（1047~1048）：大荒漠中部的夜战，红褐色的沙，旧太空电梯基座和坠落空间站的钢筋混凝土残骸，照明弹和燃烧的钢铁；没有植被和积雪
  26: { name: "大荒漠中部 · 13号避难所地表 · 215 夜", tint: [118, 78, 62], tintAmt: 0.38, snow: 0, forest: ["dead"], lone: ["dead"],
    shrub: SHRUB_DESERT, shrubAtlas: "shrub_desert", grass: ["#9a6a4c", "#8a5c42", "#a87858"], reeds: false, wrecks: 0.95, rocks: 0.55, fields: false, mountainGreen: 0, peakSnow: 0,
    fog: { color: [72, 46, 38], alpha: 0.28, urban: 1.6, specks: 0, veil: 0.1 } },
  // 拉格朗日点空间站主控机房（1049~1050）：真空无重力的钢铁舱室，舱外是没有大气的漆黑太空；没有植被、积雪和雾
  27: { name: "拉格朗日点 · 人联旧星港空间站 · 215", tint: [64, 72, 92], tintAmt: 0.42, snow: 0, forest: ["dead"], lone: [],
    shrub: SHRUB_FROST, shrubAtlas: "shrub_frost", grass: ["#565c66", "#4d535c", "#5f656f"], reeds: false, wrecks: 0.5, rocks: 0, fields: false, mountainGreen: 0, peakSnow: 0,
    deck: true, space: true },
  // 79 号避难所的地下都市（第 15 关）：大楼之间深不见底的空处（山地格）、横跨空处的天桥（公路格），楼层是混凝土地面；没有植被
  28: { name: "79 号避难所 · 地下都市 · 212", tint: [66, 70, 76], tintAmt: 0.62, snow: 0, forest: ["dead"], lone: ["dead"],
    shrub: SHRUB_FROST, shrubAtlas: "shrub_frost", grass: ["#5c6064", "#4f5357"], reeds: false, wrecks: 0.4, rocks: 0, fields: false, mountainGreen: 0, peakSnow: 0, underground: true },
};
/** 这一关有没有专属的地区画面（没有就会借用别关的季节和植被） */
export function hasStageBiome(order: number): boolean {
  return order in BIOMES;
}

/** 这一关地区画面的大类（战斗音乐按它挑曲子）；没有专属画面的和画面一样借第 7 关 */
export interface StageLook { snow: boolean; sea: boolean; sky: boolean; fog: boolean; desert: boolean; green: boolean }
export function stageLook(order: number): StageLook {
  const B = BIOMES[order] ?? BIOMES[7];
  return {
    snow: B.snow >= 0.5,
    sea: !!B.sea,
    sky: !!B.deck || !!B.space,
    fog: !!B.fog && B.fog.specks > 0,
    desert: B.shrubAtlas === "shrub_desert",
    green: B.shrubAtlas === "shrub_green",
  };
}

export function createMapArt(opts: MapArtOptions) {
  const style: Style = opts.style ?? "a";
  const assetBase = opts.assetBase ?? "./";
  // ---------- 随机与噪声（确定性） ----------
  function hash(x: number, y: number, s = 0): number {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function vnoise(x: number, y: number, s: number): number {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x: number, y: number, s: number, oct = 4): number {
    let sum = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += amp * vnoise(x * f, y * f, s + i * 17);
      norm += amp; amp *= 0.5; f *= 2.03;
    }
    return sum / norm;
  }

  // ---------- 主题 ----------
  interface Theme {
    bg: string;
    ground: Record<TerrainType, string>;
    light: RGB; shadow: RGB;
    relief: number; grain: number; mottle: number;
    water: { bank: string; deep: string; shallow: string; glint: string };
    road: { edge: string; fill: string; dash?: number[] };
    terr: { mode: "paint" | "wash" | "film"; alpha: number };
    grid: string;
    props: "painted" | "ink" | "diorama";
    faction: Partial<Record<FactionId, { fill: string; line: string; dark: string }>>;
  }
  const THEMES: Record<Style, Theme> = {
    a: {
      bg: "#121619",
      ground: { plains: "#77714f", road: "#77714f", ruins: "#6f685a", forest: "#56603f", mountain: "#857a68",
        river: "#5d6349", bridge: "#5d6349", shelter: "#6c6a60", city: "#6e695d" },
      light: [255, 238, 205], shadow: [34, 44, 52], relief: 2.4, grain: 0.16, mottle: 0.34,
      water: { bank: "#2b2f26", deep: "#2c4a50", shallow: "#4f7377", glint: "rgba(220,235,230,0.55)" },
      road: { edge: "rgba(48,40,28,0.75)", fill: "#a8986f" },
      terr: { mode: "paint", alpha: 0.3 },
      grid: "rgba(255,248,230,0.07)",
      props: "painted",
      faction: {
        alliance: { fill: "#3d74b8", line: "#9cc8f2", dark: "#13263d" },
        allies: { fill: "#23a88c", line: "#8ff0d6", dark: "#0c3a31" },
        raiders: { fill: "#b2432f", line: "#f09272", dark: "#3d130c" },
        legion: { fill: "#b8862e", line: "#f2c46d", dark: "#3d2a0c" },
        mutants: { fill: "#6c8f37", line: "#b5d77a", dark: "#22300f" },
        enterprise: { fill: "#3f9a8a", line: "#8fd8c8", dark: "#123a33" },
        institute: { fill: "#7f90a3", line: "#c3d2e2", dark: "#262f38" },
        celestials: { fill: "#c9c1ad", line: "#f3ead2", dark: "#3b362b" },
        torch: { fill: "#7b3fb8", line: "#cfa6f2", dark: "#24103a" },
      },
    },
    b: {
      bg: "#121619",
      ground: { plains: "#d6c9a6", road: "#d6c9a6", ruins: "#cbbfa5", forest: "#c3c49b", mountain: "#d2bb92",
        river: "#cdc29f", bridge: "#cdc29f", shelter: "#cfc3a5", city: "#cdbfa2" },
      light: [255, 248, 228], shadow: [120, 98, 70], relief: 0.55, grain: 0.10, mottle: 0.16,
      water: { bank: "#2f4650", deep: "#7fa2a8", shallow: "#a9c3c2", glint: "rgba(47,70,80,0.55)" },
      road: { edge: "rgba(120,46,30,0.0)", fill: "#8f3b2a", dash: [10, 6] },
      terr: { mode: "wash", alpha: 0.30 },
      grid: "rgba(70,55,40,0.16)",
      props: "ink",
      faction: {
        alliance: { fill: "#3f6f9a", line: "#2a4e70", dark: "#1c3550" },
        allies: { fill: "#2f9c84", line: "#1d6e5c", dark: "#124a3e" },
        raiders: { fill: "#b0503c", line: "#8a2e20", dark: "#5c1d12" },
        legion: { fill: "#b88a3a", line: "#7d5a1c", dark: "#4d3510" },
        mutants: { fill: "#6f8f3f", line: "#4a6526", dark: "#2c3d16" },
      },
    },
    c: {
      bg: "#0e1113",
      ground: { plains: "#3a3d36", road: "#3a3d36", ruins: "#3b3a37", forest: "#2f3a2e", mountain: "#4a4844",
        river: "#2f332d", bridge: "#2f332d", shelter: "#3b3d3b", city: "#3d3c39" },
      light: [236, 226, 204], shadow: [10, 14, 18], relief: 2.2, grain: 0.10, mottle: 0.14,
      water: { bank: "#0d1214", deep: "#18282b", shallow: "#2b4244", glint: "rgba(232,220,190,0.40)" },
      road: { edge: "rgba(10,12,14,0.8)", fill: "#5d5a4c" },
      terr: { mode: "film", alpha: 0.22 },
      grid: "rgba(242,184,48,0.10)",
      props: "diorama",
      faction: {
        alliance: { fill: "#4f7fae", line: "#b9d6ee", dark: "#10202f" },
        allies: { fill: "#2aa58b", line: "#a3f0dc", dark: "#0b2a24" },
        raiders: { fill: "#a8452f", line: "#f0a37f", dark: "#2c0f0a" },
        legion: { fill: "#a98232", line: "#f2c56f", dark: "#2c210b" },
        mutants: { fill: "#5f7f34", line: "#bcd98a", dark: "#1c2810" },
      },
    },
  };
  const T = THEMES[style];
  // 主题表没写到的阵营（猎鹰、镇卫队等）按全局阵营色补齐，领土与国界照样画
  for (const [f, c] of Object.entries(FACTION_COLORS) as [FactionId, (typeof FACTION_COLORS)[FactionId]][]) {
    T.faction[f] ??= { fill: c.primary, line: c.border, dark: c.badgeBg };
  }
  const hexRgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  // ---------- 几何 ----------
  const S = opts.hexSize ?? 46;
  let tiles = opts.tiles;
  let tileMap = new Map(tiles.map((t) => [coordKey(t.q, t.r), t]));
  const MARGIN = S * 1.4;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const t of tiles) {
    const p = axialToPixel(t.q, t.r, S);
    minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
  }
  const W = Math.ceil(maxX - minX + MARGIN * 2);
  const H = Math.ceil(maxY - minY + MARGIN * 2);
  const center = (t: { q: number; r: number }) => {
    const p = axialToPixel(t.q, t.r, S);
    return { x: p.x - minX + MARGIN, y: p.y - minY + MARGIN };
  };
  function hexPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i - 30);
      const px = x + size * Math.cos(a), py = y + size * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  function corner(x: number, y: number, i: number, size = S) {
    const a = (Math.PI / 180) * (60 * i - 30);
    return { x: x + size * Math.cos(a), y: y + size * Math.sin(a) };
  }
  // HEX_DIRECTIONS[i] 与角点的对应：方向 d 的公共边由角点 (edgeCorner[d], edgeCorner[d]+1)
  const EDGE_CORNER = [0, 5, 4, 3, 2, 1];
  const neighbor = (t: HexTile, d: number) => tileMap.get(coordKey(t.q + HEX_DIRECTIONS[d].q, t.r + HEX_DIRECTIONS[d].r));
  function mk(w = W, h = H) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return { c, ctx: c.getContext("2d")! };
  }
  /**
   * 局部重画的窗口：设了之后，领土色和国界只在这个方框里算（临时画布只有方框大），
   * 不然大地图上每个势力都要开几张整图大小的临时画布，一次城易手就吃掉上 G 显存。
   */
  let WIN: { x: number; y: number; w: number; h: number } | null = null;
  function setWindow(r: { x: number; y: number; w: number; h: number } | null) {
    WIN = r ? { x: Math.floor(r.x), y: Math.floor(r.y), w: Math.max(1, Math.ceil(r.w)), h: Math.max(1, Math.ceil(r.h)) } : null;
  }
  /**
   * 反复用的几张窗口大小临时画布：领土色、国界每个势力都要几张，大地图十几个势力一次重画就要开几十张整图画布，
   * 改成同一批画布清空了再用（这次重画结束就丢掉）
   */
  function scratchPool() {
    const list: { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D }[] = [];
    return (i: number) => {
      const w = WIN ? WIN.w : W, h = WIN ? WIN.h : H;
      let o = list[i];
      if (!o || o.c.width !== w || o.c.height !== h) {
        o = mk(w, h);
        list[i] = o;
      } else {
        const x = o.ctx;
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, w, h);
        x.filter = "none"; x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
        x.setLineDash([]); x.lineCap = "butt"; x.lineJoin = "miter"; x.lineWidth = 1;
      }
      if (WIN) o.ctx.translate(-WIN.x, -WIN.y);
      return o;
    };
  }
  /** 窗口画布贴回去时的左上角 */
  const wx = () => WIN?.x ?? 0, wy = () => WIN?.y ?? 0;
  /** 这一格在不在窗口附近（窗口外的势力整个跳过） */
  const nearWin = (p: { x: number; y: number }) => !WIN || (p.x > WIN.x - S * 3 && p.x < WIN.x + WIN.w + S * 3 && p.y > WIN.y - S * 3 && p.y < WIN.y + WIN.h + S * 3);

  // ---------- 1. 连续地表（地形色斑柔化 + 起伏光照 + 肌理） ----------
  function paintGround(): HTMLCanvasElement {
    if (B.deck) return paintDeckGround();
    const D = 2; // 半分辨率计算，再放大，笔触更柔
    const w = Math.ceil(W / D), h = Math.ceil(H / D);
    const col = mk(w, h), hei = mk(w, h);
    col.ctx.fillStyle = T.ground.plains; col.ctx.fillRect(0, 0, w, h);
    hei.ctx.fillStyle = "#000"; hei.ctx.fillRect(0, 0, w, h);
    const heightOf: Partial<Record<TerrainType, number>> = B.underground ? { ruins: 0.12, city: 0.1, shelter: 0.16 } : { mountain: 1, forest: 0.28, ruins: 0.12, city: 0.1, shelter: 0.16 };
    for (const t of tiles) {
      const p = center(t);
      // 墙、堤格不画成山包：地面按平地上色、不起伏
      const line = isLineLook(t);
      col.ctx.fillStyle = line ? T.ground.plains : T.ground[t.terrain];
      hexPath(col.ctx, p.x / D, p.y / D, (S * 1.08) / D); col.ctx.fill();
      const hv = line ? 0.05 : heightOf[t.terrain] ?? 0;
      if (hv > 0) {
        const g = hei.ctx.createRadialGradient(p.x / D, p.y / D, 0, p.x / D, p.y / D, (S * 1.15) / D);
        const v = Math.round(255 * hv);
        g.addColorStop(0, `rgba(${v},${v},${v},1)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
        hei.ctx.fillStyle = g; hei.ctx.beginPath(); hei.ctx.arc(p.x / D, p.y / D, (S * 1.15) / D, 0, Math.PI * 2); hei.ctx.fill();
      }
    }
    const blur = (src: HTMLCanvasElement, px: number) => {
      const o = mk(w, h);
      o.ctx.filter = `blur(${px}px)`; o.ctx.drawImage(src, 0, 0); return o;
    };
    const colB = blur(col.c, 9), heiB = blur(hei.c, 7);
    const cd = colB.ctx.getImageData(0, 0, w, h).data;
    const hd = heiB.ctx.getImageData(0, 0, w, h).data;
    const out = mk(w, h);
    const img = out.ctx.createImageData(w, h);
    const od = img.data;
    const L = T.light, SH = T.shadow;
    const hAt = (x: number, y: number) => {
      x = Math.max(0, Math.min(w - 1, x)); y = Math.max(0, Math.min(h - 1, y));
      return hd[(y * w + x) * 4] / 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const wx = x * D, wy = y * D;
        const n1 = fbm(wx / 160, wy / 160, 3, 4);
        const n2 = fbm(wx / 22, wy / 22, 9, 3);
        const base = hAt(x, y);
        // 高度 = 地形 + 大尺度起伏 + 细碎肌理
        const hh = (xx: number, yy: number) => hAt(xx, yy) * 1.0 + fbm((xx * D) / 140, (yy * D) / 140, 5, 4) * 0.9;
        const dx = hh(x + 1, y) - hh(x - 1, y);
        const dy = hh(x, y + 1) - hh(x, y - 1);
        // 西北受光
        let shade = (-dx * 0.7 - dy * 0.7) * T.relief * 6 + (n2 - 0.5) * T.grain * 2;
        shade = Math.max(-1, Math.min(1, shade));
        const mott = 1 + (n1 - 0.5) * T.mottle * 2;
        let r = cd[i] * mott, g = cd[i + 1] * mott, b = cd[i + 2] * mott;
        // 地区底色：湿地偏橄榄、雪原偏灰白、绿洲偏沙黄
        if (B.tint && style !== "b") {
          const a = (B.tintAmt ?? 0.2) * (style === "c" ? 0.5 : 1), k = style === "c" ? 0.5 : 1;
          r += (B.tint[0] * k - r) * a; g += (B.tint[1] * k - g) * a; b += (B.tint[2] * k - b) * a;
        }
        if (shade > 0) {
          r += (L[0] - r) * shade * 0.45; g += (L[1] - g) * shade * 0.45; b += (L[2] - b) * shade * 0.45;
        } else {
          const s = -shade * 0.6;
          r += (SH[0] - r) * s; g += (SH[1] - g) * s; b += (SH[2] - b) * s;
        }
        // 积雪：成片分布，高处与向阳坡更多，背阴处偏蓝灰
        if (B.snow > 0 && style !== "b") {
          const sn = fbm(wx / 70, wy / 70, 31, 4);
          const m = Math.max(0, Math.min(1, (sn - (1 - B.snow) * 0.85) * 3 + base * 0.6 + shade * 0.25)) * 0.92;
          const lt = 0.5 + shade * 0.5, k = style === "c" ? 0.55 : 1;
          r += ((150 + 90 * lt) * k - r) * m; g += ((162 + 81 * lt) * k - g) * m; b += ((178 + 68 * lt) * k - b) * m;
        }
        // 山顶覆一层浅色（岩脊/积尘）
        if (base > 0.75 && style !== "b") { const k = (base - 0.75) * 1.2; r += (220 - r) * k * 0.5; g += (212 - g) * k * 0.5; b += (196 - b) * k * 0.5; }
        od[i] = r; od[i + 1] = g; od[i + 2] = b; od[i + 3] = 255;
      }
    }
    out.ctx.putImageData(img, 0, 0);
    const full = mk();
    full.ctx.imageSmoothingQuality = "high";
    full.ctx.drawImage(out.c, 0, 0, W, H);
    // 纸面纤维（测绘风）
    if (style === "b") {
      const r = rng(77);
      full.ctx.globalAlpha = 0.07;
      full.ctx.strokeStyle = "#5a4630";
      for (let k = 0; k < 2600; k++) {
        const x = r() * W, y = r() * H, a = r() * Math.PI;
        full.ctx.beginPath(); full.ctx.moveTo(x, y); full.ctx.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); full.ctx.stroke();
      }
      full.ctx.globalAlpha = 1;
    }
    return full.c;
  }

  // ---------- 2. 河流湖泊与道路（跨格平滑连线） ----------
  const isWater = (t?: HexTile) => !!t && (t.terrain === "river" || t.terrain === "bridge");
  function linkStrokes(ctx: CanvasRenderingContext2D, pick: (t: HexTile) => boolean, link: (a: HexTile, b?: HexTile) => boolean, width: number, blob: number) {
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = width;
    for (const t of tiles) {
      if (!pick(t)) continue;
      const p = center(t);
      let links = 0;
      for (let d = 0; d < 6; d++) {
        const n = neighbor(t, d);
        if (!n || !link(t, n)) continue;
        links++;
        if (d > 2 && pick(n)) continue; // 两格互连时只画一次
        const q = center(n);
        const mx = (p.x + q.x) / 2 + (hash(t.q, t.r, d) - 0.5) * 10, my = (p.y + q.y) / 2 + (hash(t.r, t.q, d) - 0.5) * 10;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(mx, my, pick(n) ? q.x : (p.x + q.x) / 2, pick(n) ? q.y : (p.y + q.y) / 2); ctx.stroke();
      }
      if (blob > 0 || links === 0) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(blob, width / 2), 0, Math.PI * 2); ctx.fill(); }
    }
  }
  function paintWater(ctx: CanvasRenderingContext2D) {
    if (B.deck) return; // 舰外夜空已画在底图里
    if (B.sea) { paintSea(ctx); return; }
    if (B.underground) { paintAbyss(ctx); return; }
    const m = mk();
    m.ctx.fillStyle = "#fff"; m.ctx.strokeStyle = "#fff";
    // 河格多邻接时当成湖面（圆斑更大）
    for (const t of tiles) {
      if (!isWater(t)) continue;
      let nWater = 0;
      for (let d = 0; d < 6; d++) if (isWater(neighbor(t, d))) nWater++;
      const p = center(t);
      if (nWater >= 3) { m.ctx.beginPath(); m.ctx.arc(p.x, p.y, S * 0.98, 0, Math.PI * 2); m.ctx.fill(); }
    }
    linkStrokes(m.ctx, isWater, (_a, b) => isWater(b), S * 0.62, S * 0.34);
    const soft = mk(); soft.ctx.filter = "blur(3px)"; soft.ctx.drawImage(m.c, 0, 0);
    const tint = (color: string, src: HTMLCanvasElement) => {
      const o = mk(); o.ctx.drawImage(src, 0, 0); o.ctx.globalCompositeOperation = "source-in"; o.ctx.fillStyle = color; o.ctx.fillRect(0, 0, W, H); return o.c;
    };
    // 河岸
    const bank = mk(); bank.ctx.filter = "blur(5px)"; bank.ctx.drawImage(m.c, 0, 0);
    ctx.save();
    ctx.globalAlpha = style === "b" ? 0.9 : 0.85;
    if (style === "b") {
      // 墨线双岸
      const edge = mk(); edge.ctx.filter = "blur(0.6px)"; edge.ctx.drawImage(m.c, 0, 0);
      ctx.drawImage(tint(T.water.bank, edge.c), -1.5, -1.5); ctx.drawImage(tint(T.water.bank, edge.c), 1.5, 1.5);
    } else {
      ctx.drawImage(tint(T.water.bank, bank.c), 0, 3);
    }
    ctx.restore();
    // 水面：深浅渐变 + 波纹
    const water = mk();
    const g = water.ctx.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, T.water.shallow); g.addColorStop(1, T.water.deep);
    water.ctx.fillStyle = g; water.ctx.fillRect(0, 0, W, H);
    water.ctx.strokeStyle = T.water.glint; water.ctx.lineWidth = style === "b" ? 0.8 : 1.2;
    const r = rng(11);
    for (let k = 0; k < 900; k++) {
      const x = r() * W, y = r() * H, len = 6 + r() * 12;
      water.ctx.globalAlpha = 0.35 + r() * 0.4;
      water.ctx.beginPath(); water.ctx.moveTo(x, y); water.ctx.quadraticCurveTo(x + len / 2, y - 2, x + len, y); water.ctx.stroke();
    }
    water.ctx.globalAlpha = 1;
    water.ctx.globalCompositeOperation = "destination-in"; water.ctx.drawImage(soft.c, 0, 0);
    ctx.drawImage(water.c, 0, 0);
    // 岸边浅滩高光
    if (style !== "b") {
      const rim = mk(); rim.ctx.drawImage(tint("rgba(230,236,220,1)", soft.c), 0, 0);
      rim.ctx.globalCompositeOperation = "destination-out"; rim.ctx.drawImage(soft.c, 2, 3);
      ctx.globalAlpha = 0.35; ctx.drawImage(rim.c, 0, 0); ctx.globalAlpha = 1;
    }
  }
  function paintRoads(ctx: CanvasRenderingContext2D) {
    if (B.deck) { paintDeckWalkway(ctx); return; }
    if (B.underground) { paintSkybridges(ctx); return; }
    const isRoad = (t?: HexTile) => !!t && (t.terrain === "road" || t.terrain === "bridge");
    const hub = (t?: HexTile) => !!t && (isRoad(t) || t.terrain === "city" || t.terrain === "shelter");
    const m = mk();
    m.ctx.strokeStyle = "#fff"; m.ctx.fillStyle = "#fff";
    linkStrokes(m.ctx, isRoad, (_a, b) => hub(b), 7, 0);
    const tint = (color: string) => { const o = mk(); o.ctx.drawImage(m.c, 0, 0); o.ctx.globalCompositeOperation = "source-in"; o.ctx.fillStyle = color; o.ctx.fillRect(0, 0, W, H); return o.c; };
    if (T.road.dash) {
      // 测绘风：红褐虚线
      ctx.save(); ctx.strokeStyle = T.road.fill; ctx.lineWidth = 2.4; ctx.setLineDash(T.road.dash);
      const tmp = mk(); tmp.ctx.strokeStyle = T.road.fill; tmp.ctx.fillStyle = "rgba(0,0,0,0)"; tmp.ctx.lineWidth = 2.4; tmp.ctx.setLineDash(T.road.dash);
      linkStrokes(tmp.ctx, isRoad, (_a, b) => hub(b), 2.4, 0);
      ctx.drawImage(tmp.c, 0, 0); ctx.restore();
      return;
    }
    ctx.drawImage(tint(T.road.edge), 0, 1.5);
    const inner = mk(); inner.ctx.strokeStyle = "#fff"; inner.ctx.fillStyle = "#fff";
    linkStrokes(inner.ctx, isRoad, (_a, b) => hub(b), 4.2, 0);
    inner.ctx.globalCompositeOperation = "source-in"; inner.ctx.fillStyle = T.road.fill; inner.ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.9; ctx.drawImage(inner.c, 0, 0); ctx.globalAlpha = 1;
  }

  // ---------- 2a. 海面（海战关）：水格连成整片海，岸线有起伏，近岸浅、离岸深，岸边浪花与沙滩，港口码头 ----------
  const isOpenSea = (t: HexTile) => !!B.sea && t.terrain === "river";
  function paintSea(ctx: CanvasRenderingContext2D) {
    const sea = (t?: HexTile) => !!t && t.terrain === "river";
    // 海面形状：水格整格铺满；靠岸的边上加随机圆斑，让岸线不贴着六角格走
    const m = mk();
    m.ctx.fillStyle = "#fff";
    for (const t of tiles) {
      if (!sea(t)) continue;
      const p = center(t);
      hexPath(m.ctx, p.x, p.y, S * 1.06); m.ctx.fill();
      for (let d = 0; d < 6; d++) {
        const n = neighbor(t, d);
        if (!n || sea(n)) continue;
        const a = corner(p.x, p.y, EDGE_CORNER[d]), b = corner(p.x, p.y, (EDGE_CORNER[d] + 1) % 6);
        for (let k = 0; k < 4; k++) {
          const f = (k + 0.5) / 4, j = hash(t.q * 7 + d, t.r * 5 + k, 41) - 0.5;
          const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
          m.ctx.beginPath(); m.ctx.arc(x + j * S * 0.18, y + j * S * 0.14, S * (0.12 + hash(t.q, t.r, d * 4 + k) * 0.22), 0, Math.PI * 2);
          m.ctx.fill();
        }
      }
    }
    // 柔化后取阈值：岸线圆滑但清晰
    const soft = mk(); soft.ctx.filter = "blur(5px)"; soft.ctx.drawImage(m.c, 0, 0);
    const sd = soft.ctx.getImageData(0, 0, W, H);
    for (let i = 3; i < sd.data.length; i += 4) {
      const v = sd.data[i - 3] * (sd.data[i] / 255);
      const a = Math.max(0, Math.min(255, (v - 110) * 6));
      sd.data[i - 3] = sd.data[i - 2] = sd.data[i - 1] = 255; sd.data[i] = a;
    }
    const shape = mk(); shape.ctx.putImageData(sd, 0, 0);
    const tint = (color: string, src: HTMLCanvasElement) => {
      const o = mk(); o.ctx.drawImage(src, 0, 0); o.ctx.globalCompositeOperation = "source-in"; o.ctx.fillStyle = color; o.ctx.fillRect(0, 0, W, H); return o.c;
    };
    // 离岸深度：陆地形状大半径模糊，越远离陆地越深（地图外缘不算陆地，所以外海边缘照样深）
    const land = mk(); land.ctx.fillStyle = "#fff";
    for (const t of tiles) if (!sea(t)) { const p = center(t); hexPath(land.ctx, p.x, p.y, S * 1.06); land.ctx.fill(); }
    land.ctx.globalCompositeOperation = "destination-out"; land.ctx.drawImage(shape.c, 0, 0);
    const depthC = mk(); depthC.ctx.filter = `blur(${Math.round(S * 1.3)}px)`; depthC.ctx.drawImage(land.c, 0, 0);
    const ld = depthC.ctx.getImageData(0, 0, W, H).data;
    const dd = new Uint8ClampedArray(ld.length);
    for (let i = 3; i < ld.length; i += 4) dd[i] = 255 - ld[i];
    const pal = style === "a"
      ? { shoal: [96, 150, 138], shallow: [58, 112, 124], deep: [22, 52, 78] }
      : { shoal: hexRgb(T.water.shallow), shallow: hexRgb(T.water.shallow), deep: hexRgb(T.water.deep) };
    const water = mk();
    const img = water.ctx.createImageData(W, H), od = img.data;
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const i = (y * W + x) * 4;
        if (sd.data[i + 3] === 0) continue; // 陆地不算
        const depth = dd[i + 3] / 255; // 岸边约 0.5，外海 1
        const n = fbm(x / 120, y / 120, 53, 3), n2 = fbm(x / 28, y / 18, 57, 2);
        const d = Math.max(0, Math.min(1, (depth - 0.5) * 2.2 + (n - 0.5) * 0.3));
        const k1 = Math.min(1, d * 2), k2 = Math.max(0, d * 2 - 1);
        let r = pal.shoal[0] + (pal.shallow[0] - pal.shoal[0]) * k1, g = pal.shoal[1] + (pal.shallow[1] - pal.shoal[1]) * k1, b = pal.shoal[2] + (pal.shallow[2] - pal.shoal[2]) * k1;
        r += (pal.deep[0] - r) * k2; g += (pal.deep[1] - g) * k2; b += (pal.deep[2] - b) * k2;
        const sh = 1 + (n2 - 0.5) * 0.16;
        od[i] = r * sh; od[i + 1] = g * sh; od[i + 2] = b * sh; od[i + 3] = 255;
      }
    }
    water.ctx.putImageData(img, 0, 0);
    // 外海的长涌：成排的浅色弧线，越往外海越多
    const r = rng(19);
    water.ctx.lineCap = "round";
    for (let k = 0; k < Math.round(W * H / 900); k++) {
      const x = r() * W, y = r() * H, i = (Math.floor(y) * W + Math.floor(x)) * 4;
      const depth = (dd[i + 3] / 255 - 0.5) * 2;
      if (depth < 0.3 || r() > depth) continue;
      const len = 8 + r() * 18;
      water.ctx.strokeStyle = `rgba(214,232,236,${0.12 + r() * 0.22})`; water.ctx.lineWidth = 0.8 + r() * 0.9;
      water.ctx.beginPath(); water.ctx.moveTo(x, y); water.ctx.quadraticCurveTo(x + len / 2, y - 2.5, x + len, y); water.ctx.stroke();
    }
    water.ctx.globalCompositeOperation = "destination-in"; water.ctx.drawImage(shape.c, 0, 0);
    // 沙滩：海面外扩一圈、不盖住海面
    if (style !== "b") {
      const grow = mk(); grow.ctx.filter = "blur(7px)"; grow.ctx.drawImage(shape.c, 0, 0);
      const gd = grow.ctx.getImageData(0, 0, W, H);
      for (let i = 3; i < gd.data.length; i += 4) { gd.data[i] = Math.max(0, Math.min(255, (gd.data[i] - 20) * 3)); }
      const sand = mk(); sand.ctx.putImageData(gd, 0, 0);
      sand.ctx.globalCompositeOperation = "source-in"; sand.ctx.fillStyle = style === "c" ? "#4b4637" : "#c2ad80"; sand.ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.7; ctx.drawImage(sand.c, 0, 0); ctx.globalAlpha = 1;
    }
    // 水下的岸坡暗边（测绘风是一道墨线）
    if (style === "b") { ctx.drawImage(tint(T.water.bank, shape.c), -1.2, -1.2); ctx.drawImage(tint(T.water.bank, shape.c), 1.2, 1.2); }
    else { ctx.globalAlpha = 0.5; ctx.drawImage(tint("#1b2a2c", shape.c), 0, 2); ctx.globalAlpha = 1; }
    ctx.drawImage(water.c, 0, 0);
    // 岸边浪花：一道贴岸的白线，一道离岸几像素、断断续续的碎浪
    if (style !== "b") {
      const erode = (px: number) => {
        const o = mk(); o.ctx.filter = `blur(${px}px)`; o.ctx.drawImage(shape.c, 0, 0);
        const id = o.ctx.getImageData(0, 0, W, H);
        for (let i = 3; i < id.data.length; i += 4) id.data[i] = id.data[i] > 250 ? 255 : 0;
        o.ctx.putImageData(id, 0, 0); return o.c;
      };
      const band = (outer: HTMLCanvasElement, innerPx: number) => {
        const o = mk(); o.ctx.drawImage(tint("#f2f6f2", outer), 0, 0);
        o.ctx.globalCompositeOperation = "destination-out"; o.ctx.drawImage(erode(innerPx), 0, 0); return o;
      };
      const near = band(shape.c, 2);
      ctx.globalAlpha = 0.75; ctx.drawImage(near.c, 0, 0);
      const far = band(erode(6), 9);
      far.ctx.globalCompositeOperation = "destination-in";
      const gaps = mk(); const gr = rng(23);
      gaps.ctx.fillStyle = "#fff";
      for (let k = 0; k < W * H / 2600; k++) { gaps.ctx.beginPath(); gaps.ctx.arc(gr() * W, gr() * H, 6 + gr() * 14, 0, Math.PI * 2); gaps.ctx.fill(); }
      far.ctx.drawImage(gaps.c, 0, 0);
      ctx.globalAlpha = 0.35; ctx.drawImage(far.c, 0, 0); ctx.globalAlpha = 1;
    }
    paintPiers(ctx, sea);
  }
  /** 港口码头：海边的城市、避难所各朝海伸出一两道混凝土栈桥，桥头系缆桩 */
  function paintPiers(ctx: CanvasRenderingContext2D, sea: (t?: HexTile) => boolean) {
    for (const t of tiles) {
      if (t.terrain !== "city" && t.terrain !== "shelter") continue;
      const dirs = [0, 1, 2, 3, 4, 5].filter((d) => sea(neighbor(t, d)));
      if (!dirs.length) continue;
      const p = center(t);
      const pick = dirs.sort((a, b) => hash(t.q, t.r, a) - hash(t.q, t.r, b)).slice(0, t.terrain === "city" ? 2 : 1);
      for (const d of pick) {
        const q = center(neighbor(t, d)!);
        const ang = Math.atan2(q.y - p.y, q.x - p.x);
        const start = S * 0.55, len = S * (0.75 + hash(t.q, t.r, d + 9) * 0.3), wdt = S * 0.13;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
        ctx.fillStyle = "rgba(10,18,22,0.4)"; ctx.fillRect(start, -wdt / 2 + 3, len, wdt);
        ctx.fillStyle = style === "c" ? "#4a4c48" : "#8f8b80"; ctx.fillRect(start, -wdt / 2, len, wdt);
        ctx.fillStyle = style === "c" ? "#5d5f5a" : "#b1ab9c"; ctx.fillRect(start, -wdt / 2, len, wdt * 0.3);
        ctx.fillStyle = "#2a2724";
        for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(start + (len * k) / 3.4, wdt * 0.32, 1.4, 0, Math.PI * 2); ctx.fill(); }
        // 栈桥头的浪花
        ctx.strokeStyle = "rgba(240,246,242,0.55)"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(start + len, 0, wdt * 0.75, -Math.PI / 2, Math.PI / 2); ctx.stroke();
        ctx.restore();
      }
    }
  }

  // ---------- 2b. 飞艇甲板（第 16 关）：船体外是夜空，船体内是钢甲板 ----------
  const isSky = (t: HexTile) => !!B.deck && t.terrain === "river";
  /** 不画领土与国界的格：舰外夜空、海面 */
  const noTerritory = (t: HexTile) => isSky(t) || isOpenSea(t);
  /** 船体轮廓：按每行甲板格的左右端点连一条平滑曲线，船头（东）收尖 */
  function hullMask(): HTMLCanvasElement {
    const rows = new Map<number, { y: number; l: number; r: number }>();
    for (const t of tiles) {
      if (isSky(t)) continue;
      const p = center(t), row = rows.get(t.r) ?? { y: p.y, l: Infinity, r: -Infinity };
      row.l = Math.min(row.l, p.x - S * 0.8); row.r = Math.max(row.r, p.x + S * 0.8); rows.set(t.r, row);
    }
    const list = [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
    const m = mk();
    if (!list.length) return m.c;
    const top = list[0].y - S * 0.75, bottom = list[list.length - 1].y + S * 0.75;
    const mid = list[Math.floor(list.length / 2)];
    const pts: { x: number; y: number }[] = [{ x: (list[0].l + list[0].r) / 2, y: top }];
    for (const v of list) pts.push({ x: v.r, y: v.y });
    pts.splice(1 + Math.floor(list.length / 2), 0, { x: mid.r + S * 0.45, y: mid.y });
    pts.push({ x: (list[list.length - 1].l + list[list.length - 1].r) / 2, y: bottom });
    for (const v of [...list].reverse()) pts.push({ x: v.l, y: v.y });
    m.ctx.fillStyle = "#fff"; m.ctx.beginPath();
    const n = pts.length, midOf = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const first = midOf(pts[n - 1], pts[0]); m.ctx.moveTo(first.x, first.y);
    for (let i = 0; i < n; i++) { const q = midOf(pts[i], pts[(i + 1) % n]); m.ctx.quadraticCurveTo(pts[i].x, pts[i].y, q.x, q.y); }
    m.ctx.closePath(); m.ctx.fill();
    return m.c;
  }
  let HULL: HTMLCanvasElement | null = null;
  function paintDeckGround(): HTMLCanvasElement {
    const out = mk(), ctx = out.ctx;
    if (B.space) paintSpace(ctx); else paintNightSky(ctx);
    HULL = B.space ? cabinMask() : hullMask();
    paintDeckOnto(ctx);
    // 舰外薄雾（夜里能见度只有两百米）；太空里没有雾
    if (!B.space) { ctx.fillStyle = "rgba(40,48,64,0.12)"; ctx.fillRect(0, 0, W, H); }
    return out.c;
  }
  /** 太空：近乎纯黑，一抹淡淡的银河和满天星点，右下角露出地球的蓝色边缘 */
  function paintSpace(ctx: CanvasRenderingContext2D) {
    const sky = ctx.createLinearGradient(0, 0, W, H);
    sky.addColorStop(0, "#020309"); sky.addColorStop(1, "#05070f");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const band = ctx.createLinearGradient(0, H, W, 0);
    band.addColorStop(0.3, "rgba(70,80,120,0)"); band.addColorStop(0.5, "rgba(70,80,120,0.16)"); band.addColorStop(0.7, "rgba(70,80,120,0)");
    ctx.fillStyle = band; ctx.fillRect(0, 0, W, H);
    const ex = W * 1.1, ey = H * 1.5, er = H * 0.85;
    const glow = ctx.createRadialGradient(ex, ey, er * 0.97, ex, ey, er * 1.1);
    glow.addColorStop(0, "rgba(100,160,235,0.6)"); glow.addColorStop(0.45, "rgba(60,110,200,0.2)"); glow.addColorStop(1, "rgba(40,80,160,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    const earth = ctx.createRadialGradient(ex - er * 0.3, ey - er * 0.4, er * 0.2, ex, ey, er);
    earth.addColorStop(0, "#1d4a80"); earth.addColorStop(0.8, "#0f2a4d"); earth.addColorStop(1, "#2a5f9c");
    ctx.fillStyle = earth; ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
    const r = rng(2345);
    for (let k = 0; k < 420; k++) {
      const x = r() * W, y = r() * H, big = r() < 0.08;
      if (Math.hypot(x - ex, y - ey) < er * 1.02) continue;
      ctx.fillStyle = `rgba(${(220 + r() * 35) | 0},${(225 + r() * 30) | 0},255,${0.25 + r() * 0.65})`;
      ctx.fillRect(x, y, big ? 2 : 1, big ? 2 : 1);
    }
  }
  /** 空间站舱体：所有可走格的六边形并起来，外扩一圈当舱壁 */
  function cabinMask(): HTMLCanvasElement {
    const m = mk(); m.ctx.fillStyle = "#fff";
    for (const t of tiles) { if (isSky(t)) continue; const p = center(t); hexPath(m.ctx, p.x, p.y, S + 4); m.ctx.fill(); }
    return m.c;
  }
  function paintNightSky(ctx: CanvasRenderingContext2D) {
    // 夜空：上深下略亮，低频云带，晴处几点星
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#070b14"); sky.addColorStop(0.55, "#0d1424"); sky.addColorStop(1, "#141c2e");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const D = 4, w = Math.ceil(W / D), h = Math.ceil(H / D);
    const cl = mk(w, h), img = cl.ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = fbm((x * D) / 260, (y * D) / 110, 41, 5), i = (y * w + x) * 4;
      const a = Math.max(0, Math.min(1, (n - 0.45) * 2.4));
      img.data[i] = 46; img.data[i + 1] = 54; img.data[i + 2] = 72; img.data[i + 3] = a * 120;
    }
    cl.ctx.putImageData(img, 0, 0);
    ctx.imageSmoothingQuality = "high"; ctx.drawImage(cl.c, 0, 0, W, H);
    const r = rng(606);
    for (let k = 0; k < 140; k++) {
      const x = r() * W, y = r() * H;
      if (fbm(x / 260, y / 110, 41, 5) > 0.47) continue;
      ctx.fillStyle = `rgba(220,228,255,${0.25 + r() * 0.5})`; ctx.fillRect(x, y, r() < 0.15 ? 2 : 1, r() < 0.15 ? 2 : 1);
    }
  }
  /** 船体/舱体（HULL）里铺钢甲板，外缘画裙边、投影和护栏亮线 */
  function paintDeckOnto(ctx: CanvasRenderingContext2D) {
    if (!HULL) return;
    if (B.space) { paintCabinFloor(ctx); return; }
    const D = 4, w = Math.ceil(W / D), h = Math.ceil(H / D);
    // 船体悬在空中：向东南投一道深影（空间站舱体只投一道浅影）
    const shadow = mk(); shadow.ctx.filter = "blur(10px)"; shadow.ctx.drawImage(HULL, 0, 0);
    shadow.ctx.globalCompositeOperation = "source-in"; shadow.ctx.fillStyle = "rgba(0,0,0,0.75)"; shadow.ctx.fillRect(0, 0, W, H);
    ctx.drawImage(shadow.c, B.space ? 5 : 10, B.space ? 8 : 16);
    // 舷边：比甲板暗一圈的装甲裙边
    const rim = mk(); rim.ctx.drawImage(HULL, 0, 0);
    rim.ctx.globalCompositeOperation = "source-in"; rim.ctx.fillStyle = "#23272e"; rim.ctx.fillRect(0, 0, W, H);
    ctx.drawImage(rim.c, 0, 5);
    // 钢甲板：底色斑驳 + 横向钢板接缝 + 错位竖缝 + 铆钉 + 油污
    const deck = mk(), g = deck.ctx;
    const base = mk(w, h), bi = base.ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = fbm((x * D) / 90, (y * D) / 90, 17, 4), stain = fbm((x * D) / 40, (y * D) / 40, 23, 3), i = (y * w + x) * 4;
      const v = 0.86 + (n - 0.5) * 0.3 - Math.max(0, stain - 0.62) * 0.9;
      bi.data[i] = 124 * v; bi.data[i + 1] = 129 * v; bi.data[i + 2] = 136 * v; bi.data[i + 3] = 255;
    }
    base.ctx.putImageData(bi, 0, 0);
    g.imageSmoothingQuality = "high"; g.drawImage(base.c, 0, 0, W, H);
    const PH = 17, PW = 46;
    g.lineWidth = 1;
    for (let y = 0, row = 0; y < H; y += PH, row++) {
      g.strokeStyle = "rgba(20,24,30,0.55)"; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      g.strokeStyle = "rgba(170,178,190,0.18)"; g.beginPath(); g.moveTo(0, y + 1); g.lineTo(W, y + 1); g.stroke();
      for (let x = (row % 2) * (PW / 2); x < W; x += PW) {
        g.strokeStyle = "rgba(20,24,30,0.5)"; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + PH); g.stroke();
        g.fillStyle = "rgba(190,196,205,0.35)";
        for (const ry of [y + 3, y + PH - 3]) { g.fillRect(x + 3, ry, 1, 1); g.fillRect(x - 4, ry, 1, 1); }
      }
    }
    // 夜间：整体压暗，几盏甲板灯打出暖色光圈
    g.fillStyle = "rgba(10,14,24,0.24)"; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";
    for (const t of tiles) {
      if (isSky(t) || !(t.terrain === "city" || t.terrain === "road") || hash(t.q, t.r, 3) > (t.terrain === "city" ? 1 : 0.35)) continue;
      const p = center(t), rad = t.terrain === "city" ? S * 1.5 : S * 0.9;
      const lg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
      // 空间站舱室是冷白的照明，飞艇甲板是暖黄的甲板灯
      lg.addColorStop(0, B.space ? "rgba(70,112,140,0.42)" : "rgba(120,96,52,0.42)"); lg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = lg; g.fillRect(p.x - rad, p.y - rad, rad * 2, rad * 2);
    }
    g.globalCompositeOperation = "destination-in"; g.drawImage(HULL, 0, 0);
    ctx.drawImage(deck.c, 0, 0);
    // 舷边护栏：外缘一道亮线
    const edge = mk(); edge.ctx.drawImage(HULL, 0, 0);
    edge.ctx.globalCompositeOperation = "destination-out"; edge.ctx.drawImage(HULL, 0, 2.5);
    edge.ctx.globalCompositeOperation = "source-in"; edge.ctx.fillStyle = "rgba(196,204,214,0.55)"; edge.ctx.fillRect(0, 0, W, H);
    ctx.drawImage(edge.c, 0, 0);
  }
  /** 舱壁上的应急灯：贴着舱外那一侧的格边，隔一段一盏；a 是从格心指向舱壁的方向 */
  function cabinLamps(): { x: number; y: number; a: number }[] {
    const out: { x: number; y: number; a: number }[] = [];
    for (const t of tiles) {
      if (isSky(t)) continue;
      const p = center(t);
      for (let d = 0; d < 6; d++) {
        const n = neighbor(t, d);
        if ((n && !isSky(n)) || hash(t.q * 7 + d, t.r, 41) > 0.38) continue;
        const q = center({ q: t.q + HEX_DIRECTIONS[d].q, r: t.r + HEX_DIRECTIONS[d].r });
        const a = Math.atan2(q.y - p.y, q.x - p.x), reach = S * 0.866 + 3;
        out.push({ x: p.x + Math.cos(a) * reach, y: p.y + Math.sin(a) * reach, a });
      }
    }
    return out;
  }
  /**
   * 空间站舱室（第 27 关）：主电源被切断后的主控机房。暗钢地板拼成方格、成片的通风格栅，
   * 舱壁厚而暗，壁上一圈红色应急灯把地板染红；终端屏幕透出冷光；机房顶被电池熔穿的地方透出火光。
   */
  function paintCabinFloor(ctx: CanvasRenderingContext2D) {
    if (!HULL) return;
    const D = 4, w = Math.ceil(W / D), h = Math.ceil(H / D);
    const lamps = cabinLamps();
    // 舱体投影
    const shadow = mk(); shadow.ctx.filter = "blur(10px)"; shadow.ctx.drawImage(HULL, 0, 0);
    shadow.ctx.globalCompositeOperation = "source-in"; shadow.ctx.fillStyle = "rgba(0,0,0,0.8)"; shadow.ctx.fillRect(0, 0, W, H);
    ctx.drawImage(shadow.c, 4, 7);
    // 舱壁：比地板外扩一圈的厚钢壁，外缘一道冷灰反光
    const wall = mk();
    wall.ctx.fillStyle = "#16181d";
    for (const t of tiles) { if (isSky(t)) continue; const p = center(t); hexPath(wall.ctx, p.x, p.y, S + 13); wall.ctx.fill(); }
    ctx.drawImage(wall.c, 0, 0);
    const rimLine = mk(); rimLine.ctx.drawImage(wall.c, 0, 0);
    rimLine.ctx.globalCompositeOperation = "destination-out"; rimLine.ctx.drawImage(wall.c, 0, 2);
    rimLine.ctx.globalCompositeOperation = "source-in"; rimLine.ctx.fillStyle = "rgba(140,148,160,0.45)"; rimLine.ctx.fillRect(0, 0, W, H);
    ctx.drawImage(rimLine.c, 0, 0);
    // 地板底色：暗钢灰，斑驳和油污
    const deck = mk(), g = deck.ctx;
    const base = mk(w, h), bi = base.ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = fbm((x * D) / 90, (y * D) / 90, 17, 4), stain = fbm((x * D) / 40, (y * D) / 40, 23, 3), i = (y * w + x) * 4;
      const v = 0.9 + (n - 0.5) * 0.35 - Math.max(0, stain - 0.6) * 0.8;
      bi.data[i] = 72 * v; bi.data[i + 1] = 74 * v; bi.data[i + 2] = 80 * v; bi.data[i + 3] = 255;
    }
    base.ctx.putImageData(bi, 0, 0);
    g.imageSmoothingQuality = "high"; g.drawImage(base.c, 0, 0, W, H);
    // 方格地板：两块一组的通风格栅成片出现，其余是带铆钉的实心钢板
    const P = 26;
    for (let y = 0, j = 0; y < H; y += P, j++) for (let x = 0, i = 0; x < W; x += P, i++) {
      if (hash(i >> 1, j >> 1, 61) < 0.3) {
        g.fillStyle = "rgba(12,13,16,0.78)"; g.fillRect(x + 3, y + 3, P - 6, P - 6);
        g.fillStyle = "rgba(112,118,128,0.32)";
        for (let k = x + 5; k < x + P - 4; k += 3) g.fillRect(k, y + 4, 1, P - 8);
      } else {
        g.fillStyle = "rgba(170,176,186,0.28)";
        for (const [bx, by] of [[3, 3], [P - 4, 3], [3, P - 4], [P - 4, P - 4]]) g.fillRect(x + bx, y + by, 1, 1);
      }
      g.fillStyle = "rgba(8,9,12,0.65)"; g.fillRect(x, y, P, 1); g.fillRect(x, y, 1, P);
      g.fillStyle = "rgba(150,156,166,0.12)"; g.fillRect(x, y + 1, P, 1); g.fillRect(x + 1, y, 1, P);
    }
    // 断电：整体压暗，再打上应急灯、屏幕和熔穿处的光
    g.fillStyle = "rgba(6,6,10,0.34)"; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";
    const pool = (x: number, y: number, rad: number, color: string) => {
      const lg = g.createRadialGradient(x, y, 0, x, y, rad);
      lg.addColorStop(0, color); lg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = lg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    };
    for (const l of lamps) pool(l.x - Math.cos(l.a) * 6, l.y - Math.sin(l.a) * 6, S * 1.05, "rgba(170,28,20,0.42)");
    for (const t of tiles) {
      if (isSky(t)) continue;
      const p = center(t);
      if ((t.label ?? "").includes("突入")) pool(p.x, p.y, S * 2, "rgba(230,110,34,0.55)");
      else if (t.terrain === "city") pool(p.x, p.y - S * 0.2, S * 0.9, "rgba(40,96,120,0.32)");
    }
    g.globalCompositeOperation = "destination-in"; g.drawImage(HULL, 0, 0);
    ctx.drawImage(deck.c, 0, 0);
    // 应急灯本身：嵌在舱壁上的一截红灯条
    ctx.save();
    for (const l of lamps) {
      ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.a + Math.PI / 2);
      ctx.shadowColor = "rgba(255,60,40,0.9)"; ctx.shadowBlur = 9;
      ctx.fillStyle = "#ff5a44"; ctx.fillRect(-S * 0.18, -1.6, S * 0.36, 3.2);
      ctx.shadowBlur = 0; ctx.fillStyle = "rgba(255,200,190,0.8)"; ctx.fillRect(-S * 0.12, -0.5, S * 0.24, 1);
      ctx.restore();
    }
    ctx.restore();
  }
  /** 机房顶被化学电池熔穿的洞：焦黑的翻边，洞口里透出橘红的火光 */
  function drawMeltHole(c: CanvasRenderingContext2D, x: number, y: number) {
    const r = rng(9001), R = S * 0.46;
    const pts: { x: number; y: number }[] = [];
    for (let k = 0; k < 15; k++) {
      const a = (k / 15) * Math.PI * 2, d = R * (0.72 + r() * 0.38);
      pts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.82 });
    }
    const path = () => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); };
    // 焦黑的一圈和翻起的碎片
    c.fillStyle = "rgba(14,10,9,0.8)";
    for (let k = 0; k < 7; k++) {
      const a = r() * Math.PI * 2, d = R * (1 + r() * 0.3), sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d * 0.82;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a + 1.9) * 7, sy + Math.sin(a + 1.9) * 5); c.lineTo(sx + Math.cos(a - 1.4) * 6, sy + Math.sin(a - 1.4) * 6); c.closePath(); c.fill();
    }
    c.save(); c.lineJoin = "round";
    path(); c.strokeStyle = "rgba(18,12,10,0.9)"; c.lineWidth = 7; c.stroke();
    const fire = c.createRadialGradient(x, y + R * 0.1, 0, x, y, R * 1.05);
    fire.addColorStop(0, "#ffe3a0"); fire.addColorStop(0.35, "#ff9a3a"); fire.addColorStop(0.75, "#c2401a"); fire.addColorStop(1, "#3a0f08");
    path(); c.fillStyle = fire; c.fill();
    path(); c.strokeStyle = "rgba(255,186,96,0.95)"; c.lineWidth = 1.8; c.stroke();
    c.restore();
  }
  /** 中央通道：浅色防滑钢板，两侧黄黑警示线 */
  function paintDeckWalkway(ctx: CanvasRenderingContext2D) {
    const isWalk = (t?: HexTile) => !!t && t.terrain === "road";
    const hub = (t?: HexTile) => !!t && (isWalk(t) || t.terrain === "city");
    const draw = (color: string, width: number) => {
      const m = mk(); m.ctx.strokeStyle = "#fff"; m.ctx.fillStyle = "#fff";
      linkStrokes(m.ctx, isWalk, (_a, b) => hub(b), width, 0);
      m.ctx.globalCompositeOperation = "source-in"; m.ctx.fillStyle = color; m.ctx.fillRect(0, 0, W, H);
      return m.c;
    };
    ctx.drawImage(draw("rgba(196,164,40,0.75)", 13), 0, 0);
    ctx.drawImage(draw("rgba(24,26,30,0.9)", 10.5), 0, 0);
    ctx.drawImage(draw("rgba(104,110,118,0.95)", 9), 0, 0);
  }
  function deckProps(): Prop[] {
    const props: Prop[] = [];
    for (const t of tiles) {
      if (isSky(t)) continue;
      const p = center(t), r = rng(t.q * 977 + t.r * 131 + 7), label = t.label ?? "";
      const put = (y: number, draw: (ctx: CanvasRenderingContext2D) => void) => props.push({ y, draw });
      if (label.includes("主炮")) put(p.y + S * 0.3, (c) => drawTurret(c, p.x, p.y));
      else if (label.includes("着陆")) put(p.y - S, (c) => drawPad(c, p.x, p.y));
      else if (label.includes("舰桥")) put(p.y + S * 0.35, (c) => drawBridge(c, p.x, p.y));
      else if (label.includes("防空")) put(p.y + S * 0.2, (c) => drawAaMount(c, p.x, p.y));
      else if (label.includes("升降梯") || label.includes("接舷")) put(p.y - S * 0.5, (c) => drawHatch(c, p.x, p.y, label.includes("升降梯")));
      // 空间站舱室（第 27 关）
      else if (label.includes("突入")) put(p.y - S * 0.5, (c) => drawMeltHole(c, p.x, p.y));
      else if (label.includes("机架")) put(p.y + S * 0.25, (c) => drawRacks(c, p.x, p.y, 4));
      else if (label.includes("机房")) put(p.y + S * 0.25, (c) => drawRacks(c, p.x, p.y, 2));
      else if (label.includes("终端")) put(p.y + S * 0.1, (c) => drawConsole(c, p.x, p.y));
      else if (label.includes("电池")) put(p.y + S * 0.1, (c) => drawCells(c, p.x, p.y));
      else if (label.includes("登陆")) put(p.y + S * 0.1, (c) => drawPod(c, p.x, p.y));
      else if (t.terrain === "ruins" && B.space) put(p.y + S * 0.1, (c) => drawBulkhead(c, p.x, p.y, r));
      else if (t.terrain === "ruins") {
        put(p.y - S * 0.6, (c) => drawTornPlate(c, p.x + (r() - 0.5) * 6, p.y + (r() - 0.5) * 6, r));
        if (r() < 0.7) props.push(wreckProp(p.x + (r() - 0.5) * S * 0.9, p.y + S * 0.3, t.q * 31 + t.r));
      } else if (t.terrain === "plains" && r() < 0.45) {
        const x = p.x + (r() - 0.5) * S, y = p.y + (r() - 0.5) * S * 0.8, kind = r();
        put(y, (c) => drawFixture(c, x, y, kind));
      }
      if (t.structure && t.terrain !== "city") props.push(...structureProps(t));
    }
    return props.sort((a, b) => a.y - b.y);
  }
  function drawTurret(c: CanvasRenderingContext2D, x: number, y: number) {
    softShadow(c, x + 6, y + 6, S * 0.72, S * 0.36, 0.45);
    c.fillStyle = "#2e333a"; c.beginPath(); c.ellipse(x, y + 4, S * 0.66, S * 0.42, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#4a5059"; c.beginPath(); c.ellipse(x, y, S * 0.6, S * 0.38, 0, 0, Math.PI * 2); c.fill();
    // 两根 400mm 炮管指向船头（东）
    for (const dy of [-5, 4]) {
      c.fillStyle = "#23272d"; c.fillRect(x + S * 0.2, y + dy - 2.6, S * 1.15, 5.2);
      c.fillStyle = "#6b727c"; c.fillRect(x + S * 0.2, y + dy - 2.6, S * 1.15, 1.6);
      c.fillStyle = "#1a1d21"; c.fillRect(x + S * 1.3, y + dy - 3.2, 5, 6.4);
    }
    c.fillStyle = "#5d646e"; roundRect(c, x - S * 0.42, y - S * 0.32, S * 0.7, S * 0.5, 5); c.fill();
    c.fillStyle = "rgba(230,236,244,0.25)"; c.fillRect(x - S * 0.38, y - S * 0.3, S * 0.6, 2);
  }
  function drawPad(c: CanvasRenderingContext2D, x: number, y: number) {
    c.strokeStyle = "rgba(214,190,70,0.85)"; c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(x, y, S * 0.66, S * 0.5, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "rgba(226,230,236,0.8)";
    c.fillRect(x - 8, y - 9, 3.4, 18); c.fillRect(x + 4.6, y - 9, 3.4, 18); c.fillRect(x - 8, y - 1.7, 16, 3.4);
    c.fillStyle = "rgba(255,90,70,0.9)";
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; c.fillRect(x + Math.cos(a) * S * 0.66 - 1, y + Math.sin(a) * S * 0.5 - 1, 2, 2); }
  }
  function drawBridge(c: CanvasRenderingContext2D, x: number, y: number) {
    softShadow(c, x + 8, y + 4, S * 0.6, S * 0.3, 0.5);
    const w = S * 0.95, h = S * 0.9;
    c.fillStyle = "#2c3138"; c.fillRect(x - w / 2, y - h + S * 0.3, w, h);
    c.fillStyle = "#4b525c"; c.fillRect(x - w / 2, y - h + S * 0.3, w, 4);
    c.fillStyle = "#3a4048"; c.fillRect(x - w * 0.36, y - h - S * 0.12, w * 0.72, S * 0.46);
    // 舰桥窗：一排亮着的暖黄窗
    c.fillStyle = "rgba(255,206,120,0.9)";
    for (let k = 0; k < 5; k++) c.fillRect(x - w * 0.3 + k * w * 0.13, y - h - S * 0.02, w * 0.08, 3);
    c.fillStyle = "rgba(255,206,120,0.55)";
    for (let k = 0; k < 4; k++) c.fillRect(x - w * 0.34 + k * w * 0.2, y - h * 0.45, w * 0.1, 2.4);
    // 天线与雷达
    c.strokeStyle = "#8a929c"; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(x + w * 0.2, y - h - S * 0.12); c.lineTo(x + w * 0.2, y - h - S * 0.6); c.stroke();
    c.fillStyle = "#8a929c"; c.fillRect(x + w * 0.2 - 5, y - h - S * 0.5, 10, 2);
  }
  function drawAaMount(c: CanvasRenderingContext2D, x: number, y: number) {
    c.fillStyle = "rgba(0,0,0,0.35)"; c.beginPath(); c.ellipse(x + 3, y + 3, S * 0.42, S * 0.26, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#3b4048"; c.beginPath(); c.ellipse(x, y, S * 0.4, S * 0.25, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#1e2126"; c.lineWidth = 2.4;
    for (const dx of [-5, -1.7, 1.7, 5]) { c.beginPath(); c.moveTo(x + dx, y - 2); c.lineTo(x + dx + 5, y - S * 0.62); c.stroke(); }
    c.fillStyle = "#5a616b"; roundRect(c, x - 7, y - 6, 14, 8, 2); c.fill();
  }
  function drawHatch(c: CanvasRenderingContext2D, x: number, y: number, lift: boolean) {
    const w = lift ? S * 0.8 : S * 0.56, h = lift ? S * 0.56 : S * 0.4;
    c.fillStyle = "#1c1f24"; roundRect(c, x - w / 2, y - h / 2, w, h, 3); c.fill();
    c.strokeStyle = "rgba(214,190,70,0.8)"; c.lineWidth = 1.6; roundRect(c, x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 4); c.stroke();
    c.strokeStyle = "rgba(120,128,138,0.6)"; c.lineWidth = 1;
    for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x - w / 2 + 2, y - h / 2 + (h * k) / 4); c.lineTo(x + w / 2 - 2, y - h / 2 + (h * k) / 4); c.stroke(); }
  }
  function drawTornPlate(c: CanvasRenderingContext2D, x: number, y: number, r: () => number) {
    c.fillStyle = "rgba(14,12,12,0.85)"; c.beginPath();
    const n = 9;
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, d = S * (0.22 + r() * 0.2); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7); }
    c.closePath(); c.fill();
    c.strokeStyle = "rgba(170,150,120,0.55)"; c.lineWidth = 1.2; c.stroke();
    const fire = c.createRadialGradient(x, y, 0, x, y, S * 0.5);
    fire.addColorStop(0, "rgba(255,140,50,0.5)"); fire.addColorStop(1, "rgba(255,90,30,0)");
    c.fillStyle = fire; c.beginPath(); c.arc(x, y, S * 0.5, 0, Math.PI * 2); c.fill();
  }
  /** 服务器机架：一排深色立柜，柜门上闪着绿、蓝指示灯 */
  function drawRacks(c: CanvasRenderingContext2D, x: number, y: number, n: number) {
    softShadow(c, x + 4, y + 5, S * 0.7, S * 0.3, 0.5);
    const w = S * 0.24, h = S * 0.78, gap = 2, x0 = x - (n * w + (n - 1) * gap) / 2;
    for (let k = 0; k < n; k++) {
      const left = x0 + k * (w + gap), top = y - h + S * 0.25;
      c.fillStyle = "#1b1f26"; c.fillRect(left, top, w, h);
      c.fillStyle = "#3a414c"; c.fillRect(left, top, w, 2.2);
      for (let j = 0; j < 6; j++) {
        const ly = top + 5 + (j * (h - 8)) / 6;
        c.fillStyle = "rgba(60,66,76,0.9)"; c.fillRect(left + 2, ly, w - 4, 1);
        c.fillStyle = (j + k) % 3 === 0 ? "rgba(90,220,150,0.9)" : "rgba(90,170,255,0.85)";
        c.fillRect(left + w - 4, ly + 1.5, 1.6, 1.6);
      }
    }
  }
  /** 控制终端：操作台加一块发冷光的屏幕 */
  function drawConsole(c: CanvasRenderingContext2D, x: number, y: number) {
    softShadow(c, x + 3, y + 4, S * 0.45, S * 0.2, 0.45);
    c.fillStyle = "#262b33"; roundRect(c, x - S * 0.36, y - S * 0.22, S * 0.72, S * 0.36, 3); c.fill();
    c.fillStyle = "#3b424d"; c.fillRect(x - S * 0.36, y - S * 0.22, S * 0.72, 2);
    c.fillStyle = "#14181e"; c.fillRect(x - S * 0.28, y - S * 0.56, S * 0.56, S * 0.34);
    const glow = c.createLinearGradient(0, y - S * 0.53, 0, y - S * 0.25);
    glow.addColorStop(0, "rgba(120,210,255,0.95)"); glow.addColorStop(1, "rgba(60,140,210,0.8)");
    c.fillStyle = glow; c.fillRect(x - S * 0.25, y - S * 0.53, S * 0.5, S * 0.28);
    c.fillStyle = "rgba(20,40,60,0.6)";
    for (let k = 0; k < 3; k++) c.fillRect(x - S * 0.21, y - S * 0.48 + k * 4, S * (0.2 + 0.1 * k), 1.2);
  }
  /** 从机器人身上拆下来的化学电池：一堆带黄色警示条的圆柱 */
  function drawCells(c: CanvasRenderingContext2D, x: number, y: number) {
    softShadow(c, x + 3, y + 4, S * 0.5, S * 0.22, 0.45);
    for (const [dx, dy] of [[-0.14, -0.12], [0.14, -0.12], [-0.28, 0.05], [0, 0.1], [0.28, 0.05]]) {
      const cx = x + dx * S, cy = y + dy * S;
      c.fillStyle = "#3d434c"; c.fillRect(cx - 4, cy - 9, 8, 10);
      c.fillStyle = "#c9a23a"; c.fillRect(cx - 4, cy - 6, 8, 2);
      c.fillStyle = "#6b737e"; c.beginPath(); c.ellipse(cx, cy - 9, 4, 1.6, 0, 0, Math.PI * 2); c.fill();
    }
  }
  /** “信天翁”抛下来的乘员舱：吸在舱壁上的陶钢胶囊，舱口敞着 */
  function drawPod(c: CanvasRenderingContext2D, x: number, y: number) {
    softShadow(c, x + 4, y + 5, S * 0.55, S * 0.26, 0.5);
    c.save(); c.translate(x, y - S * 0.1); c.rotate(-0.35);
    c.fillStyle = "#4b5059"; roundRect(c, -S * 0.42, -S * 0.2, S * 0.84, S * 0.4, S * 0.2); c.fill();
    c.fillStyle = "#6b717b"; roundRect(c, -S * 0.42, -S * 0.2, S * 0.84, S * 0.1, S * 0.05); c.fill();
    c.fillStyle = "#14171c"; roundRect(c, -S * 0.1, -S * 0.12, S * 0.24, S * 0.24, 3); c.fill();
    c.fillStyle = "rgba(255,130,60,0.55)"; c.beginPath(); c.ellipse(S * 0.44, 0, S * 0.08, S * 0.14, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  /** 合金隔断：一段立起来的钢板墙，带加强筋和警示条 */
  function drawBulkhead(c: CanvasRenderingContext2D, x: number, y: number, r: () => number) {
    softShadow(c, x + 4, y + 4, S * 0.6, S * 0.22, 0.5);
    const w = S * 1.1, h = S * 0.5;
    c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.3);
    c.fillStyle = "#2a2f37"; c.fillRect(-w / 2, -h, w, h);
    c.fillStyle = "#4a515c"; c.fillRect(-w / 2, -h, w, 2.5);
    c.strokeStyle = "rgba(15,18,22,0.8)"; c.lineWidth = 1.2;
    for (let k = 1; k < 4; k++) { const sx = -w / 2 + (w * k) / 4; c.beginPath(); c.moveTo(sx, -h + 3); c.lineTo(sx, 0); c.stroke(); }
    c.fillStyle = "rgba(196,164,40,0.8)"; c.fillRect(-w / 2, -6, w, 2);
    c.restore();
  }
  function drawFixture(c: CanvasRenderingContext2D, x: number, y: number, kind: number) {
    c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.ellipse(x + 2, y + 2, 6, 3, 0, 0, Math.PI * 2); c.fill();
    if (kind < 0.4) { // 弹药箱
      c.fillStyle = "#4d5a3c"; c.fillRect(x - 5, y - 6, 10, 6); c.fillStyle = "#677652"; c.fillRect(x - 5, y - 6, 10, 1.6);
    } else if (kind < 0.7) { // 通风口
      c.fillStyle = "#30353c"; c.beginPath(); c.arc(x, y - 3, 4.2, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#5c636c"; c.lineWidth = 1; c.beginPath(); c.arc(x, y - 3, 4.2, 0, Math.PI * 2); c.stroke();
    } else { // 系缆桩
      c.fillStyle = "#2a2e34"; c.fillRect(x - 2.4, y - 7, 4.8, 7); c.fillStyle = "#6a717b"; c.fillRect(x - 3.4, y - 8, 6.8, 2);
    }
  }

  // ---------- 3. 领土（整片上色 + 外轮廓） ----------
  function factionOf(t: HexTile): FactionId | undefined {
    return t.owner && t.owner !== "neutral" ? t.owner : undefined;
  }
  function paintTerritory(ctx: CanvasRenderingContext2D) {
    // 势力按名字排固定顺序画：不随归属变化换顺序，局部重画的地方才和没重画的地方接得上
    const owners = ([...new Set(tiles.map(factionOf).filter(Boolean))] as FactionId[]).sort();
    const sc = scratchPool();
    for (const f of owners) {
      const fc = T.faction[f]; if (!fc) continue;
      if (WIN && !tiles.some((t) => factionOf(t) === f && nearWin(center(t)))) continue;
      const m = sc(0);
      m.ctx.fillStyle = fc.fill;
      for (const t of tiles) if (factionOf(t) === f && !noTerritory(t)) { const p = center(t); if (!nearWin(p)) continue; hexPath(m.ctx, p.x, p.y, S + 0.8); m.ctx.fill(); }
      const soft = sc(1);
      soft.ctx.filter = T.terr.mode === "wash" ? "blur(6px)" : T.terr.mode === "paint" ? "blur(5px)" : "blur(2px)";
      soft.ctx.drawImage(m.c, wx(), wy());
      if (T.terr.mode === "wash") {
        // 水彩：边缘积色 + 纸面斑驳
        const r = rng(f.length * 31);
        soft.ctx.globalCompositeOperation = "destination-out";
        for (let k = 0; k < 500; k++) { soft.ctx.globalAlpha = 0.05 + r() * 0.08; soft.ctx.beginPath(); soft.ctx.arc(r() * W, r() * H, 8 + r() * 30, 0, Math.PI * 2); soft.ctx.fill(); }
        soft.ctx.globalAlpha = 1; soft.ctx.globalCompositeOperation = "source-over";
      }
      ctx.save();
      if (T.terr.mode === "paint") {
        // 雪地上领土色减半，避免整片雪原被染成粉色或蓝色
        const k = 1 - B.snow * 0.55;
        ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = T.terr.alpha * k; ctx.drawImage(soft.c, wx(), wy());
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 0.07 * k; ctx.drawImage(soft.c, wx(), wy());
      } else if (T.terr.mode === "wash") {
        ctx.globalCompositeOperation = "multiply"; ctx.globalAlpha = T.terr.alpha + 0.12; ctx.drawImage(soft.c, wx(), wy());
      } else {
        ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = 0.5; ctx.drawImage(soft.c, wx(), wy());
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = T.terr.alpha * 0.5; ctx.drawImage(soft.c, wx(), wy());
      }
      ctx.restore();
    }
  }
  /** 一个势力的国界：把与他方相邻的格边串成折线，角点按位置做固定的小扰动，双方共用同一条线 */
  function borderChains(f: FactionId): { x: number; y: number }[][] {
    const key = (p: { x: number; y: number }) => `${Math.round(p.x * 2)},${Math.round(p.y * 2)}`;
    const adj = new Map<string, { p: { x: number; y: number }; to: string[] }>();
    const add = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      const ka = key(a), kb = key(b);
      if (!adj.has(ka)) adj.set(ka, { p: a, to: [] });
      if (!adj.has(kb)) adj.set(kb, { p: b, to: [] });
      adj.get(ka)!.to.push(kb); adj.get(kb)!.to.push(ka);
    };
    for (const t of tiles) {
      if (factionOf(t) !== f || noTerritory(t)) continue;
      const p = center(t);
      for (let d = 0; d < 6; d++) {
        const n = neighbor(t, d);
        if (!n || noTerritory(n) || factionOf(n) === f) continue; // 地图外缘、舰外夜空、海面不画国界
        add(corner(p.x, p.y, EDGE_CORNER[d]), corner(p.x, p.y, (EDGE_CORNER[d] + 1) % 6));
      }
    }
    const used = new Set<string>();
    const edgeId = (a: string, b: string) => (a < b ? a + "|" + b : b + "|" + a);
    const chains: { x: number; y: number }[][] = [];
    const walk = (start: string) => {
      const chain = [start];
      let cur = start;
      for (;;) {
        const next = adj.get(cur)!.to.find((k) => !used.has(edgeId(cur, k)));
        if (!next) break;
        used.add(edgeId(cur, next)); chain.push(next); cur = next;
      }
      return chain;
    };
    // 先从端点（度数为 1）出发走开放折线，再走剩下的闭合环
    for (const [k, v] of adj) if (v.to.length % 2 === 1 && v.to.some((x) => !used.has(edgeId(k, x)))) chains.push(walk(k).map((c) => adj.get(c)!.p));
    for (const [k, v] of adj) if (v.to.some((x) => !used.has(edgeId(k, x)))) chains.push(walk(k).map((c) => adj.get(c)!.p));
    const jitter = (p: { x: number; y: number }) => ({ x: p.x + (fbm(p.x / 37, p.y / 37, 211, 2) - 0.5) * 7, y: p.y + (fbm(p.x / 37, p.y / 37, 977, 2) - 0.5) * 7 });
    return chains.filter((c) => c.length > 1).map((c) => c.map(jitter));
  }
  /** 折线按中点做二次曲线，国界不再是六角锯齿 */
  function smoothPath(chains: { x: number; y: number }[][]): Path2D {
    const path = new Path2D();
    for (const c of chains) {
      const closed = c.length > 2 && Math.hypot(c[0].x - c[c.length - 1].x, c[0].y - c[c.length - 1].y) < 0.5;
      const pts = closed ? c.slice(0, -1) : c;
      const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      if (closed) {
        const m0 = mid(pts[pts.length - 1], pts[0]);
        path.moveTo(m0.x, m0.y);
        for (let i = 0; i < pts.length; i++) { const m = mid(pts[i], pts[(i + 1) % pts.length]); path.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y); }
      } else {
        path.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) { const m = mid(pts[i], pts[i + 1]); path.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y); }
        path.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      }
    }
    return path;
  }
  function paintBorders(ctx: CanvasRenderingContext2D) {
    // 势力按名字排固定顺序画：不随归属变化换顺序，局部重画的地方才和没重画的地方接得上
    const owners = ([...new Set(tiles.map(factionOf).filter(Boolean))] as FactionId[]).sort();
    const sc = scratchPool();
    for (const f of owners) {
      const fc = T.faction[f]; if (!fc) continue;
      if (WIN && !tiles.some((t) => factionOf(t) === f && nearWin(center(t)))) continue;
      if (style === "a") {
        // 方向一：国界像河岸一样是柔的——本方一侧向内渗出一条势力色光带，交界处一道虚化的暗缝，没有硬线
        const path = smoothPath(borderChains(f));
        const mask = sc(0);
        mask.ctx.fillStyle = "#fff";
        for (const t of tiles) if (factionOf(t) === f) { const p = center(t); if (!nearWin(p)) continue; hexPath(mask.ctx, p.x, p.y, S + 0.8); mask.ctx.fill(); }
        const soft = sc(1); soft.ctx.filter = "blur(4px)"; soft.ctx.drawImage(mask.c, wx(), wy());
        const band = sc(2);
        band.ctx.lineCap = "round"; band.ctx.lineJoin = "round";
        band.ctx.filter = "blur(6px)"; band.ctx.strokeStyle = fc.line; band.ctx.lineWidth = 20; band.ctx.stroke(path);
        band.ctx.filter = "blur(2.5px)"; band.ctx.strokeStyle = fc.fill; band.ctx.lineWidth = 7; band.ctx.stroke(path);
        band.ctx.filter = "none"; band.ctx.globalCompositeOperation = "destination-in"; band.ctx.drawImage(soft.c, wx(), wy());
        const k = 1 - B.snow * 0.4;
        ctx.save();
        ctx.globalAlpha = 0.5 * k; ctx.drawImage(band.c, wx(), wy());
        ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = 0.45 * k; ctx.drawImage(band.c, wx(), wy());
        ctx.globalCompositeOperation = "source-over";
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.filter = "blur(1.8px)"; ctx.globalAlpha = 0.42; ctx.strokeStyle = fc.dark; ctx.lineWidth = 3.4; ctx.stroke(path);
        ctx.filter = "blur(0.9px)"; ctx.globalAlpha = 0.5; ctx.strokeStyle = fc.line; ctx.lineWidth = 1.1; ctx.stroke(path);
        ctx.restore();
        continue;
      }
      const path = new Path2D();
      for (const t of tiles) {
        if (factionOf(t) !== f) continue;
        const p = center(t);
        for (let d = 0; d < 6; d++) {
          const n = neighbor(t, d);
          if (!n || factionOf(n) === f) continue;
          const a = corner(p.x, p.y, EDGE_CORNER[d]), b = corner(p.x, p.y, (EDGE_CORNER[d] + 1) % 6);
          path.moveTo(a.x, a.y); path.lineTo(b.x, b.y);
        }
      }
      ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (style === "b") {
        ctx.strokeStyle = fc.line; ctx.globalAlpha = 0.85; ctx.lineWidth = 2; ctx.setLineDash([9, 4, 2, 4]); ctx.stroke(path);
        ctx.setLineDash([]); ctx.globalAlpha = 0.25; ctx.lineWidth = 7; ctx.stroke(path);
      } else {
        ctx.strokeStyle = "rgba(0,0,0,0.7)"; ctx.lineWidth = 4; ctx.stroke(path);
        ctx.strokeStyle = fc.line; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.6; ctx.stroke(path);
        ctx.setLineDash([2, 5]); ctx.globalAlpha = 0.5; ctx.lineWidth = 5; ctx.strokeStyle = fc.fill; ctx.stroke(path);
      }
      ctx.restore();
    }
  }

  // ---------- 3b. 城市与据点：地基、街道、建筑群（类型 × 繁荣等级 × 科技等级） ----------
  const isSite = (t: HexTile) => t.terrain === "city" || t.terrain === "shelter";
  const SETTLE = new Map<string, { v: SiteVisual; L: SettlementLayout }>();
  function settlementOf(t: HexTile) {
    const key = coordKey(t.q, t.r);
    let s = SETTLE.get(key);
    if (!s) {
      const v = siteVisual(t, opts.era);
      const p = center(t);
      const angles: number[] = [];
      for (let d = 0; d < 6; d++) {
        const n = neighbor(t, d);
        if (n && (n.terrain === "road" || n.terrain === "bridge" || isSite(n))) { const q = center(n); angles.push(Math.atan2(q.y - p.y, q.x - p.x)); }
      }
      s = { v, L: layoutSettlement(t.q, t.r, v, t.label ?? "", S, angles) };
      SETTLE.set(key, s);
    }
    return s;
  }
  function paintSettlements(ctx: CanvasRenderingContext2D) {
    if (INK || B.deck) return;
    for (const t of tiles) if (isSite(t)) { const p = center(t); paintSettlementGround(ctx, p.x, p.y, settlementOf(t).L, t.q * 131 + t.r * 17, DIM); }
  }
  /** 建筑贴图按指定帧画，宽度 w，底边中点对准 (x, y) */
  function drawFrame(ctx: CanvasRenderingContext2D, name: string, frame: number, x: number, y: number, w: number): boolean {
    const a = ATLAS.get(name);
    if (!a || INK) return false;
    const f = a.frames[frame % a.frames.length];
    const k = w / f.w, h = f.h * k;
    // 西北受光：底部一圈接触阴影，再向东南投一道淡影，高楼影子更长
    softShadow(ctx, x + w * 0.22 + h * 0.1, y - w * 0.12, w * 0.3 + h * 0.14, w * 0.17, 0.16, 0.3);
    softShadow(ctx, x + w * 0.04, y - w * 0.16, w * 0.46, w * 0.2, 0.2, 0);
    ctx.save();
    if (DIM) ctx.filter = "brightness(0.6) saturate(0.72)";
    ctx.drawImage(a.img, f.x, f.y, f.w, f.h, x - f.ax * k, y - f.ay * k, w, h);
    ctx.restore();
    return true;
  }

  // ---------- 4. 地物：按关卡所在地区的生态画植被与残骸，以格心为锚、按 y 排序 ----------
  /** cx、cy：这个地物属于哪一格（格心）；局部重画时只重画变化那几格附近的地物 */
  interface Prop { y: number; draw: (ctx: CanvasRenderingContext2D) => void; cx?: number; cy?: number }
  const B: Biome = BIOMES[opts.order] ?? BIOMES[7];
  const INK = T.props === "ink";
  const DIM = T.props === "diorama";
  /** 统一调色：投影台风整体压暗去饱和；k>1 提亮、k<1 压暗 */
  function tone(hex: string, k = 1): string {
    let [r, g, b] = hexRgb(hex);
    if (DIM) { const l = (r + g + b) / 3; r = (r * 0.7 + l * 0.3) * 0.6; g = (g * 0.7 + l * 0.3) * 0.6; b = (b * 0.7 + l * 0.3) * 0.6; }
    if (k > 1) { r += (255 - r) * (k - 1); g += (255 - g) * (k - 1); b += (255 - b) * (k - 1); } else if (k < 1) { r *= k; g *= k; b *= k; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }
  function mixHex(a: string, b: string, t: number): string {
    const A = hexRgb(a), C = hexRgb(b);
    return "#" + [0, 1, 2].map((i) => Math.round(A[i] + (C[i] - A[i]) * t).toString(16).padStart(2, "0")).join("");
  }
  const pick = <X,>(arr: X[], r: () => number): X => arr[Math.floor(r() * arr.length) % arr.length];
  function shadowEllipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a = 0.35) {
    ctx.save(); ctx.fillStyle = `rgba(10,12,10,${a})`; ctx.beginPath(); ctx.ellipse(x + rx * 0.35, y + ry * 0.4, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  function softShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a: number, rot = 0.32) {
    ctx.save(); ctx.fillStyle = `rgba(16,14,10,${DIM ? Math.min(0.7, a * 1.3) : a})`;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  /** 西北受光：投影向东南拉长，底部再压一圈接触阴影 */
  function castShadow(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, w: number, a = 0.26) {
    softShadow(ctx, x + h * 0.3, y + h * 0.07, h * 0.42, w * 0.5, a);
    softShadow(ctx, x + 1, y + 0.5, w * 0.55, w * 0.22, a + 0.06, 0);
  }
  function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    ctx.beginPath(); ctx.arc(x, y, Math.max(0.3, r), 0, Math.PI * 2); ctx.fill();
  }

  // --- 手绘贴图：本地 ComfyUI 出图后由 tools/cut_sprites.py 切成贴图集；缺哪类就退回下面的代码绘制 ---
  interface Atlas { img: HTMLImageElement; frames: { x: number; y: number; w: number; h: number; ax: number; ay: number }[] }
  const ATLAS = new Map<string, Atlas>();
  const useSprites = opts.sprites !== false;
  async function loadAtlas(name: string) {
    if (!useSprites) return;
    const meta = await fetch(`${assetBase}assets/map-props/${name}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!meta?.frames?.length) return;
    const src = `${assetBase}assets/map-props/${name}.png`;
    await load(src);
    const img = images.get(src);
    if (img) ATLAS.set(name, { img, frames: meta.frames });
  }
  /** 以落地锚点对准 (x, y) 画一帧；size 为目标高度（byWidth 时为目标宽度）。返回是否画成 */
  function drawSprite(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, r: () => number, byWidth = false, shadow = true): boolean {
    const a = ATLAS.get(name);
    if (!a || INK) return false;
    const f = a.frames[Math.floor(r() * a.frames.length) % a.frames.length];
    const k = size / (byWidth ? f.w : f.h);
    if (shadow) castShadow(ctx, x, y, f.h * k, f.w * k * 0.8, 0.24);
    ctx.save();
    if (DIM) ctx.filter = "brightness(0.6) saturate(0.72)";
    ctx.drawImage(a.img, f.x, f.y, f.w, f.h, x - f.ax * k, y - f.ay * k, f.w * k, f.h * k);
    ctx.restore();
    return true;
  }

  // --- 针叶树（松林峪、雪原）：分层枝盘，西侧受光，每层下沿压暗，可挂雪 ---
  function drawConifer(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, r: () => number, snow: number) {
    const w = h * 0.34;
    if (INK) {
      ctx.save(); ctx.strokeStyle = "#3d4a2a"; ctx.fillStyle = "rgba(85,105,60,0.32)"; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w * 0.75, y - h * 0.2); ctx.lineTo(x - w * 0.75, y - h * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - h * 0.2); ctx.lineTo(x, y); ctx.stroke(); ctx.restore(); return;
    }
    castShadow(ctx, x, y, h, w * 1.4);
    ctx.fillStyle = tone("#3b2b1d"); ctx.fillRect(x - 1, y - h * 0.2, 2, h * 0.21);
    const tiers = 4 + Math.floor(r() * 2);
    const top = y - h, bot = y - h * 0.15, step = (bot - top) / tiers;
    const Lp: [number, number][] = [], Rp: [number, number][] = [];
    const info: { yt: number; yb: number; hw: number }[] = [];
    for (let i = 0; i < tiers; i++) {
      const t1 = (i + 1) / tiers;
      const yb = top + step * (i + 1) + (r() - 0.5) * 1.1;
      const yt = top + step * i;
      const hw = w * (0.28 + 0.72 * t1) * (0.88 + r() * 0.24);
      const tk = w * (0.1 + 0.5 * (i / tiers));
      if (i > 0) { Lp.push([x - tk, yt + step * 0.3]); Rp.push([x + tk, yt + step * 0.3]); }
      Lp.push([x - hw, yb]); Rp.push([x + hw, yb + 0.8]);
      info.push({ yt, yb, hw });
    }
    const outline = () => {
      ctx.beginPath(); ctx.moveTo(x, top);
      for (const [px, py] of Lp) ctx.lineTo(px, py);
      ctx.lineTo(x, bot + 1.2);
      for (let k = Rp.length - 1; k >= 0; k--) ctx.lineTo(Rp[k][0], Rp[k][1]);
      ctx.closePath();
    };
    outline(); ctx.fillStyle = tone("#1d281a"); ctx.fill();
    ctx.save(); outline(); ctx.clip();
    const lg = ctx.createLinearGradient(x - w, 0, x + w * 0.45, 0);
    lg.addColorStop(0, tone("#59703c")); lg.addColorStop(0.55, tone("#36472a")); lg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = lg; ctx.fillRect(x - w - 2, top, w * 1.5 + 2, h);
    for (const ti of info) {
      // 枝盘西缘受光
      ctx.fillStyle = tone("#829653"); ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(x - 0.5, ti.yt + 1); ctx.lineTo(x - ti.hw, ti.yb - 0.3); ctx.lineTo(x - ti.hw * 0.4, ti.yb - 1.7); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      // 下一层被上层压出的阴影
      ctx.fillStyle = "rgba(6,10,5,0.42)"; ctx.fillRect(x - ti.hw, ti.yb - 0.2, ti.hw * 2, 1.7);
      if (snow > 0 && r() < snow) {
        ctx.fillStyle = DIM ? "rgba(196,204,210,0.85)" : "rgba(243,246,249,0.95)";
        ctx.beginPath(); ctx.moveTo(x, ti.yt + 0.6); ctx.lineTo(x - ti.hw * 0.92, ti.yb - 0.9); ctx.lineTo(x - ti.hw * 0.25, ti.yb - 2.3); ctx.lineTo(x + ti.hw * 0.4, ti.yb - 1.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = DIM ? "rgba(120,132,148,0.6)" : "rgba(168,182,198,0.75)";
        ctx.beginPath(); ctx.moveTo(x + 0.3, ti.yt + 1); ctx.lineTo(x + ti.hw * 0.4, ti.yb - 1.5); ctx.lineTo(x + ti.hw * 0.75, ti.yb - 0.6); ctx.closePath(); ctx.fill();
      }
    }
    ctx.fillStyle = tone("#a6b86c");
    for (let k = 0; k < 5; k++) { const ti = info[Math.floor(r() * info.length)]; ctx.fillRect(x - ti.hw * (0.3 + r() * 0.6), ti.yb - 2 - r() * 2.5, 1, 1); }
    ctx.restore();
  }

  // --- 白桦（西洲、雪原林缘）：白干黑纹，稀疏碎叶 ---
  function drawBirch(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, r: () => number, snow: number) {
    if (INK) {
      ctx.save(); ctx.strokeStyle = "#3d4a2a"; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h * 0.55); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y - h * 0.7, h * 0.16, h * 0.22, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); return;
    }
    castShadow(ctx, x, y, h, h * 0.35, 0.22);
    ctx.lineCap = "round";
    ctx.strokeStyle = tone("#2c2824"); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + 0.4, y); ctx.lineTo(x + 1, y - h * 0.78); ctx.stroke();
    ctx.strokeStyle = tone("#e2ded2"); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.6, y - h * 0.78); ctx.stroke();
    ctx.fillStyle = tone("#2a2622"); for (let k = 0; k < 4; k++) ctx.fillRect(x - 0.4, y - h * (0.08 + r() * 0.6), 1.2, 0.7);
    const cy = y - h * 0.7;
    if (snow > 0.6) {
      // 冬季落叶：细枝
      ctx.strokeStyle = tone("#5a524a"); ctx.lineWidth = 0.7;
      for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.2, l = h * (0.15 + r() * 0.15); ctx.beginPath(); ctx.moveTo(x + 0.6, cy + h * 0.08); ctx.lineTo(x + 0.6 + Math.cos(a) * l, cy + h * 0.08 + Math.sin(a) * l); ctx.stroke(); }
      return;
    }
    for (let k = 0; k < 13; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * h * 0.24;
      const bx = x + Math.cos(a) * d * 0.8, by = cy + Math.sin(a) * d * 1.15;
      ctx.fillStyle = bx < x - 0.5 || by < cy - 2 ? tone("#aebb62") : tone("#6c7c3a");
      circle(ctx, bx, by, 1.3 + r() * 1.3);
    }
  }

  // --- 阔叶树（春夏绿冠 / 秋季黄褐 / 绿洲胡杨）：多团树冠 + 整体东南压暗 + 西北高光 ---
  interface Leaf { dark: string; mid: string; lit: string; hi: string }
  const LEAF: Record<"broadleaf" | "autumn" | "poplar", Leaf[]> = {
    broadleaf: [
      { dark: "#2a391e", mid: "#4a5f30", lit: "#768d44", hi: "#a5b964" },
      { dark: "#304020", mid: "#566b34", lit: "#85984a", hi: "#b2c06c" },
    ],
    autumn: [
      { dark: "#5a4420", mid: "#86672b", lit: "#b38e3e", hi: "#d8b65e" },
      { dark: "#57301d", mid: "#86482a", lit: "#b0683a", hi: "#d28c54" },
      { dark: "#47461f", mid: "#6c6930", lit: "#978f45", hi: "#beb162" },
    ],
    poplar: [
      { dark: "#664a18", mid: "#9a7224", lit: "#cc9f38", hi: "#eec65e" },
      { dark: "#5a4a1c", mid: "#8a7a2c", lit: "#b8a540", hi: "#dccb62" },
    ],
  };
  function drawBroadleaf(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, r: () => number, pal: Leaf, gnarled: boolean) {
    const cr = h * (gnarled ? 0.27 : 0.3);
    if (INK) {
      ctx.save(); ctx.strokeStyle = "#3d4a2a"; ctx.fillStyle = "rgba(95,120,62,0.3)"; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(x, y - h * 0.62, cr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - h * 0.62 + cr); ctx.lineTo(x, y); ctx.stroke(); ctx.restore(); return;
    }
    castShadow(ctx, x, y, h, cr * 1.7, 0.27);
    ctx.lineCap = "round";
    const tx = x + (r() - 0.5) * 2.5;
    ctx.strokeStyle = tone("#35281b"); ctx.lineWidth = gnarled ? 2.6 : 1.9;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (gnarled ? 3.5 : 0.6), y - h * 0.3, tx, y - h * 0.5); ctx.stroke();
    if (gnarled) { ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x + 1.5, y - h * 0.28); ctx.lineTo(x + 5, y - h * 0.42); ctx.stroke(); }
    const cx = tx, cy = y - h * 0.64;
    const blobs: { x: number; y: number; r: number }[] = [];
    const nb = 6 + Math.floor(r() * 3);
    for (let k = 0; k < nb; k++) {
      const a = (k / nb) * Math.PI * 2 + r() * 0.6, d = cr * (0.42 + r() * 0.25);
      blobs.push({ x: cx + Math.cos(a) * d * (gnarled ? 1.25 : 1), y: cy + Math.sin(a) * d * 0.72, r: cr * (0.48 + r() * 0.22) });
    }
    blobs.push({ x: cx, y: cy - cr * 0.12, r: cr * 0.6 });
    ctx.fillStyle = tone(pal.dark); for (const b of blobs) circle(ctx, b.x + 0.8, b.y + 1, b.r);
    ctx.fillStyle = tone(pal.mid); for (const b of blobs) circle(ctx, b.x, b.y, b.r * 0.9);
    // 整个树冠东南侧压暗
    ctx.save(); ctx.beginPath(); for (const b of blobs) { ctx.moveTo(b.x + b.r * 0.9, b.y); ctx.arc(b.x, b.y, b.r * 0.9, 0, Math.PI * 2); } ctx.clip();
    const sg = ctx.createLinearGradient(cx - cr, cy - cr, cx + cr, cy + cr);
    sg.addColorStop(0, "rgba(0,0,0,0)"); sg.addColorStop(0.55, "rgba(0,0,0,0)"); sg.addColorStop(1, "rgba(8,10,6,0.45)");
    ctx.fillStyle = sg; ctx.fillRect(cx - cr * 1.6, cy - cr * 1.4, cr * 3.2, cr * 2.8);
    ctx.restore();
    ctx.fillStyle = tone(pal.lit);
    for (const b of blobs) if (b.x <= cx + cr * 0.2 && b.y <= cy + cr * 0.25) circle(ctx, b.x - b.r * 0.22, b.y - b.r * 0.3, b.r * 0.55);
    ctx.fillStyle = tone(pal.hi);
    for (let k = 0; k < 6; k++) { const b = blobs[Math.floor(r() * blobs.length)]; if (b.x < cx + 2) circle(ctx, b.x - b.r * 0.35 + (r() - 0.5) * 2, b.y - b.r * 0.42 + (r() - 0.5) * 2, 0.8 + r() * 0.6); }
  }

  // --- 枯树（废土、城郊、冬季）：分叉枯枝，西侧描一道受光边 ---
  function drawDeadTree(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, r: () => number) {
    const col = INK ? "#4b3a28" : tone("#40372f"), lit = tone("#8f8371");
    if (!INK) { ctx.save(); ctx.strokeStyle = "rgba(14,12,8,0.24)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + h * 0.62, y + h * 0.2); ctx.stroke(); ctx.restore(); }
    ctx.lineCap = "round";
    const branch = (x0: number, y0: number, len: number, ang: number, wd: number, depth: number) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (!INK && wd > 1) { ctx.strokeStyle = lit; ctx.lineWidth = Math.max(0.5, wd * 0.32); ctx.beginPath(); ctx.moveTo(x0 - wd * 0.3, y0); ctx.lineTo(x1 - wd * 0.3, y1); ctx.stroke(); }
      if (depth > 0) {
        branch(x1, y1, len * 0.66, ang - 0.42 - r() * 0.35, wd * 0.62, depth - 1);
        if (r() < 0.85) branch(x1, y1, len * 0.6, ang + 0.38 + r() * 0.35, wd * 0.58, depth - 1);
      }
    };
    branch(x, y, h * 0.4, -Math.PI / 2 + (r() - 0.5) * 0.25, INK ? 1.1 : 2.4, 3);
  }

  function drawTree(ctx: CanvasRenderingContext2D, kind: TreeKind, x: number, y: number, s: number, r: () => number) {
    const atlas = kind === "pine" && B.snow > 0.5 && ATLAS.has("pine_snow") ? "pine_snow" : kind;
    // 冬季白桦落叶：不用带叶贴图，改画光秃枝条
    const bareBirch = kind === "birch" && B.snow > 0.6;
    if (!bareBirch && drawSprite(ctx, atlas, x, y, s * (kind === "pine" || kind === "birch" ? 1.3 : 1.15), r)) return;
    if (kind === "pine") drawConifer(ctx, x, y, s * 1.12, r, B.snow);
    else if (kind === "birch") drawBirch(ctx, x, y, s * 1.05, r, B.snow);
    else if (kind === "dead") drawDeadTree(ctx, x, y, s * 0.95, r);
    else drawBroadleaf(ctx, x, y, s, r, pick(LEAF[kind], r), kind === "poplar");
  }
  function treeProp(kind: TreeKind, x: number, y: number, s: number, seed: number): Prop {
    return { y, draw: (ctx) => drawTree(ctx, kind, x, y, s, rng(seed)) };
  }

  // --- 灌木丛（世征式圆团小簇）：每团有底影、受光顶、东南暗边与叶点 ---
  function shrubProp(x: number, y: number, n: number, seed: number): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      const mounds: { dx: number; dy: number; rad: number }[] = [];
      for (let k = 0; k < n; k++) mounds.push({ dx: (r() - 0.5) * n * 3, dy: (r() - 0.5) * n * 1.3, rad: 2.4 + r() * 2.6 });
      mounds.sort((a, b) => a.dy - b.dy);
      if (drawSprite(ctx, B.shrubAtlas, x, y, 5 + n * 1.6, r)) return;
      if (INK) {
        ctx.fillStyle = "rgba(75,90,50,0.55)";
        for (const m of mounds) circle(ctx, x + m.dx, y + m.dy - 1, m.rad * 0.45);
        return;
      }
      const P = B.shrub;
      softShadow(ctx, x + n * 1.2, y + 1.5, n * 2.4 + 3, n * 0.8 + 1.5, 0.24, 0.15);
      for (const m of mounds) {
        const mx = x + m.dx, my = y + m.dy, rr = m.rad;
        softShadow(ctx, mx + rr * 0.55, my + rr * 0.1, rr * 1.15, rr * 0.45, 0.28, 0.2);
        ctx.fillStyle = tone(P.dark); circle(ctx, mx + 0.6, my - rr * 0.72 + 0.6, rr);
        ctx.fillStyle = tone(P.body); circle(ctx, mx, my - rr * 0.8, rr * 0.9);
        ctx.fillStyle = tone(P.lit); circle(ctx, mx - rr * 0.3, my - rr * 1.12, rr * 0.48);
        ctx.fillStyle = tone(P.lit, 1.25);
        ctx.fillRect(mx - rr * 0.5 + r() * rr * 0.4, my - rr * 1.3 + r() * rr * 0.3, 0.9, 0.9);
        ctx.fillStyle = tone(P.dark, 0.8);
        ctx.fillRect(mx + rr * 0.2 + r() * rr * 0.3, my - rr * 0.5 + r() * rr * 0.2, 0.9, 0.9);
        if (B.snow > 0 && r() < B.snow) {
          ctx.fillStyle = DIM ? "rgba(196,204,210,0.85)" : "rgba(240,244,247,0.92)";
          ctx.beginPath(); ctx.ellipse(mx - rr * 0.12, my - rr * 1.32, rr * 0.72, rr * 0.34, -0.1, 0, Math.PI * 2); ctx.fill();
        }
      }
    } };
  }

  // --- 草丛：一簇弯曲草叶，根部压暗 ---
  function grassProp(x: number, y: number, seed: number): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      if (INK) { ctx.strokeStyle = "rgba(75,70,40,0.55)"; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(x - 2, y - 2.5); ctx.lineTo(x, y); ctx.lineTo(x + 2, y - 2.5); ctx.stroke(); return; }
      ctx.fillStyle = "rgba(20,18,10,0.28)"; ctx.beginPath(); ctx.ellipse(x + 1, y + 0.3, 3, 1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineCap = "round"; ctx.lineWidth = 0.85;
      const n = 6 + Math.floor(r() * 5);
      for (let k = 0; k < n; k++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 1.7, len = 2.2 + r() * 3.4;
        const sx = x + (r() - 0.5) * 3.5;
        ctx.strokeStyle = tone(B.grass[k % B.grass.length], a < -Math.PI / 2 ? 1.15 : 0.92);
        ctx.beginPath(); ctx.moveTo(sx, y); ctx.quadraticCurveTo(sx + Math.cos(a) * len * 0.3, y + Math.sin(a) * len * 0.7, sx + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
      }
    } };
  }

  // --- 芦苇香蒲（湿地、河岸） ---
  function reedProp(x: number, y: number, seed: number): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      const n = 7 + Math.floor(r() * 6);
      if (INK) { ctx.strokeStyle = "rgba(60,80,70,0.6)"; ctx.lineWidth = 0.7; for (let k = 0; k < 4; k++) { const bx = x + (k - 1.5) * 2.5; ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx, y - 5); ctx.stroke(); } return; }
      softShadow(ctx, x + 4, y + 1, 7, 1.8, 0.22, 0.1);
      ctx.lineCap = "round";
      for (let k = 0; k < n; k++) {
        const bx = x + (r() - 0.5) * 9, by = y + (r() - 0.5) * 2.5, hh = 4.5 + r() * 5, lean = (r() - 0.35) * 2.5;
        ctx.strokeStyle = k % 3 === 0 ? tone("#cdbb7a") : tone(k % 3 === 1 ? "#8c8a4a" : "#6d7038");
        ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + lean * 0.2, by - hh * 0.6, bx + lean, by - hh); ctx.stroke();
        if (r() < 0.35) { ctx.fillStyle = tone("#5a3a22"); ctx.beginPath(); ctx.ellipse(bx + lean * 0.95, by - hh + 2.2, 1.1, 2.4, lean * 0.05, 0, Math.PI * 2); ctx.fill(); }
        else if (r() < 0.4) { ctx.fillStyle = tone("#d8cc98"); ctx.beginPath(); ctx.ellipse(bx + lean, by - hh - 1, 1.4, 2.2, 0.3, 0, Math.PI * 2); ctx.fill(); }
      }
    } };
  }

  // --- 岩块（多面体：受光顶面、正面、背光侧面 + 裂纹 + 碎石；混凝土块同理） ---
  const ROCK = { dark: "#4f493e", mid: "#837a66", lit: "#b9ae95", edge: "#2f2b25" };
  const CONCRETE = { dark: "#4d5052", mid: "#7b7d7c", lit: "#aaaba6", edge: "#2a2c2d" };
  function drawRock(ctx: CanvasRenderingContext2D, x: number, y: number, rad: number, r: () => number, pal = ROCK, moss = 0) {
    const n = 7;
    const pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.5, rr = rad * (0.78 + r() * 0.3);
      pts.push([x + Math.cos(a) * rr, y - rad * 0.55 + Math.sin(a) * rr * (Math.sin(a) < 0 ? 0.8 : 0.5)]);
    }
    const poly = (p: [number, number][]) => { ctx.beginPath(); p.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); };
    if (INK) { ctx.strokeStyle = "rgba(75,58,40,0.7)"; ctx.lineWidth = 0.8; poly(pts); ctx.stroke(); return; }
    softShadow(ctx, x + rad * 0.55, y + rad * 0.05, rad * 1.3, rad * 0.5, 0.32, 0.2);
    poly(pts); ctx.fillStyle = tone(pal.mid); ctx.fill();
    ctx.save(); poly(pts); ctx.clip();
    // 背光侧面（东/东南）
    ctx.fillStyle = tone(pal.dark);
    ctx.beginPath(); ctx.moveTo(x + rad * 0.12, y - rad * 1.6); ctx.lineTo(x + rad * 1.6, y - rad * 1.2); ctx.lineTo(x + rad * 1.6, y + rad); ctx.lineTo(x - rad * 0.05, y + rad); ctx.lineTo(x + rad * 0.2, y - rad * 0.45); ctx.closePath(); ctx.fill();
    // 受光顶面（西北）
    ctx.fillStyle = tone(pal.lit);
    ctx.beginPath(); ctx.moveTo(x - rad * 1.5, y - rad * 1.7); ctx.lineTo(x + rad * 0.12, y - rad * 1.7); ctx.lineTo(x + rad * 0.2, y - rad * 0.55); ctx.lineTo(x - rad * 0.4, y - rad * 0.38); ctx.lineTo(x - rad * 1.5, y - rad * 0.5); ctx.closePath(); ctx.fill();
    // 底部压暗
    const bg = ctx.createLinearGradient(0, y - rad * 0.5, 0, y + 1);
    bg.addColorStop(0, "rgba(0,0,0,0)"); bg.addColorStop(1, "rgba(10,10,8,0.38)");
    ctx.fillStyle = bg; ctx.fillRect(x - rad * 2, y - rad * 0.5, rad * 4, rad * 1.6);
    // 裂纹
    ctx.strokeStyle = tone(pal.edge); ctx.globalAlpha = 0.55; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(x - rad * 0.3, y - rad * 0.9); ctx.lineTo(x - rad * 0.05 + r(), y - rad * 0.55); ctx.lineTo(x - rad * 0.2, y - rad * 0.2); ctx.stroke();
    ctx.globalAlpha = 1;
    if (moss > 0 && r() < moss) { ctx.fillStyle = tone("#6f7d3c"); ctx.globalAlpha = 0.7; circle(ctx, x - rad * 0.6, y - rad * 0.35, rad * 0.35); ctx.globalAlpha = 1; }
    if (B.snow > 0 && r() < B.snow + 0.2) { ctx.fillStyle = DIM ? "rgba(196,204,210,0.85)" : "rgba(242,245,248,0.95)"; ctx.beginPath(); ctx.ellipse(x - rad * 0.4, y - rad * 1.2, rad * 0.95, rad * 0.42, -0.15, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    // 东南轮廓压边
    ctx.strokeStyle = tone(pal.edge); ctx.globalAlpha = 0.6; ctx.lineWidth = 0.8;
    ctx.beginPath(); const k0 = 0, k1 = Math.ceil(n / 2);
    for (let i = k0; i <= k1; i++) { const [px, py] = pts[i % n]; if (i === k0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  function rockClusterProp(x: number, y: number, seed: number, concrete = false): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      const pal = concrete ? CONCRETE : ROCK;
      const big = 3.8 + r() * 3.2;
      if (drawSprite(ctx, concrete ? "rubble" : "rock", x, y, big * 4.2, r, true)) return;
      const parts = [{ x, y, rad: big }];
      const extra = 1 + Math.floor(r() * 3);
      for (let k = 0; k < extra; k++) parts.push({ x: x + (r() - 0.3) * big * 2.6, y: y + (r() - 0.4) * big * 0.9, rad: big * (0.35 + r() * 0.3) });
      parts.sort((a, b) => a.y - b.y);
      for (const p of parts) drawRock(ctx, p.x, p.y, p.rad, r, pal, B.mountainGreen * 0.6);
      if (!INK) {
        // 散落碎石
        for (let k = 0; k < 4; k++) {
          const px = x + (r() - 0.5) * big * 4, py = y + (r() - 0.2) * big * 1.2;
          ctx.fillStyle = tone(pal.lit); ctx.fillRect(px, py - 0.8, 1.3, 0.9);
          ctx.fillStyle = tone(pal.dark); ctx.fillRect(px + 0.6, py, 1.1, 0.7);
        }
        if (concrete) { ctx.strokeStyle = tone("#5c3a26"); ctx.lineWidth = 0.6; for (let k = 0; k < 3; k++) { const sx = x + (r() - 0.5) * big * 2; ctx.beginPath(); ctx.moveTo(sx, y - big * 0.9); ctx.lineTo(sx + (r() - 0.5) * 4, y - big * 1.7); ctx.stroke(); } }
      }
    } };
  }

  // --- 废车残骸（锈蚀车壳、缺轮、碎窗） ---
  function wreckProp(x: number, y: number, seed: number): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      const Lc = 12 + r() * 3;
      if (drawSprite(ctx, "wreck", x, y, Lc * 1.25, r, true)) return;
      ctx.save(); ctx.translate(x, y); ctx.rotate((r() - 0.5) * 0.5);
      if (INK) { ctx.strokeStyle = "rgba(75,58,40,0.7)"; ctx.lineWidth = 0.8; ctx.strokeRect(-Lc / 2, -5, Lc, 5); ctx.beginPath(); ctx.moveTo(-Lc / 2, -5); ctx.lineTo(Lc / 2, 0); ctx.stroke(); ctx.restore(); return; }
      softShadow(ctx, 2.5, 1, Lc * 0.62, 2.6, 0.34, 0.1);
      const rust = pick(["#6a3c22", "#5d4a38", "#4f4f48"], r);
      ctx.fillStyle = tone(rust, 0.7); roundRect(ctx, -Lc / 2, -4.5, Lc, 4.8, 1.4); ctx.fill();
      ctx.fillStyle = tone(rust); roundRect(ctx, -Lc / 2, -5.2, Lc, 2.6, 1.2); ctx.fill();
      ctx.fillStyle = tone(rust, 1.25); ctx.fillRect(-Lc / 2 + 1, -5.2, Lc - 2.5, 0.9);
      ctx.fillStyle = tone(rust, 0.85); roundRect(ctx, -Lc * 0.22, -8, Lc * 0.46, 3.4, 1.2); ctx.fill();
      ctx.fillStyle = tone("#1b1a18"); ctx.fillRect(-Lc * 0.18, -7.4, Lc * 0.17, 1.9); ctx.fillRect(Lc * 0.03, -7.4, Lc * 0.15, 1.9);
      ctx.fillStyle = tone("#a9653a"); for (let k = 0; k < 3; k++) ctx.fillRect(-Lc / 2 + r() * Lc, -4.4 + r() * 3, 1.2, 1);
      ctx.fillStyle = tone("#141414");
      ctx.beginPath(); ctx.ellipse(-Lc * 0.3, 0.2, 1.8, 1.1, 0, 0, Math.PI * 2); ctx.fill();
      if (r() < 0.6) { ctx.beginPath(); ctx.ellipse(Lc * 0.3, 0.2, 1.8, 1.1, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    } };
  }
  // --- 倾斜电线杆 ---
  function poleProp(x: number, y: number, seed: number): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      const h = 16 + r() * 6, lean = (r() - 0.5) * 6;
      if (!INK) { ctx.strokeStyle = "rgba(14,12,8,0.25)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + h * 0.7, y + h * 0.22); ctx.stroke(); }
      ctx.strokeStyle = INK ? "#4b3a28" : tone("#3a2e22"); ctx.lineWidth = 1.6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + lean, y - h); ctx.stroke();
      ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(x + lean * 0.95 - 4, y - h * 0.9); ctx.lineTo(x + lean * 0.95 + 4, y - h * 0.92); ctx.stroke();
      if (!INK) { ctx.strokeStyle = tone("#8a7a62"); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(x - 0.5, y); ctx.lineTo(x + lean - 0.5, y - h); ctx.stroke(); }
      // 垂下的断线
      ctx.strokeStyle = "rgba(20,20,20,0.6)"; ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.moveTo(x + lean * 0.95 + 4, y - h * 0.92); ctx.quadraticCurveTo(x + lean + 7, y - h * 0.5, x + lean + 5, y - h * 0.3); ctx.stroke();
    } };
  }
  // --- 废轮胎堆（第 1 关轮胎厂） ---
  function tireProp(x: number, y: number, seed: number): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      if (INK) { ctx.strokeStyle = "rgba(40,40,40,0.7)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, y - 1, 3, 1.5, 0, 0, Math.PI * 2); ctx.stroke(); return; }
      softShadow(ctx, x + 3, y + 1, 7, 2.2, 0.3, 0.1);
      const n = 2 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const ty = y - k * 2.2, tx = x + (r() - 0.5) * 1.5;
        ctx.fillStyle = tone("#1c1c1c"); ctx.beginPath(); ctx.ellipse(tx, ty, 4.2, 2.1, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = tone("#4a4a48"); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.ellipse(tx, ty - 0.3, 4, 1.9, 0, Math.PI, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = tone("#0c0c0c"); ctx.beginPath(); ctx.ellipse(tx, ty - 0.2, 1.8, 0.8, 0, 0, Math.PI * 2); ctx.fill();
      }
    } };
  }
  // --- 弹坑：东南内壁受光、西北内壁背光、外圈抛土 ---
  // --- 桥：顺着道路方向架桥面；浮桥是木板加浮筒，断桥中间塌了一截，其余是钢桁架桥 ---
  function bridgeProp(t: HexTile): Prop {
    const p = center(t);
    const label = t.label ?? "";
    const kind = /浮桥/.test(label) ? "pontoon" : /断桥/.test(label) ? "broken" : "steel";
    // 桥头优先接道路、据点和相邻桥格；不够两头时再接岸边陆地
    const roadEnds: { x: number; y: number }[] = [], landEnds: { x: number; y: number }[] = [];
    for (let d = 0; d < 6; d++) {
      const n = neighbor(t, d);
      if (!n || n.terrain === "river" || n.terrain === "mountain") continue;
      const q = center(n);
      const end = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      (n.terrain === "road" || n.terrain === "bridge" || isSite(n) ? roadEnds : landEnds).push(end);
    }
    // 只取最像一条直线的两端：桥不会拐弯
    let a = roadEnds[0] ?? landEnds[0], b: { x: number; y: number } | undefined;
    let best = -Infinity;
    const cands = roadEnds.length >= 2 ? roadEnds : [...roadEnds, ...landEnds];
    for (let i = 0; i < cands.length; i++) for (let j = i + 1; j < cands.length; j++) {
      if (roadEnds.length === 1 && cands[i] !== roadEnds[0] && cands[j] !== roadEnds[0]) continue;
      const v1x = cands[i].x - p.x, v1y = cands[i].y - p.y, v2x = cands[j].x - p.x, v2y = cands[j].y - p.y;
      const straight = -(v1x * v2x + v1y * v2y) / (Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y));
      if (straight > best) { best = straight; a = cands[i]; b = cands[j]; }
    }
    if (!a) a = { x: p.x - S * 0.8, y: p.y };
    if (!b) b = { x: 2 * p.x - a.x, y: 2 * p.y - a.y };
    const r = rng(t.q * 41 + t.r * 7);
    return { y: p.y + S * 0.35, draw: (ctx) => {
      const span = (from: { x: number; y: number }, to: { x: number; y: number }) => { ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); };
      const lerp = (k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
      const parts: [number, number][] = kind === "broken" ? [[0, 0.4], [0.6, 1]] : [[0, 1]];
      ctx.save(); ctx.lineCap = "butt";
      // 水面投影与桥墩
      ctx.strokeStyle = "rgba(8,12,14,0.38)"; ctx.lineWidth = 9;
      for (const [k0, k1] of parts) { const f = lerp(k0), g = lerp(k1); ctx.save(); ctx.translate(2.5, 3.5); span(f, g); ctx.stroke(); ctx.restore(); }
      if (kind !== "pontoon") {
        ctx.fillStyle = tone("#3d3b36");
        for (let k = 0.2; k < 0.95; k += 0.3) { if (kind === "broken" && k > 0.4 && k < 0.6) continue; const m = lerp(k); ctx.fillRect(m.x - 2, m.y, 4, 4.5); }
      } else {
        ctx.fillStyle = tone("#2f3a3c");
        const nx = -(b.y - a.y), ny = b.x - a.x, l = Math.hypot(nx, ny) || 1;
        for (let k = 0.08; k < 1; k += 0.14) for (const side of [-1, 1]) { const m = lerp(k); ctx.beginPath(); ctx.ellipse(m.x + (nx / l) * 4.2 * side, m.y + (ny / l) * 4.2 * side + 1, 2.2, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }
      }
      const deck = kind === "pontoon" ? "#6e5438" : kind === "broken" ? "#8b8679" : "#5f6466";
      const rail = kind === "pontoon" ? "#a58a62" : kind === "broken" ? "#b4ae9f" : "#9aa2a4";
      for (const [k0, k1] of parts) {
        const f = lerp(k0), g = lerp(k1);
        ctx.strokeStyle = tone(rail); ctx.lineWidth = 7.5; span(f, g); ctx.stroke();
        ctx.strokeStyle = tone(deck); ctx.lineWidth = 5.6; span(f, g); ctx.stroke();
        // 横向板缝 / 桁架节点
        ctx.setLineDash(kind === "steel" ? [0.9, 3.2] : [0.7, 1.8]);
        ctx.strokeStyle = kind === "steel" ? "rgba(20,24,26,0.55)" : "rgba(30,22,14,0.5)"; ctx.lineWidth = 7.5; span(f, g); ctx.stroke();
        ctx.setLineDash([]);
      }
      if (kind === "broken") {
        // 断口钢筋
        ctx.strokeStyle = tone("#5a3c2a"); ctx.lineWidth = 0.7;
        for (const k of [0.4, 0.6]) { const m = lerp(k); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(m.x, m.y - 2 + i * 2); ctx.lineTo(m.x + (r() - 0.5) * 4, m.y - 2 + i * 2 + (r() - 0.3) * 3); ctx.stroke(); } }
      }
      ctx.restore();
    } };
  }
  function craterProp(x: number, y: number, seed: number): Prop {
    return { y: y - 6, draw: (ctx) => {
      const r = rng(seed);
      const rad = 5 + r() * 3;
      if (INK) { ctx.strokeStyle = "rgba(75,58,40,0.55)"; ctx.setLineDash([1.5, 1.5]); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, y, rad, rad * 0.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); return; }
      ctx.fillStyle = DIM ? "rgba(150,140,120,0.12)" : "rgba(196,184,156,0.28)";
      ctx.beginPath(); ctx.ellipse(x, y, rad * 1.6, rad * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(18,16,12,0.5)"; ctx.beginPath(); ctx.ellipse(x, y, rad, rad * 0.52, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = DIM ? "rgba(200,190,170,0.18)" : "rgba(214,202,176,0.45)";
      ctx.beginPath(); ctx.ellipse(x + rad * 0.15, y + rad * 0.12, rad * 0.8, rad * 0.36, 0, 0, Math.PI); ctx.fill();
      for (let k = 0; k < 6; k++) { const a = r() * Math.PI * 2, d = rad * (1.2 + r() * 0.6); ctx.fillStyle = "rgba(40,34,26,0.45)"; ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, 1.2, 1); }
    } };
  }

  // --- 山峰：山脊分出受光/背光多个坡面，坡面冲沟纹理，山脚渐隐入地表，可有残雪与坡林 ---
  function mountainPeak(x: number, y: number, w: number, h: number, seed: number, snowy: boolean, slopeTrees: boolean): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      const mAtlas = snowy && ATLAS.has("mountain_snow") ? "mountain_snow" : "mountain";
      if (!INK && ATLAS.has(mAtlas)) {
        const ao = ctx.createRadialGradient(x + w * 0.12, y - h * 0.05, 2, x + w * 0.12, y - h * 0.05, w * 0.7);
        ao.addColorStop(0, `rgba(14,12,9,${DIM ? 0.55 : 0.36})`); ao.addColorStop(1, "rgba(14,12,9,0)");
        ctx.fillStyle = ao; ctx.beginPath(); ctx.ellipse(x + w * 0.12, y - h * 0.05, w * 0.7, h * 0.32, 0, 0, Math.PI * 2); ctx.fill();
        drawSprite(ctx, mAtlas, x, y, w * 1.05, r, true, false);
        return;
      }
      if (INK) {
        ctx.save(); ctx.strokeStyle = "#4b3a28"; ctx.lineWidth = 1.3; ctx.globalAlpha = 0.85;
        const top = { x: x + (r() - 0.5) * w * 0.2, y: y - h };
        ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.quadraticCurveTo(x - w / 4, y - h * 0.6, top.x, top.y); ctx.quadraticCurveTo(x + w / 4, y - h * 0.55, x + w / 2, y); ctx.stroke();
        ctx.lineWidth = 0.9; ctx.globalAlpha = 0.6;
        for (let k = 0; k < 9; k++) {
          const t = k / 9, sx = top.x + (x + w / 2 - top.x) * t, sy = top.y + (y - top.y) * t;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 4 - r() * 3, sy + 6 + r() * 4); ctx.stroke();
        }
        ctx.restore(); return;
      }
      const pad = 8;
      const cw = Math.ceil(w + pad * 2), chh = Math.ceil(h + pad * 2);
      const off = mk(cw, chh); const g = off.ctx;
      const ox = cw / 2, oy = chh - pad;
      type P = { x: number; y: number };
      const Sm: P = { x: ox + (r() - 0.5) * w * 0.16, y: oy - h };
      const Lb: P = { x: ox - w / 2, y: oy }, Rb: P = { x: ox + w / 2, y: oy };
      const SL: P = { x: Sm.x - w * (0.2 + r() * 0.08), y: Sm.y + h * (0.36 + r() * 0.1) };
      const SR: P = { x: Sm.x + w * (0.19 + r() * 0.08), y: Sm.y + h * (0.4 + r() * 0.1) };
      const M: P = { x: Sm.x + w * 0.05 + (r() - 0.5) * 3, y: Sm.y + h * 0.5 };
      const F: P = { x: Sm.x + w * 0.1, y: oy + 1 };
      const FL: P = { x: ox - w * 0.3, y: oy + 1 }, FR: P = { x: ox + w * 0.3, y: oy + 1 };
      const jag = (a: P, b: P, n: number, amp: number): P[] => {
        const out: P[] = [];
        for (let i = 1; i < n; i++) {
          const t = i / n, nx = -(b.y - a.y), ny = b.x - a.x, l = Math.hypot(nx, ny) || 1;
          const o = (r() - 0.5) * amp;
          out.push({ x: a.x + (b.x - a.x) * t + (nx / l) * o, y: a.y + (b.y - a.y) * t + (ny / l) * o });
        }
        return out;
      };
      const eL1 = jag(Lb, SL, 3, 3), eL2 = jag(SL, Sm, 3, 2.4), eR1 = jag(Sm, SR, 3, 2.4), eR2 = jag(SR, Rb, 3, 3);
      const ridge = [Sm, ...jag(Sm, M, 2, 2), M, ...jag(M, F, 2, 2.5), F];
      const mixP = (a: string, b: string) => mixHex(a, b, B.mountainGreen);
      const C = {
        lit: tone(mixP("#c4b699", "#a2a96d")), mid: tone(mixP("#978a71", "#717b49")),
        dark: tone(mixP("#5c5446", "#3f4b2d")), deep: tone(mixP("#3b362e", "#28311f")),
      };
      const fillPoly = (pts: P[], c0: string, c1: string) => {
        g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
        const gr = g.createLinearGradient(0, oy - h, 0, oy); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fill();
      };
      // 四个坡面：西坡最亮，西南次之，东南暗，东坡最暗
      fillPoly([Lb, ...eL1, SL, ...jag(SL, FL, 2, 2), FL], C.lit, C.mid);
      fillPoly([SL, ...eL2, Sm, ...ridge.slice(1), FL, ...jag(FL, SL, 2, 2)], C.mid, C.dark);
      fillPoly([Sm, ...eR1, SR, ...jag(SR, FR, 2, 2), FR, ...ridge.slice().reverse().slice(0, -1)], C.dark, C.deep);
      fillPoly([SR, ...eR2, Rb, FR], C.deep, C.deep);
      // 坡面冲沟：亮坡画暗纹，暗坡画亮纹
      const gully = (a: P, b: P, count: number, color: string, alpha: number, dir: number) => {
        g.strokeStyle = color; g.globalAlpha = alpha; g.lineWidth = 0.8;
        for (let k = 0; k < count; k++) {
          const t = 0.12 + r() * 0.75;
          const sx = a.x + (b.x - a.x) * t, sy = a.y + (b.y - a.y) * t;
          const len = (oy - sy) * (0.35 + r() * 0.45);
          g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + dir * 1.5, sy + len * 0.5, sx + dir * (2 + r() * 3), sy + len); g.stroke();
        }
        g.globalAlpha = 1;
      };
      gully(Sm, SL, 6, C.deep, 0.45, -1);
      gully(SL, Lb, 4, C.dark, 0.4, -1);
      gully(Sm, SR, 5, C.lit, 0.22, 1);
      gully(M, F, 3, C.lit, 0.18, 1);
      // 主脊受光线
      g.strokeStyle = C.lit; g.globalAlpha = 0.7; g.lineWidth = 1;
      g.beginPath(); ridge.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
      g.globalAlpha = 0.5; g.beginPath(); g.moveTo(SL.x, SL.y); g.lineTo(FL.x, FL.y); g.stroke();
      g.globalAlpha = 1;
      // 坡上植被斑点
      if (B.mountainGreen > 0.25) {
        for (let k = 0; k < 26; k++) {
          const t = r(), u = 0.45 + r() * 0.5;
          const px = Lb.x + (Rb.x - Lb.x) * t, py = oy - h * (1 - u) * (1 - Math.abs(t - 0.5) * 1.6);
          g.fillStyle = px < F.x ? tone("#5d6b36") : tone("#2e3a1e"); g.globalAlpha = 0.6;
          g.beginPath(); g.arc(px, py, 1 + r() * 1.2, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
      }
      // 残雪：沿两道山脊下垂的锯齿雪线
      if (snowy) {
        const depth = B.snow > 0.5 ? 0.55 : 0.28;
        const sl = { x: Sm.x + (SL.x - Sm.x) * depth * 1.4, y: Sm.y + (SL.y - Sm.y) * depth * 1.4 };
        const sr = { x: Sm.x + (SR.x - Sm.x) * depth * 1.3, y: Sm.y + (SR.y - Sm.y) * depth * 1.3 };
        const sm = { x: Sm.x + (M.x - Sm.x) * depth * 1.6, y: Sm.y + (M.y - Sm.y) * depth * 1.6 };
        g.fillStyle = DIM ? "#b4bcc2" : "#eef2f4";
        g.beginPath(); g.moveTo(Sm.x, Sm.y); g.lineTo(sl.x, sl.y);
        for (const p of jag(sl, sm, 4, 5)) g.lineTo(p.x, p.y);
        g.lineTo(sm.x, sm.y); g.closePath(); g.fill();
        g.fillStyle = DIM ? "#6f7c8a" : "#a9b6c4";
        g.beginPath(); g.moveTo(Sm.x, Sm.y); g.lineTo(sm.x, sm.y);
        for (const p of jag(sm, sr, 4, 5)) g.lineTo(p.x, p.y);
        g.lineTo(sr.x, sr.y); g.closePath(); g.fill();
      }
      // 坡脚的小针叶林
      if (slopeTrees) {
        const nT = 3 + Math.floor(r() * 4);
        const pts: P[] = [];
        for (let k = 0; k < nT; k++) { const t = 0.12 + r() * 0.76; pts.push({ x: Lb.x + (Rb.x - Lb.x) * t, y: oy - 2 - r() * h * 0.22 }); }
        pts.sort((a, b) => a.y - b.y);
        for (const p of pts) drawConifer(g, p.x, p.y, 8 + r() * 4, r, B.snow);
      }
      // 山脚渐隐入地表
      g.globalCompositeOperation = "destination-in";
      const fade = g.createLinearGradient(0, oy - h * 0.3, 0, oy + 2);
      fade.addColorStop(0, "rgba(0,0,0,1)"); fade.addColorStop(1, "rgba(0,0,0,0.2)");
      g.fillStyle = fade; g.fillRect(0, 0, cw, chh);
      g.globalCompositeOperation = "source-over";
      // 地面环境遮蔽（偏东南）
      const ao = ctx.createRadialGradient(x + w * 0.12, y - h * 0.05, 2, x + w * 0.12, y - h * 0.05, w * 0.7);
      ao.addColorStop(0, `rgba(14,12,9,${DIM ? 0.55 : 0.38})`); ao.addColorStop(1, "rgba(14,12,9,0)");
      ctx.fillStyle = ao; ctx.beginPath(); ctx.ellipse(x + w * 0.12, y - h * 0.05, w * 0.7, h * 0.32, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(off.c, x - ox, y - oy);
      if (DIM) { ctx.strokeStyle = "rgba(242,184,48,0.28)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - ox + Lb.x, y - oy + Lb.y); ctx.lineTo(x - ox + Sm.x, y - oy + Sm.y); ctx.stroke(); }
    } };
  }

  function blockProp(x: number, y: number, w: number, h: number, ruined: boolean, seed: number): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      if (T.props === "ink") {
        ctx.save(); ctx.strokeStyle = "#3a2c22"; ctx.lineWidth = 1;
        ctx.fillStyle = ruined ? "rgba(120,100,80,0.25)" : "rgba(140,60,40,0.55)";
        ctx.fillRect(x - w / 2, y - w * 0.6, w, w * 0.6); ctx.strokeRect(x - w / 2, y - w * 0.6, w, w * 0.6);
        if (ruined) { ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y - w * 0.6); ctx.stroke(); }
        ctx.restore(); return;
      }
      const d = w * 0.5;
      const top = T.props === "diorama" ? "#6b685f" : "#a39a86";
      const left = T.props === "diorama" ? "#4a4842" : "#7c725f";
      const right = T.props === "diorama" ? "#2b2b29" : "#544c40";
      shadowEllipse(ctx, x, y, w * 0.8, w * 0.25, 0.35);
      const hh = ruined ? h * (0.4 + r() * 0.5) : h;
      // 右侧面
      ctx.fillStyle = right;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y - d / 2); ctx.lineTo(x + w / 2, y - d / 2 - hh); ctx.lineTo(x, y - hh); ctx.closePath(); ctx.fill();
      // 左侧面
      ctx.fillStyle = left;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - w / 2, y - d / 2); ctx.lineTo(x - w / 2, y - d / 2 - hh); ctx.lineTo(x, y - hh); ctx.closePath(); ctx.fill();
      // 窗格
      ctx.fillStyle = ruined ? "rgba(20,20,20,0.55)" : "rgba(240,200,120,0.35)";
      for (let fy = y - hh + 4; fy < y - 4; fy += 6) for (let fx = 0.2; fx < 0.9; fx += 0.35) {
        if (r() < (ruined ? 0.5 : 0.6)) ctx.fillRect(x - w / 2 + w / 2 * fx, fy - d / 2 * (1 - fx) + 2, 2.2, 2.6);
      }
      // 顶面
      ctx.fillStyle = top;
      ctx.beginPath(); ctx.moveTo(x, y - hh); ctx.lineTo(x + w / 2, y - d / 2 - hh); ctx.lineTo(x, y - d - hh); ctx.lineTo(x - w / 2, y - d / 2 - hh); ctx.closePath(); ctx.fill();
      if (ruined) {
        ctx.fillStyle = right;
        ctx.beginPath(); ctx.moveTo(x - w * 0.1, y - hh - d * 0.3); ctx.lineTo(x + w * 0.25, y - hh - d * 0.7); ctx.lineTo(x + w * 0.2, y - hh - d * 0.2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(60,55,48,0.8)";
        for (let k = 0; k < 4; k++) ctx.fillRect(x + (r() - 0.5) * w * 1.4, y + (r() - 0.2) * 6, 2 + r() * 3, 2);
      }
    } };
  }

  // ---------- 农田（据点周边，按季节着色，压在领土色之下） ----------
  function paintFields(ctx: CanvasRenderingContext2D) {
    paintWheat(ctx);
    if (!B.fields) return;
    const season = B.tint && B.tint[1] > 108 ? ["#7d8f45", "#9aa357", "#6c7b3a", "#a8a064"] : ["#9a8a55", "#b09f66", "#857848"];
    for (const t of tiles) {
      if (t.terrain !== "plains" || t.look) continue;
      let nearTown = false;
      for (let d = 0; d < 6; d++) { const n = neighbor(t, d); if (n && (n.terrain === "city" || n.terrain === "shelter")) nearTown = true; }
      if (!nearTown) continue;
      const p = center(t), r = rng(t.q * 733 + t.r * 37);
      const nPatch = 2 + Math.floor(r() * 2);
      const ang = (r() - 0.5) * 0.9;
      for (let k = 0; k < nPatch; k++) {
        const fw = 16 + r() * 12, fh = 10 + r() * 7;
        const fx = p.x + (r() - 0.5) * S * 0.7, fy = p.y + (r() - 0.5) * S * 0.5;
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(ang + (r() - 0.5) * 0.25);
        ctx.globalAlpha = style === "b" ? 0.35 : DIM ? 0.4 : 0.62;
        ctx.fillStyle = style === "b" ? "#b9b58a" : tone(pick(season, r));
        ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
        ctx.strokeStyle = "rgba(30,26,16,0.35)"; ctx.lineWidth = 0.6;
        for (let s = -fw / 2 + 2; s < fw / 2; s += 2.4) { ctx.beginPath(); ctx.moveTo(s, -fh / 2); ctx.lineTo(s, fh / 2); ctx.stroke(); }
        ctx.strokeStyle = "rgba(30,26,16,0.5)"; ctx.lineWidth = 0.8; ctx.strokeRect(-fw / 2, -fh / 2, fw, fh);
        ctx.restore();
      }
    }
  }

  // ---------- 摆放：林地按边缘渐稀、向相邻平原散出孤树；山格之间补鞍部小峰连成山脉；河岸长芦苇 ----------
  const insideHex = (dx: number, dy: number, s: number) => Math.abs(dx) <= s * 0.866 && Math.abs(dy) <= s - Math.abs(dx) / Math.sqrt(3);
  /** 点到“本格与非同类邻格”分界线的最近距离 */
  function edgeDistance(t: HexTile, px: number, py: number, same: (n: HexTile) => boolean): number {
    const c = center(t);
    let best = Infinity;
    for (let d = 0; d < 6; d++) {
      const n = neighbor(t, d);
      if (!n || same(n)) continue;
      const cn = center(n);
      const dist = (Math.hypot(px - cn.x, py - cn.y) ** 2 - Math.hypot(px - c.x, py - c.y) ** 2) / (2 * Math.hypot(cn.x - c.x, cn.y - c.y));
      best = Math.min(best, dist);
    }
    return best;
  }
  // ---------- 地块画面（TileLook）：围墙、河堤沿相邻格连成一道；麦田、营帐 ----------
  const LINE_LOOKS = new Set(["wall", "gate", "tower", "levee", "sluice", "battery"]);
  const isLineLook = (t?: HexTile) => !!t?.look && LINE_LOOKS.has(t.look);
  const isLeveeLook = (t: HexTile) => t.look === "levee" || t.look === "sluice" || t.look === "battery";
  /** 两格的墙/堤能不能连上：墙门两边都能接，围墙和河堤不互连 */
  function lineJoins(a: HexTile, b?: HexTile): boolean {
    if (!b || !isLineLook(a) || !isLineLook(b)) return false;
    if (a.look === "gate" || b.look === "gate") return true;
    return isLeveeLook(a) === isLeveeLook(b);
  }
  /** 墙/堤的连线：相邻就连；三格两两相邻时去掉两端连接最多的那条，拐角是直角而不是切出一条斜边 */
  function lineLinks(): Map<string, string[]> {
    const key = (t: HexTile) => coordKey(t.q, t.r);
    const adj = new Map<string, Set<string>>();
    for (const t of tiles) {
      if (!isLineLook(t)) continue;
      const s = new Set<string>();
      for (let d = 0; d < 6; d++) { const n = neighbor(t, d); if (lineJoins(t, n)) s.add(key(n!)); }
      adj.set(key(t), s);
    }
    const ek = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    const drop = new Set<string>();
    for (const [a, sa] of adj) for (const b of sa) for (const c of sa) {
      if (b >= c || !adj.get(b)?.has(c)) continue;
      const tri: [string, string][] = [[a, b], [a, c], [b, c]];
      const score = ([x, y]: [string, string]) => adj.get(x)!.size + adj.get(y)!.size;
      tri.sort((p, q) => score(q) - score(p) || ek(p[0], p[1]).localeCompare(ek(q[0], q[1])));
      drop.add(ek(tri[0][0], tri[0][1]));
    }
    const out = new Map<string, string[]>();
    for (const [a, sa] of adj) out.set(a, [...sa].filter((b) => !drop.has(ek(a, b))));
    return out;
  }
  interface WallStyle { h: number; t: number; front: string; frontDark: string; top: string; seam: number; plates: boolean }
  const WALL_STYLE: WallStyle = { h: 13, t: 3.6, front: "#938d80", frontDark: "#5d594f", top: "#c2bba9", seam: 7, plates: false };
  const LEVEE_STYLE: WallStyle = { h: 15, t: 6, front: "#5f656d", frontDark: "#33373d", top: "#8d939b", seam: 11, plates: true };
  /** 凸包（单调链），给墙体轮廓用 */
  function hull(pts: { x: number; y: number }[]) {
    const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
    const cross = (o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const lo: typeof p = [], up: typeof p = [];
    for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of [...p].reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return [...lo.slice(0, -1), ...up.slice(0, -1)];
  }
  function polyPath(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]) {
    ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
  }
  /** 一段墙：从 (ax,ay) 到 (bx,by)，向上立起 st.h，厚 st.t；先画地上的影子，再画墙身和墙顶 */
  function drawWallRun(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, st: WallStyle, doors = false) {
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len, ny = dx / len;
    if (ny < 0 || (Math.abs(ny) < 1e-3 && nx < 0)) { nx = -nx; ny = -ny; }
    const ox = nx * st.t, oy = ny * st.t * 0.6, h = st.h;
    const P = (x: number, y: number) => ({ x, y });
    const fa = P(ax + ox, ay + oy), fb = P(bx + ox, by + oy), ba = P(ax - ox, ay - oy), bb = P(bx - ox, by - oy);
    const up = (q: { x: number; y: number }) => P(q.x, q.y - h);
    ctx.save();
    if (!INK) {
      ctx.fillStyle = "rgba(14,16,12,0.3)";
      polyPath(ctx, [fa, fb, P(fb.x + h * 0.55, fb.y + h * 0.3), P(fa.x + h * 0.55, fa.y + h * 0.3)]); ctx.fill();
    }
    // 墙身：底边和顶边一起取外轮廓（走向接近竖直的墙也看得见近端那一面）
    const body = hull([fa, fb, ba, bb, up(fa), up(fb), up(ba), up(bb)]);
    const g = ctx.createLinearGradient(0, Math.min(ay, by) - h, 0, Math.max(ay, by) + oy);
    g.addColorStop(0, doors ? "#4d5157" : st.front); g.addColorStop(1, doors ? "#26292d" : st.frontDark);
    ctx.fillStyle = INK ? "rgba(120,110,95,0.6)" : g;
    polyPath(ctx, body); ctx.fill();
    if (!INK) {
      // 竖向板缝（铁门是竖栏）
      ctx.strokeStyle = doors ? "rgba(150,156,164,0.45)" : "rgba(22,22,20,0.32)"; ctx.lineWidth = doors ? 0.9 : 0.7;
      const n = Math.max(1, Math.round(len / (doors ? 3 : st.seam)));
      for (let k = 1; k < n; k++) {
        const f = k / n, x = fa.x + (fb.x - fa.x) * f, y = fa.y + (fb.y - fa.y) * f;
        ctx.beginPath(); ctx.moveTo(x, y - 0.5); ctx.lineTo(x, y - h + 0.8); ctx.stroke();
      }
      if (st.plates && !doors) {
        // 金属堤：一道横向接缝和铆钉
        ctx.strokeStyle = "rgba(18,20,24,0.45)"; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(fa.x, fa.y - h * 0.5); ctx.lineTo(fb.x, fb.y - h * 0.5); ctx.stroke();
        ctx.fillStyle = "rgba(190,198,208,0.55)";
        const m = Math.max(2, Math.round(len / 4));
        for (let k = 0; k <= m; k++) { const f = k / m; ctx.fillRect(fa.x + (fb.x - fa.x) * f - 0.5, fa.y + (fb.y - fa.y) * f - h * 0.5 - 2, 1, 1); }
      }
    }
    // 墙顶
    const snowy = B.snow >= 0.5 && !doors;
    ctx.fillStyle = INK ? "rgba(90,80,70,0.7)" : snowy ? "#e4e7ea" : doors ? "#6a6f76" : st.top;
    polyPath(ctx, [up(fa), up(fb), up(bb), up(ba)]); ctx.fill();
    if (!INK) {
      ctx.strokeStyle = "rgba(24,22,18,0.6)"; ctx.lineWidth = 0.8;
      polyPath(ctx, body); ctx.stroke();
      ctx.strokeStyle = "rgba(255,250,236,0.35)"; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(up(ba).x, up(ba).y); ctx.lineTo(up(bb).x, up(bb).y); ctx.stroke();
    }
    ctx.restore();
  }
  /** 方柱：墙的接头、门柱、塔楼、闸门的立柱 */
  function drawPost(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, st: WallStyle, roof = false) {
    const d = w * 0.5;
    ctx.save();
    if (!INK) { ctx.fillStyle = "rgba(14,16,12,0.3)"; ctx.beginPath(); ctx.ellipse(x + h * 0.3, y + h * 0.16, w * 0.7 + h * 0.15, w * 0.3, 0.32, 0, Math.PI * 2); ctx.fill(); }
    const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, st.front); g.addColorStop(1, st.frontDark);
    ctx.fillStyle = INK ? "rgba(120,110,95,0.7)" : g;
    ctx.fillRect(x - w / 2, y - h, w, h + d * 0.3);
    ctx.fillStyle = INK ? "rgba(90,80,70,0.8)" : B.snow >= 0.5 ? "#e4e7ea" : st.top;
    ctx.fillRect(x - w / 2, y - h - d * 0.5, w, d);
    if (roof) {
      ctx.fillStyle = INK ? "rgba(60,50,40,0.8)" : "#3d3a35";
      ctx.fillRect(x - w / 2 - 2, y - h - d * 0.5 - 2.5, w + 4, 3);
    }
    if (!INK) { ctx.strokeStyle = "rgba(24,22,18,0.6)"; ctx.lineWidth = 0.8; ctx.strokeRect(x - w / 2, y - h - d * 0.5, w, h + d * 0.8); }
    ctx.restore();
  }
  /** 墙/堤格的地物：每条连线画一次墙段，格心按画面画接头、塔楼、门、闸门或炮位 */
  function lineProps(): Prop[] {
    const links = lineLinks();
    const out: Prop[] = [];
    const GAP = S * 0.24;
    // 接头位置：一道竖着走的墙在六角格里左右交错，接头取本格和两侧邻格的中间，墙就拉直了；拐角（两条连线不相背）留在格心
    const joints = new Map<string, { x: number; y: number }>();
    for (const [k, bs] of links) {
      const p = center(tileMap.get(k)!);
      if (bs.length !== 2) { joints.set(k, p); continue; }
      const [a, b] = bs.map((kb) => center(tileMap.get(kb)!));
      const ua = { x: a.x - p.x, y: a.y - p.y }, ub = { x: b.x - p.x, y: b.y - p.y };
      const cos = (ua.x * ub.x + ua.y * ub.y) / (Math.hypot(ua.x, ua.y) * Math.hypot(ub.x, ub.y));
      joints.set(k, cos < -0.4 ? { x: (p.x + (a.x + b.x) / 2) / 2, y: (p.y + (a.y + b.y) / 2) / 2 } : p);
    }
    const jointOf = (t: HexTile) => joints.get(coordKey(t.q, t.r))!;
    const end = (t: HexTile, toward: { x: number; y: number }) => {
      const p = jointOf(t);
      if (t.look !== "gate" && t.look !== "sluice") return p;
      const ux = toward.x - p.x, uy = toward.y - p.y, l = Math.hypot(ux, uy) || 1;
      return { x: p.x + (ux / l) * GAP, y: p.y + (uy / l) * GAP };
    };
    for (const [ka, bs] of links) {
      const a = tileMap.get(ka)!;
      for (const kb of bs) {
        if (kb < ka) continue;
        const b = tileMap.get(kb)!;
        const st = isLeveeLook(a) || isLeveeLook(b) ? LEVEE_STYLE : WALL_STYLE;
        const pa = end(a, jointOf(b)), pb = end(b, jointOf(a));
        const [s, e] = pa.y <= pb.y ? [pa, pb] : [pb, pa];
        out.push({ y: e.y, draw: (ctx) => drawWallRun(ctx, s.x, s.y, e.x, e.y, st) });
      }
    }
    for (const [ka, bs] of links) {
      const t = tileMap.get(ka)!, p = jointOf(t);
      const st = isLeveeLook(t) || bs.some((k) => isLeveeLook(tileMap.get(k)!)) ? LEVEE_STYLE : WALL_STYLE;
      const ends = bs.map((k) => end(t, jointOf(tileMap.get(k)!)));
      if (t.look === "tower") {
        out.push({ y: p.y + 0.5, draw: (ctx) => {
          drawPost(ctx, p.x, p.y, 15, st.h + 20, st, true);
          if (!INK) { ctx.fillStyle = "#1d1f22"; ctx.fillRect(p.x - 4.5, p.y - st.h - 15, 9, 3); }
        } });
      } else if (t.look === "gate" || t.look === "sluice") {
        // 两根门柱，中间一道铁门（闸门柱子更高、顶上有一道横梁）
        const [e1, e2] = ends.length >= 2 ? [ends[0], ends[1]] : [{ x: p.x - GAP, y: p.y }, { x: p.x + GAP, y: p.y }];
        const tall = t.look === "sluice" ? st.h + 14 : st.h + 6;
        const [s, e] = e1.y <= e2.y ? [e1, e2] : [e2, e1];
        out.push({ y: e.y + 0.6, draw: (ctx) => {
          drawWallRun(ctx, s.x, s.y, e.x, e.y, { ...st, h: st.h - 1, t: Math.max(1.6, st.t * 0.45) }, true);
          drawPost(ctx, s.x, s.y, 6, tall, st);
          drawPost(ctx, e.x, e.y, 6, tall, st);
          if (t.look === "sluice" && !INK) {
            ctx.strokeStyle = "#2a2d31"; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(s.x, s.y - tall - 2); ctx.lineTo(e.x, e.y - tall - 2); ctx.stroke();
            ctx.strokeStyle = "#7d838b"; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(s.x, s.y - tall - 3); ctx.lineTo(e.x, e.y - tall - 3); ctx.stroke();
          }
        } });
      } else {
        out.push({ y: p.y + 0.5, draw: (ctx) => {
          drawPost(ctx, p.x, p.y, st.t * 2 + 2, st.h + 1.5, st);
          if (t.look === "battery" && !INK) {
            // 堤顶炮位：沙袋围着一门炮，炮口朝堤外（西）
            const y0 = p.y - st.h - 2;
            ctx.fillStyle = "#8a7d5c"; ctx.beginPath(); ctx.ellipse(p.x, y0, 8, 3.6, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "rgba(40,34,22,0.7)"; ctx.lineWidth = 0.8; ctx.stroke();
            ctx.fillStyle = "#3b4046"; ctx.fillRect(p.x - 3.5, y0 - 5, 7, 4.5);
            ctx.strokeStyle = "#2a2e33"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
            ctx.beginPath(); ctx.moveTo(p.x - 2, y0 - 3.2); ctx.lineTo(p.x - 15, y0 - 5.5); ctx.stroke();
          }
        } });
      }
    }
    return out;
  }
  /** 麦田：整格铺金黄的麦子，压在领土色之下 */
  function paintWheat(ctx: CanvasRenderingContext2D) {
    const wheat = tiles.filter((t) => t.look === "wheat");
    if (!wheat.length) return;
    const m = mk(); m.ctx.fillStyle = "#fff";
    for (const t of wheat) { const p = center(t); hexPath(m.ctx, p.x, p.y, S * 1.02); m.ctx.fill(); }
    const soft = mk(); soft.ctx.filter = "blur(4px)"; soft.ctx.drawImage(m.c, 0, 0);
    const f = mk();
    f.ctx.fillStyle = tone("#c8a650"); f.ctx.fillRect(0, 0, W, H);
    const golds = ["#d4b45c", "#bf9b46", "#cdac55", "#b89443"];
    for (const t of wheat) {
      const p = center(t), r = rng(t.q * 811 + t.r * 53);
      const ang = -0.38 + (r() - 0.5) * 0.2;
      for (let k = 0; k < 2; k++) {
        const fw = S * (1.0 + r() * 0.5), fh = S * (0.6 + r() * 0.3);
        f.ctx.save(); f.ctx.translate(p.x + (r() - 0.5) * S * 0.8, p.y + (r() - 0.5) * S * 0.6); f.ctx.rotate(ang);
        f.ctx.globalAlpha = 0.7; f.ctx.fillStyle = tone(pick(golds, r)); f.ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
        f.ctx.restore();
      }
    }
    // 垄沟：整片麦田同一个走向的细线
    f.ctx.save(); f.ctx.rotate(-0.38); f.ctx.strokeStyle = "rgba(92,68,26,0.2)"; f.ctx.lineWidth = 0.8;
    for (let s = -H; s < W + H; s += 3.2) { f.ctx.beginPath(); f.ctx.moveTo(s, -H); f.ctx.lineTo(s, W + H); f.ctx.stroke(); }
    f.ctx.restore();
    f.ctx.globalCompositeOperation = "destination-in"; f.ctx.drawImage(soft.c, 0, 0);
    ctx.save(); ctx.globalAlpha = style === "b" ? 0.4 : 0.9; ctx.drawImage(f.c, 0, 0); ctx.restore();
  }
  /** 一撮麦穗 */
  function wheatTuftProp(x: number, y: number, seed: number): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      ctx.save(); ctx.lineCap = "round";
      for (let k = 0; k < 6; k++) {
        const sx = x + (r() - 0.5) * 7, h = 4 + r() * 3, lean = (r() - 0.5) * 2.5;
        ctx.strokeStyle = tone(r() < 0.5 ? "#9c7d36" : "#b8963f"); ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx + lean, y - h); ctx.stroke();
        ctx.strokeStyle = tone("#e6c877"); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(sx + lean, y - h); ctx.lineTo(sx + lean * 1.3, y - h - 2.2); ctx.stroke();
      }
      ctx.restore();
    } };
  }
  /** 一顶军用帐篷：屋脊朝北伸向远处，正对镜头的是带门帘的山墙，两面坡一明一暗 */
  function tentProp(x: number, y: number, L: number, seed: number): Prop {
    return { y, draw: (ctx) => {
      const r = rng(seed);
      const w = L * 0.72, h = L * 0.55, dx = L * 0.32, dd = L * 0.42;
      const apex = { x, y: y - h }, back = { x: x + dx, y: y - h - dd };
      const fl = { x: x - w / 2, y }, fr = { x: x + w / 2, y };
      const bl = { x: fl.x + dx, y: y - dd }, br = { x: fr.x + dx, y: y - dd };
      ctx.save();
      if (!INK) { ctx.fillStyle = "rgba(14,16,12,0.32)"; polyPath(ctx, [fl, fr, { x: br.x + h * 0.5, y: br.y + h * 0.3 }, { x: bl.x + h * 0.5, y: bl.y + h * 0.3 }]); ctx.fill(); }
      // 背阴的西坡（只露出一条）、向阳的东坡、正面山墙
      ctx.fillStyle = INK ? "rgba(80,72,50,0.7)" : tone("#4a4830");
      polyPath(ctx, [apex, back, bl, fl]); ctx.fill();
      const lit = ctx.createLinearGradient(apex.x, apex.y, fr.x, fr.y);
      lit.addColorStop(0, tone("#97935f")); lit.addColorStop(1, tone("#6c6a44"));
      ctx.fillStyle = INK ? "rgba(110,100,70,0.6)" : lit;
      polyPath(ctx, [apex, back, br, fr]); ctx.fill();
      ctx.fillStyle = INK ? "rgba(95,86,60,0.7)" : tone("#7a774d");
      polyPath(ctx, [fl, fr, apex]); ctx.fill();
      // 门帘
      ctx.fillStyle = "#1d1c14";
      polyPath(ctx, [{ x: x - w * 0.18, y }, { x: x + w * 0.18, y }, { x, y: y - h * 0.62 }]); ctx.fill();
      if (!INK) {
        ctx.strokeStyle = "rgba(40,38,22,0.35)"; ctx.lineWidth = 0.6;
        for (const f of [0.33, 0.66]) { ctx.beginPath(); ctx.moveTo(apex.x + (back.x - apex.x) * f, apex.y + (back.y - apex.y) * f); ctx.lineTo(fr.x + (br.x - fr.x) * f, fr.y + (br.y - fr.y) * f); ctx.stroke(); }
        ctx.strokeStyle = "rgba(24,22,14,0.7)"; ctx.lineWidth = 0.8;
        polyPath(ctx, [fl, fr, br, back, bl]); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(fl.x, fl.y); ctx.lineTo(apex.x, apex.y); ctx.lineTo(fr.x, fr.y); ctx.moveTo(apex.x, apex.y); ctx.lineTo(back.x, back.y); ctx.stroke();
        // 拉绳
        ctx.strokeStyle = "rgba(30,28,20,0.5)"; ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.moveTo(apex.x, apex.y); ctx.lineTo(x - w * 0.8, y + 2); ctx.moveTo(apex.x, apex.y); ctx.lineTo(x + w * 0.8, y + 2 + r()); ctx.stroke();
      }
      ctx.restore();
    } };
  }
  /** 地块画面接管了这一格的地物就返回 true（墙、堤的墙身另由 lineProps 统一画） */
  function lookProps(t: HexTile, props: Prop[]): boolean {
    const look = t.look;
    if (!look) return false;
    const p = center(t), r = rng(t.q * 4241 + t.r * 97 + 3);
    if (LINE_LOOKS.has(look)) {
      // 墙根下一点碎石和杂草
      for (let k = 0; k < 2; k++) props.push(grassProp(p.x + (r() - 0.5) * S * 1.1, p.y + S * (0.2 + r() * 0.4), t.q * 31 + t.r * 7 + k));
      return true;
    }
    if (look === "wheat") {
      for (let k = 0; k < 9; k++) {
        const dx = (r() - 0.5) * S * 1.5, dy = (r() - 0.5) * S * 1.4;
        if (!insideHex(dx, dy, S * 0.88)) continue;
        props.push(wheatTuftProp(p.x + dx, p.y + dy, t.q * 977 + t.r * 13 + k));
      }
      if (r() < 0.25) props.push(craterProp(p.x + (r() - 0.5) * S * 0.8, p.y + (r() - 0.5) * S * 0.6, t.q * 71 + t.r));
      return true;
    }
    if (look === "tent") {
      const spots = t.structure ? [[-0.5, -0.2], [0.4, -0.3]] : [[-0.42, -0.1], [0.18, -0.32], [0.4, 0.34], [-0.2, 0.42]];
      spots.forEach(([dx, dy], k) => props.push(tentProp(p.x + dx * S, p.y + dy * S, 22 + r() * 5, t.q * 59 + t.r * 3 + k)));
      props.push(grassProp(p.x + S * 0.5, p.y + S * 0.4, t.q * 17 + t.r));
      return true;
    }
    return false;
  }

  // ---------- 地下都市（79 号避难所）：山地格是大楼之间深不见底的空处，公路格是横跨空处的天桥 ----------
  const isAbyss = (t?: HexTile) => !!t && !!B.underground && (t.terrain === "mountain" || t.terrain === "road");
  function paintAbyss(ctx: CanvasRenderingContext2D) {
    const m = mk(); m.ctx.fillStyle = "#fff";
    for (const t of tiles) if (isAbyss(t)) { const p = center(t); hexPath(m.ctx, p.x, p.y, S * 1.0); m.ctx.fill(); }
    const soft = mk(); soft.ctx.filter = "blur(1.5px)"; soft.ctx.drawImage(m.c, 0, 0);
    const tint = (color: string, dy = 0) => { const o = mk(); o.ctx.drawImage(soft.c, 0, dy); o.ctx.globalCompositeOperation = "source-in"; o.ctx.fillStyle = color; o.ctx.fillRect(0, 0, W, H); return o; };
    // 空处：越深越黑，远处零星几点灯光
    const deep = mk();
    deep.ctx.fillStyle = "#06080b"; deep.ctx.fillRect(0, 0, W, H);
    const r = rng(79);
    for (let k = 0; k < W * H * 0.0009; k++) {
      deep.ctx.fillStyle = r() < 0.7 ? `rgba(255,196,120,${0.15 + r() * 0.35})` : `rgba(150,190,230,${0.12 + r() * 0.25})`;
      deep.ctx.fillRect(r() * W, r() * H, 1, 1);
    }
    deep.ctx.globalCompositeOperation = "destination-in"; deep.ctx.drawImage(soft.c, 0, 0);
    ctx.drawImage(deep.c, 0, 0);
    // 北沿往下看得见对面大楼的外墙：几道由亮到暗的混凝土带，越往下越黑
    const bands = ["#6a6e72", "#4d5155", "#34373b", "#202326"];
    for (let k = bands.length - 1; k >= 0; k--) {
      const b = tint(bands[k]);
      b.ctx.globalCompositeOperation = "destination-out"; b.ctx.drawImage(soft.c, 0, (k + 1) * 5);
      ctx.drawImage(b.c, 0, 0);
    }
    // 外墙上的窗灯
    const wr = rng(97);
    const lit = mk();
    for (let k = 0; k < W * H * 0.004; k++) { lit.ctx.fillStyle = `rgba(255,210,140,${0.25 + wr() * 0.5})`; lit.ctx.fillRect(wr() * W, wr() * H, 1.6, 1.2); }
    const face = tint("#fff"); face.ctx.globalCompositeOperation = "destination-out"; face.ctx.drawImage(soft.c, 0, 16);
    lit.ctx.globalCompositeOperation = "destination-in"; lit.ctx.drawImage(face.c, 0, 0);
    ctx.drawImage(lit.c, 0, 0);
    // 南沿：楼板边缘的亮线
    const rim = tint("rgba(200,204,206,1)"); rim.ctx.globalCompositeOperation = "destination-out"; rim.ctx.drawImage(soft.c, 0, -2);
    ctx.save(); ctx.globalAlpha = 0.5; ctx.drawImage(rim.c, 0, 0); ctx.restore();
  }
  /** 天桥：公路格横跨空处，笔直地接到两边的楼层（优先东西向；两头都落在楼层或别的天桥上才架） */
  function paintSkybridges(ctx: CanvasRenderingContext2D) {
    const solid = (t?: HexTile) => !!t && t.terrain !== "mountain";
    const spans: { a: { x: number; y: number }; b: { x: number; y: number } }[] = [];
    for (const t of tiles) {
      if (t.terrain !== "road") continue;
      const p = center(t);
      for (const d of [0, 1, 2]) {
        const n1 = neighbor(t, d), n2 = neighbor(t, d + 3);
        if (!solid(n1) || !solid(n2)) continue;
        const q1 = center(n1!), q2 = center(n2!);
        const k1 = n1!.terrain === "road" ? 0.5 : 0.62, k2 = n2!.terrain === "road" ? 0.5 : 0.62;
        spans.push({ a: { x: p.x + (q1.x - p.x) * k1, y: p.y + (q1.y - p.y) * k1 }, b: { x: p.x + (q2.x - p.x) * k2, y: p.y + (q2.y - p.y) * k2 } });
        break;
      }
    }
    const stroke = (color: string, width: number, dy = 0, dash?: number[]) => {
      ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "butt";
      if (dash) ctx.setLineDash(dash);
      for (const { a, b } of spans) { ctx.beginPath(); ctx.moveTo(a.x, a.y + dy); ctx.lineTo(b.x, b.y + dy); ctx.stroke(); }
      ctx.restore();
    };
    stroke("rgba(0,0,0,0.5)", 12, 8);
    stroke("#2a2d32", 13);
    stroke("#7c8188", 9.5);
    stroke("rgba(170,176,182,0.8)", 1, 0, [3, 3]);
  }

  // ---------- 光照：夜里压暗、据点和塔楼亮灯；黄昏暖色斜阳 ----------
  const LIGHT = opts.light;
  let lightLayers: { shade: HTMLCanvasElement; glow: HTMLCanvasElement } | null = null;
  function lightSpots(): { x: number; y: number; r: number; a: number }[] {
    const out: { x: number; y: number; r: number; a: number }[] = [];
    for (const t of tiles) {
      const p = center(t), h = hash(t.q, t.r, 404);
      if (isSite(t)) out.push({ x: p.x, y: p.y, r: S * 1.05, a: 0.85 });
      else if (t.look === "tower" || t.look === "gate" || t.look === "sluice") out.push({ x: p.x, y: p.y - 8, r: S * 0.6, a: 0.75 });
      else if (t.look === "tent" || t.structure) out.push({ x: p.x, y: p.y, r: S * 0.5, a: 0.5 });
      else if (B.underground && (t.terrain === "ruins" || t.terrain === "plains") && h < 0.45) out.push({ x: p.x + (h - 0.2) * S, y: p.y, r: S * 0.55, a: 0.55 });
    }
    return out;
  }
  function buildLight() {
    const foot = mk(); foot.ctx.fillStyle = "#fff";
    for (const t of tiles) { const p = center(t); hexPath(foot.ctx, p.x, p.y, S * 1.3); foot.ctx.fill(); }
    const soft = mk(); soft.ctx.filter = `blur(${S * 0.42}px)`; soft.ctx.drawImage(foot.c, 0, 0);
    const shade = mk(), glow = mk();
    if (LIGHT === "night") {
      shade.ctx.fillStyle = B.underground ? "rgb(86,94,114)" : "rgb(72,88,138)"; shade.ctx.fillRect(0, 0, W, H);
      for (const s of lightSpots()) {
        const g = shade.ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
        g.addColorStop(0, `rgba(255,236,206,${s.a})`); g.addColorStop(1, "rgba(255,236,206,0)");
        shade.ctx.fillStyle = g; shade.ctx.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
        const g2 = glow.ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 0.8);
        g2.addColorStop(0, `rgba(255,170,80,${s.a * 0.32})`); g2.addColorStop(1, "rgba(255,170,80,0)");
        glow.ctx.fillStyle = g2; glow.ctx.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
      }
    } else {
      // 黄昏：西边斜阳偏橙，东边已经发紫发暗
      const g = shade.ctx.createLinearGradient(0, 0, W, H * 0.6);
      g.addColorStop(0, "rgb(255,206,160)"); g.addColorStop(0.55, "rgb(226,168,150)"); g.addColorStop(1, "rgb(150,128,170)");
      shade.ctx.fillStyle = g; shade.ctx.fillRect(0, 0, W, H);
      const w = glow.ctx.createLinearGradient(0, 0, W * 0.7, 0);
      w.addColorStop(0, "rgba(255,150,60,0.22)"); w.addColorStop(1, "rgba(255,150,60,0)");
      glow.ctx.fillStyle = w; glow.ctx.fillRect(0, 0, W, H);
    }
    shade.ctx.globalCompositeOperation = "destination-in"; shade.ctx.drawImage(soft.c, 0, 0);
    // 暖光只留在地图里面，不往地图外的底色上泛
    const inner = mk(); inner.ctx.fillStyle = "#fff";
    for (const t of tiles) { const p = center(t); hexPath(inner.ctx, p.x, p.y, S * 0.9); inner.ctx.fill(); }
    const innerSoft = mk(); innerSoft.ctx.filter = `blur(${S * 0.3}px)`; innerSoft.ctx.drawImage(inner.c, 0, 0);
    glow.ctx.globalCompositeOperation = "destination-in"; glow.ctx.drawImage(innerSoft.c, 0, 0);
    return { shade: shade.c, glow: glow.c };
  }
  /** 画光照（压在地物上、部队下）；白天什么都不画 */
  function paintLight(ctx: CanvasRenderingContext2D) {
    if (!LIGHT) return;
    lightLayers ??= buildLight();
    ctx.save();
    ctx.globalCompositeOperation = "multiply"; ctx.drawImage(lightLayers.shade, 0, 0, W, H);
    ctx.globalCompositeOperation = "screen"; ctx.drawImage(lightLayers.glow, 0, 0, W, H);
    ctx.restore();
  }

  function buildProps(): Prop[] {
    if (B.deck) return deckProps();
    const props: Prop[] = [];
    const hasPine = B.forest.includes("pine");
    // 给每一格放的地物记上格心（循环里有 continue，所以在下一格开始时补记上一格的）
    let tagFrom = 0;
    let tagAt: { x: number; y: number } | null = null;
    const tag = () => {
      if (tagAt) for (let i = tagFrom; i < props.length; i++) { props[i].cx = tagAt.x; props[i].cy = tagAt.y; }
      tagFrom = props.length;
    };
    for (const t of tiles) {
      tag();
      tagAt = center(t);
      const p = center(t);
      const r = rng(t.q * 1000 + t.r * 7 + 13);
      const seed = (k: number) => t.q * 9173 + t.r * 613 + k * 31;
      if (lookProps(t, props)) { if (t.structure) props.push(...structureProps(t)); continue; }
      if (B.underground && (t.terrain === "mountain" || t.terrain === "road")) continue; // 空处和天桥画在地表层
      if (B.underground && (t.terrain === "plains" || t.terrain === "ruins")) {
        // 楼层：几栋没塌的楼（窗里有灯），空地上散着箱子和路灯
        const nB = t.terrain === "ruins" ? 3 : 0;
        for (let k = 0; k < nB; k++) props.push(blockProp(p.x + (r() - 0.5) * S * 1.0, p.y + (r() - 0.3) * S * 0.7, 13 + r() * 7, 18 + r() * 22, false, t.q * 7 + t.r * 3 + k));
        for (let k = 0; k < 2; k++) props.push(blockProp(p.x + (r() - 0.5) * S * 1.1, p.y + (r() - 0.5) * S * 0.9, 5 + r() * 2, 4 + r() * 2, false, t.q * 13 + t.r * 5 + k));
        if (r() < 0.5) props.push(poleProp(p.x + (r() - 0.5) * S * 0.9, p.y + S * (0.1 + r() * 0.4), seed(55)));
        if (t.structure) props.push(...structureProps(t));
        continue;
      }
      if (t.terrain === "mountain") {
        const snowyMain = r() < B.peakSnow;
        props.push(mountainPeak(p.x + (r() - 0.5) * 6, p.y + S * 0.4, S * 1.25 + r() * S * 0.2, S * 0.98 + r() * S * 0.22, seed(1), snowyMain, hasPine));
        const nSide = 1 + Math.floor(r() * 2);
        for (let k = 0; k < nSide; k++) {
          const sx = (k === 0 ? -1 : 1) * S * (0.42 + r() * 0.1);
          props.push(mountainPeak(p.x + sx, p.y + S * (0.5 + r() * 0.15), S * 0.8 + r() * 8, S * 0.55 + r() * 8, seed(2 + k), B.snow > 0.5, hasPine && r() < 0.6));
        }
        for (let d = 0; d < 6; d++) {
          const n = neighbor(t, d);
          if (!n || n.terrain !== "mountain" || coordKey(n.q, n.r) < coordKey(t.q, t.r)) continue;
          const q = center(n);
          props.push(mountainPeak((p.x + q.x) / 2 + (r() - 0.5) * 6, (p.y + q.y) / 2 + S * 0.42, S * 0.95, S * 0.62 + r() * 6, seed(10 + d), B.snow > 0.5, false));
        }
      } else if (t.terrain === "forest") {
        const sp = 10.5;
        let row = 0;
        for (let gy = -S; gy <= S; gy += sp * 0.78, row++) {
          for (let gx = -S; gx <= S; gx += sp) {
            const px = p.x + gx + (row % 2 ? sp / 2 : 0) + (r() - 0.5) * sp * 0.8, py = p.y + gy + (r() - 0.5) * sp * 0.5;
            if (!insideHex(px - p.x, py - p.y, S * 0.97)) continue;
            if (t.structure && Math.hypot(px - p.x, (py - p.y) * 1.15) < S * 0.62) continue; // 工事周围砍出一片空地
            const de = edgeDistance(t, px, py, (n) => n.terrain === "forest");
            const dens = de === Infinity ? 0.82 : 0.22 + 0.6 * Math.min(1, Math.max(0, de / (S * 0.42)));
            if (r() > dens) continue;
            const kind = pick(B.forest, r);
            props.push(treeProp(kind, px, py + 6, 15 + r() * 8, seed(100 + props.length - tagFrom))); // 只按这一格里的第几棵取种子：别处多了少了地物，这里的树不跟着变样
          }
        }
        // 林下灌木
        for (let k = 0; k < 2; k++) props.push(shrubProp(p.x + (r() - 0.5) * S * 0.9, p.y + (r() - 0.5) * S * 0.7, 3, seed(300 + k)));
      } else if (t.terrain === "plains" || t.terrain === "road") {
        const road = t.terrain === "road";
        const spot = (minD = 0) => {
          for (let tries = 0; tries < 8; tries++) {
            const dx = (r() - 0.5) * S * 1.6, dy = (r() - 0.5) * S * 1.6;
            if (!insideHex(dx, dy, S * 0.9) || Math.hypot(dx, dy) < minD) continue;
            return { x: p.x + dx, y: p.y + dy };
          }
          return { x: p.x + S * 0.5, y: p.y + S * 0.2 };
        };
        const fort = !!t.structure;
        const minD = fort ? S * 0.58 : road ? S * 0.42 : 0;
        // 植被成片分布：低频噪声决定这一带是空地还是灌草丛生
        const lush = Math.max(0, Math.min(1, (fbm(p.x / 210, p.y / 210, 77, 3) - 0.38) * 3.2));
        const nGrass = road ? 1 : Math.round(1 + lush * 6 * r() + lush * 2);
        for (let k = 0; k < nGrass; k++) { const s = spot(minD); props.push(grassProp(s.x, s.y, seed(k))); }
        const nShrub = road ? 0 : Math.round(lush * (1 + r() * 2.2));
        for (let k = 0; k < nShrub; k++) { const s = spot(minD); props.push(shrubProp(s.x, s.y, 3 + Math.floor(r() * 4), seed(20 + k))); }
        if (r() < B.rocks) { const s = spot(minD); props.push(rockClusterProp(s.x, s.y, seed(30))); }
        if (!road && !fort && r() < 0.22) { const s = spot(S * 0.25); props.push(treeProp(pick(B.lone, r), s.x, s.y, 15 + r() * 6, seed(40))); }
        if (!fort && r() < B.wrecks * 0.3) { const s = spot(minD); props.push(wreckProp(s.x, s.y, seed(50))); }
        if (!fort && r() < B.wrecks * 0.18) { const s = spot(minD); props.push(poleProp(s.x, s.y, seed(55))); }
        if (!road && !fort && r() < 0.14) { const s = spot(S * 0.2); props.push(craterProp(s.x, s.y, seed(60))); }
        if (B.tires && r() < 0.18) { const s = spot(minD); props.push(tireProp(s.x, s.y, seed(65))); }
        // 林缘孤树：紧邻林地的一侧散出 1~3 棵，让林子没有硬边
        for (let d = 0; d < 6; d++) {
          const n = neighbor(t, d);
          if (!n || n.terrain !== "forest") continue;
          const q = center(n);
          const nT = 1 + Math.floor(r() * 2);
          for (let k = 0; k < nT; k++) {
            const f = 0.3 + r() * 0.16, side = (r() - 0.5) * S * 0.7;
            const ux = (q.x - p.x), uy = (q.y - p.y), l = Math.hypot(ux, uy);
            props.push(treeProp(pick(B.forest, r), p.x + ux * f - (uy / l) * side, p.y + uy * f + (ux / l) * side + 6, 13 + r() * 6, seed(70 + d * 3 + k)));
          }
        }
        // 河岸芦苇
        if (B.reeds) {
          for (let d = 0; d < 6; d++) {
            const n = neighbor(t, d);
            if (!n || !isWater(n)) continue;
            const q = center(n);
            const ux = (q.x - p.x), uy = (q.y - p.y), l = Math.hypot(ux, uy);
            const nR = r() < 0.6 ? 1 : 0;
            for (let k = 0; k < nR; k++) {
              const f = 0.36 + r() * 0.1, side = (r() - 0.5) * S * 0.8;
              props.push(reedProp(p.x + ux * f - (uy / l) * side, p.y + uy * f + (ux / l) * side, seed(90 + d * 3 + k)));
            }
          }
        }
      } else if (t.terrain === "bridge") {
        props.push(bridgeProp(t));
      } else if (t.terrain === "ruins") {
        // 有工事时只在格边留碎石和杂草，中间让给工事
        const fort = !!t.structure;
        if (!fort) for (let k = 0; k < 4; k++) props.push(blockProp(p.x + (r() - 0.5) * S * 0.9, p.y + (r() - 0.3) * S * 0.6, 12 + r() * 7, 10 + r() * 12, true, t.q * 7 + t.r * 3 + k));
        for (let k = 0; k < 3; k++) {
          if (!fort) {
            props.push(rockClusterProp(p.x + (r() - 0.5) * S * 1.1, p.y + (r() - 0.2) * S * 0.7, seed(110 + k), true));
            continue;
          }
          const a = r() * Math.PI * 2, d = S * (0.62 + r() * 0.2);
          props.push(rockClusterProp(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.8, seed(110 + k), true));
        }
        if (!fort && r() < 0.5 + B.wrecks * 0.4) props.push(wreckProp(p.x + (r() - 0.5) * S * 0.8, p.y + S * 0.3, seed(120)));
        for (let k = 0; k < 4; k++) props.push(grassProp(p.x + (r() - 0.5) * S * 1.2, p.y + (r() - 0.5) * S, seed(130 + k)));
        if (!fort && r() < 0.5) props.push(treeProp("dead", p.x + (r() - 0.5) * S * 0.8, p.y + (r() - 0.5) * S * 0.6, 14 + r() * 5, seed(140)));
      } else if (isSite(t) && !INK && settlementOf(t).L.pieces.every((pc) => ATLAS.has(pc.atlas))) {
        // 只看这座据点实际用到的贴图：某一套没加载出来时，只有用到它的据点退回简易外观
        const { L } = settlementOf(t);
        for (const pc of L.pieces) props.push({ y: p.y + pc.y, draw: (ctx) => { drawFrame(ctx, pc.atlas, pc.frame, p.x + pc.x, p.y + pc.y, pc.w); } });
        // 城边行道树与灌丛：拾荒据点稀疏、成熟城镇多，高科技城市换成整齐的绿化
        const nTree = L.tech >= 4 ? 2 : 1 + L.tier;
        for (let k = 0; k < nTree; k++) {
          const a = r() * Math.PI * 2, d = L.radius * (0.95 + r() * 0.25);
          const kind: TreeKind = L.tech === 1 ? (r() < 0.6 ? "dead" : pick(B.lone, r)) : pick(B.forest, r);
          props.push(treeProp(kind, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.86 + 4, 12 + r() * 4, seed(150 + k)));
        }
        for (let k = 0; k < 2; k++) { const a = r() * Math.PI * 2, d = L.radius * (0.9 + r() * 0.3); props.push(shrubProp(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.86, 3, seed(170 + k))); }
      } else if (t.terrain === "city" || t.terrain === "shelter") {
        if (t.terrain === "city") {
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + r(), d = S * (0.45 + r() * 0.2);
            props.push(blockProp(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.7 + 4, 13 + r() * 6, 14 + r() * 20, r() < 0.3, t.q * 5 + t.r * 11 + k));
          }
          const street: TreeKind = B.forest.includes("broadleaf") ? "broadleaf" : B.forest.includes("autumn") ? "autumn" : B.forest.includes("poplar") ? "poplar" : "dead";
          for (let k = 0; k < 2; k++) props.push(treeProp(street, p.x + (r() - 0.5) * S * 1.2, p.y + S * (0.25 + r() * 0.3), 13 + r() * 4, seed(150 + k)));
          if (r() < B.wrecks) props.push(wreckProp(p.x + (r() - 0.5) * S, p.y + S * 0.45, seed(160)));
        } else {
          for (let k = 0; k < 2; k++) props.push(shrubProp(p.x + (r() - 0.5) * S, p.y + S * (0.3 + r() * 0.25), 3, seed(170 + k)));
          props.push(rockClusterProp(p.x + S * 0.45, p.y + S * 0.15, seed(180), true));
        }
      }
      if (t.structure) props.push(...structureProps(t));
    }
    tag();
    props.push(...lineProps());
    return props.sort((a, b) => a.y - b.y);
  }

  /**
   * 地块工事：战壕两段斜穿格心，碉堡居中，补给站是一小片物资堆；
   * 旁边插一面建造方势力色的小旗，敌我工事一眼分清。
   */
  function structureProps(t: HexTile): Prop[] {
    const s = t.structure;
    if (!s || INK) return [];
    const sp = structureSprites(s.kind);
    if (!ATLAS.has(sp.atlas)) return [];
    const p = center(t);
    const r = rng(t.q * 7919 + t.r * 104729 + 5);
    const out: Prop[] = [];
    const put = (dx: number, dy: number, w: number) => {
      const f = sp.frames[Math.floor(r() * sp.frames.length) % sp.frames.length];
      out.push({ y: p.y + dy, draw: (ctx) => { drawFrame(ctx, sp.atlas, f, p.x + dx, p.y + dy, w); } });
    };
    let flag = { x: p.x + S * 0.4, y: p.y + S * 0.12 };
    if (s.kind === "trench") {
      put(-S * 0.24, -S * 0.04, sp.width);
      put(S * 0.2, S * 0.36, sp.width * 0.9);
      flag = { x: p.x + S * 0.42, y: p.y - S * 0.1 };
    } else if (s.kind === "bunker") {
      put(-S * 0.04, S * 0.2, sp.width);
      flag = { x: p.x + S * 0.34, y: p.y - S * 0.02 };
    } else {
      put(-S * 0.26, S * 0.06, sp.width);
      put(S * 0.16, S * 0.02, sp.width * 0.95);
      put(-S * 0.04, S * 0.34, sp.width * 1.05);
      flag = { x: p.x + S * 0.38, y: p.y + S * 0.3 };
    }
    const fc = T.faction[s.faction] ?? { fill: "#c9c4b8", line: "#c9c4b8", dark: "#3a3a3a" };
    out.push({
      y: flag.y,
      draw: (ctx) => {
        const { x, y } = flag;
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.beginPath(); ctx.ellipse(x + 1.5, y, 2.6, 1.1, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#2b2520"; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 15); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 0.5, y - 15); ctx.lineTo(x + 8.5, y - 12.6); ctx.lineTo(x + 0.5, y - 10); ctx.closePath();
        ctx.fillStyle = fc.fill; ctx.fill();
        ctx.strokeStyle = fc.dark; ctx.lineWidth = 0.7; ctx.stroke();
        ctx.restore();
      },
    });
    return out;
  }


  /** 地图外缘渐隐到背景色：以最外圈地块为界，向外柔和淡出（与河岸、国界同一种虚化手法） */
  // 地图边缘淡出的蒙版只和格子的位置有关：算一次留着（整张图模糊一次要几百毫秒）
  let fadeMask: HTMLCanvasElement | null = null;
  function paintEdgeFade(ctx: CanvasRenderingContext2D) {
    if (!fadeMask) {
      const m = mk();
      m.ctx.fillStyle = "#fff";
      for (const t of tiles) { const p = center(t); hexPath(m.ctx, p.x, p.y, S * 1.3); m.ctx.fill(); }
      const soft = mk();
      soft.ctx.filter = `blur(${S * 0.42}px)`;
      soft.ctx.drawImage(m.c, 0, 0);
      fadeMask = soft.c;
    }
    ctx.save(); ctx.globalCompositeOperation = "destination-in"; ctx.drawImage(fadeMask, 0, 0); ctx.restore();
  }

  // ---------- 7. 环境雾：按原著写的锦河灰绿孢子雾、血山暗红雾等；两层错开缓慢飘动，压在地物上、部队下 ----------
  const FOG: Fog | null = opts.fog !== undefined ? opts.fog : B.fog ?? null;
  let fogLayers: HTMLCanvasElement[] | null = null;
  function buildFog(f: Fog): HTMLCanvasElement[] {
    const D = 3, w = Math.ceil(W / D), h = Math.ceil(H / D);
    // 浓度底图：城、废墟一带更浓（菌雾从城区漫出），山上稀薄
    const dens = mk(w, h);
    for (const t of tiles) {
      const p = center(t), R = (S * 1.7) / D;
      const k = t.terrain === "city" || t.terrain === "ruins" || t.terrain === "shelter" ? f.urban : t.terrain === "mountain" ? 0.35 : 1;
      const g = dens.ctx.createRadialGradient(p.x / D, p.y / D, 0, p.x / D, p.y / D, R);
      g.addColorStop(0, `rgba(255,255,255,${Math.min(1, 0.4 * k)})`); g.addColorStop(1, "rgba(255,255,255,0)");
      dens.ctx.fillStyle = g; dens.ctx.beginPath(); dens.ctx.arc(p.x / D, p.y / D, R, 0, Math.PI * 2); dens.ctx.fill();
    }
    const dd = dens.ctx.getImageData(0, 0, w, h).data;
    // 地图外缘渐隐，和地表一致
    const edge = mk(w, h);
    edge.ctx.fillStyle = "#fff";
    for (const t of tiles) { const p = center(t); hexPath(edge.ctx, p.x / D, p.y / D, (S * 1.2) / D); edge.ctx.fill(); }
    const soft = mk(w, h); soft.ctx.filter = `blur(${(S * 0.6) / D}px)`; soft.ctx.drawImage(edge.c, 0, 0);
    const [cr, cg, cb] = f.color, [sr, sg, sb] = f.speck ?? f.color;
    return [0, 1].map((layer) => {
      const o = mk(w, h), img = o.ctx.createImageData(w, h), od = img.data;
      const sc = D / (S * 2.4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const n = fbm(x * sc + layer * 7.3, y * sc * 1.25 + layer * 3.1, 901 + layer * 37, 4);
        const v = Math.max(0, Math.min(1, (n - 0.3) * 2.2)) * (0.35 + dd[i + 3] / 255);
        const a = Math.min(1, (f.veil ?? 0) + v * f.alpha);
        od[i] = cr; od[i + 1] = cg; od[i + 2] = cb; od[i + 3] = Math.round(255 * a);
      }
      o.ctx.putImageData(img, 0, 0);
      if (f.specks > 0) {
        const r = rng(4243 + layer * 101);
        for (let k = 0, n = Math.round(w * h * 0.0012 * f.specks); k < n; k++) {
          const x = r() * w, y = r() * h;
          o.ctx.fillStyle = `rgba(${sr},${sg},${sb},${0.25 + r() * 0.45})`;
          o.ctx.beginPath(); o.ctx.arc(x, y, 0.35 + r() * 0.55, 0, Math.PI * 2); o.ctx.fill();
        }
      }
      o.ctx.globalCompositeOperation = "destination-in"; o.ctx.drawImage(soft.c, 0, 0);
      return o.c;
    });
  }
  /** 有没有环境雾（有雾的关地图要低频重绘，让雾飘起来） */
  const hasFog = FOG !== null;
  /** 画环境雾：now 为毫秒时间，两层交替浓淡、反向漂移；在地图坐标系里画（左上角为原点） */
  function paintFog(ctx: CanvasRenderingContext2D, now: number) {
    if (!FOG) return;
    fogLayers ??= buildFog(FOG);
    const t = now / 1000, drift = S * 0.45, pulse = 0.22 * Math.sin(t * 0.18);
    ctx.save();
    ctx.globalAlpha = 0.7 + pulse;
    ctx.drawImage(fogLayers[0], Math.sin(t * 0.05) * drift, Math.cos(t * 0.037) * drift * 0.5, W, H);
    ctx.globalAlpha = 0.7 - pulse;
    ctx.drawImage(fogLayers[1], -Math.sin(t * 0.043) * drift, Math.sin(t * 0.031) * drift * 0.5, W, H);
    ctx.restore();
  }

  /** 换一组地块数据（同一张地图，只是归属、繁荣等级或工事变了）；外观变化的据点重新计算 */
  function setTiles(next: HexTile[]) {
    tiles = next;
    tileMap = new Map(tiles.map((t) => [coordKey(t.q, t.r), t]));
    for (const [k, s] of SETTLE) {
      const t = tileMap.get(k);
      if (!t) { SETTLE.delete(k); continue; }
      // 易手换了科技外观、或扩建换了繁荣等级，都要重新拼这座城的建筑群
      const v = siteVisual(t, opts.era);
      if (v.tech !== s.v.tech || v.tier !== s.v.tier) SETTLE.delete(k);
    }
  }
  async function loadAtlases() {
    await Promise.all(["pine", "pine_snow", "birch", "broadleaf", "autumn", "poplar", "dead", B.shrubAtlas, "rock", "rubble", "mountain", "mountain_snow", "wreck", ...SETTLEMENT_ATLASES, ...STRUCTURE_ATLASES].map(loadAtlas));
  }
  return {
    S, W, H, MARGIN, T, B, INK, DIM, ATLAS,
    originX: minX - MARGIN,
    originY: minY - MARGIN,
    get tiles() { return tiles; },
    setTiles, setWindow, loadAtlas, loadAtlases,
    center, hexPath, corner, neighbor, factionOf, isSite, settlementOf,
    hexRgb, tone, mixHex, pick, shadowEllipse, softShadow, castShadow, drawSprite, drawFrame,
    paintGround, paintFields, paintTerritory, paintWater, paintRoads, paintSettlements, paintBorders, buildProps, paintEdgeFade,
    paintFog, hasFog, paintLight, hasLight: !!LIGHT,
    rng, fbm,
  };
}
