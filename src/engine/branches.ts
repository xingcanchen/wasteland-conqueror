// 五大兵种（步兵、装甲、火炮、海军、空军）与将领技能等级、擅长兵种
import type { GeneralDef, GeneralSkill, UnitBranch, UnitDef } from "./types";

export const BRANCH_ORDER: UnitBranch[] = ["infantry", "armor", "artillery", "naval", "air"];
export const BRANCH_LABELS: Record<UnitBranch, string> = {
  infantry: "步兵",
  armor: "装甲",
  artillery: "火炮",
  naval: "海军",
  air: "空军",
};

/** 防空单位按底盘归类：车辆、机甲归装甲，固定或牵引炮位归火炮 */
const AA_CHASSIS: Record<string, UnitBranch> = {
  aa_quad_truck: "armor",
  spider_drone: "armor",
  stitched_behemoth: "armor",
  celestial_mech: "armor",
  legion_quad_aa: "artillery",
  enlightenment_turret: "artillery",
};

export function unitBranch(def: Pick<UnitDef, "id" | "category">): UnitBranch {
  if (def.category === "aa_special") return AA_CHASSIS[def.id] ?? "armor";
  return def.category;
}

export const isAntiAir = (def: Pick<UnitDef, "category">) => def.category === "aa_special";

/** 擅长兵种：战斗星级达到 4 星的类别；都不到 4 星取最高一项（并列都算） */
export function generalAptitudes(gen: GeneralDef): { branch: UnitBranch; stars: number }[] {
  const all = BRANCH_ORDER.map((branch) => ({ branch, stars: gen.stars[branch] }));
  const strong = all.filter((a) => a.stars >= 4);
  if (strong.length) return strong.sort((a, b) => b.stars - a.stars);
  const top = Math.max(...all.map((a) => a.stars));
  return all.filter((a) => a.stars === top);
}

/** 将领带这个兵种时，这项技能是否生效 */
export function skillAppliesTo(skill: GeneralSkill, def: Pick<UnitDef, "id" | "category">): boolean {
  return !skill.branches || skill.branches.includes(unitBranch(def));
}

/** 技能数值倍率：Lv1 = 1，每级 +15%，Lv5 = 1.6 */
export const SKILL_STEP = 0.15;
export const MAX_SKILL_LEVEL = 5;
export function skillScale(level: number | undefined): number {
  const lv = Math.min(MAX_SKILL_LEVEL, Math.max(1, level ?? 1));
  return 1 + SKILL_STEP * (lv - 1);
}
/** 没有百分比的技能（如免反击、士气光环）：每升一级，所带部队攻击 +3% */
export const FLAT_SKILL_ATTACK_PER_LEVEL = 0.03;

/** 最强一项战斗星级（定提前招募价格用） */
export function topCombatStars(gen: GeneralDef): number {
  return Math.max(...BRANCH_ORDER.map((b) => gen.stars[b]));
}
