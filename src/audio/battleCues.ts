import { UNIT_DEFS } from "../data/roster";
import { getAttackFxKind } from "../renderer/attackFx";
import type { GameState } from "../engine/gameState";
import { hexDistance } from "../engine/hexMath";
import { canEngage } from "../engine/sides";
import type { UnitCategory, UnitInstance } from "../engine/types";

/**
 * 战场音效规则：比较一步操作前后的战局，算出该放哪些音效。
 * 玩家操作、友军和敌军 AI 的每一步都走这里，所以不用在每个按钮上单独挂音效。
 */

export type WeaponSound =
  | "fire_rifle" | "fire_heavy_gun" | "fire_creature" | "fire_autocannon" | "fire_tank_cannon" | "fire_railgun"
  | "fire_mortar" | "fire_howitzer" | "fire_rocket" | "fire_flak" | "fire_aircraft" | "fire_naval" | "fire_drone"
  | "fire_flame" | "fire_torpedo";
export type BodyKind = "infantry" | "creature" | "wheeled" | "tracked" | "air" | "ship";

/** 生物兵种：开火是扑咬，移动是爬行，倒下是兽声 */
const CREATURES = new Set([
  "goliath_bioweapon", "nightmare_armor", "oulong_brute", "plague_monk", "crawler_swarm", "ghost_beetle", "wild_deathclaw",
  "vault79_tarantula", "ironback_ape", "deathclaw_matriarch", "tamed_deathclaw", "mutant_cyborg", "zombie_mutant", "plague_champion",
  "hive_queen", "mold_tyrant", "mold_deathclaw", "rotten_knight", "xia", "batwing", "stitched_behemoth", "mold_titan", "slime_tank",
  "bloodhand_rhino", "berserk_mercenary", "vault79_wildmen",
]);

const WEAPON_OVERRIDES: Record<string, WeaponSound> = {
  k10_heavy_infantry: "fire_heavy_gun", power_armor: "fire_heavy_gun", pioneer_power_armor: "fire_heavy_gun", exo_infantry: "fire_heavy_gun",
  boulder_exo_militia: "fire_heavy_gun", torch_exo_raider: "fire_heavy_gun", storm_shield_squad: "fire_heavy_gun", burning_assault: "fire_heavy_gun",
  jungle_corps: "fire_heavy_gun", death_corps_guard: "fire_heavy_gun", guard_corps: "fire_heavy_gun", orbital_shock: "fire_heavy_gun",
  celestial_android: "fire_railgun", x16_android: "fire_railgun", alliance_tank_2b: "fire_railgun", haiya_battleship: "fire_railgun", celestial_mech: "fire_railgun",
  mutant_technical: "fire_autocannon", armed_pickup: "fire_autocannon", hyena_apc: "fire_autocannon", scorpion_ifv: "fire_autocannon", chimera_ifv: "fire_autocannon",
  alligator_apc: "fire_autocannon", beast_ifv: "fire_autocannon", greyhound_recon: "fire_autocannon", alliance_wheeled_apc: "fire_autocannon",
  skeleton_panzer: "fire_tank_cannon", petra_cuirassier: "fire_rifle", king_crab: "fire_heavy_gun",
  mortar_squad: "fire_mortar", torch_mortar_exo: "fire_mortar", mutant_recoilless: "fire_tank_cannon", goblin_rocket: "fire_rocket", spore_launcher_truck: "fire_rocket",
  kraken_cruiser: "fire_rocket", cloudwing_gunship: "fire_rocket", spider_drone: "fire_drone", enlightenment_turret: "fire_autocannon", conqueror_turret: "fire_tank_cannon",
  dolphin_sub: "fire_rocket", armed_freighter: "fire_naval",
};

const CATEGORY_WEAPON: Record<UnitCategory, WeaponSound> = {
  infantry: "fire_rifle", armor: "fire_tank_cannon", artillery: "fire_howitzer", aa_special: "fire_flak", air: "fire_aircraft", naval: "fire_naval",
};

const WHEELED = new Set([
  "mutant_technical", "armed_pickup", "hyena_apc", "scorpion_ifv", "chimera_ifv", "alligator_apc", "beast_ifv", "greyhound_recon", "alliance_wheeled_apc",
  "goblin_rocket", "spore_launcher_truck", "aa_quad_truck", "legion_aa_vehicle", "fk1_defender", "howitzer_100mm", "field_gun_155", "mutant_recoilless", "petra_cuirassier",
]);

/** 弹道特效已经是特殊武器的，开火声跟着特效走（看到喷火就听到喷火） */
const FX_WEAPON: Partial<Record<ReturnType<typeof getAttackFxKind>, WeaponSound>> = {
  orbital: "fire_railgun", laser: "fire_railgun", aa: "fire_flak", torpedo: "fire_torpedo", rocket: "fire_rocket", flame: "fire_flame", melee: "fire_creature",
};

