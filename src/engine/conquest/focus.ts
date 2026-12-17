// 纪年征服的国策、外国兵种加价、特殊兵种和局外征服科技（docs/chronicle_conquest_plan.md 第十一节）
import { CONQUEST_SCENARIOS } from "../../data/conquest";
import { FOCUS_TREES, SPECIAL_COST, SPECIAL_UNIT_IDS, focusDef, treeOf, type FocusCat, type FocusDef, type FocusEffect } from "../../data/conquest/focusTrees";
import { conquestTechValue } from "../../data/conquestTech";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "../../data/roster";
import { enemyHpMult, scenarioDifficulty } from "../difficulty";
import { appendLog, sitePlacement, type GameState } from "../gameState";
import { hexDistance } from "../hexMath";
import { conquestRelation } from "../sides";
import type { ConquestNationState, FactionId, ScenarioDef, UnitInstance } from "../types";
import { ERA_CHAPTER_END, genEra, nationOf } from "./rules";
import { syncPlayerGen } from "./generals";

type S = Pick<ScenarioDef, "conquest" | "era" | "playerFaction">;

/** 外国兵种的加价：银币 +25%，合金 +40% */
export const FOREIGN_MARKUP = { coins: 0.25, alloy: 0.4 };

/** 所有剧本里有势力能造的常规兵种（玩家可以跨国采购的范围） */
let poolCache: string[] | undefined;
export function openUnitPool(): string[] {
  if (!poolCache) {
    const ids = new Set<string>();
    for (const sc of CONQUEST_SCENARIOS) for (const n of sc.nations) for (const id of n.roster) ids.add(id);
    poolCache = [...ids].filter((id) => {
      const d = UNIT_DEFS[id];
      return !!d && !d.isElite && !UNIQUE_UNIT_IDS.has(id) && !SPECIAL_UNIT_IDS.has(id) && d.costCoins > 0;
    });
  }
  return poolCache;
}
/** 所有剧本里出现过的将领 */
let generalPoolCache: string[] | undefined;
export function openGeneralPool(): string[] {
  if (!generalPoolCache) {
    const ids = new Set<string>();
    for (const sc of CONQUEST_SCENARIOS) for (const n of sc.nations) for (const id of n.generals) ids.add(id);
    generalPoolCache = [...ids].filter((id) => !!GENERAL_DEFS[id]);
  }
  return generalPoolCache;
}

export function cqLevels(s: Pick<ScenarioDef, "conquest">): Record<string, number> {
  return s.conquest?.cqTech ?? {};
}
const cqValue = (s: Pick<ScenarioDef, "conquest">, f: FactionId, id: string, player: FactionId) =>
  f === player ? conquestTechValue(cqLevels(s), id) : 0;

/** 一个势力已完成的国策加起来的效果 */
export function focusEffectsOf(s: Pick<ScenarioDef, "conquest">, f: FactionId): Required<Pick<FocusEffect, "attack" | "guard" | "costCut">> & { income: { coins: number; alloy: number; tech: number }; peaceCoins: number; foreignCut: number; specials: { unitId: string; cap: number }[] } {
  const out = { income: { coins: 0, alloy: 0, tech: 0 }, peaceCoins: 0, foreignCut: 0, attack: {} as Partial<Record<FocusCat, number>>,
    guard: {} as Partial<Record<FocusCat, number>>, costCut: {} as Partial<Record<FocusCat, number>>, specials: [] as { unitId: string; cap: number }[] };
  const n = nationOf(s, f);
  for (const id of n?.focusDone ?? []) {
    const e = focusDef(id)?.effect;
    if (!e) continue;
    out.income.coins += e.income?.coins ?? 0;
    out.income.alloy += e.income?.alloy ?? 0;
    out.income.tech += e.income?.tech ?? 0;
    out.peaceCoins += e.peaceCoins ?? 0;
    out.foreignCut += e.foreignCut ?? 0;
    for (const [k, v] of Object.entries(e.attack ?? {})) out.attack[k as FocusCat] = (out.attack[k as FocusCat] ?? 0) + v!;
    for (const [k, v] of Object.entries(e.guard ?? {})) out.guard[k as FocusCat] = (out.guard[k as FocusCat] ?? 0) + v!;
    for (const [k, v] of Object.entries(e.costCut ?? {})) out.costCut[k as FocusCat] = (out.costCut[k as FocusCat] ?? 0) + v!;
    for (const sp of e.specials ?? []) {
      const have = out.specials.find((x) => x.unitId === sp.unitId);
      if (have) have.cap = Math.max(have.cap, sp.cap);
      else out.specials.push({ ...sp });
    }
  }
  return out;
}

/** 本国兵种（剧本给这个势力的兵种表） */
export function isNativeUnit(s: Pick<ScenarioDef, "conquest">, f: FactionId, defId: string): boolean {
  return !!nationOf(s, f)?.roster.includes(defId) || SPECIAL_UNIT_IDS.has(defId);
}

