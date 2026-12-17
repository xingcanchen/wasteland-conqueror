import { attackAura, effectiveRange, passiveValue } from "./passives";
import { coordKey, hexDistance, hexNeighbors } from "./hexMath";
import type { CombatTech, FactionId, TechLine, GeneralDef, GeneralSkill, HexTile, UnitCategory, UnitDef, UnitInstance } from "./types";
import { fortificationPct, holdsAsOwn, TECH_ATTACK_PER_LEVEL, TECH_DAMAGE_CUT_PER_LEVEL } from "./development";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import { TERRAIN_STYLES } from "../styles/palette";
import { skillAppliesTo, skillScale } from "./branches";
import { sameSide } from "./sides";

export interface CombatForecast {
  canAttack: boolean;
  attackerDamageToDefender: number;
  defenderCounterDamage: number;
  canCounter: boolean;
  flankingCount: number;
  tags: string[];
}

export interface CombatResolution {
  attackerHpAfter: number;
  defenderHpAfter: number;
  attackerDamageDealt: number;
  defenderDamageDealt: number;
  attackerMoraleAfter: UnitInstance["morale"];
  defenderMoraleAfter: UnitInstance["morale"];
  defenderKilled: boolean;
  attackerKilled: boolean;
  tags: string[];
}

function getCategoryMultiplier(attacker: UnitCategory, defender: UnitCategory): number {
  if (attacker === "aa_special" && defender === "air") return 1.75;
  if (attacker === "armor" && defender === "infantry") return 1.25;
  if (attacker === "infantry" && defender === "artillery") return 1.15;
  if (attacker === "artillery" && (defender === "armor" || defender === "aa_special")) return 1.2;
  if (attacker === "artillery" && defender === "naval") return 1.15;
  if (attacker === "naval" && defender !== "naval" && defender !== "air") return 1.1;
  if (attacker === "air" && defender !== "air") return 1.15;
  return 1.0;
}

/** 将领的某项技能在他所带的这支部队上是否生效（技能存在且兵种对口） */
function skillOn(gen: GeneralDef | undefined, skillId: string, def: UnitDef): boolean {
  const skill = gen?.skills.find((s) => s.id === skillId);
  return !!skill && skillAppliesTo(skill, def);
}
/** 没有百分比的技能：每升一级所带部队攻击 +3% */
export const FLAT_SKILLS = new Set(Object.values(GENERAL_DEFS).flatMap(g => g.skills.filter(s => s.values.attackPerLevel !== undefined).map(s => s.id)));

function skillValue(gen: GeneralDef | undefined, id: string, key: keyof GeneralSkill["values"]): number {
  return gen?.skills.find(s => s.id === id)?.values[key] ?? 0;
}
/** 战报里写将领自己的技能名：同一种效果可以分给几位将领，各叫各的名字 */
function skillName(gen: GeneralDef | undefined, id: string, fallback: string): string {
  return gen?.skills.find(s => s.id === id)?.name ?? fallback;
}

function getGeneralCategoryStars(gen: GeneralDef | undefined, category: UnitCategory): number {
  if (!gen) return 0;
  switch (category) {
    case "infantry":
      return gen.stars.infantry;
    case "armor":
      return gen.stars.armor;
    case "artillery":
      return gen.stars.artillery;
    case "air":
      return gen.stars.air;
    case "naval":
      return gen.stars.naval;
    case "aa_special":
      return Math.max(gen.stars.armor, gen.stars.artillery);
  }
}

function getMoraleAttackMultiplier(morale: UnitInstance["morale"]): number {
  if (morale === "high") return 1.12;
  if (morale === "low") return 0.78;
  return 1.0;
}

