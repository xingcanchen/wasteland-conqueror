// 纪年征服模式的电脑势力：每个势力依次 宣战 → 科技 → 升城 → 造兵 → 各部队行动。
// 战役 AI 的威胁图在大地图上太慢，这里改用每回合缓存的距离场 + 只看射程内敌人的打分。
// 离玩家远的行动一口气算完，只把玩家看得见的（离玩家部队或城 4 格以内）一步步交给界面演播。
import { UNIT_DEFS, seizesGround } from "../../data/roster";
import { TIER_NUMERAL } from "../../data/settlements";
import { TERRAIN_STYLES } from "../../styles/palette";
import type { AiStepResult } from "../ai";
import { previewCombat } from "../combat";
import { CITY_UPGRADES, TECH_COSTS, TECH_MAX_LEVEL, cityLevel, combatTechOf, techLevelsOf } from "../development";
import { enemyHpMult, scenarioDifficulty } from "../difficulty";
import { attackUnit, indexTilesCached as indexTiles, moveUnit, respawnFallenUnit, sitePlacement, type GameState } from "../gameState";
import { coordKey, hexDistance, hexNeighbors } from "../hexMath";
import { effectiveRange, passiveValue } from "../passives";
import { getMoveCost, getReachableHexes } from "../pathfinding";
import { canEngage, conquestRelation } from "../sides";
import type { AxialCoord, ConquestNationState, FactionId, HexTile, TechLevels, UnitInstance } from "../types";
import { generalsInGen, rosterInGen, syncPlayerGen } from "./generals";
import { conquestUnitCost, specialBlockReason, specialsOf } from "./focus";
import { declareWar, pushNews, setNation } from "./actions";
import { aiDiplomacy, truceLeft } from "./diplomacy";
import {
  GEN_COSTS,
  MAX_GEN,
  armyStrength,
  canSeizeFrom,
  isSiteTile,
  liveNations,
  nationOf,
  nationsBorder,
  siteCount,
} from "./rules";

const key = (c: AxialCoord) => coordKey(c.q, c.r);
/** 玩家部队或城这么近的行动才演播 */
const VISIBLE_RANGE = 4;
/** 大地图（全大陆）：格子超过这么多时，远处的行动不播，只播我方部队或城附近 BIG_MAP_SHOW_RANGE 格内的（不然一回合要播两分钟） */
export const BIG_MAP_TILES = 2000;
export const BIG_MAP_SHOW_RANGE = 7;
const bigMap = (state: GameState) => state.tiles.length > BIG_MAP_TILES;
/** 一次调用最多处理的行动数（防止死循环） */
const MAX_BATCH = 600;

