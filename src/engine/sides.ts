// 敌我关系：玩家阵营与友军同一边（设定：docs/systems_allies_generals.md 第一节）；
// 纪年征服模式里各势力各自为战，按 scenario.conquest 的关系表算交战、中立、同盟（docs/chronicle_conquest_plan.md）
import { FACTION_COLORS } from "../styles/palette";
import type { ConquestRelation, FactionId, ScenarioDef, UnitInstance } from "./types";

/** 友军阵营：别国、地方和倒戈部队，由友军 AI 带 */
export const ALLY_FACTION: FactionId = "allies";

/** 判敌我用到的关卡信息：征服模式还要看关系表 */
export type SideScope = Pick<ScenarioDef, "playerFaction" | "hostileFactions"> & Partial<Pick<ScenarioDef, "conquest">>;

/** 关系表的键：两个势力按字母排 */
export function relationKey(a: FactionId, b: FactionId): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** 征服模式里两个势力的关系（同一势力算同盟） */
export function conquestRelation(s: Partial<Pick<ScenarioDef, "conquest">>, a: FactionId, b: FactionId): ConquestRelation {
  if (a === b) return "ally";
  const c = s.conquest;
  if (!c) return "war";
  // 无主据点：谁都能去占
  if (a === "neutral" || b === "neutral") return "war";
  if (c.nations.some((n) => (n.id === a || n.id === b) && n.alwaysHostile)) return "war";
  return c.relations[relationKey(a, b)] ?? "peace";
}

/** 同一边：同阵营，或玩家阵营与友军 */
export function sameSide(a: FactionId, b: FactionId, player: FactionId): boolean {
  if (a === b) return true;
  const friendly = (f: FactionId) => f === player || f === ALLY_FACTION;
  return friendly(a) && friendly(b);
}

/**
 * 同一阵营：玩家与友军一边，本关各敌对阵营一边（例如猎鹰与军团不互相占城、不互相攻击）。
 * 征服模式：同一势力或同盟（可以互相穿过、不占对方的城）。
 */
export function sameTeam(s: SideScope, a: FactionId, b: FactionId): boolean {
  if (s.conquest) return conquestRelation(s, a, b) === "ally";
  if (sameSide(a, b, s.playerFaction)) return true;
  return s.hostileFactions.includes(a) && s.hostileFactions.includes(b);
}

/**
 * 能不能开打：能攻击对方部队、占对方的城、拆对方的工事，对方部队会封锁周边移动。
 * 战役里不是同一阵营就是敌人；征服模式只有交战双方（中立势力互不攻击，要先宣战）。
 */
export function canEngage(s: SideScope, a: FactionId, b: FactionId): boolean {
  if (s.conquest) return conquestRelation(s, a, b) === "war";
  return !sameTeam(s, a, b);
}

/** 属于玩家一边（玩家或友军；征服模式里是玩家和盟友） */
export function isFriendlySide(s: Pick<ScenarioDef, "playerFaction"> & Partial<Pick<ScenarioDef, "conquest">>, f: FactionId): boolean {
  if (s.conquest) return f === s.playerFaction || (f !== "neutral" && conquestRelation(s, s.playerFaction, f) === "ally");
  return f === s.playerFaction || f === ALLY_FACTION;
}

/**
 * 本关能不能复活：只有 404 的“第四天灾”玩家会从培养槽重连，而且只能在本关地图上的避难所上线。
 * 地图上没有避难所的关、玩家扮演别的阵营（军团等支线）的关，复活点和复活池都没有用，界面不显示。
 */
export function playerCanRespawn(s: Pick<ScenarioDef, "playerFaction" | "tiles">): boolean {
  return s.playerFaction === "alliance" && s.tiles.some((t) => t.terrain === "shelter");
}

/** 本关敌对阵营（征服模式：此刻和玩家交战的势力） */
export function isHostileFaction(s: Pick<ScenarioDef, "hostileFactions"> & Partial<Pick<ScenarioDef, "conquest" | "playerFaction">>, f: FactionId): boolean {
  if (s.conquest && s.playerFaction) return f !== "neutral" && f !== s.playerFaction && conquestRelation(s, s.playerFaction, f) === "war";
  return s.hostileFactions.includes(f);
}

/** 本关友军显示名 */
export function alliesName(s: Pick<ScenarioDef, "alliesLabel">): string {
  return s.alliesLabel ?? "友军";
}

/** 界面上的阵营名：友军显示本关友军名 */
export function factionDisplayName(s: Pick<ScenarioDef, "alliesLabel" | "factionLabels">, f: FactionId): string {
  return f === ALLY_FACTION ? `友军 · ${alliesName(s)}` : s.factionLabels?.[f] ?? FACTION_COLORS[f]?.name ?? f;
}

/** 友军部队当前任务的说明 */
export function allyOrderText(u: Pick<UnitInstance, "anchor" | "aiOrder">): string {
  if (u.anchor) return "坚守驻地";
  if (u.aiOrder?.kind === "attack") return "向目标进攻";
  if (u.aiOrder?.kind === "follow") return "随行我方部队";
  return "自由作战";
}

/**
 * 战斗结算里判“同一边”（夹击、驻军加固）用的阵营：战役里玩家和友军一边、各敌对阵营一边；
 * 征服模式里各国自成一边，只认本势力（返回 undefined 时战斗按同一阵营判断）。
 */
export function combatSideOf(s: Pick<ScenarioDef, "playerFaction"> & Partial<Pick<ScenarioDef, "conquest">>): FactionId | undefined {
  return s.conquest ? undefined : s.playerFaction;
}
