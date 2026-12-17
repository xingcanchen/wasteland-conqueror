import type { ScenarioDef, UnitInstance } from "./types";
import { profileKey } from "./testerMode";
export type DifficultyId = "rookie" | "veteran" | "hardcore";
export const DIFFICULTY_ORDER: DifficultyId[] = ["rookie", "veteran", "hardcore"];
export interface DifficultyDef {
  id: DifficultyId; name: string; blurb: string;
  enemyHpMult: number; enemyTechLevel: number;
  /** 敌方（hostileFactions）每次出手的伤害倍率 */
  enemyDamageMult: number;
  enemyProduction: { fundsMult: number; incomeMult: number; maxProducedMult: number };
  playerFundsMult: number; respawnPointsMult: number; meritMult: number;
}
export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  rookie: { id: "rookie", name: "萌新", blurb: "原著节奏开荒档！敌军兵力正常、补兵少，适合看剧情练手，打通解锁老玩家。", enemyHpMult: 1, enemyTechLevel: 0, enemyDamageMult: 1,
    enemyProduction: { fundsMult: 1, incomeMult: 1, maxProducedMult: 1 }, playerFundsMult: 1, respawnPointsMult: 1, meritMult: 1 },
  veteran: { id: "veteran", name: "老玩家", blurb: "敌军更耐打、驻军增兵更多，开局军费和复活点更少；别硬莽就能打，军功比萌新肥一截！", enemyHpMult: 1.3, enemyTechLevel: 1, enemyDamageMult: 1.1,
    enemyProduction: { fundsMult: 1.5, incomeMult: 1.5, maxProducedMult: 1.6 }, playerFundsMult: .85, respawnPointsMult: .8, meritMult: 1.5 },
  hardcore: { id: "hardcore", name: "硬核", blurb: "敌军重兵把守、援军不断，科技和血量更高；练好将领和特种兵再冲，军功最高！", enemyHpMult: 1.6, enemyTechLevel: 1, enemyDamageMult: 1.3,
    enemyProduction: { fundsMult: 1.7, incomeMult: 1.8, maxProducedMult: 2 }, playerFundsMult: .85, respawnPointsMult: .8, meritMult: 2 },
};
/** 敌军生命倍率：全局难度倍率 × 本关微调 */
export function enemyHpMult(scenario: Pick<ScenarioDef, "difficultyMults">, id: DifficultyId): number {
  return id === "rookie" ? 1 : DIFFICULTIES[id].enemyHpMult * (scenario.difficultyMults?.[id]?.hp ?? 1);
}
/** 敌军伤害倍率：全局难度倍率 × 本关微调 */
export function enemyDamageMult(scenario: Pick<ScenarioDef, "difficultyMults">, id: DifficultyId): number {
  return id === "rookie" ? 1 : DIFFICULTIES[id].enemyDamageMult * (scenario.difficultyMults?.[id]?.damage ?? 1);
}
/** 这一档的回合上限：关卡回合数加上本关微调里的增减 */
export function maxTurnsFor(scenario: Pick<ScenarioDef, "maxTurns" | "difficultyMults">, id: DifficultyId): number {
  const turns = id === "rookie" ? 0 : scenario.difficultyMults?.[id]?.turns ?? 0;
  return Math.max(1, scenario.maxTurns + turns);
}
/** Apply once to the base scenario. Pure; preserves all story and unit metadata. */
export function applyDifficulty(scenario: ScenarioDef, id: DifficultyId): ScenarioDef {
  const copy = structuredClone(scenario); copy.difficulty = id;
  if (id === "rookie") return copy;
  const d = DIFFICULTIES[id];
  const hpMult = enemyHpMult(scenario, id);
  const scale = (u: UnitInstance): UnitInstance => scenario.hostileFactions.includes(u.faction)
    ? { ...u, hp: Math.round(u.hp * hpMult), maxHp: Math.round(u.maxHp * hpMult) } : u;
  const extra = (groups: ScenarioDef["difficultyUnits"]) => [
    ...(groups?.veteran ?? []), ...(id === "veteran" ? groups?.veteranOnly ?? [] : []), ...(id === "hardcore" ? groups?.hardcore ?? [] : []),
  ];
  copy.units = [...copy.units, ...extra(copy.difficultyUnits)].map(scale);
  copy.maxTurns = maxTurnsFor(scenario, id);
  for (const e of copy.events ?? []) {
    const additions = extra(e.difficultySpawns);
    if (e.spawnUnits || additions.length) e.spawnUnits = [...(e.spawnUnits ?? []), ...additions].map(scale);
  }
  copy.startingResources = { ...copy.startingResources,
    coins: Math.round(copy.startingResources.coins * d.playerFundsMult),
    alloy: Math.round(copy.startingResources.alloy * d.playerFundsMult),
    respawnPoints: Math.max(1, Math.round(copy.startingResources.respawnPoints * d.respawnPointsMult)) };
  for (const rule of copy.enemyProduction ?? []) {
    rule.startingFunds.coins = Math.round(rule.startingFunds.coins * d.enemyProduction.fundsMult);
    rule.startingFunds.alloy = Math.round(rule.startingFunds.alloy * d.enemyProduction.fundsMult);
    rule.incomeMultiplier = (rule.incomeMultiplier ?? 1) * d.enemyProduction.incomeMult;
    if (rule.maxProduced !== undefined) rule.maxProduced = Math.ceil(rule.maxProduced * d.enemyProduction.maxProducedMult);
  }
  return copy;
}
export function scenarioDifficulty(scenario: ScenarioDef): DifficultyId { return scenario.difficulty ?? "rookie"; }
/** 开新局或读档：换成目录里最新的关卡数据（吃到剧情修正），难度沿用传入关卡记录的那一档 */
export function freshScenarioFor(scenario: ScenarioDef, catalog: ScenarioDef[], difficulty = scenarioDifficulty(scenario)): ScenarioDef {
  const base = catalog.find((s) => s.id === scenario.id);
  if (!base) return scenario;
  // 整关重做过的关：重做前的存档按存档里的旧版打完（难度也沿用存档那一档）
  if ((base.contentRevision ?? 1) !== (scenario.contentRevision ?? 1)) return scenario;
  return applyDifficulty(base, difficulty);
}
export const STORAGE_DIFFICULTY_KEY = "wc404_campaign_difficulty_v1";
export type DifficultyProgress = Record<string, Partial<Record<DifficultyId, number>>>;
const validStars = (s: unknown): s is number => typeof s === "number" && Number.isInteger(s) && s >= 1 && s <= 3;
export function loadDifficultyProgress(legacyStars: Record<string, number>): DifficultyProgress {
  let raw: string | null = null;
  try { raw = localStorage.getItem(profileKey(STORAGE_DIFFICULTY_KEY)); } catch { /* unavailable storage */ }
  const p: DifficultyProgress = {};
  if (raw === null) {
    for (const [sid, stars] of Object.entries(legacyStars)) if (validStars(stars)) p[sid] = { rookie: stars };
    return p;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return p;
    for (const [sid, levels] of Object.entries(parsed)) {
      if (!levels || typeof levels !== "object" || Array.isArray(levels)) continue;
      for (const id of DIFFICULTY_ORDER) {
        const stars = (levels as Record<string, unknown>)[id];
        if (validStars(stars)) p[sid] = { ...p[sid], [id]: stars };
      }
    }
  } catch { /* malformed progress */ }
  return p;
}
export function saveDifficultyProgress(p: DifficultyProgress): void {
  try { localStorage.setItem(profileKey(STORAGE_DIFFICULTY_KEY), JSON.stringify(p)); } catch { /* quota/private mode */ }
}
export function recordDifficultyClear(p: DifficultyProgress, scenarioId: string, id: DifficultyId, stars: number): DifficultyProgress {
  if (!validStars(stars)) return p;
  return { ...p, [scenarioId]: { ...p[scenarioId], [id]: Math.max(p[scenarioId]?.[id] ?? 0, stars) } };
}
export function isDifficultyUnlocked(p: DifficultyProgress, scenarioId: string, id: DifficultyId): boolean {
  return id === "rookie" || (p[scenarioId]?.[id === "veteran" ? "rookie" : "veteran"] ?? 0) > 0;
}
