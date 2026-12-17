import { effectiveMove, effectiveRange, passiveValue } from "../passives";
import { UNIT_DEFS, GENERAL_DEFS, seizesGround } from "../../data/roster";
import { attackUnit, assignGeneralToUnit, getAvailablePlayerGenerals, indexTiles, moveUnit, recruitUnit, respawnFallenUnit, type GameState } from "../gameState";
import { previewCombat } from "../combat";
import { combatTechOf, researchTech } from "../development";
import { coordKey, hexDistance } from "../hexMath";
import { getReachableHexes } from "../pathfinding";
import { isFriendlySide } from "../sides";
import type { AxialCoord, FactionId, UnitInstance } from "../types";

export function seededRandom(seed: number): () => number {
  let x = seed >>> 0;
  return () => { x += 0x6D2B79F5; let t = Math.imul(x ^ x >>> 15, 1 | x); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const key = (c: AxialCoord) => coordKey(c.q, c.r);
const enemies = (s: GameState) => s.units.filter(u => u.hp > 0 && !u.dormant && s.scenario.hostileFactions.includes(u.faction));
function shot(u: UnitInstance, s: GameState) {
  const tiles = indexTiles(s.tiles), tech = combatTechOf(s);
  const named = s.scenario.objectives.filter(o => !o.optional).flatMap(o => o.targetUnitUids ?? []);
  return enemies(s).map(t => {
    const p = previewCombat(u, t, tiles, s.units, tech, s.scenario.playerFaction);
    return { t, p, score: (p.attackerDamageToDefender >= t.hp ? 10000 : 0) + p.attackerDamageToDefender * 3 - p.defenderCounterDamage * 1.3 + (named.includes(t.uid) ? 80 : 0) };
  }).filter(t => t.p.canAttack).sort((a, b) => b.score - a.score)[0];
}
/** Uses legal engine actions only. RNG is isolated from the deterministic engine. */
export function runAutoPlayerTurn(initial: GameState, random: () => number, observe: (before: GameState, after: GameState) => void = () => {}): GameState {
  let s = initial;
  const player = s.scenario.playerFaction;
  // 友军占下的格子不用再去抢
  const friendly = (f: FactionId | undefined) => !!f && isFriendlySide(s.scenario, f);
  const units = s.units.filter(u => u.faction === player && !u.dormant && !u.acted)
    .map(u => ({ uid: u.uid, score: (shot(u, s)?.score ?? 0) + effectiveRange(u) + random() * .1 }))
    .sort((a, b) => b.score - a.score);
  for (const { uid } of units) for (let action = 0; action < 2; action++) {
    if (s.outcome !== "ongoing") break;
    let u = s.units.find(u => u.uid === uid);
    if (!u || u.acted) break;
    const targets: AxialCoord[] = [];
    for (const o of s.scenario.objectives.filter(o => !o.optional)) {
      if (o.type === "capture") targets.push(...(o.targetCoords ?? []).filter(c => !friendly(s.tiles.find(t => key(t) === key(c))?.owner)));
      if (o.type === "eliminate") targets.push(...enemies(s).filter(e => o.targetUnitUids?.includes(e.uid)));
      // 写了前置剧情的坚守：剧情都发生了就算守完，部队不再被它拴在原地（例如反攻哨响后压上去）
      const heldToStory = !!o.untilEventIds?.length && o.untilEventIds.every(id => s.triggeredEvents.includes(id));
      if (o.type === "survive" && !heldToStory && !o.wholeBattle) targets.push(...(o.targetCoords ?? []).filter(c => !s.tiles.find(t => key(t) === key(c))?.razed));
    }
    // 要护送撤离的部队只管往撤离点走
    const exits = s.scenario.objectives.filter(o => o.type === "evacuate" && o.targetUnitUids?.includes(uid) &&
      (o.afterEventIds ?? []).every(id => s.triggeredEvents.includes(id))).flatMap(o => o.targetCoords ?? []);
    if (exits.length) targets.splice(0, targets.length, ...exits);
    // Capture-triggered reinforcements and undefended cities matter even without a capture objective.
    if (!targets.length) targets.push(...enemies(s));
    const distance = (c: AxialCoord) => Math.min(...targets.map(t => hexDistance(c, t)), 100);
    // 必须保住的部队（主要目标里的保护）更怕挨打，掉到六成血就往后撤
    const guarded = s.scenario.objectives.some(o => o.type === "protect" && !o.optional && o.targetUnitUids?.includes(uid));
    const tiles = indexTiles(s.tiles), tech = combatTechOf(s);
    const choices = [u, ...Array.from(getReachableHexes(u, tiles, s.units, s.scenario).values(), n => n.coord)];
    let best: AxialCoord = u, bestScore = -Infinity;
    for (const c of choices) {
      const moved = { ...u, q: c.q, r: c.r }, hit = shot(moved, s);
      const tile = tiles.get(key(c))!;
      const incoming = enemies(s).reduce((sum, e) => {
        const dist = hexDistance(c, e), d = UNIT_DEFS[e.defId];
        if (dist > effectiveMove(e) + effectiveRange(e)) return sum;
        return sum + (dist <= effectiveRange(e) && dist >= d.rangeMin
          ? previewCombat(e, moved, tiles, s.units, tech, s.scenario.playerFaction).attackerDamageToDefender : d.attack * .22);
      }, 0);
      const wounded = u.hp / u.maxHp < (guarded ? .6 : .3) && passiveValue(u, "steadfast") <= 0;
      const capture = seizesGround(u.defId) && !friendly(tile.owner) && ["city", "shelter"].includes(tile.terrain) && !tile.razed;
      const ownSite = tile.owner === player && ["city", "shelter"].includes(tile.terrain);
      // 占不了地的部队（飞机、火炮）不停在还没拿下的占领目标上，免得堵住能占领的步兵
      const blocksGoal = !seizesGround(u.defId) && !friendly(tile.owner) && targets.some(t => key(t) === key(c));
      const score = (key(c) !== key(u) && exits.some(e => key(e) === key(c)) ? 5000 : 0) + (hit && !exits.length ? (hit.score >= 10000 ? 1600 : 80 + hit.score * .15) : 0)
        + (capture ? 130 : 0) - distance(c) * (guarded ? 20 : 28) - incoming * (wounded ? 3 : guarded ? 1.5 : .65)
        - (ownSite ? 20 : 0) - (blocksGoal ? 400 : 0) + random() * .5;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (key(best) !== key(u)) { const before = s; s = moveUnit(s, uid, best); observe(before, s); }
    u = s.units.find(u => u.uid === uid);
    if (u) { const hit = shot(u, s); if (hit) { const before = s; s = attackUnit(s, uid, hit.t.uid).state; observe(before, s); } }
  }
  // Revive before spending recruitment funds. Surrenders are never counted as deaths.
  for (const site of s.tiles.filter(t => t.owner === player && t.terrain === "shelter")) {
    const fallen = [...s.fallenRespawnPool].sort((a,b) => Number(!!b.generalId) - Number(!!a.generalId));
    for (const f of fallen) { const next = respawnFallenUnit(s, f.uid, site, s.hqProgression); if (next !== s) { s = next; break; } }
  }
  for (const site of s.tiles.filter(t => t.owner === player && ["city", "shelter"].includes(t.terrain))) {
    if (s.units.some(u => key(u) === key(site))) continue;
    const defs = s.scenario.unlockedUnitIds.map(id => UNIT_DEFS[id]).filter(d => d && !d.isElite && d.costCoins <= s.resources.coins && d.costAlloy <= s.resources.alloy);
    defs.sort((a,b) => (b.attack * b.rangeMax + b.maxHp * .2) / (b.costCoins + b.costAlloy) - (a.attack * a.rangeMax + a.maxHp * .2) / (a.costCoins + a.costAlloy));
    // 首选兵种下不了水（内陆据点造船）就换下一个
    for (const d of defs) { const next = recruitUnit(s, d.id, site); if (next !== s) { s = next; break; } }
  }
  for (const id of getAvailablePlayerGenerals(s)) {
    const g = GENERAL_DEFS[id];
    const available = s.units.filter(u => u.faction === player && !u.generalId && !u.dormant).sort((a,b) => {
      const value = (u: UnitInstance) => { const cat = UNIT_DEFS[u.defId].category; return (cat in g.stars ? g.stars[cat as keyof typeof g.stars] : 0) * 100 + u.hp; };
      return value(b) - value(a);
    });
    if (available[0]) s = assignGeneralToUnit(s, available[0].uid, id, s.hqProgression);
  }
  for (const line of ["infantry", "artillery", "armor"] as const) s = researchTech(s, line);
  return s;
}