/** 要国策解锁、有数量上限的特殊兵种（本国兵种表里本来就有的，例如学院的阿尔法特遣队，不算） */
export function isFocusSpecial(s: Pick<ScenarioDef, "conquest">, f: FactionId, defId: string): boolean {
  return SPECIAL_UNIT_IDS.has(defId) && !nationOf(s, f)?.roster.includes(defId);
}

/** 征服模式里这个势力造这个兵的价钱：外国兵加价（国策、征服科技能减），国策按大类打折 */
export function conquestUnitCost(s: S, f: FactionId, defId: string): { coins: number; alloy: number } {
  const d = UNIT_DEFS[defId];
  if (!d) return { coins: 0, alloy: 0 };
  const base = SPECIAL_COST[defId] ?? { coins: d.costCoins, alloy: d.costAlloy };
  if (!s.conquest) return base;
  const fx = focusEffectsOf(s, f);
  const cut = Math.min(0.5, (fx.costCut.all ?? 0) + (fx.costCut[d.category as FocusCat] ?? 0));
  const foreign = isNativeUnit(s, f, defId) ? 0 : Math.max(0, 1 - fx.foreignCut - cqValue(s, f, "cq_trade", s.playerFaction));
  return {
    coins: Math.round(base.coins * (1 + FOREIGN_MARKUP.coins * foreign) * (1 - cut)),
    alloy: Math.round(base.alloy * (1 + FOREIGN_MARKUP.alloy * foreign) * (1 - cut)),
  };
}

/** 这个势力解锁的特殊兵种（同时在场的上限；玩家的上限加征服科技；按代际年份解锁） */
export function specialsOf(s: S, f: FactionId): { unitId: string; cap: number; locked?: string }[] {
  const n = nationOf(s, f);
  if (!n) return [];
  const era = genEra(s.era, n.gen);
  const extra = cqValue(s, f, "cq_elite", s.playerFaction);
  return focusEffectsOf(s, f).specials.map((sp) => {
    const minEra = Number(UNIT_DEFS[sp.unitId]?.minEra ?? 211);
    return { unitId: sp.unitId, cap: sp.cap + extra, ...(minEra > era ? { locked: `${minEra} 年的军备代际解锁` } : {}) };
  });
}
export function specialBlockReason(state: GameState, f: FactionId, defId: string): string | null {
  // 本国的常规兵种（例如学院自己的阿尔法特遣队）不算特殊兵种
  if (!isFocusSpecial(state.scenario, f, defId)) return null;
  const sp = specialsOf(state.scenario, f).find((x) => x.unitId === defId);
  if (!sp) return "国策还没解锁";
  if (sp.locked) return sp.locked;
  const alive = state.units.filter((u) => u.hp > 0 && u.faction === f && u.defId === defId).length;
  return alive >= sp.cap ? `同时最多 ${sp.cap} 支` : null;
}

/** 玩家能造的兵：本国兵种 + 跨国采购的常规兵种（都按代际年份解锁）+ 国策解锁的特殊兵种 */
export function playerRoster(s: S, gen?: number): string[] {
  const n = nationOf(s, s.playerFaction);
  if (!n) return [];
  const era = genEra(s.era, gen ?? n.gen);
  const ok = (id: string) => {
    const d = UNIT_DEFS[id];
    return !!d && !d.isElite && Number(d.minEra ?? 211) <= era;
  };
  const native = n.roster.filter((id) => (ok(id) || (!!n.earlyRoster?.includes(id) && !UNIT_DEFS[id]?.isElite)) && !UNIQUE_UNIT_IDS.has(id) && (UNIT_DEFS[id]?.costCoins ?? 0) > 0);
  const foreign = openUnitPool().filter((id) => ok(id) && !native.includes(id));
  const specials = specialsOf(s, s.playerFaction).filter((x) => !x.locked).map((x) => x.unitId);
  return [...native, ...foreign, ...specials.filter((id) => !native.includes(id) && !foreign.includes(id))];
}

/** 这个将领本国还在（别的势力里，没亡国）：他在为本国打仗，玩家请不来 */
export function generalServesLiveNation(s: S, generalId: string): FactionId | undefined {
  return s.conquest?.nations.find((n) => n.id !== s.playerFaction && !n.eliminated && n.generals.includes(generalId))?.id;
}
/** 玩家能用的将领：本国将领 + 其他势力的将领（本国已亡或不在这张图上），都按登场章节解锁 */
export function playerGeneralPool(s: S, gen?: number): string[] {
  const n = nationOf(s, s.playerFaction);
  if (!n) return [];
  const chapter = ERA_CHAPTER_END[genEra(s.era, gen ?? n.gen)] ?? 9999;
  const ids = new Set([...n.generals, ...openGeneralPool()]);
  return [...ids].filter((id) => GENERAL_DEFS[id] && GENERAL_DEFS[id].debutChapter <= chapter &&
    (n.generals.includes(id) || !generalServesLiveNation(s, id)));
}

