import type { ScenarioDef } from "../engine/types";
import { stageLook } from "../renderer/mapArt";

/**
 * 战斗背景音乐按关卡的地形和主题挑：先看这一关地图画面属于哪个地区（雪原、沙漠、海、太空……），
 * 再看地图上哪种地形最多（山地、废墟城区、林地）。危急时（关键据点被逼近、最后两回合）另换危急曲。
 */
export type BattleTheme = "plains" | "grassland" | "snow" | "desert" | "ocean" | "ruins" | "mountain" | "fog" | "sky";

export const BATTLE_THEMES: { id: BattleTheme; label: string; music: string }[] = [
  { id: "plains", label: "荒原 / 平原", music: "music_battle_plains" },
  { id: "grassland", label: "草地 / 林地", music: "music_battle_grassland" },
  { id: "snow", label: "雪原", music: "music_battle_snow" },
  { id: "desert", label: "沙漠 / 戈壁", music: "music_battle_desert" },
  { id: "ocean", label: "海洋 / 海岛", music: "music_battle_ocean" },
  { id: "ruins", label: "废墟城市", music: "music_battle_ruins" },
  { id: "mountain", label: "山地 / 坑道", music: "music_battle_mountain" },
  { id: "fog", label: "菌雾 / 红雾", music: "music_battle_fog" },
  { id: "sky", label: "太空 / 高空舰船", music: "music_battle_sky" },
];

export const BATTLE_THEME_MUSIC = Object.fromEntries(BATTLE_THEMES.map((t) => [t.id, t.music])) as Record<BattleTheme, string>;
export const BATTLE_TENSE_MUSIC = ["music_battle_tense_1", "music_battle_tense_2"];

type StageMap = Pick<ScenarioDef, "order" | "mapArtOrder" | "tiles">;

export function battleTheme(s: StageMap): BattleTheme {
  const look = stageLook(s.mapArtOrder ?? s.order);
  const n: Record<string, number> = {};
  for (const t of s.tiles) n[t.terrain] = (n[t.terrain] ?? 0) + 1;
  const c = (k: string) => n[k] ?? 0;
  if (look.sky) return "sky";
  if (look.fog) return "fog";
  if (look.sea && c("river") >= 25) return "ocean";
  if (look.snow) return "snow";
  if (c("mountain") >= 30) return "mountain";
  if (c("forest") >= 50 && c("forest") > c("ruins")) return "grassland";
  const urban = c("ruins") + c("road");
  if (urban >= 60 && urban >= c("plains") * 0.6) return "ruins";
  if (look.desert) return "desert";
  if (look.green) return "grassland";
  return "plains";
}

/** 这一关战斗中该放哪首 */
export function battleMusic(s: StageMap, tense: boolean): string {
  return tense ? BATTLE_TENSE_MUSIC[s.order % BATTLE_TENSE_MUSIC.length] : BATTLE_THEME_MUSIC[battleTheme(s)];
}
