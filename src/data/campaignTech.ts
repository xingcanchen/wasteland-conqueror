import type { PassiveEffects, UnitBranch } from "../engine/types";
export const TECH_BRANCH_LABELS = { infantry: "步兵", armor: "装甲", artillery: "火炮", air_naval: "空军/海军", logistics: "后勤", command: "指挥" };
export type CampaignTechBranch = keyof typeof TECH_BRANCH_LABELS;
export interface CampaignTechDef {
  id: string; name: string; branch: CampaignTechBranch; maxLevel: number; costs: number[];
  prerequisites: { id: string; level: number }[];
  branches?: UnitBranch[]; effects: PassiveEffects; coins?: number; respawnPoints?: number;
  generalOnly?: boolean; summary: string;
}
const tech = (id: string, name: string, branch: CampaignTechBranch, branches: UnitBranch[] | undefined,
  effects: PassiveEffects, summary: string, prerequisite?: string, maxLevel = 3): CampaignTechDef => ({
  id, name, branch, branches, effects, summary, maxLevel, costs: [80, 140, 220].slice(0, maxLevel),
  prerequisites: prerequisite ? [{ id: prerequisite, level: 1 }] : [],
});
/** Campaign-only numeric/passive upgrades. No unlocks or visual/era changes. Effects are per level. */
export const CAMPAIGN_TECHS: CampaignTechDef[] = [
  tech("inf_attack", "步兵火力", "infantry", ["infantry"], { attack: .06 }, "每级步兵攻击+6%"),
  tech("inf_defense", "步兵防护", "infantry", ["infantry"], { defense: .08 }, "每级步兵防御+8%", "inf_attack"),
  tech("inf_hp", "步兵体能", "infantry", ["infantry"], { hp: .08 }, "每级步兵生命+8%", "inf_defense"),
  tech("inf_hold", "坚守", "infantry", ["infantry"], { urbanCut: .08 }, "每级步兵在城市、废墟受到伤害减少8%", "inf_defense"),
  tech("armor_attack", "装甲火力", "armor", ["armor"], { attack: .06 }, "每级装甲攻击+6%"),
  tech("armor_defense", "装甲防护", "armor", ["armor"], { defense: .08 }, "每级装甲防御+8%", "armor_attack"),
  tech("armor_hp", "乘员生存", "armor", ["armor"], { hp: .08 }, "每级装甲生命+8%", "armor_defense"),
  tech("armor_combo", "连击", "armor", ["armor"], { extraAction: 1 }, "装甲击杀后再次行动，同回合每单位限1次", "armor_hp", 1),
  tech("art_attack", "炮兵火力", "artillery", ["artillery"], { attack: .06 }, "每级火炮攻击+6%"),
  tech("art_defense", "炮位加固", "artillery", ["artillery"], { defense: .08 }, "每级火炮防御+8%", "art_attack"),
  tech("art_suppress", "压制", "artillery", ["artillery"], { suppression: .08 }, "每级命中后目标下回合攻击降低8%（不叠加，取最大）", "art_attack"),
  tech("art_range", "射击测绘", "artillery", ["artillery"], { range: 1 }, "远程火炮射程+1，近战炮不生效", "art_suppress", 1),
  tech("air_attack", "航空火力", "air_naval", ["air"], { attack: .06 }, "每级空军攻击+6%"),
  tech("air_defense", "航空防护", "air_naval", ["air"], { defense: .08 }, "每级空军防御+8%", "air_attack"),
  tech("naval_attack", "舰炮训练", "air_naval", ["naval"], { attack: .06 }, "每级海军攻击+6%"),
  tech("naval_defense", "损管训练", "air_naval", ["naval"], { defense: .08 }, "每级海军防御+8%", "naval_attack"),
  tech("log_hp", "补给编制", "logistics", undefined, { hp: .04 }, "每级全军生命+4%"),
  { ...tech("log_coins", "出征储备", "logistics", undefined, {}, "每级开局资金+60", "log_hp"), coins: 60 },
  { ...tech("log_respawn", "重连储备", "logistics", undefined, {}, "每级开局复活点+1（仍遵守关卡复活规则）", "log_hp"), respawnPoints: 1 },
  tech("log_medic", "战地急救", "logistics", ["infantry"], { turnHeal: .02 }, "每级回合开始我方步兵恢复2%最大生命", "log_hp"),
  { ...tech("cmd_attack", "将领参谋班", "command", undefined, { attack: .05 }, "每级将领所率部队攻击+5%"), generalOnly: true },
  tech("cmd_morale", "坚定意志", "command", undefined, { steadfast: 1 }, "我方受击不降士气，AI不因伤势主动撤退", "cmd_attack", 1),
  { ...tech("cmd_aura", "协同指挥", "command", undefined, { aura: .04 }, "每级将领给予相邻同阵营友军攻击+4%（光环取最大）", "cmd_attack"), generalOnly: true },
  tech("cmd_counter", "反击训练", "command", undefined, { counter: .08 }, "每级我方反击伤害+8%", "cmd_attack"),
];
export function campaignTechLevel(levels: Record<string, number> | undefined, def: CampaignTechDef): number {
  const value = levels?.[def.id] ?? 0;
  return Number.isFinite(value) ? Math.max(0, Math.min(def.maxLevel, Math.floor(value))) : 0;
}
export function campaignEffects(levels: Record<string, number> | undefined, branch: UnitBranch, general: boolean): PassiveEffects {
  const result: PassiveEffects = {};
  for (const t of CAMPAIGN_TECHS) {
    if ((t.branches && !t.branches.includes(branch)) || (t.generalOnly && !general)) continue;
    const lv = campaignTechLevel(levels, t);
    if (!lv) continue;
    for (const [key, value] of Object.entries(t.effects)) {
      const k = key as keyof PassiveEffects;
      result[k] = (result[k] ?? 0) + value * lv;
    }
  }
  return result;
}
