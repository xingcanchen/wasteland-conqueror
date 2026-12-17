import { enemyHpMult, scenarioDifficulty } from "./difficulty";
import { effectiveRange, passiveValue } from "./passives";
import { coordKey, hexDistance, hexNeighbors } from "./hexMath";
import { previewCombat } from "./combat";
import { CITY_UPGRADES, cityLevel, combatTechOf, fortificationPct, holdsAsOwn, tileIncome } from "./development";
import { TIER_NUMERAL } from "../data/settlements";
import { getReachableHexes } from "./pathfinding";
import { appendLog, attackUnit, indexTilesCached as indexTiles, moveUnit, type GameState } from "./gameState";
import { UNIT_DEFS, UNIQUE_UNIT_IDS, seizesGround } from "../data/roster";
import { TERRAIN_STYLES } from "../styles/palette";
import { ALLY_FACTION, isFriendlySide } from "./sides";
import type { AxialCoord, FactionId, UnitInstance } from "./types";
import { stepConquestAi } from "./conquest/ai";

export interface AiTurnSummary { state: GameState; actionsCount: number }
export interface AiStepResult {
  upgraded?: { faction: FactionId; coord: AxialCoord; level: number }[];
  done: boolean;
  state: GameState;
  produced?: { uid: string; defId: string; faction: FactionId; coord: AxialCoord }[];
  actedUnitCoord?: AxialCoord;
  movedFrom?: AxialCoord;
  movedTo?: AxialCoord;
  attackEvent?: {
    from: AxialCoord; to: AxialCoord; defId: string;
    dealt: number; countered: number; defenderKilled: boolean;
  };
}
const key = (c: AxialCoord) => coordKey(c.q, c.r);
const distanceTo = (c: AxialCoord, targets: AxialCoord[]) =>
  targets.reduce((d, t) => Math.min(d, hexDistance(c, t)), Infinity);
/** 玩家一边（玩家 + 友军）的在场部队：敌军的攻击对象 */
const friendlies = (s: GameState) => s.units.filter(u => u.hp > 0 && !u.dormant && isFriendlySide(s.scenario, u.faction));

/**
 * 一方 AI 眼里的战场：敌军打玩家和友军；友军打敌军。两边共用同一套打分。
 * guard：本方必须守的目标格（只有敌军守关卡 capture 目标）；
 * protect：敌人靠近这些格时优先打；push：要去抢的格。
 */
type AiSideId = "enemy" | "allies";
interface SideView {
  id: AiSideId;
  opponents: UnitInstance[];
  /** 这个归属的城/工事是要抢、要拆的 */
  isOpponentOwner: (f: FactionId) => boolean;
  guard: AxialCoord[];
  protect: AxialCoord[];
  push: AxialCoord[];
  /** 移动时往这些地方靠 */
  goals: AxialCoord[];
}

function sideView(state: GameState, id: AiSideId): SideView {
  const sc = state.scenario;
  const tileOwner = (c: AxialCoord) => state.tiles.find(t => key(t) === key(c))?.owner;
  const required = sc.objectives.filter(o => !o.optional);
  const captureCoords = required.filter(o => o.type === "capture").flatMap(o => o.targetCoords ?? []);
  // 被剧情炸平的坚守点已经丢了，谁也不再往那儿挤
  const surviveCoords = required.filter(o => o.type === "survive").flatMap(o => o.targetCoords ?? [])
    .filter(c => !state.tiles.find(t => key(t) === key(c))?.razed);
  const shelters = state.tiles.filter(t => t.owner === sc.playerFaction && t.terrain === "shelter");
  if (id === "enemy") {
    const opponents = friendlies(state);
    const guard = captureCoords.filter(c => sc.hostileFactions.includes(tileOwner(c) as FactionId));
    const push = [...surviveCoords, ...shelters];
    const isOpponentOwner = (f: FactionId) => isFriendlySide(sc, f);
    return { id, opponents, isOpponentOwner, guard, protect: guard, push,
      goals: [...opponents, ...push, ...state.tiles.filter(t => isOpponentOwner(t.owner) && t.terrain === "city")] };
  }
  const opponents = state.units.filter(u => u.hp > 0 && !u.dormant && sc.hostileFactions.includes(u.faction));
  const held = captureCoords.filter(c => { const o = tileOwner(c); return !!o && isFriendlySide(sc, o); });
  const push = captureCoords.filter(c => { const o = tileOwner(c); return !o || !isFriendlySide(sc, o); });
  // 友军只抢、只拆敌对阵营的城和工事；中立城留给玩家
  return { id, opponents, isOpponentOwner: f => sc.hostileFactions.includes(f), guard: [],
    protect: [...surviveCoords, ...shelters, ...held], push,
    goals: [...opponents, ...push, ...state.tiles.filter(t => sc.hostileFactions.includes(t.owner) && t.terrain === "city")] };
}