// ---------- 国策推进 ----------

/** 这一项国策对这个势力要几回合（玩家的参谋部科技让开局前几项各少 1 回合） */
export function focusTurns(s: S, f: FactionId, def: FocusDef): number {
  const done = nationOf(s, f)?.focusDone?.length ?? 0;
  const staff = cqValue(s, f, "cq_staff", s.playerFaction);
  return Math.max(1, def.turns - (done < staff ? 1 : 0));
}

/** 这个势力选了哪条线（没选是 undefined） */
export function chosenLine(n: ConquestNationState): "left" | "right" | undefined {
  for (const id of [...(n.focusDone ?? []), ...(n.focus ? [n.focus.id] : [])]) {
    const line = focusDef(id)?.line;
    if (line === "left" || line === "right") return line;
  }
  return undefined;
}

/** 能不能开始这一项国策（null = 能） */
export function focusBlockReason(s: S, f: FactionId, id: string): string | null {
  const n = nationOf(s, f);
  const tree = treeOf(f);
  const def = tree.focuses.find((x) => x.id === id);
  if (!n || n.eliminated || !def) return "没有这项国策";
  const done = new Set(n.focusDone ?? []);
  if (done.has(id)) return "已完成";
  if (n.focus) return n.focus.id === id ? "正在推进" : "同时只能推进一项国策";
  const root = tree.focuses.find((x) => x.line === "root")!;
  if (def.line === "root") return null;
  if (!done.has(root.id)) return `先完成「${root.name}」`;
  const line = chosenLine(n);
  if (line && line !== def.line) return "已经走了另一条路线";
  const items = tree.focuses.filter((x) => x.line === def.line);
  const prev = items[items.indexOf(def) - 1];
  if (prev && !done.has(prev.id)) return `先完成「${prev.name}」`;
  return null;
}

function setNation(state: GameState, f: FactionId, patch: Partial<ConquestNationState>): GameState {
  const c = state.scenario.conquest!;
  return { ...state, scenario: { ...state.scenario, conquest: { ...c, nations: c.nations.map((n) => (n.id === f ? { ...n, ...patch } : n)) } } };
}

/** 玩家开始推进一项国策 */
export function startFocus(state: GameState, id: string): GameState {
  const f = state.scenario.playerFaction;
  if (!state.scenario.conquest || focusBlockReason(state.scenario, f, id)) return state;
  const def = focusDef(id)!;
  const next = setNation(state, f, { focus: { id, left: focusTurns(state.scenario, f, def) } });
  return { ...next, ...appendLog(next, `开始推进国策「${def.name}」，需要 ${focusTurns(state.scenario, f, def)} 回合。`, "system") };
}