export function weaponSound(defId: string): WeaponSound {
  const fx = FX_WEAPON[getAttackFxKind(defId)];
  if (fx) return fx;
  if (CREATURES.has(defId)) return "fire_creature";
  const def = UNIT_DEFS[defId];
  return WEAPON_OVERRIDES[defId] ?? (def ? CATEGORY_WEAPON[def.category] : "fire_rifle");
}

export function bodyKind(defId: string): BodyKind {
  if (CREATURES.has(defId)) return defId === "batwing" ? "air" : "creature";
  const def = UNIT_DEFS[defId];
  if (!def) return "infantry";
  if (def.category === "infantry") return "infantry";
  if (def.category === "air") return "air";
  if (def.category === "naval") return "ship";
  if (WHEELED.has(defId)) return "wheeled";
  if (def.category === "artillery" && !/spg|huonu|turret|artillery_400/.test(defId)) return "infantry";
  if (def.category === "aa_special" && /spider|drone/.test(defId)) return "air";
  return "tracked";
}

/** 玩家选中自己的部队时：步兵、装甲（轮式和履带）、空军、海军、变种生物各一种 */
const SELECT: Record<BodyKind, string> = {
  infantry: "select_infantry", creature: "select_creature", wheeled: "select_armor", tracked: "select_armor", air: "select_air", ship: "select_naval",
};
export function selectSound(defId: string): string {
  return SELECT[bodyKind(defId)];
}

const MOVE: Record<BodyKind, string> = { infantry: "move_foot", creature: "move_creature", wheeled: "move_wheels", tracked: "move_tracks", air: "move_air", ship: "move_ship" };
const DESTROY: Record<BodyKind, string> = { infantry: "destroy_infantry", creature: "destroy_creature", wheeled: "destroy_vehicle", tracked: "destroy_vehicle", air: "destroy_aircraft", ship: "destroy_ship" };
const HIT: Record<BodyKind, string> = { infantry: "hit_soft", creature: "hit_soft", wheeled: "hit_armor", tracked: "hit_armor", air: "hit_armor", ship: "hit_armor" };

export interface CueEvent {
  id: string;
  /** 相对这一步开始的延迟：开火 → 命中 → 被歼灭 依次响 */
  delayMs: number;
}

/** 一步里最多放几条，AI 快速演播时也不会糊成一片 */
export const MAX_CUES_PER_STEP = 5;

const keyOf = (t: { q: number; r: number }) => `${t.q},${t.r}`;