/** 确定性的伪随机（同一局同一回合结果一样，模拟可复现） */
let rollSeed = 0;
function roll(turn: number, a: string, b = ""): number {
  let h = 2166136261;
  const s = `${rollSeed}|${turn}|${a}|${b}`;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const unitAttack = (u: UnitInstance) => UNIT_DEFS[u.defId]?.attack ?? 0;
const alive = (u: UnitInstance) => u.hp > 0 && !u.dormant;

/** 和这个势力交战的部队 */
function enemiesOf(state: GameState, f: FactionId): UnitInstance[] {
  return state.units.filter((u) => alive(u) && u.faction !== f && canEngage(state.scenario, u.faction, f));
}

// ───────────────────────── 距离场 ─────────────────────────

const fieldCache = new Map<string, Map<string, number>>();
let fieldCacheTurn = -1;

/**
 * 电脑有多盯着玩家打：玩家的城在距离场里额外算远几步。萌新档电脑更多去打别的势力，硬核档一视同仁。
 */
export const PLAYER_TARGET_OFFSET: Record<string, number> = { rookie: 6, veteran: 3, hardcore: 0 };

/** 这个势力该去的地方：交战势力的城（首都最想要）和无主据点（只算离自己不远的） */
function goalSites(state: GameState, f: FactionId): Array<{ tile: HexTile; offset: number }> {
  const playerOffset = PLAYER_TARGET_OFFSET[scenarioDifficulty(state.scenario)] ?? 0;
  const own = state.tiles.filter((t) => t.owner === f && isSiteTile(t));
  const goals: Array<{ tile: HexTile; offset: number }> = [];
  const capitals = new Set((state.scenario.conquest?.nations ?? []).filter((n) => !n.eliminated).map((n) => key(n.capital)));
  for (const t of state.tiles) {
    if (!isSiteTile(t) || t.razed || t.owner === f || !canSeizeFrom(state.scenario, t.owner, f)) continue;
    if (t.owner === "neutral") {
      const near = own.some((o) => hexDistance(o, t) <= 9);
      if (near) goals.push({ tile: t, offset: 3 });
      continue;
    }
    goals.push({ tile: t, offset: (capitals.has(key(t)) ? 0 : 2) + (t.owner === state.scenario.playerFaction ? playerOffset : 0) });
  }
  return goals;
}

/** 走法一样的兵种共用一张距离场：按各种地形的移动代价算一个签名 */
const moveSigCache = new Map<string, string>();
function moveSig(defId: string): string {
  let s = moveSigCache.get(defId);
  if (s === undefined) {
    const d = UNIT_DEFS[defId];
    s = (Object.keys(TERRAIN_STYLES) as HexTile["terrain"][]).map((t) => getMoveCost(t, d.category, defId)).join(",");
    moveSigCache.set(defId, s);
  }
  return s;
}
/** 据点归属、外交关系的签名：同一份数组 / 对象只算一次（两者都不原地修改） */
const ownerSigCache = new WeakMap<HexTile[], string>();
function ownerSigOf(tiles: HexTile[]): string {
  let s = ownerSigCache.get(tiles);
  if (s === undefined) {
    s = tiles.filter(isSiteTile).map((t) => `${t.owner}${t.razed ? "x" : ""}`).join(",");
    ownerSigCache.set(tiles, s);
  }
  return s;
}
const relSigCache = new WeakMap<object, string>();
function relSigOf(rel: object): string {
  let s = relSigCache.get(rel);
  if (s === undefined) {
    s = JSON.stringify(rel);
    relSigCache.set(rel, s);
  }
  return s;
}

/** 从目标往外的移动代价距离（按这个兵种的地形代价），缓存到本回合结束或城易手 */
function distanceField(state: GameState, f: FactionId, defId: string): Map<string, number> {
  if (fieldCacheTurn !== state.turn) {
    fieldCache.clear();
    fieldCacheTurn = state.turn;
  }
  const d = UNIT_DEFS[defId];
  const ck = `${f}|${moveSig(defId)}|${ownerSigOf(state.tiles)}|${relSigOf(state.scenario.conquest?.relations ?? {})}`;
  const hit = fieldCache.get(ck);
  if (hit) return hit;
  const tiles = indexTiles(state.tiles);
  const dist = new Map<string, number>();
  // 简单的桶队列 Dijkstra（代价是小整数）
  const buckets: string[][] = [];
  const push = (k: string, v: number) => {
    const b = Math.round(v);
    (buckets[b] ??= []).push(k);
  };
  for (const g of goalSites(state, f)) {
    const k = key(g.tile);
    if ((dist.get(k) ?? Infinity) > g.offset) {
      dist.set(k, g.offset);
      push(k, g.offset);
    }
  }
  for (let b = 0; b < buckets.length; b++) {
    const list = buckets[b];
    if (!list) continue;
    for (const k of list) {
      const v = dist.get(k)!;
      if (Math.round(v) !== b) continue;
      const [q, r] = k.split(",").map(Number);
      for (const n of hexNeighbors({ q, r })) {
        const nk = key(n);
        const t = tiles.get(nk);
        if (!t) continue;
        const cost = getMoveCost(t.terrain, d.category, defId);
        if (!Number.isFinite(cost)) continue;
        const nv = v + cost;
        if (nv < (dist.get(nk) ?? Infinity)) {
          dist.set(nk, nv);
          push(nk, nv);
        }
      }
    }
  }
  if (fieldCache.size > 200) fieldCache.clear();
  fieldCache.set(ck, dist);
  return dist;
}

// ───────────────────────── 宣战、科技、升城、造兵 ─────────────────────────

/** 电脑考虑宣战：没有别的仗打、比邻居强一截时，每回合有一定概率对挨着的中立势力动手 */
function considerWar(state: GameState, n: ConquestNationState): GameState {
  if (n.alwaysHostile || state.turn < 6) return state;
  const s = state.scenario;
  const others = liveNations(s).filter((o) => o.id !== n.id && !o.alwaysHostile);
  const fronts = others.filter((o) => conquestRelation(s, n.id, o.id) === "war");
  if (fronts.length >= 2) return state;
  const mine = armyStrength(state.units, n.id, unitAttack);
  // 兵已经养满了还没仗打：更想动手
  const idle = state.units.filter((u) => u.hp > 0 && u.faction === n.id).length >= unitCap(state.tiles, n.id) - 1;
  const candidates = others
    .filter((o) => conquestRelation(s, n.id, o.id) === "peace" && !truceLeft(state, n.id, o.id) && nationsBorder(state.tiles, n.id, o.id, fronts.length ? 7 : 10))
    .filter((o) => mine > armyStrength(state.units, o.id, unitAttack) * (fronts.length ? 1.8 : idle ? 0.9 : 1.2))
    .sort((a, b) => armyStrength(state.units, a.id, unitAttack) - armyStrength(state.units, b.id, unitAttack));
  const target = candidates[0];
  if (!target) return state;
  const chance = fronts.length ? 0.06 : idle ? 0.3 : 0.15;
  if (roll(state.turn, n.id, `war:${target.id}`) >= chance) return state;
  return declareWar(state, n.id, target.id);
}

/** 科技：攒够点数先升代际；每升一代再补两级战斗科技 */
function researchAi(state: GameState, n: ConquestNationState): GameState {
  let points = n.techPoints ?? 0;
  let gen = n.gen;
  const levels: TechLevels = { ...(n.techLevels ?? { infantry: 0, armor: 0, artillery: 0, civic: 0 }) };
  let changed = false;
  const lines: Array<"infantry" | "armor" | "artillery"> = ["infantry", "armor", "artillery"];
  for (let guard = 0; guard < 6; guard++) {
    const sum = levels.infantry + levels.armor + levels.artillery;
    if (sum < 2 * (gen - 1)) {
      const line = lines.filter((l) => levels[l] < TECH_MAX_LEVEL).sort((a, b) => levels[a] - levels[b] || lines.indexOf(a) - lines.indexOf(b))[0];
      if (line && points >= TECH_COSTS[levels[line]]) {
        points -= TECH_COSTS[levels[line]];
        levels[line]++;
        changed = true;
        continue;
      }
    }
    if (gen < MAX_GEN && points >= GEN_COSTS[gen + 1]) {
      points -= GEN_COSTS[gen + 1];
      gen++;
      changed = true;
      continue;
    }
    break;
  }
  if (!changed) return state;
  let next = setNation(state, n.id, { techPoints: points, gen, techLevels: levels });
  if (gen > n.gen) next = pushNews(next, `${n.name}的军备升到第 ${gen} 代。`);
  return next;
}

/** 升城：钱够时每回合升一座附近没有敌人的城，首都优先，其次等级高的 */
function upgradeCapitalAi(state: GameState, n: ConquestNationState, enemies: UnitInstance[], upgraded: NonNullable<AiStepResult["upgraded"]>): GameState {
  const cap = state.tiles
    .filter((t) => t.owner === n.id && t.terrain === "city" && cityLevel(t) < 4 && t.lastUpgradeTurn !== state.turn && !enemies.some((e) => hexDistance(e, t) <= 3))
    .sort((a, b) => Number(b.q === n.capital.q && b.r === n.capital.r) - Number(a.q === n.capital.q && a.r === n.capital.r) || cityLevel(b) - cityLevel(a) || a.q - b.q || a.r - b.r)[0];
  if (!cap) return state;
  const funds = state.enemyFunds?.[n.id];
  const level = (cityLevel(cap) + 1) as 2 | 3 | 4;
  const cost = CITY_UPGRADES[level];
  if (!funds || funds.coins < cost.coins + 200 || funds.alloy < cost.alloy + 30) return state;
  upgraded.push({ faction: n.id, coord: { q: cap.q, r: cap.r }, level });
  const next: GameState = {
    ...state,
    tiles: state.tiles.map((t) => (t === cap ? { ...t, cityLevel: level, lastUpgradeTurn: state.turn } : t)),
    enemyFunds: { ...state.enemyFunds, [n.id]: { coins: funds.coins - cost.coins, alloy: funds.alloy - cost.alloy } },
  };
  return pushNews(next, `${n.name}把${cap.label ?? "一座城"}升到繁荣 ${TIER_NUMERAL[level]}。`);
}

/** 电脑控制的 404 造兵折扣（代替玩家的复活点） */
export const AI_RESPAWN_DISCOUNT = 0.6;

/** 部队上限：城越多养得越多 */
export function unitCap(tiles: HexTile[], f: FactionId): number {
  return Math.min(36, 6 + 2 * siteCount(tiles, f));
}

/** 造兵：空着的城按离前线由近到远，每城一支，挑克制敌军组成的兵种 */
function produceAi(state: GameState, n: ConquestNationState, enemies: UnitInstance[], produced: NonNullable<AiStepResult["produced"]>): GameState {
  // 本国兵种 + 国策解锁的特殊兵种（同时在场有上限，造的时候再查）
  const specials = specialsOf(state.scenario, n.id).filter((x) => !x.locked).map((x) => x.unitId);
  const roster = [...rosterInGen(state.scenario, n.id), ...specials].map((id) => UNIT_DEFS[id]).filter((d) => d && d.category !== "naval");
  if (!roster.length) return state;
  let cur = state;
  let funds = { ...(cur.enemyFunds?.[n.id] ?? { coins: 0, alloy: 0 }) };
  let count = cur.units.filter((u) => u.hp > 0 && u.faction === n.id).length;
  const cap = unitCap(cur.tiles, n.id);
  const nearestEnemy = (c: AxialCoord) => enemies.reduce((m, e) => Math.min(m, hexDistance(c, e)), 99);
  // 首都受威胁时先在首都造兵，其余按离前线由近到远；城里有守军时出在城边（sitePlacement）
  const isCap = (t: HexTile) => t.q === n.capital.q && t.r === n.capital.r;
  const sites = cur.tiles
    .filter((t) => t.owner === n.id && isSiteTile(t))
    .sort((a, b) => Number(isCap(b) && nearestEnemy(b) <= 6) - Number(isCap(a) && nearestEnemy(a) <= 6) ||
      nearestEnemy(a) - nearestEnemy(b) || a.q - b.q || a.r - b.r);
  const air = enemies.filter((u) => UNIT_DEFS[u.defId]?.category === "air").length;
  const armor = enemies.filter((u) => UNIT_DEFS[u.defId]?.category === "armor").length;
  const infantry = enemies.filter((u) => UNIT_DEFS[u.defId]?.category === "infantry").length;
  // 电脑控制的 404：第四天灾阵亡了能复活，造兵按六折算
  const discount = n.id === "alliance" && n.id !== cur.scenario.playerFaction ? AI_RESPAWN_DISCOUNT : 1;
  const cost = (d: (typeof roster)[number]) => {
    const c = conquestUnitCost(cur.scenario, n.id, d.id);
    return { coins: Math.round(c.coins * discount), alloy: Math.round(c.alloy * discount) };
  };
  const freeGenerals = () => {
    const busy = new Set(cur.units.filter((u) => u.hp > 0 && u.generalId).map((u) => u.generalId));
    return generalsInGen(cur.scenario, n.id).filter((g) => !busy.has(g));
  };
  for (const site of sites) {
    if (count >= cap) break;
    const mine = cur.units.filter((u) => u.hp > 0 && u.faction === n.id);
    const score = (d: (typeof roster)[number]) =>
      d.attack + d.maxHp * 0.05 + (air && d.category === "aa_special" ? 120 : 0) +
      armor * (d.category === "artillery" || d.category === "armor" ? 10 : 0) +
      infantry * (d.category === "infantry" ? 4 : 2) -
      mine.filter((u) => u.defId === d.id).length * 9 + roll(cur.turn, n.id, `${site.q},${site.r}:${d.id}`) * 12;
    const affordable = roster.filter((d) => cost(d).coins <= funds.coins && cost(d).alloy <= funds.alloy && !specialBlockReason(cur, n.id, d.id))
      .sort((a, b) => score(b) - score(a));
    const d = affordable[0];
    if (!d) break;
    const spot = sitePlacement(cur, d.id, site);
    if (!spot) continue;
    let seq = cur.nextSeq;
    while (cur.units.some((u) => u.uid === `u-cq-${seq}`)) seq++;
    const hp = Math.round(d.maxHp * enemyHpMult(cur.scenario, scenarioDifficulty(cur.scenario)));
    const unit: UnitInstance = {
      uid: `u-cq-${seq}`, defId: d.id, faction: n.id, q: spot.q, r: spot.r, hp, maxHp: hp,
      morale: "normal", veterancy: 0, hasMoved: true, acted: true,
    };
    const g = freeGenerals()[0];
    if (g) unit.generalId = g;
    funds = { coins: funds.coins - cost(d).coins, alloy: funds.alloy - cost(d).alloy };
    count++;
    cur = {
      ...cur,
      nextSeq: seq + 1,
      units: [...cur.units, unit],
      enemyFunds: { ...cur.enemyFunds, [n.id]: { ...funds } },
    };
    produced.push({ uid: unit.uid, defId: d.id, faction: n.id, coord: { q: spot.q, r: spot.r } });
  }
  return cur;
}

/** 一个势力本回合开始时的准备：宣战、科技、升城、造兵 */
function prepareNation(state: GameState, f: FactionId): { state: GameState; produced: NonNullable<AiStepResult["produced"]>; upgraded: NonNullable<AiStepResult["upgraded"]> } {
  const produced: NonNullable<AiStepResult["produced"]> = [];
  const upgraded: NonNullable<AiStepResult["upgraded"]> = [];
  let cur = state;
  const n0 = nationOf(cur.scenario, f);
  if (n0 && !n0.eliminated) {
    cur = aiDiplomacy(cur, f, (key) => roll(cur.turn, f, key));
    cur = considerWar(cur, nationOf(cur.scenario, f)!);
    cur = researchAi(cur, nationOf(cur.scenario, f)!);
    const enemies = enemiesOf(cur, f);
    cur = upgradeCapitalAi(cur, nationOf(cur.scenario, f)!, enemies, upgraded);
    cur = produceAi(cur, nationOf(cur.scenario, f)!, enemies, produced);
  }
  const c = cur.scenario.conquest!;
  cur = { ...cur, scenario: { ...cur.scenario, conquest: { ...c, aiPrepared: [...c.aiPrepared, f] } } };
  return { state: cur, produced, upgraded };
}

// ───────────────────────── 部队行动 ─────────────────────────

interface Strike { target: UnitInstance; score: number; kill: boolean }

function bestStrike(attacker: UnitInstance, state: GameState, enemies: UnitInstance[], tiles: Map<string, HexTile>, tech: ReturnType<typeof combatTechOf>): Strike | null {
  const range = effectiveRange(attacker);
  let best: Strike | null = null;
  for (const t of enemies) {
    if (hexDistance(attacker, t) > range) continue;
    const fc = previewCombat(attacker, t, tiles, state.units, tech, undefined);
    if (!fc.canAttack) continue;
    const d = UNIT_DEFS[t.defId];
    const kill = fc.attackerDamageToDefender >= t.hp;
    const score = (kill ? 400 : 0) + (t.generalId ? 40 : 0) + (d.costCoins + d.costAlloy * 2) * 0.06 +
      fc.attackerDamageToDefender * 1.5 - fc.defenderCounterDamage * 0.9 + (1 - t.hp / t.maxHp) * 40;
    if (!best || score > best.score) best = { target: t, score, kill };
  }
  return best;
}

function capitalOf(state: GameState, f: FactionId): AxialCoord | null {
  const n = nationOf(state.scenario, f);
  if (!n) return null;
  const t = state.tiles.find((x) => x.q === n.capital.q && x.r === n.capital.r);
  return t && t.owner === f ? n.capital : null;
}

/** 选落脚点：抢城 > 能打 > 往目标推进；残血的往后撤 */
function chooseDest(unit: UnitInstance, state: GameState, enemies: UnitInstance[], tiles: Map<string, HexTile>, tech: ReturnType<typeof combatTechOf>): AxialCoord | null {
  const d = UNIT_DEFS[unit.defId];
  const here = tiles.get(key(unit));
  const capital = capitalOf(state, unit.faction);
  const threatsHome = capital ? enemies.filter((e) => hexDistance(e, capital) <= 6) : [];
  // 守首都：站在首都上的部队，敌人逼近时不出城
  if (capital && key(capital) === key(unit) && enemies.some((e) => hexDistance(e, unit) <= 8)) return null;
  // 首都空着、敌人在附近：离首都最近的地面部队回防
  const capitalEmpty = !!capital && !state.units.some((u) => u.hp > 0 && key(u) === key(capital));
  const homeGuard = capitalEmpty && threatsHome.length > 0 && isHomeGuard(unit, state, capital!);
  const reach = getReachableHexes(unit, tiles, state.units, state.scenario);
  if (!reach.size) return null;
  const field = distanceField(state, unit.faction, unit.defId);
  const wounded = unit.hp / unit.maxHp < 0.35 && passiveValue(unit, "steadfast") <= 0;
  const near = enemies.filter((e) => hexDistance(e, unit) <= (d.move + 6));
  const nearest = near.length ? near.reduce((m, e) => (hexDistance(e, unit) < hexDistance(m, unit) ? e : m)) : null;
  const candidates: AxialCoord[] = [{ q: unit.q, r: unit.r }, ...Array.from(reach.values(), (n) => n.coord)];
  let best: AxialCoord = unit;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const t = tiles.get(key(c))!;
    const moved = key(c) !== key(unit);
    const probe = { ...unit, q: c.q, r: c.r };
    let score = 0;
    const capture = moved && seizesGround(unit.defId) && isSiteTile(t) && !t.razed && canSeizeFrom(state.scenario, t.owner, unit.faction);
    if (capture) {
      const isCap = (state.scenario.conquest?.nations ?? []).some((n) => !n.eliminated && n.id === t.owner && key(n.capital) === key(t));
      score += isCap ? 3000 : t.owner === "neutral" ? 260 : 320 + cityLevel(t) * 50;
    }
    const strike = d.rangeMax >= 1 ? bestStrike(probe, state, enemies, tiles, tech) : null;
    if (strike) score += (strike.kill ? 500 : 120) + strike.score * 0.5;
    const fv = field.get(key(c));
    score -= (fv ?? 60) * 9;
    if (nearest && !strike) score -= Math.max(0, hexDistance(c, nearest) - Math.max(1, d.rangeMax)) * 6;
    if (threatsHome.length && capital && hexDistance(unit, capital) <= 8) score -= hexDistance(c, capital) * Math.min(40, 10 + threatsHome.length * 6);
    if (homeGuard && capital) score += key(c) === key(capital) ? 900 : -hexDistance(c, capital) * 60;
    score += TERRAIN_STYLES[t.terrain].defenseBonus * 0.4;
    const adjEnemies = near.filter((e) => hexDistance(e, c) === 1).length;
    if (d.rangeMax >= 2 && adjEnemies) score -= 180;
    if (wounded) {
      const danger = near.reduce((sum, e) => {
        const ed = UNIT_DEFS[e.defId];
        return sum + (hexDistance(e, c) <= ed.move + effectiveRange(e) ? ed.attack : 0);
      }, 0);
      score -= danger * 3;
      if (t.owner === unit.faction && isSiteTile(t)) score += 120;
    }
    // 自家城别一直占着：腾出来好造兵（首都守军除外）
    if (!moved && here && isSiteTile(here) && here.owner === unit.faction && !(capital && key(capital) === key(unit))) score -= 40;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return key(best) === key(unit) ? null : best;
}

/** 回防首都的部队：本势力离首都最近的两支能占地的地面部队 */
function isHomeGuard(unit: UnitInstance, state: GameState, capital: AxialCoord): boolean {
  if (!seizesGround(unit.defId) || UNIT_DEFS[unit.defId].category === "air") return false;
  const mates = state.units
    .filter((u) => u.hp > 0 && u.faction === unit.faction && !u.acted && seizesGround(u.defId) && UNIT_DEFS[u.defId].category !== "air")
    .sort((a, b) => hexDistance(a, capital) - hexDistance(b, capital) || a.uid.localeCompare(b.uid));
  return mates.slice(0, 2).some((u) => u.uid === unit.uid);
}

function endAction(state: GameState, uid: string): GameState {
  return { ...state, units: state.units.map((u) => (u.uid === uid ? { ...u, acted: true } : u)) };
}

/** 一支部队的行动：先看原地能不能打，不能就挑落脚点再打 */
function actUnit(state: GameState, unit: UnitInstance): { state: GameState; from: AxialCoord; to?: AxialCoord; attack?: AiStepResult["attackEvent"]; targetFaction?: FactionId } {
  const tiles = indexTiles(state.tiles);
  const tech = combatTechOf(state);
  const enemies = enemiesOf(state, unit.faction);
  const from = { q: unit.q, r: unit.r };
  const here = bestStrike(unit, state, enemies, tiles, tech);
  let cur = state;
  let actor = unit;
  let to: AxialCoord | undefined;
  const wounded = unit.hp / unit.maxHp < 0.35;
  if (!unit.hasMoved && (!here || !here.kill) && !(here && !wounded && UNIT_DEFS[unit.defId].rangeMax >= 2)) {
    const dest = chooseDest(unit, state, enemies, tiles, tech);
    if (dest) {
      cur = moveUnit(cur, unit.uid, dest);
      const after = cur.units.find((u) => u.uid === unit.uid);
      if (!after) return { state: cur, from, to: dest };
      actor = after;
      to = dest;
    }
  }
  if (cur.outcome !== "ongoing") return { state: cur, from, to };
  const tiles2 = to ? indexTiles(cur.tiles) : tiles;
  const enemies2 = to ? enemiesOf(cur, unit.faction) : enemies;
  const strike = actor.acted ? null : bestStrike(actor, cur, enemies2, tiles2, to ? combatTechOf(cur) : tech);
  if (strike) {
    const res = attackUnit(cur, actor.uid, strike.target.uid);
    return {
      state: endAction(res.state, actor.uid),
      from: to ?? from,
      to,
      targetFaction: strike.target.faction,
      attack: { from: to ?? from, to: { q: strike.target.q, r: strike.target.r }, defId: actor.defId, dealt: res.dealt, countered: res.countered, defenderKilled: res.defenderKilled },
    };
  }
  return { state: endAction(cur, actor.uid), from, to };
}

/** 玩家看不看得见：离玩家的部队或城不超过 VISIBLE_RANGE */
function visibleToPlayer(state: GameState, coords: AxialCoord[], range = VISIBLE_RANGE): boolean {
  const p = state.scenario.playerFaction;
  for (const c of coords) {
    for (const u of state.units) if (u.hp > 0 && u.faction === p && hexDistance(u, c) <= range) return true;
    for (const t of state.tiles) if (t.owner === p && isSiteTile(t) && hexDistance(t, c) <= range) return true;
  }
  return false;
}

/**
 * 这一步要不要在画面上播（播的时候镜头跟过去，和《世界征服者4》一样）：
 * 打到我方的、和我方交战的势力的每一步、各国之间任何地方的交火都播；
 * 大地图上后两种只播我方附近 BIG_MAP_SHOW_RANGE 格内的；
 * 中立势力只是挪位置的，贴着我方（2 格内）才播，免得一回合播一分钟。
 */
function worthShowing(state: GameState, f: FactionId, coords: AxialCoord[], attacked: boolean, hitsPlayer: boolean): boolean {
  if (hitsPlayer) return true;
  if (attacked || conquestRelation(state.scenario, f, state.scenario.playerFaction) === "war") {
    return !bigMap(state) || visibleToPlayer(state, coords, BIG_MAP_SHOW_RANGE);
  }
  return visibleToPlayer(state, coords, VISIBLE_RANGE - 2);
}

/** 下一支该动的部队：能当场歼灭的、远程能打的先动，再按离敌人由近到远 */
function nextUnit(state: GameState, pending: UnitInstance[]): UnitInstance {
  if (pending.length === 1) return pending[0];
  const enemies = enemiesOf(state, pending[0].faction);
  const tiles = indexTiles(state.tiles);
  const tech = combatTechOf(state);
  let best = pending[0];
  let bestScore = -Infinity;
  for (const u of pending) {
    const near = enemies.reduce((m, e) => Math.min(m, hexDistance(e, u)), 99);
    let score = -near;
    if (near <= effectiveRange(u)) {
      const s = bestStrike(u, state, enemies, tiles, tech);
      if (s) score += (s.kill ? 300 : 100) + UNIT_DEFS[u.defId].rangeMax * 10;
    }
    if (score > bestScore) {
      bestScore = score;
      best = u;
    }
  }
  return best;
}

/**
 * 电脑回合走一步（演播一步）。看不见的行动在这里一并算完；
 * 返回 done 时所有势力都动完了，界面接着推进到玩家回合。
 */
export function stepConquestAi(state: GameState): AiStepResult {
  rollSeed = state.scenario.conquest?.seed ?? 0;
  let cur = state;
  for (let i = 0; i < MAX_BATCH; i++) {
    if (cur.outcome !== "ongoing") return { done: true, state: cur };
    const c = cur.scenario.conquest!;
    const f = c.aiQueue[0];
    if (!f) return { done: true, state: cur };
    const n = nationOf(cur.scenario, f);
    if (!n || n.eliminated) {
      cur = { ...cur, scenario: { ...cur.scenario, conquest: { ...c, aiQueue: c.aiQueue.slice(1) } } };
      continue;
    }
    if (!c.aiPrepared.includes(f)) {
      const prep = prepareNation(cur, f);
      cur = prep.state;
      const shown = [...prep.produced.map((p) => p.coord), ...prep.upgraded.map((u) => u.coord)];
      // 和我方交战的势力出兵、升城都播（镜头跟过去）；别的势力只在我方看得见的地方播
      const atWar = conquestRelation(cur.scenario, f, cur.scenario.playerFaction) === "war";
      if (shown.length && ((atWar && (!bigMap(cur) || visibleToPlayer(cur, shown, BIG_MAP_SHOW_RANGE))) || visibleToPlayer(cur, shown, VISIBLE_RANGE - 2))) {
        return { done: false, state: cur, produced: prep.produced.length ? prep.produced : undefined, upgraded: prep.upgraded.length ? prep.upgraded : undefined };
      }
      continue;
    }
    const pending = cur.units.filter((u) => u.faction === f && alive(u) && !u.acted);
    if (!pending.length) {
      cur = { ...cur, scenario: { ...cur.scenario, conquest: { ...c, aiQueue: c.aiQueue.slice(1) } } };
      continue;
    }
    const unit = nextUnit(cur, pending);
    const act = actUnit(cur, unit);
    // 保险：这支部队无论如何都算动过了
    cur = act.state.units.some((u) => u.uid === unit.uid && !u.acted) ? endAction(act.state, unit.uid) : act.state;
    const coords = [act.from, ...(act.to ? [act.to] : []), ...(act.attack ? [act.attack.to] : [])];
    const hitsPlayer = act.targetFaction === cur.scenario.playerFaction;
    if ((act.to || act.attack) && worthShowing(cur, f, coords, !!act.attack, hitsPlayer)) {
      return {
        done: false,
        state: cur,
        actedUnitCoord: act.to ?? act.from,
        ...(act.to ? { movedFrom: act.from, movedTo: act.to } : {}),
        ...(act.attack ? { attackEvent: act.attack } : {}),
      };
    }
  }
  return { done: false, state: cur };
}

/**
 * 让电脑替某个势力走完整个回合（模拟和“托管”用）：玩家势力的钱和科技点临时挪进电脑国库，走完再挪回来。
 */
export function runNationAi(state: GameState, f: FactionId): GameState {
  const isPlayer = f === state.scenario.playerFaction;
  rollSeed = state.scenario.conquest?.seed ?? 0;
  let cur = state;
  if (isPlayer) {
    // 404 的复活：先在避难所把阵亡的部队拉回来（贵的先）
    const shelters = cur.tiles.filter((t) => t.owner === f && t.terrain === "shelter");
    for (const entry of [...cur.fallenRespawnPool].sort((a, b) => b.respawnCostCoins - a.respawnCostCoins)) {
      for (const sh of shelters) {
        const next = respawnFallenUnit(cur, entry.uid, sh);
        if (next !== cur) {
          cur = next;
          break;
        }
      }
    }
    cur = { ...cur, enemyFunds: { ...cur.enemyFunds, [f]: { coins: cur.resources.coins, alloy: cur.resources.alloy } } };
    cur = setNation(cur, f, { techPoints: cur.resources.tech, techLevels: techLevelsOf(cur) });
  }
  cur = prepareNation(cur, f).state;
  for (let i = 0; i < 400 && cur.outcome === "ongoing"; i++) {
    const pending = cur.units.filter((u) => u.faction === f && alive(u) && !u.acted);
    if (!pending.length) break;
    const unit = nextUnit(cur, pending);
    const act = actUnit(cur, unit);
    cur = act.state.units.some((u) => u.uid === unit.uid && !u.acted) ? endAction(act.state, unit.uid) : act.state;
  }
  if (isPlayer) {
    const funds = cur.enemyFunds?.[f] ?? { coins: 0, alloy: 0 };
    const n = nationOf(cur.scenario, f);
    const { [f]: _drop, ...rest } = cur.enemyFunds ?? {};
    cur = { ...cur, enemyFunds: rest, resources: { ...cur.resources, coins: funds.coins, alloy: funds.alloy, tech: n?.techPoints ?? cur.resources.tech },
      techLevels: { ...techLevelsOf(cur), ...(n?.techLevels ?? {}) } };
    cur = syncPlayerGen(cur);
  }
  return cur;
}