/** Immutable, deterministic and idempotent, including saves predating production. */
export function runEnemyProduction(state: GameState): { state: GameState; produced: AiStepResult["produced"]; upgraded?: AiStepResult["upgraded"] } {
  const produced: NonNullable<AiStepResult["produced"]> = [];
  const upgraded: NonNullable<AiStepResult["upgraded"]> = [];
  if (state.outcome !== "ongoing" || !state.scenario.enemyProduction?.length || state.enemyProductionTurn === state.turn)
    return { state, produced };
  let cur: GameState = { ...state, enemyProductionTurn: state.turn,
    enemyFunds: { ...state.enemyFunds }, enemyProducedCount: { ...state.enemyProducedCount } };
  // 敌军按玩家和友军的兵种组成挑克制兵种
  const opposition = friendlies(state);
  for (const rule of state.scenario.enemyProduction) {
    if (!state.scenario.hostileFactions.includes(rule.faction) || productionEnded(state, rule.faction)) continue;
    // The rule's active interval covers both income and recruitment.
    if (state.turn < (rule.fromTurn ?? 1) || state.turn > (rule.untilTurn ?? Infinity)) continue;
    const funds = { ...(cur.enemyFunds?.[rule.faction] ?? rule.startingFunds) };
    for (const t of cur.tiles) if (t.owner === rule.faction) {
      const income = tileIncome(t);
      funds.coins += income.coins * (rule.incomeMultiplier ?? 1);
      funds.alloy += income.alloy * (rule.incomeMultiplier ?? 1);
    }
    cur = { ...cur, enemyFunds: { ...cur.enemyFunds, [rule.faction]: funds } };
    let count = cur.enemyProducedCount?.[rule.faction] ?? 0;
    let alive = cur.units.filter(u => u.hp > 0 && u.faction === rule.faction).length;
    const appeared = new Set([...state.scenario.units, ...(state.scenario.events ?? []).flatMap(e => e.spawnUnits ?? [])]
      .filter(u => u.faction === rule.faction).map(u => u.defId));
    const choices = rule.unitIds.map(id => UNIT_DEFS[id]).filter(d => d && !d.isElite && !UNIQUE_UNIT_IDS.has(d.id) && appeared.has(d.id) &&
      Number(d.minEra ?? 211) <= Number(state.scenario.era) && d.category !== "naval");
    const capital = cur.tiles.filter(t => t.owner === rule.faction && t.terrain === "city")
      .sort((a, b) => cityLevel(b) - cityLevel(a) || Number(!!b.isKeyObjective) - Number(!!a.isKeyObjective) || a.q - b.q || a.r - b.r)[0];
    if (capital && cityLevel(capital) < 4 && capital.lastUpgradeTurn !== cur.turn &&
      !upgraded.some(u => u.faction === rule.faction) && choices.length &&
      !opposition.some(u => UNIT_DEFS[u.defId]?.category !== "air" && UNIT_DEFS[u.defId]?.category !== "naval" && hexDistance(u, capital) <= 3)) {
      const level = (cityLevel(capital) + 1) as 2 | 3 | 4;
      const cost = CITY_UPGRADES[level];
      // Reserve both resources so upgrading never prevents the most expensive recruitment.
      const reserveCoins = Math.max(...choices.map(d => d.costCoins));
      const reserveAlloy = Math.max(...choices.map(d => d.costAlloy));
      if (funds.coins >= cost.coins + reserveCoins && funds.alloy >= cost.alloy + reserveAlloy) {
        funds.coins -= cost.coins; funds.alloy -= cost.alloy;
        cur = { ...cur, tiles: cur.tiles.map(t => t === capital ? { ...t, cityLevel: level, lastUpgradeTurn: cur.turn } : t),
          enemyFunds: { ...cur.enemyFunds, [rule.faction]: { ...funds } },
          ...appendLog(cur, `敌军将${capital.label ?? "主城"}升至繁荣 ${TIER_NUMERAL[level]}`, "enemy") };
        upgraded.push({ faction: rule.faction, coord: { q: capital.q, r: capital.r }, level });
      }
    }
    // Pick the desired counter BEFORE affordability. Saving for it prevents cheap-unit starvation.
    const score = (d: typeof choices[number]) => {
      const air = opposition.filter(u => UNIT_DEFS[u.defId]?.category === "air").length;
      const armor = opposition.filter(u => UNIT_DEFS[u.defId]?.category === "armor").length;
      const infantry = opposition.filter(u => UNIT_DEFS[u.defId]?.category === "infantry").length;
      return d.attack + (air && d.category === "aa_special" ? 150 : 0) +
        armor * (d.category === "artillery" ? 16 : d.attack * .12) +
        infantry * (d.category === "artillery" || d.category === "armor" ? 8 : 150 / Math.max(1, d.costCoins)) -
        cur.units.filter(u => u.hp > 0 && u.faction === rule.faction && u.defId === d.id).length * 8;
    };
    choices.sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
    const sites = cur.tiles.filter(t => t.owner === rule.faction && (t.terrain === "city" || t.terrain === "shelter") &&
      !cur.units.some(u => u.hp > 0 && key(u) === key(t)))
      .sort((a, b) => distanceTo(a, opposition) - distanceTo(b, opposition) || a.q - b.q || a.r - b.r);
    // At most one per free site per turn; limits apply to the faction across all sites.
    for (const site of sites) {
      if (alive >= (rule.maxAlive ?? Infinity) || count >= (rule.maxProduced ?? Infinity)) break;
      choices.sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
      const d = choices[0];
      if (!d || funds.coins < d.costCoins || funds.alloy < d.costAlloy) break;
      let seq = cur.nextSeq;
      while (cur.units.some(u => u.uid === `u-ai-${seq}`)) seq++;
      // 现场造的兵和开局、剧情部队一样：全局倍率 × 本关微调
      const hp = Math.round(d.maxHp * enemyHpMult(state.scenario, scenarioDifficulty(state.scenario)));
      const unit: UnitInstance = { uid: `u-ai-${seq}`, defId: d.id, faction: rule.faction,
        q: site.q, r: site.r, hp, maxHp: hp, morale: "normal", veterancy: 0, hasMoved: true, acted: true };
      funds.coins -= d.costCoins; funds.alloy -= d.costAlloy;
      count++; alive++;
      cur = { ...cur, units: [...cur.units, unit],
        enemyFunds: { ...cur.enemyFunds, [rule.faction]: { ...funds } },
        enemyProducedCount: { ...cur.enemyProducedCount, [rule.faction]: count },
        ...appendLog({ ...cur, nextSeq: seq + 1 }, `敌军在 ${site.label ?? "据点"} 整备了新的 ${d.name}`, "enemy") };
      produced.push({ uid: unit.uid, defId: d.id, faction: rule.faction, coord: { q: site.q, r: site.r } });
    }
  }
  return { state: cur, produced, ...(upgraded.length ? { upgraded } : {}) };
}