function computeSingleStrike(
  striker: UnitInstance,
  strikerDef: UnitDef,
  strikerTile: HexTile,
  target: UnitInstance,
  targetDef: UnitDef,
  targetTile: HexTile,
  dist: number,
  flankingCount: number,
  /** 夹击时在场的泉水指挥官的已缩放增伤（0 = 不在场） */
  flankMasterBonus: number,
  isCounter: boolean,
  techByFaction?: Partial<Record<FactionId, CombatTech>>,
  /** 本关玩家阵营：给了才让玩家与友军互用对方的城防和工事 */
  playerFaction?: FactionId,
  units: UnitInstance[] = []
): { damage: number; tags: string[] } {
  const tags: string[] = [];
  const strikerGen = striker.generalId ? GENERAL_DEFS[striker.generalId] : undefined;
  const targetGen = target.generalId ? GENERAL_DEFS[target.generalId] : undefined;

  const hpFactor = 0.55 + 0.45 * (striker.hp / striker.maxHp);
  const starBonus = 1 + getGeneralCategoryStars(strikerGen, strikerDef.category) * 0.06;
  const rankBonus = strikerGen ? 1 + Math.max(0, (striker.generalRank ?? 1) - 1) * 0.06 : 1.0;
  const vetBonus = 1 + striker.veterancy * 0.05;
  const eliteAtkBonus = strikerDef.isElite ? 1 + Math.max(0, (striker.eliteLevel ?? 1) - 1) * 0.12 : 1.0;
  const catMult = getCategoryMultiplier(strikerDef.category, targetDef.category);
  const moraleMult = getMoraleAttackMultiplier(striker.morale);

  let skillMult = 1.0;
  // 将领技能加成按技能等级放大：Lv1 为原值，每级 +15%
  const sScale = skillScale(striker.skillLevel);
  const tScale = skillScale(target.skillLevel);
  let genBonus = 0;
  const addSkill = (v: number, name: string) => {
    genBonus += v;
    tags.push(`${name}+${Math.round(v * sScale * 100)}%`);
  };

  if (!isCounter && flankingCount > 0) {
    const baseFlank = Math.min(0.3, flankingCount * 0.15);
    const extraFlank = flankMasterBonus;
    skillMult += baseFlank + extraFlank;
    tags.push(
      flankMasterBonus
        ? `战术穿插+${Math.round((baseFlank + extraFlank) * 100)}%`
        : `夹击+${Math.round(baseFlank * 100)}%`
    );
  }
  if (strikerGen) {
    const lv = Math.max(1, striker.skillLevel ?? 1);
    const flat = strikerGen.skills.filter((sk) => FLAT_SKILLS.has(sk.id) && skillAppliesTo(sk, strikerDef))
      .reduce((sum, sk) => sum + (sk.values.attackPerLevel ?? 0), 0);
    if (flat && lv > 1) skillMult += flat * (lv - 1);
  }

  if (skillOn(strikerGen, "admin_authority", strikerDef)) addSkill(skillValue(strikerGen, "admin_authority", "attack"), skillName(strikerGen, "admin_authority", "管理者权限"));
  if (skillOn(strikerGen, "bayonet_charge", strikerDef) && dist === 1) addSkill(skillValue(strikerGen, "bayonet_charge", "attack"), skillName(strikerGen, "bayonet_charge", "工兵铲冲锋"));
  if (skillOn(strikerGen, "agile_bow", strikerDef)) {
    if (strikerTile.terrain === "forest" || strikerTile.terrain === "ruins") addSkill(skillValue(strikerGen, "agile_bow", "attack"), skillName(strikerGen, "agile_bow", "游射点杀"));
    else if (targetGen) addSkill(skillValue(strikerGen, "agile_bow", "generalAttack"), "敏捷点射");
  }
  if (skillOn(strikerGen, "headhunt", strikerDef) && targetGen) addSkill(skillValue(strikerGen, "headhunt", "attack"), skillName(strikerGen, "headhunt", "精准点名"));
  if (skillOn(strikerGen, "mech_arm", strikerDef) && dist === 1) addSkill(skillValue(strikerGen, "mech_arm", "attack"), skillName(strikerGen, "mech_arm", "机械臂重击"));
  if (skillOn(strikerGen, "turncoat_fury", strikerDef) && target.faction === "raiders") addSkill(skillValue(strikerGen, "turncoat_fury", "attack"), skillName(strikerGen, "turncoat_fury", "内应破城"));
  if (skillOn(strikerGen, "plunder", strikerDef) && target.hp / target.maxHp < skillValue(strikerGen, "plunder", "hpThreshold")) addSkill(skillValue(strikerGen, "plunder", "attack"), skillName(strikerGen, "plunder", "残暴掠夺"));
  if (skillOn(strikerGen, "barrage", strikerDef) && targetDef.category === "infantry") addSkill(skillValue(strikerGen, "barrage", "attack"), skillName(strikerGen, "barrage", "火力覆盖"));
  if (skillOn(strikerGen, "blood_frenzy", strikerDef) && striker.hp / striker.maxHp < skillValue(strikerGen, "blood_frenzy", "hpThreshold")) addSkill(skillValue(strikerGen, "blood_frenzy", "attack"), skillName(strikerGen, "blood_frenzy", "血怒狂暴"));
  if (skillOn(strikerGen, "greenskin_tide", strikerDef) && (strikerTile.terrain === "city" || strikerTile.terrain === "ruins")) addSkill(skillValue(strikerGen, "greenskin_tide", "attack"), skillName(strikerGen, "greenskin_tide", "绿皮狂潮"));
  if (skillOn(strikerGen, "vengeance_fire", strikerDef) && striker.hp / striker.maxHp < skillValue(strikerGen, "vengeance_fire", "hpThreshold")) addSkill(skillValue(strikerGen, "vengeance_fire", "attack"), skillName(strikerGen, "vengeance_fire", "复仇之火"));
  if (skillOn(strikerGen, "armed_caravan", strikerDef) && (strikerDef.category === "armor" || strikerDef.category === "naval")) addSkill(skillValue(strikerGen, "armed_caravan", "attack"), skillName(strikerGen, "armed_caravan", "武装行商"));
  if (skillOn(strikerGen, "bear_salvo", strikerDef) && (strikerDef.category === "naval" || strikerDef.category === "artillery")) addSkill(skillValue(strikerGen, "bear_salvo", "attack"), skillName(strikerGen, "bear_salvo", "肉肉号齐射"));
  if (skillOn(strikerGen, "desert_raid", strikerDef)) {
    if (strikerTile.terrain === "plains" || strikerTile.terrain === "ruins") addSkill(skillValue(strikerGen, "desert_raid", "attack"), skillName(strikerGen, "desert_raid", "沙海奔袭"));
    if (targetGen) addSkill(skillValue(strikerGen, "desert_raid", "generalAttack"), "斩将暴击");
  }
  if (skillOn(strikerGen, "jungle_ambush", strikerDef) && !isCounter && strikerTile.terrain === "forest") addSkill(skillValue(strikerGen, "jungle_ambush", "attack"), skillName(strikerGen, "jungle_ambush", "荒野伏击"));
  // 以下五项原先只有说明文字、战斗里没有生效，与技能等级一起补上
  if (skillOn(strikerGen, "goblin_air", strikerDef) && (strikerDef.category === "air" || strikerDef.category === "aa_special")) addSkill(skillValue(strikerGen, "goblin_air", "attack"), skillName(strikerGen, "goblin_air", "土法空袭"));
  if (skillOn(strikerGen, "aa_net", strikerDef) && (strikerDef.category === "aa_special" || strikerDef.category === "armor") &&
      (targetDef.category === "air" || targetDef.category === "infantry")) addSkill(skillValue(strikerGen, "aa_net", "attack"), skillName(strikerGen, "aa_net", "步坦防空网"));
  if (skillOn(strikerGen, "jungle_domain", strikerDef) && strikerTile.terrain === "forest") addSkill(skillValue(strikerGen, "jungle_domain", "attack"), skillName(strikerGen, "jungle_domain", "丛林领域"));
  if (skillOn(strikerGen, "mantis_blade", strikerDef) && dist === 1 && targetDef.category === "infantry") addSkill(skillValue(strikerGen, "mantis_blade", "attack"), skillName(strikerGen, "mantis_blade", "螳螂手术刃"));
  if (skillOn(strikerGen, "triumph_order", strikerDef)) addSkill(skillValue(strikerGen, "triumph_order", "attack"), skillName(strikerGen, "triumph_order", "凯旋秩序"));
  if (
    skillOn(strikerGen, "southern_iron", strikerDef) &&
    (strikerDef.category === "armor" ||
      strikerDef.category === "artillery" ||
      strikerDef.id === "iron_crossbow")
  ) addSkill(skillValue(strikerGen, "southern_iron", "attack"), skillName(strikerGen, "southern_iron", "南方铁幕"));
  if (
    skillOn(strikerGen, "mountain_breach", strikerDef) &&
    (targetTile.terrain === "mountain" ||
      targetTile.terrain === "city" ||
      strikerTile.terrain === "mountain")
  ) addSkill(skillValue(strikerGen, "mountain_breach", "attack"), skillName(strikerGen, "mountain_breach", "山地破垒"));
  if (skillOn(strikerGen, "imperial_levy", strikerDef) && strikerDef.category === "infantry") addSkill(skillValue(strikerGen, "imperial_levy", "attack"), skillName(strikerGen, "imperial_levy", "帝国征召"));
  if (
    skillOn(strikerGen, "boluo_stand", strikerDef) &&
    isCounter &&
    (strikerTile.terrain === "city" || strikerTile.terrain === "plains")
  ) addSkill(skillValue(strikerGen, "boluo_stand", "attack"), skillName(strikerGen, "boluo_stand", "婆罗死战"));
  if (
    skillOn(strikerGen, "plague_lord", strikerDef) &&
    (strikerTile.terrain === "mountain" || strikerTile.terrain === "ruins")
  ) addSkill(skillValue(strikerGen, "plague_lord", "attack"), skillName(strikerGen, "plague_lord", "天国第四阶段"));
  if (skillOn(strikerGen, "wolf_ambush", strikerDef) && strikerTile.terrain === "forest") addSkill(skillValue(strikerGen, "wolf_ambush", "attack"), skillName(strikerGen, "wolf_ambush", "林地伏击"));
  // 本批将领只作用于所率兵牌，不叠加全军光环。
  const urban = strikerTile.terrain === "city" || strikerTile.terrain === "ruins";
  const newSkill = strikerGen?.skills.find(s => skillAppliesTo(s, strikerDef) && (
    (s.id === "restoration_charge" && dist === 1 && ["infantry", "armor"].includes(strikerDef.category)) ||
    (s.id === "armored_ambush" && strikerDef.category === "armor") ||
    (s.id === "highland_counter" && strikerDef.category === "infantry" && isCounter) ||
    (s.id === "cordon_assault" && strikerDef.category === "infantry" && urban)));
  if (newSkill) addSkill(newSkill.values.attack ?? 0, newSkill.name);
  if (skillOn(strikerGen, "awakened_strike", strikerDef) && targetGen) addSkill(skillValue(strikerGen, "awakened_strike", "attack"), skillName(strikerGen, "awakened_strike", "觉醒突袭"));
  // 高科技按已有阶级字段定义；无人机械群明确限定为现有突击机群兵牌。
  if (skillOn(strikerGen, "tech_uplink", strikerDef) && strikerDef.tier >= 4) addSkill(skillValue(strikerGen, "tech_uplink", "attack"), skillName(strikerGen, "tech_uplink", "技术奇点"));
  if (skillOn(strikerGen, "ewar_swarm", strikerDef) && strikerDef.id === "spider_drone") addSkill(skillValue(strikerGen, "ewar_swarm", "attack"), skillName(strikerGen, "ewar_swarm", "电子战压制"));
  skillMult += genBonus * sScale;
  if (catMult >= 1.5) {
    tags.push("防空克制");
  }

  const fort = fortificationPct(targetTile, target, playerFaction);
  let terrainDefPct = TERRAIN_STYLES[targetTile.terrain].defenseBonus + fort;
  if (fort > 0) tags.push(targetTile.structure && holdsAsOwn(targetTile.structure.faction, target, playerFaction) && targetTile.structure.kind !== "depot" ? "工事掩护" : "驻军加固");
  const scorched = skillOn(strikerGen, "scorched_earth", strikerDef);
  if (strikerDef.id === "orbital_shock" || scorched) {
    if (terrainDefPct > 0) {
      // 焦土覆盖：Lv1 掩护减半，每级多减 7.5 个百分点，Lv5 减 80%
      const cut = strikerDef.id === "orbital_shock" ? 0.5 : Math.min(0.9, skillValue(strikerGen, "scorched_earth", "coverCut") * sScale);
      terrainDefPct = Math.round(terrainDefPct * (1 - cut));
      tags.push(strikerDef.id === "orbital_shock" ? "轨道破防" : "焦土破防");
    }
  }
  // 受击方将领的防御技能，同样按他的技能等级放大
  let defSkill = 0;
  if (skillOn(targetGen, "wasteland_vet", targetDef) && (targetTile.terrain === "ruins" || targetTile.terrain === "forest")) defSkill += skillValue(targetGen, "wasteland_vet", "defense") * 100;
  if (skillOn(targetGen, "iron_body", targetDef)) defSkill += skillValue(targetGen, "iron_body", "defense") * 100;
  if (skillOn(targetGen, "armed_caravan", targetDef) && (targetDef.category === "armor" || targetDef.category === "naval")) defSkill += skillValue(targetGen, "armed_caravan", "defense") * 100;
  if (skillOn(targetGen, "frontline_duel", targetDef)) defSkill += skillValue(targetGen, "frontline_duel", "defense") * 100;
  if (skillOn(targetGen, "jungle_domain", targetDef) && targetTile.terrain === "forest") defSkill += skillValue(targetGen, "jungle_domain", "defense") * 100;
  if (skillOn(targetGen, "triumph_order", targetDef)) defSkill += skillValue(targetGen, "triumph_order", "defense") * 100;
  if (skillOn(targetGen, "g40_bastion", targetDef) && targetDef.category === "armor") defSkill += skillValue(targetGen, "g40_bastion", "defense") * 100;
  if (skillOn(targetGen, "port_garrison", targetDef) && (targetTile.terrain === "city" || targetTile.terrain === "shelter")) defSkill += skillValue(targetGen, "port_garrison", "defense") * 100;
  if (skillOn(targetGen, "bionic_frame", targetDef)) defSkill += skillValue(targetGen, "bionic_frame", "defense") * 100;
  if ((targetTile.terrain === "city" || targetTile.terrain === "ruins") &&
      targetGen?.skills.some(s => ["petra_defense", "headquarters_defense", "palace_defense"].includes(s.id) && skillAppliesTo(s, targetDef))) {
    defSkill += (targetGen?.skills.find(s => ["petra_defense", "headquarters_defense", "palace_defense"].includes(s.id) && skillAppliesTo(s, targetDef))?.values.defense ?? 0) * 100;
  }
  terrainDefPct += Math.round(defSkill * tScale);

  const eliteDefBonus = targetDef.isElite ? 1 + Math.max(0, (target.eliteLevel ?? 1) - 1) * 0.1 : 1.0;
  const effectiveDefense = targetDef.defense * (1 + passiveValue(target, "defense")) * eliteDefBonus * (target.morale === "low" ? 0.9 : 1.0);
  const mitigation =
    Math.max(0.26, 1 - effectiveDefense / (effectiveDefense + 95)) *
    Math.max(0.35, 1 - terrainDefPct / 100);

  const counterScale = isCounter ? 0.65 : 1.0;
  const lineOf = (category: UnitCategory): TechLine | undefined =>
    category === "aa_special" ? "artillery" : category === "air" || category === "naval" ? undefined : category;
  const aLine = lineOf(strikerDef.category), dLine = lineOf(targetDef.category);
  const attackTech = aLine ? techByFaction?.[striker.faction]?.[aLine] ?? 0 : 0;
  const defenseTech = dLine ? techByFaction?.[target.faction]?.[dLine] ?? 0 : 0;
  if (attackTech) tags.push(`科技+${Math.round(attackTech * TECH_ATTACK_PER_LEVEL * 100)}%`);
  if (defenseTech) tags.push(`科技减伤${Math.round(defenseTech * TECH_DAMAGE_CUT_PER_LEVEL * 100)}%`);
  // 纪年征服国策：按兵种大类加伤害、减伤
  const fa = techByFaction?.[striker.faction]?.focusAttack, fg = techByFaction?.[target.faction]?.focusGuard;
  const focusAtk = (fa?.all ?? 0) + (fa?.[strikerDef.category] ?? 0);
  const focusGuard = Math.min(0.5, (fg?.all ?? 0) + (fg?.[targetDef.category] ?? 0));
  if (focusAtk) tags.push(`国策+${Math.round(focusAtk * 100)}%`);
  if (focusGuard) tags.push(`国策减伤${Math.round(focusGuard * 100)}%`);
  const raw =
    strikerDef.attack *
    hpFactor *
    starBonus *
    rankBonus *
    vetBonus *
    eliteAtkBonus *
    catMult *
    moraleMult *
    skillMult *
    (1 + passiveValue(striker, "attack") + attackAura(striker, units)) *
    (1 - Math.min(.8, striker.suppression ?? 0)) *
    (isCounter ? 1 + passiveValue(striker, "counter") : 1) *
    counterScale * (1 + TECH_ATTACK_PER_LEVEL * attackTech) * (1 + focusAtk) *
    (techByFaction?.[striker.faction]?.damageMult ?? 1);
  const urbanCut = ["city", "ruins"].includes(targetTile.terrain) ? Math.min(.6, passiveValue(target, "urbanCut")) : 0;
  const finalDmg = Math.max(8, Math.round(raw * mitigation * (1 - urbanCut) * (1 - TECH_DAMAGE_CUT_PER_LEVEL * defenseTech) * (1 - focusGuard)));
  return { damage: finalDmg, tags };
}