/** 电脑挑下一项国策：先起手，再按种子挑一条线，顺着点完 */
function aiNextFocus(state: GameState, n: ConquestNationState): FocusDef | undefined {
  const tree = treeOf(n.id);
  const open = tree.focuses.filter((x) => !focusBlockReason(state.scenario, n.id, x.id));
  if (!open.length) return undefined;
  if (chosenLine(n) || open.length === 1) return open[0];
  let h = 2166136261;
  for (const ch of `${state.scenario.conquest?.seed ?? 0}|${n.id}|focus`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const side = (h >>> 0) % 2 ? "left" : "right";
  return open.find((x) => x.line === side) ?? open[0];
}

/** 完成时免费征召：在首都旁放下本国这一大类里最便宜的兵 */
function levy(state: GameState, n: ConquestNationState, e: FocusEffect): GameState {
  if (!e.levy) return state;
  const era = genEra(state.scenario.era, n.gen);
  const pick = n.roster.map((id) => UNIT_DEFS[id])
    .filter((d) => d && !d.isElite && d.category === e.levy!.category && d.costCoins > 0 && Number(d.minEra ?? 211) <= era && !UNIQUE_UNIT_IDS.has(d.id))
    .sort((a, b) => a.costCoins - b.costCoins)[0];
  if (!pick) return state;
  let cur = state;
  const isPlayer = n.id === state.scenario.playerFaction;
  const sites = cur.tiles.filter((t) => t.owner === n.id && (t.terrain === "city" || t.terrain === "shelter"))
    .sort((a, b) => hexDistance(a, n.capital) - hexDistance(b, n.capital));
  for (let i = 0; i < e.levy.count; i++) {
    const spot = sites.map((t) => sitePlacement(cur, pick.id, t)).find(Boolean);
    if (!spot) break;
    let seq = cur.nextSeq;
    while (cur.units.some((u) => u.uid === `u-fx-${seq}`)) seq++;
    const hp = isPlayer ? pick.maxHp : Math.round(pick.maxHp * enemyHpMult(cur.scenario, scenarioDifficulty(cur.scenario)));
    const unit: UnitInstance = { uid: `u-fx-${seq}`, defId: pick.id, faction: n.id, q: spot.q, r: spot.r, hp, maxHp: hp,
      morale: "normal", veterancy: 0, hasMoved: true, acted: true };
    cur = { ...cur, nextSeq: seq + 1, units: [...cur.units, unit] };
  }
  return cur;
}

/** 和这个势力不交战的活着的势力数（商路、外交国策按它给钱） */
export function peacefulPartners(s: Pick<ScenarioDef, "conquest">, f: FactionId): number {
  return (s.conquest?.nations ?? []).filter((n) => n.id !== f && !n.eliminated && !n.alwaysHostile &&
    conquestRelation(s as ScenarioDef, f, n.id) !== "war").length;
}

/** 这个势力每回合从国策和征服科技多拿的收入 */
export function focusIncome(s: S, f: FactionId): { coins: number; alloy: number; tech: number } {
  const fx = focusEffectsOf(s, f);
  return {
    coins: fx.income.coins + fx.peaceCoins * peacefulPartners(s, f),
    alloy: fx.income.alloy,
    tech: fx.income.tech + cqValue(s, f, "cq_research", s.playerFaction),
  };
}

/**
 * 新一轮开始时：各势力拿国策收入，推进中的国策少一回合，完成的生效（征召、提示）；电脑接着挑下一项。
 * 玩家的国策要自己在国策面板里选。
 */
export function advanceFocusTurn(state: GameState): GameState {
  const c = state.scenario.conquest;
  if (!c) return state;
  let cur = state;
  const player = state.scenario.playerFaction;
  // 有势力亡国后，它的将领就能请了：每回合按最新局面刷新玩家的兵种和将领名单
  cur = syncPlayerGen(cur);
  for (const n0 of c.nations) {
    if (n0.eliminated) continue;
    const inc = focusIncome(cur.scenario, n0.id);
    if (n0.id === player) {
      if (inc.coins || inc.alloy || inc.tech) cur = { ...cur, resources: { ...cur.resources, coins: cur.resources.coins + inc.coins,
        alloy: cur.resources.alloy + inc.alloy, tech: cur.resources.tech + inc.tech } };
    } else {
      const prev = cur.enemyFunds?.[n0.id] ?? { coins: 0, alloy: 0 };
      cur = { ...cur, enemyFunds: { ...cur.enemyFunds, [n0.id]: { coins: prev.coins + inc.coins, alloy: prev.alloy + inc.alloy } } };
      if (inc.tech) cur = setNation(cur, n0.id, { techPoints: (nationOf(cur.scenario, n0.id)?.techPoints ?? 0) + inc.tech });
    }
    let n = nationOf(cur.scenario, n0.id)!;
    if (n.focus) {
      const left = n.focus.left - 1;
      if (left > 0) cur = setNation(cur, n.id, { focus: { id: n.focus.id, left } });
      else {
        const def = focusDef(n.focus.id);
        cur = setNation(cur, n.id, { focus: undefined, focusDone: [...(n.focusDone ?? []), n.focus.id] });
        if (def) {
          cur = levy(cur, nationOf(cur.scenario, n.id)!, def.effect);
          const who = n.id === player ? "我方" : n.name;
          const line = `${who}完成国策「${def.name}」`;
          cur = { ...cur, ...appendLog(cur, `${line}。`, n.id === player ? "alliance" : "enemy") };
          if (n.id === player) cur = { ...cur, scenario: { ...cur.scenario, conquest: { ...cur.scenario.conquest!, news: [...cur.scenario.conquest!.news, `${line}，可以选下一项了。`] } } };
          if (n.id === player) cur = syncPlayerGen(cur);
        }
      }
    }
    n = nationOf(cur.scenario, n0.id)!;
    if (n.id !== player && !n.focus) {
      const next = aiNextFocus(cur, n);
      if (next) cur = setNation(cur, n.id, { focus: { id: next.id, left: focusTurns(cur.scenario, n.id, next) } });
    }
  }
  return cur;
}

/** 各势力的国策战斗加成（并进 combatTechOf） */
export function focusCombatOf(s: Pick<ScenarioDef, "conquest">, f: FactionId): { focusAttack?: Partial<Record<string, number>>; focusGuard?: Partial<Record<string, number>> } {
  const fx = focusEffectsOf(s, f);
  return {
    ...(Object.keys(fx.attack).length ? { focusAttack: fx.attack } : {}),
    ...(Object.keys(fx.guard).length ? { focusGuard: fx.guard } : {}),
  };
}

export { FOCUS_TREES };