/** 剧情宣布某方投降或停火后，该方不再造兵。 */
function productionEnded(state: GameState, faction: FactionId) {
  return (state.scenario.events ?? []).some(e => e.endProductionFactions?.includes(faction) && state.triggeredEvents.includes(e.id));
}

function bestTarget(attacker: UnitInstance, state: GameState, side: SideView) {
  const tiles = indexTiles(state.tiles);
  let best: { target: UnitInstance; score: number; kill: boolean } | null = null;
  for (const target of side.opponents) {
    const fc = previewCombat(attacker, target, tiles, state.units, combatTechOf(state), state.scenario.playerFaction);
    if (!fc.canAttack) continue;
    const d = UNIT_DEFS[target.defId];
    const kill = fc.attackerDamageToDefender >= target.hp;
    const score = (kill ? 10000 : 0) + (target.generalId ? 45 : 0) + (d.isElite ? 45 : 0) +
      (d.costCoins + d.costAlloy * 2) * .08 + fc.attackerDamageToDefender * 1.4 - fc.defenderCounterDamage * .7 +
      (1 - target.hp / target.maxHp) * 60 + (distanceTo(target, side.protect) <= 3 ? 80 : 0) +
      (distanceTo(target, side.push) <= 2 ? 65 : 0);
    if (!best || score > best.score) best = { target, score, kill };
  }
  return best;
}

