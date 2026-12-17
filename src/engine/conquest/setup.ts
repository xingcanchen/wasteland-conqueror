// 开一局纪年征服：按剧本数据和玩家选的势力、难度，拼出战场用的 ScenarioDef（mode = conquest）
import { buildConquestTiles, buildGarrisons, cityByLabel } from "../../data/conquest/buildMap";
import type { ConquestScenarioDef } from "../../data/conquest/types";
import { GENERAL_DEFS } from "../../data/roster";
import { DIFFICULTIES, applyDifficulty, type DifficultyId } from "../difficulty";
import { createInitialGameState, type GameState } from "../gameState";
import { offsetToAxial } from "../hexMath";
import { relationKey } from "../sides";
import type { ConquestRelation, ConquestRuntime, FactionId, HqProgression, ScenarioDef } from "../types";
import { ERA_CHAPTER_END } from "./rules";
import { elitesInGen } from "./generals";
import { playerRoster } from "./focus";
import { CONQUEST_TECH_IDS, conquestTechValue } from "../../data/conquestTech";

/** 各难度下 AI 势力的收入倍率 */
export const CONQUEST_AI_INCOME: Record<DifficultyId, number> = { rookie: 0.75, veteran: 0.95, hardcore: 1.2 };
/**
 * 征服模式里电脑部队的生命、伤害倍率（最终值）。战役的难度倍率（老玩家 1.3 / 1.1、硬核 1.6 / 1.3）是按一张小图调的，
 * 征服模式电脑还多拿收入、全图都在造兵，叠上去太狠，这里压回去。
 */
export const CONQUEST_ENEMY_MULTS: Record<"veteran" | "hardcore", { hp: number; damage: number }> = {
  veteran: { hp: 1.05, damage: 1 },
  hardcore: { hp: 1.15, damage: 1.1 },
};

/** 征服局的关卡 id：剧本 id + 玩家势力 */
export const conquestStageId = (def: ConquestScenarioDef, player: FactionId) => `${def.id}:${player}`;

const tileCache = new Map<string, ReturnType<typeof buildConquestTiles>>();
function tilesOf(def: ConquestScenarioDef) {
  let t = tileCache.get(def.id);
  if (!t) {
    t = buildConquestTiles(def);
    tileCache.set(def.id, t);
  }
  return t;
}