export function previewCombat(
  attacker: UnitInstance,
  defender: UnitInstance,
  tileMap: Map<string, HexTile>,
  units: UnitInstance[],
  techByFaction?: Partial<Record<FactionId, CombatTech>>,
  playerFaction?: FactionId
): CombatForecast {
  const aDef = UNIT_DEFS[attacker.defId];
  const dDef = UNIT_DEFS[defender.defId];
  const dTile = tileMap.get(coordKey(defender.q, defender.r));
  const aTile = tileMap.get(coordKey(attacker.q, attacker.r));
  if (!aDef || !dDef || !dTile || !aTile) {
    return {
      canAttack: false,
      attackerDamageToDefender: 0,
      defenderCounterDamage: 0,
      canCounter: false,
      flankingCount: 0,
      tags: [],
    };
  }

  const dist = hexDistance(attacker, defender);
  // 内应倒戈前双方互不交战
  if (dist < aDef.rangeMin || dist > effectiveRange(attacker) || attacker.dormant || defender.dormant) {
    return {
      canAttack: false,
      attackerDamageToDefender: 0,
      defenderCounterDamage: 0,
      canCounter: false,
      flankingCount: 0,
      tags: [],
    };
  }

  let extraAllies = 0;
  // 战术穿插：夹击时泉水指挥官在场（本人出手或在包围圈里），取他的技能等级
  let flankMasterScale = attacker.generalId === "quanshui" ? skillValue(GENERAL_DEFS.quanshui, "flank_master", "attack") * skillScale(attacker.skillLevel) : 0;
  for (const n of hexNeighbors(defender)) {
    const u = units.find((item) => item.hp > 0 && item.q === n.q && item.r === n.r);
    // 玩家与友军同一边，可以一起夹击
    const mate = u && (playerFaction ? sameSide(u.faction, attacker.faction, playerFaction) : u.faction === attacker.faction);
    if (!u || u.dormant || !mate || u.uid === attacker.uid) continue;
    extraAllies++;
    if (u.generalId === "quanshui") flankMasterScale = Math.max(flankMasterScale, skillValue(GENERAL_DEFS.quanshui, "flank_master", "attack") * skillScale(u.skillLevel));
  }

  const strike = computeSingleStrike(
    attacker,
    aDef,
    aTile,
    defender,
    dDef,
    dTile,
    dist,
    extraAllies,
    flankMasterScale,
    false,
    techByFaction,
    playerFaction,
    units
  );

  const defenderSurvives = defender.hp - strike.damage > 0;
  const inCounterRange = dist >= dDef.rangeMin && dist <= effectiveRange(defender);
  const airImmune = aDef.category === "air" && dDef.category !== "air" && dDef.category !== "aa_special";
  const attackerGen = attacker.generalId ? GENERAL_DEFS[attacker.generalId] : undefined;
  const yeshiStealth =
    skillOn(attackerGen, "ghost_recon", aDef) && (aTile.terrain === "forest" || aTile.terrain === "ruins");
  const meleeSuppress =
    (skillOn(attackerGen, "bayonet_charge", aDef) || attacker.defId === "death_corps_guard") && dist === 1;

  const canCounter = defenderSurvives && inCounterRange && !airImmune && !yeshiStealth;
  let counterDamage = 0;
  if (canCounter) {
    const counter = computeSingleStrike(defender, dDef, dTile, attacker, aDef, aTile, dist, 0, 0, true, techByFaction, playerFaction, units);
    counterDamage = meleeSuppress ? Math.max(4, Math.round(counter.damage * (1 - (skillOn(attackerGen, "bayonet_charge", aDef) ? skillValue(attackerGen, "bayonet_charge", "counterCut") : 0.7)))) : counter.damage;
    if (meleeSuppress) strike.tags.push("白刃压制反击");
  } else if (yeshiStealth) {
    strike.tags.push("幽灵潜行免反击");
  }

  return {
    canAttack: true,
    attackerDamageToDefender: strike.damage,
    defenderCounterDamage: counterDamage,
    canCounter,
    flankingCount: extraAllies,
    tags: strike.tags,
  };
}