/** Next-turn opponent movement resets flags; use the same terrain/ZOC rules as real movement. */
function threatMap(unit: UnitInstance, state: GameState, side: SideView) {
  const tiles = indexTiles(state.tiles);
  const threat = new Map<string, { damage: number; melee: boolean }>();
  for (const p of side.opponents) {
    const d = UNIT_DEFS[p.defId];
    const positions = [p, ...Array.from(getReachableHexes({ ...p, acted: false, hasMoved: false }, tiles, state.units, state.scenario).values(), n => n.coord)];
    for (const tile of state.tiles) {
      let damage = 0;
      let melee = false;
      for (const pos of positions) {
        const dist = hexDistance(pos, tile);
        if (d.rangeMax === 1 && dist === 1) melee = true;
        if (dist < d.rangeMin || dist > effectiveRange(p)) continue;
        // Forecast only the best strike by each player, not one strike per reachable position.
        damage = Math.max(damage, previewCombat({ ...p, ...pos }, { ...unit, q: tile.q, r: tile.r }, tiles, state.units, combatTechOf(state), state.scenario.playerFaction).attackerDamageToDefender);
      }
      if (damage || melee) {
        const prev = threat.get(key(tile));
        threat.set(key(tile), { damage: damage + (prev?.damage ?? 0), melee: melee || !!prev?.melee });
      }
    }
  }
  return threat;
}

/** 友军当前有效的任务：attack 的目标格已归我方且附近没有敌人时，任务完成，改按默认行为 */
function activeOrder(unit: UnitInstance, state: GameState, side: SideView): UnitInstance["aiOrder"] {
  const order = unit.aiOrder;
  if (side.id !== "allies" || !order) return undefined;
  if (order.kind === "attack") {
    const owner = state.tiles.find(t => key(t) === key(order.target))?.owner;
    if (owner && isFriendlySide(state.scenario, owner) && distanceTo(order.target, side.opponents) > 2) return undefined;
  }
  return order;
}

/** 坚守任务的友军正站在要守的城/避难所上（关卡要守、要拿的格子，或驻地中心）：钉在城里，只原地开火 */
function holdsPost(unit: UnitInstance, state: GameState, side: SideView): boolean {
  if (side.id !== "allies" || !unit.anchor) return false;
  const tile = state.tiles.find(t => key(t) === key(unit));
  if (!tile || (tile.terrain !== "city" && tile.terrain !== "shelter") || !isFriendlySide(state.scenario, tile.owner)) return false;
  return key(unit.anchor) === key(unit) || side.protect.some(c => key(c) === key(unit));
}