export function buildConquestScenario(def: ConquestScenarioDef, player: FactionId, difficulty: DifficultyId, seed = 0, hq?: HqProgression): ScenarioDef {
  const me = def.nations.find((n) => n.id === player);
  if (!me) throw new Error(`征服剧本 ${def.id} 没有势力 ${player}`);
  const tiles = tilesOf(def).map((t) => ({ ...t }));
  const startChapter = ERA_CHAPTER_END[Number(def.era)] ?? 9999;
  // 开局的将领：这一年已经登场的才上场（玩家没入伍的，开局时再按入伍名单去掉）
  const units = buildGarrisons(def, tiles, (_f, gid) => (GENERAL_DEFS[gid]?.debutChapter ?? 9999) <= startChapter);
  const relations: Record<string, ConquestRelation> = {};
  for (const [a, b] of def.wars) relations[relationKey(a, b)] = "war";
  for (const [a, b] of def.alliances ?? []) relations[relationKey(a, b)] = "ally";
  const runtime: ConquestRuntime = {
    scenarioId: def.id,
    nations: def.nations.map((n) => {
      const cap = cityByLabel(def, n.capital);
      return {
        id: n.id,
        name: n.name,
        capital: offsetToAxial(cap.col, cap.row),
        gen: 1,
        techPoints: 0,
        roster: [...n.roster],
        ...(n.earlyRoster?.length ? { earlyRoster: [...n.earlyRoster] } : {}),
        generals: [...n.generals],
        ...(n.alwaysHostile ? { alwaysHostile: true } : {}),
      };
    }),
    relations,
    aiQueue: def.nations.filter((n) => n.id !== player).map((n) => n.id),
    aiPrepared: [],
    news: [],
    aiIncomeMult: CONQUEST_AI_INCOME[difficulty],
    seed,
    feuds: (def.feuds ?? []).map(([a, b]) => relationKey(a, b)),
    // 开局时的局外征服科技（整局按这份算，之后在司令部再研究的下一局才生效）
    cqTech: Object.fromEntries(Object.entries(hq?.techLevels ?? {}).filter(([id, lv]) => CONQUEST_TECH_IDS.has(id) && lv > 0)),
    // 开局就和玩家交战的（含异种）：胜利时要把它们打掉
    foughtPlayer: def.nations
      .filter((n) => n.id !== player && (n.alwaysHostile || def.wars.some(([a, b]) => (a === player && b === n.id) || (b === player && a === n.id))))
      .map((n) => n.id),
  };
  const base: ScenarioDef = {
    id: conquestStageId(def, player),
    order: 0,
    mode: "conquest",
    era: def.era,
    mapArtOrder: def.mapArtOrder,
    chapterRef: def.chapterRef,
    title: `${def.title} · ${me.name}`,
    subtitle: def.subtitle,
    briefing: def.briefing,
    width: def.cols,
    height: def.rows,
    playerFaction: player,
    hostileFactions: def.nations.filter((n) => n.id !== player).map((n) => n.id),
    factionLabels: Object.fromEntries(def.nations.map((n) => [n.id, n.name])),
    unlockedUnitIds: [],
    unlockedEliteIds: [],
    generalCap: 10,
    startingResources: { coins: me.startFunds.coins, alloy: me.startFunds.alloy, tech: 30, respawnPoints: player === "alliance" ? 6 : 0 },
    maxTurns: 9999,
    tiles,
    units,
    objectives: [],
    conquest: runtime,
    difficultyMults: {
      veteran: { hp: CONQUEST_ENEMY_MULTS.veteran.hp / DIFFICULTIES.veteran.enemyHpMult, damage: CONQUEST_ENEMY_MULTS.veteran.damage / DIFFICULTIES.veteran.enemyDamageMult },
      hardcore: { hp: CONQUEST_ENEMY_MULTS.hardcore.hp / DIFFICULTIES.hardcore.enemyHpMult, damage: CONQUEST_ENEMY_MULTS.hardcore.damage / DIFFICULTIES.hardcore.enemyDamageMult },
    },
  };
  const cqt = runtime.cqTech;
  base.startingResources = { ...base.startingResources, coins: base.startingResources.coins + conquestTechValue(cqt, "cq_funds"),
    alloy: base.startingResources.alloy + conquestTechValue(cqt, "cq_alloy") };
  base.unlockedUnitIds = playerRoster(base);
  base.unlockedEliteIds = elitesInGen(base, player);
  // 征服模式的难度只加强电脑（收入、生命、伤害、科技、盯玩家），玩家的开局军费和复活点不打折
  return { ...applyDifficulty(base, difficulty), startingResources: base.startingResources };
}

/** 开局时各 AI 势力的国库（玩家的在 resources 里） */
export function conquestStartFunds(def: ConquestScenarioDef, player: FactionId, difficulty: DifficultyId): Partial<Record<FactionId, { coins: number; alloy: number }>> {
  const mult = CONQUEST_AI_INCOME[difficulty];
  return Object.fromEntries(def.nations.filter((n) => n.id !== player)
    .map((n) => [n.id, { coins: Math.round(n.startFunds.coins * mult), alloy: Math.round(n.startFunds.alloy * mult) }]));
}

/** 开一局纪年征服：战场状态 + 各电脑势力的开局国库 */
export function createConquestGameState(def: ConquestScenarioDef, player: FactionId, difficulty: DifficultyId, hq?: HqProgression, seed = 0): GameState {
  const scenario = buildConquestScenario(def, player, difficulty, seed, hq);
  const state = createInitialGameState(scenario, hq);
  const me = def.nations.find((n) => n.id === player)!;
  return {
    ...state,
    enemyFunds: conquestStartFunds(def, player, difficulty),
    combatLog: [{ id: "log-init", turn: 1, text: `废土纪元${def.era}年：${def.title}，${me.name}出征！`, tone: "system" }],
  };
}
