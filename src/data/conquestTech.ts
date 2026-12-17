// 局外征服科技：在司令部用军功研究，只在纪年征服模式里生效（docs/chronicle_conquest_plan.md 第十一节）。
// 和战役科技分开：战役科技管部队打得硬不硬（攻防血），征服科技只管开局家底、国策、外交采购、特殊兵种和将领名额，不加部队属性。
// 和战役科技存在同一张等级表（HqProgression.techLevels）里，编号都以 cq_ 开头；战役关卡开打时不带这些编号，征服局开打时只带这些编号。
export const CQ_BRANCH_LABELS = { opening: "开局家底", strategy: "国策与外交", army: "军备与将领" };
export type ConquestTechBranch = keyof typeof CQ_BRANCH_LABELS;
export interface ConquestTechDef {
  id: string; name: string; branch: ConquestTechBranch; maxLevel: number; costs: number[];
  prerequisites: { id: string; level: number }[];
  /** 每级的数值（意思看 summary） */
  perLevel: number;
  summary: string;
}
const cq = (id: string, name: string, branch: ConquestTechBranch, perLevel: number, summary: string,
  maxLevel = 3, prerequisite?: string, costs = [80, 140, 220]): ConquestTechDef => ({
  id, name, branch, perLevel, summary, maxLevel, costs: costs.slice(0, maxLevel),
  prerequisites: prerequisite ? [{ id: prerequisite, level: 1 }] : [],
});

export const CONQUEST_TECHS: ConquestTechDef[] = [
  cq("cq_funds", "战备金", "opening", 100, "每级开局多 100 银币"),
  cq("cq_alloy", "合金储备", "opening", 40, "每级开局多 40 合金", 3, "cq_funds"),
  cq("cq_research", "科研班底", "opening", 3, "每级每回合多 3 科技点", 3, "cq_funds"),
  cq("cq_staff", "参谋部", "strategy", 1, "每级让开局前几项国策各少 1 回合（1 级前 1 项，3 级前 3 项，最少 1 回合）"),
  cq("cq_trade", "跨国采购", "strategy", 0.25, "每级外国兵种的加价再减 25%", 2, "cq_staff"),
  cq("cq_arsenal", "军备规划", "army", 0.08, "每级升级军备代际少花 8% 科技点"),
  cq("cq_command", "前沿指挥部", "army", 2, "每级同时带兵的将领上限 +2", 2, "cq_arsenal"),
  cq("cq_elite", "精英编制", "army", 1, "每种特殊兵种同时在场的上限 +1", 1, "cq_command", [600]),
];
export const CONQUEST_TECH_IDS = new Set(CONQUEST_TECHS.map((t) => t.id));

export function conquestTechLevel(levels: Record<string, number> | undefined, id: string): number {
  const def = CONQUEST_TECHS.find((t) => t.id === id);
  const value = levels?.[id] ?? 0;
  return def && Number.isFinite(value) ? Math.max(0, Math.min(def.maxLevel, Math.floor(value))) : 0;
}
/** 这一项科技在当前等级下的总数值（例如战备金 2 级 = 200） */
export function conquestTechValue(levels: Record<string, number> | undefined, id: string): number {
  const def = CONQUEST_TECHS.find((t) => t.id === id);
  return def ? def.perLevel * conquestTechLevel(levels, id) : 0;
}