function chooseMove(unit: UnitInstance, state: GameState, retreat: boolean, side: SideView): AxialCoord | null {
  if (holdsPost(unit, state, side)) return null;
  const tiles = indexTiles(state.tiles);
  const reachable = getReachableHexes(unit, tiles, state.units, state.scenario);
  const order = activeOrder(unit, state, side);
  const leaders = state.units.filter(u => u.hp > 0 && u.faction === state.scenario.playerFaction);
  // Assign each held capture objective a nearest living ground guard, stable on ties.
  const guarded = side.guard.filter(c => {
    const guards = state.units.filter(u => u.hp > 0 && u.faction === unit.faction && !u.dormant && UNIT_DEFS[u.defId]?.category !== "air")
      .sort((a, b) => hexDistance(a, c) - hexDistance(b, c) || a.uid.localeCompare(b.uid));
    return guards[0]?.uid === unit.uid;
  });
  const targets = order?.kind === "attack" ? [order.target, ...side.opponents] : side.goals;
  if (!targets.length && !retreat && order?.kind !== "follow") return null;
  const danger = threatMap(unit, state, side);
  const d = UNIT_DEFS[unit.defId];
  const needsProductionSite = state.scenario.enemyProduction?.some(rule =>
    rule.faction === unit.faction && !productionEnded(state, rule.faction) && state.turn >= (rule.fromTurn ?? 1) && state.turn <= (rule.untilTurn ?? Infinity) &&
    (state.enemyProducedCount?.[unit.faction] ?? 0) < (rule.maxProduced ?? Infinity) &&
    state.units.filter(u => u.hp > 0 && u.faction === unit.faction).length < (rule.maxAlive ?? Infinity) &&
    rule.unitIds.some(id => {
      const def = UNIT_DEFS[id];
      const funds = state.enemyFunds?.[unit.faction] ?? rule.startingFunds;
      return def && !def.isElite && !UNIQUE_UNIT_IDS.has(def.id) && funds.coins >= def.costCoins && funds.alloy >= def.costAlloy;
    }));
  const currentTile = tiles.get(key(unit));
  const vacateSite = needsProductionSite && currentTile?.owner === unit.faction &&
    (currentTile.terrain === "city" || currentTile.terrain === "shelter");
  const mates = state.units.filter(u => u.hp > 0 && u.faction === unit.faction && u.uid !== unit.uid);
  let candidates = [{ q: unit.q, r: unit.r }, ...Array.from(reachable.values(), n => n.coord)];
  if (order?.kind === "attack" && !retreat) {
    // 进攻任务：不往回走
    const now = hexDistance(unit, order.target);
    candidates = candidates.filter(c => hexDistance(c, order.target) <= now);
  }
  if (order?.kind === "follow" && leaders.length) {
    // 跟随任务：留在最近的玩家部队 2 格内；够不着就尽量靠近
    const near = candidates.filter(c => distanceTo(c, leaders) <= 2);
    if (near.length) candidates = near;
    else {
      const closest = Math.min(...candidates.map(c => distanceTo(c, leaders)));
      candidates = candidates.filter(c => distanceTo(c, leaders) === closest);
    }
  }
  if (unit.anchor) {
    // 驻守单位只在驻地范围内活动；被挤出范围时先往回走
    const anchor = unit.anchor;
    const inRange = candidates.filter(c => hexDistance(c, anchor) <= anchor.radius);
    if (inRange.length) candidates = inRange;
    else {
      const nearest = Math.min(...candidates.map(c => hexDistance(c, anchor)));
      candidates = candidates.filter(c => hexDistance(c, anchor) === nearest);
    }
  }
  const safe = candidates.filter(c => !danger.get(key(c))?.melee && distanceTo(c, side.opponents) > 1);
  const pool = d.rangeMax >= 2 && safe.length ? safe : candidates;
  let best = unit as AxialCoord;
  let bestScore = -Infinity;
  for (const c of pool) {
    const tile = tiles.get(key(c))!;
    const risk = danger.get(key(c));
    const attack = bestTarget({ ...unit, ...c }, state, side);
    // 原地不动占不了城：只有走进去才算
    const capture = seizesGround(unit.defId) && key(c) !== key(unit) && side.isOpponentOwner(tile.owner) && (tile.terrain === "city" || tile.terrain === "shelter") && !tile.razed;
    const cover = TERRAIN_STYLES[tile.terrain].defenseBonus + fortificationPct(tile, { ...unit, ...c }, state.scenario.playerFaction);
    const demolishBonus = seizesGround(unit.defId) && !!tile.structure && side.isOpponentOwner(tile.structure.faction) ? 40 : 0;
    const adjacentAllies = hexNeighbors(c).filter(n => mates.some(a => key(a) === key(n))).length;
    // 进攻任务往目标推；跟随任务贴近玩家部队
    const orderPull = order?.kind === "attack" ? -hexDistance(c, order.target) * 25
      : order?.kind === "follow" && leaders.length ? -distanceTo(c, leaders) * 5 : 0;
    const guardPenalty = guarded.reduce((sum, g) => sum + hexDistance(c, g) * 180, 0);
    const ownCover = holdsAsOwn(tile.owner, unit, state.scenario.playerFaction) && ["city", "shelter", "forest", "ruins"].includes(tile.terrain);
    // Keep the guard within one hex while freeing the recruitment tile for next turn.
    const stagingBonus = vacateSite && hexDistance(c, unit) === 1 ? 220 : 0;
    const score = retreat
      ? -(risk?.damage ?? 0) * 12 + (ownCover ? 25 : 0) + cover * .5 + Math.min(10, distanceTo(c, side.opponents)) * 3
      : stagingBonus + demolishBonus + (attack ? (attack.kill ? 1200 : 85) + attack.score * .04 : 0) + (capture ? 180 : 0) + cover * .4 -
        (targets.length ? Math.abs(distanceTo(c, targets) - Math.max(1, d.rangeMax)) * 16 : 0) - (risk?.damage ?? 0) * .35 -
        (d.rangeMax >= 2 && risk?.melee ? 200 : 0) - adjacentAllies * 5 - guardPenalty + orderPull;
    if (score > bestScore) { bestScore = score; best = c; }
  }
  return key(best) === key(unit) ? null : best;
}

