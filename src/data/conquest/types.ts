// 纪年征服剧本的数据格式（docs/chronicle_conquest_plan.md 第四、五节）
import type { EraId, FactionId } from "../../engine/types";

/** 地图上的一座城（偏移坐标 col,row，与战役地图一致） */
export interface ConquestCityDef {
  col: number;
  row: number;
  label: string;
  /** 开局归属；neutral = 无主据点，谁都能占 */
  owner: FactionId;
  /** 繁荣等级 1~4：决定收入和画面 */
  tier: 1 | 2 | 3 | 4;
  /** 避难所（404 的复活点只能在避难所上线） */
  shelter?: boolean;
}

/** 开局驻军：城名 → 兵种；将领写成 "兵种@将领" */
export type GarrisonDef = Record<string, string[]>;

export interface ConquestNationDef {
  id: FactionId;
  name: string;
  /** 两三个字的简称（排行、外交面板） */
  short: string;
  /** 一段原著背景（选势力时显示） */
  blurb: string;
  /** 能不能选来玩 */
  playable: boolean;
  /** 开局难度：1 星好打、3 星难打（《世界征服者4》的标法） */
  stars: 1 | 2 | 3;
  /** 首都的城名 */
  capital: string;
  roster: string[];
  /** 本国招牌兵种里原著到下一年才写到、但这个势力当时已经有的：开局第 1 代就能造（全大陆剧本里 213 年才登场的势力用） */
  earlyRoster?: string[];
  generals: string[];
  startFunds: { coins: number; alloy: number };
  garrison: GarrisonDef;
  alwaysHostile?: boolean;
}

export interface ConquestScenarioDef {
  id: string;
  era: EraId;
  title: string;
  subtitle: string;
  /** 原著章节范围 */
  chapterRef: string;
  briefing: string;
  cols: number;
  rows: number;
  /** 地形字符：. 平原 h 丘陵（平原） f 森林 M 山地 ~ 水 r 废墟 */
  terrain: string[];
  /** 额外的水道折线（偏移坐标），栅格化成水格 */
  rivers?: Array<Array<[number, number]>>;
  /** 废墟：城名 + 半径 */
  ruins?: Array<{ near: string; radius: number }>;
  /** 平原上随手撒的树林、废墟比例（默认树林 7%、废墟 2.5%） */
  scatter?: { forest: number; ruins: number };
  cities: ConquestCityDef[];
  /** 公路：按城名或 [col,row] 途经点连成，桥自动架 */
  roads: Array<Array<string | [number, number]>>;
  nations: ConquestNationDef[];
  /** 开局交战的两方（其余中立；永远交战的势力不用写） */
  wars: Array<[FactionId, FactionId]>;
  /** 开局就结盟的两方 */
  alliances?: Array<[FactionId, FactionId]>;
  /** 世仇：这两方不停战、不结盟（原著里打到一方覆灭的） */
  feuds?: Array<[FactionId, FactionId]>;
  /** 地图画面用哪一关的风貌（renderer/mapArt.ts） */
  mapArtOrder: number;
}
