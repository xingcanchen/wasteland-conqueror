import type { FactionId, ScenarioDef } from "../engine/types";
import { UNIT_DEFS } from "./roster";

/**
 * 特种精英部队什么时候能在战役里部署：按原著里这支部队成立（或第一次成建制参战）的章节。
 * 一关的开篇章节不早于它、这关能征兵、年代也够，就能在这关的避难所或城市部署（要花银币、合金和科技点）。
 * 关卡自己写的 unlockedEliteIds 照旧保留。
 */
export const ELITE_UNLOCKS: { eliteId: string; faction: FactionId; fromChapter: number }[] = [
  { eliteId: "burning_assault", faction: "alliance", fromChapter: 288 },
  { eliteId: "death_corps_guard", faction: "alliance", fromChapter: 288 },
  { eliteId: "guard_corps", faction: "alliance", fromChapter: 290 },
  { eliteId: "jungle_corps", faction: "alliance", fromChapter: 290 },
  { eliteId: "goblin_ace_wing", faction: "alliance", fromChapter: 307 },
  { eliteId: "skeleton_panzer", faction: "alliance", fromChapter: 437 },
  { eliteId: "orbital_shock", faction: "alliance", fromChapter: 1049 },
];

/** 剧情里只有部分兵团在场的关：按章节解锁的精英只给这些（关卡自己写的照旧） */
export const STAGE_ELITE_LIMITS: Record<string, string[]> = {
  // 巨石城之变是城里的秘密行动，没有成建制的部队进城
  "all-14-boulder-212": [],
  // 金加仑港登陆的是老白、方长的燃烧兵团，死亡兵团、空军都不在婆罗
  "all-17-goldgallon-213": ["burning_assault"],
  // 金加仑港保卫战：守总督府、开“帝王蟹”的还是燃烧兵团
  "all-213-graywolf": ["burning_assault"],
  // 青石县的五个兵团都已经在图上；这一关只适度开放普通步兵，不另派精英
  "all-212-qingshi": [],
};

/** 关卡开篇章节：chapterRef 里的第一个数 */
export function stageStartChapter(s: Pick<ScenarioDef, "chapterRef">): number | undefined {
  const m = /(\d+)/.exec(s.chapterRef ?? "");
  return m ? Number(m[1]) : undefined;
}

/** 这一关能部署的特种精英：关卡自己写的，加上按原著章节解锁的 */
export function stageEliteIds(s: ScenarioDef): string[] {
  const ids = [...s.unlockedEliteIds];
  const start = stageStartChapter(s);
  if (start !== undefined && s.unlockedUnitIds.length > 0) {
    for (const e of ELITE_UNLOCKS) {
      if (e.faction !== s.playerFaction || start < e.fromChapter) continue;
      if (Number(UNIT_DEFS[e.eliteId].minEra) > Number(s.era)) continue;
      if (STAGE_ELITE_LIMITS[s.id] && !STAGE_ELITE_LIMITS[s.id].includes(e.eliteId)) continue;
      if (!ids.includes(e.eliteId)) ids.push(e.eliteId);
    }
  }
  return ids;
}