/** 敌军走一步：先造兵，再逐个行动；只动本关敌对阵营的部队 */
export function stepSingleEnemyAi(state: GameState): AiStepResult {
  if (state.outcome !== "ongoing") return { done: true, state };
  // 纪年征服：各电脑势力轮流行动，走单独的 AI
  if (state.scenario.conquest) return stepConquestAi(state);
  if (state.scenario.enemyProduction?.length && state.enemyProductionTurn !== state.turn) {
    const production = runEnemyProduction(state);
    return { done: false, ...production };
  }
  const pending = state.units.filter(u => u.hp > 0 && state.scenario.hostileFactions.includes(u.faction) && !u.acted && !u.dormant);
  return stepSide(state, pending, sideView(state, "enemy"));
}

/** 友军走一步：不造兵、不升城，按任务（坚守/进攻/跟随）行动 */
export function stepSingleAllyAi(state: GameState): AiStepResult {
  if (state.outcome !== "ongoing") return { done: true, state };
  const pending = state.units.filter(u => u.hp > 0 && u.faction === ALLY_FACTION && !u.acted && !u.dormant);
  return stepSide(state, pending, sideView(state, "allies"));
}

function stepSide(state: GameState, pending: UnitInstance[], side: SideView): AiStepResult {
  if (!pending.length) return { done: true, state };
  // Existing firing solutions first, artillery before melee; killing blows outrank all other fire.
  const ranked = pending.map(u => ({ u, target: bestTarget(u, state, side) }));
  ranked.sort((a, b) => Number(!!b.target?.kill) - Number(!!a.target?.kill) || Number(!!b.target) - Number(!!a.target) ||
    UNIT_DEFS[b.u.defId].rangeMax - UNIT_DEFS[a.u.defId].rangeMax);
  let next = ranked[0];
  if (!next.target) {
    // Movers that can fire afterwards precede units that can only advance.
    next = ranked.find(({ u }) => !u.hasMoved && Array.from(getReachableHexes(u, indexTiles(state.tiles), state.units, state.scenario).values())
      .some(n => bestTarget({ ...u, ...n.coord }, state, side))) ?? next;
  }
  const unit = next.u;
  const from = { q: unit.q, r: unit.r };
  const wounded = unit.hp / unit.maxHp < .35 && !next.target?.kill;
  const seekKill = wounded && !unit.hasMoved && Array.from(getReachableHexes(unit, indexTiles(state.tiles), state.units, state.scenario).values())
    .some(n => bestTarget({ ...unit, ...n.coord }, state, side)?.kill);
  const retreat = wounded && !seekKill && passiveValue(unit, "steadfast") <= 0;
  if (!unit.hasMoved && (!next.target || retreat || seekKill)) {
    const dest = chooseMove(unit, state, retreat, side);
    if (dest) {
      let moved = moveUnit(state, unit.uid, dest);
      const after = moved.units.find(u => u.uid === unit.uid);
      if (retreat || !after || !bestTarget(after, moved, sideView(moved, side.id))) moved = endAction(moved, unit.uid);
      return { done: false, state: moved, actedUnitCoord: dest, movedFrom: from, movedTo: dest };
    }
  }
  if (next.target) {
    const target = next.target.target;
    const res = attackUnit(state, unit.uid, target.uid);
    return { done: false, state: res.state, actedUnitCoord: from, attackEvent: {
      from, to: { q: target.q, r: target.r }, defId: unit.defId,
      dealt: res.dealt, countered: res.countered, defenderKilled: res.defenderKilled } };
  }
  return { done: false, state: endAction(state, unit.uid), actedUnitCoord: from };
}
function endAction(state: GameState, uid: string): GameState {
  return { ...state, units: state.units.map(u => u.uid === uid ? { ...u, acted: true } : u) };
}
function runTurn(initialState: GameState, step: (s: GameState) => AiStepResult): AiTurnSummary {
  let state = initialState;
  let actionsCount = 0;
  // Each initial unit has at most a movement and an attack, plus the production step.
  const limit = initialState.units.length * 2 + 100;
  while (state.outcome === "ongoing" && actionsCount < limit) {
    const res = step(state);
    state = res.state;
    if (res.done) break;
    actionsCount++;
  }
  return { state, actionsCount };
}
export function runEnemyAiTurn(initialState: GameState): AiTurnSummary {
  return runTurn(initialState, stepSingleEnemyAi);
}
/** 友军回合：玩家回合之后、敌军回合之前 */
export function runAlliesAiTurn(initialState: GameState): AiTurnSummary {
  return runTurn(initialState, stepSingleAllyAi);
}
/** 本关有没有在场的友军（没有就跳过友军回合） */
export function hasActiveAllies(state: GameState): boolean {
  return state.units.some(u => u.hp > 0 && u.faction === ALLY_FACTION && !u.dormant);
}