export function battleCues(prev: GameState, next: GameState): CueEvent[] {
  if (prev === next || prev.scenario.id !== next.scenario.id) return [];
  // 读档、重开本关：回合倒退或一下跳了好几回合，不是一步操作，不出声
  if (next.turn < prev.turn || next.turn - prev.turn > 1) return [];
  const out: CueEvent[] = [];
  const add = (id: string, delayMs = 0) => {
    if (!out.some((c) => c.id === id)) out.push({ id, delayMs });
  };
  const player = next.scenario.playerFaction;
  const before = new Map(prev.units.map((u) => [u.uid, u]));
  const after = new Map(next.units.map((u) => [u.uid, u]));
  const surrendered = new Set(next.surrenderedUids ?? []);

  // 胜负
  if (prev.outcome === "ongoing" && next.outcome !== "ongoing") {
    add(next.outcome === "victory" ? "sting_victory" : "sting_defeat");
  }

  // 剧情炮击 / 空袭：这一步新触发的剧情事件里有成片的区域打击，先放爆炸，被炸没的部队稍后再放阵亡声。
  // 只点名打掉某几个单位的（狙杀、无人机点杀）没有落点，只放阵亡声。
  const newEventIds = next.triggeredEvents.slice(prev.triggeredEvents.length);
  const bombarded = newEventIds.some((id) => (next.scenario.events?.find((e) => e.id === id)?.bombard?.coords.length ?? 0) > 0);
  if (bombarded) add("bombard");

  // 开火：这一步里刚行动过、并且有对方部队掉血或被歼灭
  const damaged: UnitInstance[] = [];
  const destroyed: UnitInstance[] = [];
  for (const u of prev.units) {
    const n = after.get(u.uid);
    if (!n) {
      if (!surrendered.has(u.uid)) destroyed.push(u);
    } else if (n.hp < u.hp) damaged.push(n);
  }
  const shooters = next.units.filter((u) => {
    const p = before.get(u.uid);
    return p && !p.acted && u.acted && (damaged.some((d) => d.faction !== u.faction) || destroyed.some((d) => d.faction !== u.faction));
  });
  const shooter = shooters[0];
  if (shooter) {
    add(weaponSound(shooter.defId), 0);
    const victims = [...damaged, ...destroyed].filter((v) => v.faction !== shooter.faction);
    for (const v of victims.slice(0, 1)) add(HIT[bodyKind(v.defId)], 350);
    // 反击：攻击方自己也掉了血，对面回敬一枪
    const shooterPrev = before.get(shooter.uid)!;
    const target = victims[0];
    if (target && after.has(target.uid) && shooter.hp < shooterPrev.hp) add(weaponSound(target.defId), 650);
  }
  for (const d of destroyed.slice(0, 1)) add(DESTROY[bodyKind(d.defId)], shooter ? 600 : bombarded ? 1100 : 0);
  // 剧情里点名打伤、没打死的（伏击的排枪、冷枪）：没人开火也要有一声命中
  const struck = newEventIds.some((id) => !!next.scenario.events?.find((e) => e.id === id)?.bombard);
  if (!shooter && struck && !destroyed.length) {
    for (const v of damaged.slice(0, 1)) add(HIT[bodyKind(v.defId)], bombarded ? 700 : 0);
  }

  // 移动（没开火的那一步才放，开火时枪炮声更要紧）
  if (!shooter) {
    const mover = next.units.find((u) => {
      const p = before.get(u.uid);
      return p && (p.q !== u.q || p.r !== u.r);
    });
    if (mover) add(MOVE[bodyKind(mover.defId)]);
  }

  // 新部队：招募、特种兵、复活、剧情援军
  const fresh = next.units.filter((u) => u.faction === player && !before.has(u.uid));
  if (fresh.length) {
    if (next.fallenRespawnPool.length < prev.fallenRespawnPool.length) add("respawn_unit");
    else if (fresh.some((u) => UNIT_DEFS[u.defId]?.isElite) && next.resources.tech < prev.resources.tech) add("deploy_elite");
    else if (next.resources.coins < prev.resources.coins) add("recruit_unit");
    else add("reinforcement");
  }

  // 委派将领
  if (next.units.some((u) => u.faction === player && u.generalId && before.get(u.uid) && before.get(u.uid)!.generalId !== u.generalId)) add("assign_general");

  // 据点易手、工事、城市升级
  const prevTiles = new Map(prev.tiles.map((t) => [keyOf(t), t]));
  let gained = false, lost = false, built = false, razed = false, upgraded = false;
  for (const t of next.tiles) {
    const p = prevTiles.get(keyOf(t));
    if (!p) continue;
    const site = t.terrain === "city" || !!t.isKeyObjective || !!t.cityLevel;
    if (site && p.owner !== t.owner) {
      if (t.owner === player) gained = true;
      else if (p.owner === player) lost = true;
    }
    if (!p.structure && t.structure) built = true;
    if (p.structure && !t.structure) razed = true;
    // 占领时引擎会把城市等级写成显式值（原来没写的从 0 变成基础等级），那不是升级
    if (p.owner === t.owner && (t.cityLevel ?? 0) > (p.cityLevel ?? 0)) upgraded = true;
  }
  if (gained) add("capture_city");
  if (lost) add("city_lost");
  if (built) add("build_structure");
  if (razed && !shooter) add("demolish_structure");
  if (upgraded) add("city_upgrade");

  // 科技
  const techSum = (s: GameState) => Object.values(s.techLevels ?? {}).reduce((a, b) => a + (b ?? 0), 0);
  if (techSum(next) > techSum(prev)) add("research_done");

  // 剧情事件、目标、无线电
  if (next.triggeredEvents.length > prev.triggeredEvents.length && next.outcome === "ongoing") add("sting_event");
  if ((next.heldObjectiveIds?.length ?? 0) > (prev.heldObjectiveIds?.length ?? 0)) add("sting_objective");
  if (next.pendingDialogues.length > prev.pendingDialogues.length) add("radio_blip");

  // 回合切换。实际对局里 AI 是一步步演播的、战局的行动方不变，敌军回合的战鼓由 App 开始演播时放（startEnemyPhase）
  if (prev.activeFaction !== next.activeFaction || prev.turn !== next.turn) {
    if (next.activeFaction === player) add("turn_player");
    else if (next.activeFaction !== "allies") add("turn_enemy");
  }

  return out.slice(0, MAX_CUES_PER_STEP);
}

/**
 * 战斗音乐要不要换成危急：我方的关键据点旁边有敌军，或者只剩最后 2 回合。
 */
export function battleIsTense(s: GameState): boolean {
  if (s.outcome !== "ongoing") return false;
  const player = s.scenario.playerFaction;
  // 纪年征服：交战势力的部队逼到我方首都 2 格内
  const cq = s.scenario.conquest?.nations.find((n) => n.id === player);
  if (cq) {
    return s.units.some((u) => u.hp > 0 && !u.dormant && canEngage(s.scenario, u.faction, player) && hexDistance(u, cq.capital) <= 2);
  }
  if (s.scenario.maxTurns - s.turn < 2) return true;
  const keys = s.tiles.filter((t) => t.isKeyObjective && t.owner === player);
  const foes = s.units.filter((u) => u.faction !== player && u.faction !== "allies" && !u.dormant);
  return keys.some((k) => foes.some((f) => hexDistance(k, f) <= 2));
}