function dropMorale(m: UnitInstance["morale"]): UnitInstance["morale"] {
  if (m === "high") return "normal";
  return "low";
}

function raiseMorale(m: UnitInstance["morale"]): UnitInstance["morale"] {
  if (m === "low") return "normal";
  return "high";
}

export function resolveCombat(
  attacker: UnitInstance,
  defender: UnitInstance,
  tileMap: Map<string, HexTile>,
  units: UnitInstance[],
  techByFaction?: Partial<Record<FactionId, CombatTech>>,
  playerFaction?: FactionId
): CombatResolution {
  const forecast = previewCombat(attacker, defender, tileMap, units, techByFaction, playerFaction);
  const defenderHpAfter = Math.max(0, defender.hp - forecast.attackerDamageToDefender);
  const defenderKilled = defenderHpAfter === 0;
  const attackerHpAfter = Math.max(0, attacker.hp - forecast.defenderCounterDamage);
  const attackerKilled = attackerHpAfter === 0;

  let attackerMoraleAfter = attacker.morale;
  let defenderMoraleAfter = defender.morale;
  const tags = [...forecast.tags];

  let finalAttackerHp = attackerHpAfter;
  if (defenderKilled && !attackerKilled) {
    attackerMoraleAfter = raiseMorale(attackerMoraleAfter);
    const aDef = UNIT_DEFS[attacker.defId];
    const aGen = attacker.generalId ? GENERAL_DEFS[attacker.generalId] : undefined;
    if (aDef && ["death_corps", "burning_spirit", "mantis_blade"].some((id) => skillOn(aGen, id, aDef))) {
      const heal = Math.max(...aGen!.skills.filter(s => ["death_corps", "burning_spirit", "mantis_blade"].includes(s.id) && skillAppliesTo(s, aDef)).map(s => s.values.heal ?? 0)) * skillScale(attacker.skillLevel);
      finalAttackerHp = Math.min(attacker.maxHp, attackerHpAfter + Math.round(attacker.maxHp * heal));
      tags.push(`击杀回血+${Math.round(heal * 100)}%`);
    }
  }

  const defenderDef = UNIT_DEFS[defender.defId];
  const immuneMorale =
    defenderDef?.id === "celestial_mech" ||
    defenderDef?.id === "celestial_android" ||
    defenderDef?.id === "death_corps_guard" ||
    defenderDef?.id === "zombie_mutant" ||
    defenderDef?.id === "plague_champion" ||
    defenderDef?.id === "enlightenment_turret" ||
    (defenderDef && ["cyborg_assault", "triumph_order", "plague_lord", "bionic_frame"].some(id =>
      skillOn(defender.generalId ? GENERAL_DEFS[defender.generalId] : undefined, id, defenderDef)));

  if (
    !defenderKilled &&
    !immuneMorale && passiveValue(defender, "steadfast") <= 0 &&
    (skillOn(attacker.generalId ? GENERAL_DEFS[attacker.generalId] : undefined, "sky_bastion", UNIT_DEFS[attacker.defId]) ||
      skillOn(attacker.generalId ? GENERAL_DEFS[attacker.generalId] : undefined, "skull_crusher", UNIT_DEFS[attacker.defId]) ||
      forecast.attackerDamageToDefender >= defender.maxHp * 0.35)
  ) {
    defenderMoraleAfter = dropMorale(defenderMoraleAfter);
  }

  return {
    attackerHpAfter: finalAttackerHp,
    defenderHpAfter,
    attackerDamageDealt: forecast.attackerDamageToDefender,
    defenderDamageDealt: forecast.defenderCounterDamage,
    attackerMoraleAfter,
    defenderMoraleAfter,
    defenderKilled,
    attackerKilled,
    tags,
  };
}
