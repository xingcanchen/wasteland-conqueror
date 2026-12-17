// 纪年征服的国策树（docs/chronicle_conquest_plan.md 第十一节）。
// 每棵树：一个起手国策 → 左右两条路线二选一（选了一条另一条就关上），每条线四项，按顺序点；同一时间只能点一项。
// 国策只花回合，不花钱；效果只有下面 FocusEffect 里这几种，说明文字由 describeFocusEffect 按数值生成，不手写。
import type { FactionId, UnitCategory } from "../../engine/types";

export type FocusCat = UnitCategory | "all";
export interface FocusEffect {
  /** 每回合多拿的银币、合金、科技点 */
  income?: { coins?: number; alloy?: number; tech?: number };
  /** 每个和我方中立或结盟的势力，每回合多给多少银币（商路、外交） */
  peaceCoins?: number;
  /** 造成的伤害 +比例（按兵种大类；all = 全军） */
  attack?: Partial<Record<FocusCat, number>>;
  /** 受到的伤害 -比例 */
  guard?: Partial<Record<FocusCat, number>>;
  /** 造价 -比例 */
  costCut?: Partial<Record<FocusCat, number>>;
  /** 外国兵种加价减免（0.5 = 加价减半，累计到 1 = 不加价） */
  foreignCut?: number;
  /** 解锁特殊兵种：同时在场最多 cap 支 */
  specials?: { unitId: string; cap: number }[];
  /** 完成时在首都旁免费征召：这一大类里本国最便宜的兵种 count 支 */
  levy?: { category: UnitCategory; count: number };
}
export interface FocusDef {
  id: string;
  name: string;
  turns: number;
  line: "root" | "left" | "right";
  effect: FocusEffect;
}
export interface FocusTree {
  id: string;
  name: string;
  leftName: string;
  rightName: string;
  /** 起手 1 项，左线 4 项，右线 4 项（各线按顺序） */
  focuses: FocusDef[];
}

const root = (id: string, name: string, effect: FocusEffect): FocusDef => ({ id, name, turns: 2, line: "root", effect });
/** 一条线的四项：耗时 2、3、3、4 回合 */
const line = (side: "left" | "right", items: [string, string, FocusEffect][]): FocusDef[] =>
  items.map(([id, name, effect], i) => ({ id, name, turns: [2, 3, 3, 4][i], line: side, effect }));

export const FOCUS_TREES: Record<string, FocusTree> = {
  alliance: {
    id: "alliance", name: "新联盟国策", leftName: "废土新秩序（外交）", rightName: "第四天灾（人海战术）",
    focuses: [
      root("al_root", "战时动员", { income: { coins: 20, tech: 3 } }),
      ...line("left", [
        ["al_l1", "开通商路", { peaceCoins: 15 }],
        ["al_l2", "联合商队", { foreignCut: 0.5, income: { coins: 20 } }],
        ["al_l3", "学院援军", { specials: [{ unitId: "alpha_commando", cap: 3 }], guard: { all: 0.05 } }],
        ["al_l4", "新联盟宪章", { foreignCut: 0.5, peaceCoins: 15, attack: { all: 0.05 } }],
      ]),
      ...line("right", [
        ["al_r1", "扩大培养舱", { costCut: { infantry: 0.15 } }],
        ["al_r2", "灰外套大扩编", { levy: { category: "infantry", count: 3 }, specials: [{ unitId: "tieta_guerrilla", cap: 3 }] }],
        ["al_r3", "不讲武德", { attack: { infantry: 0.1 } }],
        ["al_r4", "饱和式人海", { attack: { infantry: 0.05 }, guard: { infantry: 0.08 }, levy: { category: "infantry", count: 3 } }],
      ]),
    ],
  },
  legion: {
    id: "legion", name: "军团国策", leftName: "克隆流水线", rightName: "钢铁洪流",
    focuses: [
      root("lg_root", "远征军整编", { income: { alloy: 10, tech: 3 } }),
      ...line("left", [
        ["lg_l1", "加速培养液", { costCut: { infantry: 0.15 } }],
        ["lg_l2", "神经抑制芯片", { guard: { infantry: 0.08 } }],
        ["lg_l3", "征服者火力点", { specials: [{ unitId: "conqueror_turret", cap: 2 }], income: { coins: 20 } }],
        ["lg_l4", "克隆军团", { levy: { category: "infantry", count: 4 }, attack: { infantry: 0.08 } }],
      ]),
      ...line("right", [
        ["lg_r1", "标准坦克底盘", { costCut: { armor: 0.15 } }],
        ["lg_r2", "大纵深穿插", { attack: { armor: 0.1 } }],
        ["lg_r3", "空地协同", { attack: { air: 0.1 }, guard: { armor: 0.05 } }],
        ["lg_r4", "徘徊者计划", { specials: [{ unitId: "wanderer_tank", cap: 2 }], attack: { armor: 0.05 } }],
      ]),
    ],
  },
  kingdom: {
    id: "kingdom", name: "王国国策", leftName: "商路与绿洲", rightName: "沙暴骑兵",
    focuses: [
      root("kd_root", "王室财政", { income: { coins: 25 } }),
      ...line("left", [
        ["kd_l1", "沙海商队", { peaceCoins: 15 }],
        ["kd_l2", "深井扩建", { income: { coins: 25, alloy: 5 } }],
        ["kd_l3", "重金雇佣", { foreignCut: 0.5, specials: [{ unitId: "berserk_mercenary", cap: 2 }] }],
        ["kd_l4", "黄金同盟", { peaceCoins: 15, guard: { all: 0.05 } }],
      ]),
      ...line("right", [
        ["kd_r1", "流沙行军", { costCut: { armor: 0.1, infantry: 0.1 } }],
        ["kd_r2", "侧翼猎杀", { attack: { armor: 0.08, infantry: 0.05 } }],
        ["kd_r3", "王室近卫", { guard: { all: 0.06 } }],
        ["kd_r4", "举国动员", { levy: { category: "infantry", count: 4 }, attack: { all: 0.05 } }],
      ]),
    ],
  },
  tribe: {
    id: "tribe", name: "部落国策", leftName: "部落大联合", rightName: "劫掠为生",
    focuses: [
      root("tb_root", "部落集结", { income: { coins: 20 } }),
      ...line("left", [
        ["tb_l1", "血盟", { peaceCoins: 10 }],
        ["tb_l2", "共主战旗", { attack: { infantry: 0.1 } }],
        ["tb_l3", "千人队", { levy: { category: "infantry", count: 3 } }],
        ["tb_l4", "部落之王", { guard: { all: 0.06 }, income: { coins: 30 } }],
      ]),
      ...line("right", [
        ["tb_r1", "掠夺车队", { costCut: { armor: 0.15 } }],
        ["tb_r2", "拾荒军火库", { income: { alloy: 15 } }],
        ["tb_r3", "拼装重炮", { costCut: { artillery: 0.2 }, attack: { artillery: 0.08 } }],
        ["tb_r4", "笼中巨兽", { attack: { all: 0.05 }, specials: [{ unitId: "wild_deathclaw", cap: 1 }] }],
      ]),
    ],
  },
  mutant: {
    id: "mutant", name: "变种人国策", leftName: "繁衍蔓延", rightName: "畸变巨兽",
    focuses: [
      root("mt_root", "巢群苏醒", { income: { coins: 15, alloy: 5 } }),
      ...line("left", [
        ["mt_l1", "孢子扩散", { costCut: { infantry: 0.2 } }],
        ["mt_l2", "沼泽虫群", { levy: { category: "infantry", count: 2 }, specials: [{ unitId: "ghost_beetle", cap: 3 }] }],
        ["mt_l3", "厚皮基因", { guard: { infantry: 0.08 } }],
        ["mt_l4", "岩斧酋长", { specials: [{ unitId: "oulong_brute", cap: 1 }], attack: { infantry: 0.05 } }],
      ]),
      ...line("right", [
        ["mt_r1", "狂暴基因", { attack: { all: 0.06 } }],
        ["mt_r2", "黏菌寄生", { specials: [{ unitId: "slime_tank", cap: 2 }] }],
        ["mt_r3", "北岛重工", { guard: { all: 0.04 }, specials: [{ unitId: "mutant_heavy_tank", cap: 2 }] }],
        ["mt_r4", "女皇降临", { specials: [{ unitId: "hive_queen", cap: 1 }] }],
      ]),
    ],
  },
  city: {
    id: "city", name: "城邦国策", leftName: "商会", rightName: "民兵要塞",
    focuses: [
      root("ct_root", "城防委员会", { guard: { all: 0.04 }, income: { coins: 10 } }),
      ...line("left", [
        ["ct_l1", "集市", { income: { coins: 25 } }],
        ["ct_l2", "中立贸易", { peaceCoins: 15 }],
        ["ct_l3", "佣兵合同", { foreignCut: 0.5 }],
        ["ct_l4", "自由城邦", { income: { coins: 25, tech: 5 } }],
      ]),
      ...line("right", [
        ["ct_r1", "全民皆兵", { costCut: { infantry: 0.15 } }],
        ["ct_r2", "城墙加固", { guard: { all: 0.06 } }],
        ["ct_r3", "觉醒者佣兵", { attack: { infantry: 0.05 }, specials: [{ unitId: "berserk_mercenary", cap: 2 }] }],
        ["ct_r4", "保卫家园", { levy: { category: "infantry", count: 3 }, guard: { infantry: 0.05 } }],
      ]),
    ],
  },
  corp: {
    id: "corp", name: "企业国策", leftName: "资本雇佣", rightName: "黑科技装备",
    focuses: [
      root("cp_root", "董事会决议", { income: { coins: 30 } }),
      ...line("left", [
        ["cp_l1", "高薪招募", { costCut: { infantry: 0.1 } }],
        ["cp_l2", "佣兵市场", { foreignCut: 0.5 }],
        ["cp_l3", "军火订单", { income: { coins: 30, alloy: 10 } }],
        ["cp_l4", "开拓者兵团", { foreignCut: 0.5, specials: [{ unitId: "pioneer_power_armor", cap: 3 }] }],
      ]),
      ...line("right", [
        ["cp_r1", "研发投入", { income: { tech: 8 } }],
        ["cp_r2", "精密火控", { attack: { artillery: 0.1, air: 0.1 } }],
        ["cp_r3", "装甲涂层", { guard: { armor: 0.08, air: 0.08 } }],
        ["cp_r4", "仿生人量产", { specials: [{ unitId: "x16_android", cap: 2 }] }],
      ]),
    ],
  },
  cult: {
    id: "cult", name: "教会国策", leftName: "传教", rightName: "净化圣战",
    focuses: [
      root("cu_root", "圣火", { income: { coins: 10, tech: 5 } }),
      ...line("left", [
        ["cu_l1", "布道", { peaceCoins: 10 }],
        ["cu_l2", "皈依者", { levy: { category: "infantry", count: 3 } }],
        ["cu_l3", "狂热", { attack: { infantry: 0.1 } }],
        ["cu_l4", "圣城", { income: { coins: 30 }, guard: { all: 0.05 } }],
      ]),
      ...line("right", [
        ["cu_r1", "审判庭", { attack: { all: 0.05 } }],
        ["cu_r2", "生物质研究", { income: { tech: 8 } }],
        ["cu_r3", "外骨骼使徒", { guard: { infantry: 0.1 } }],
        ["cu_r4", "噩梦装甲", { specials: [{ unitId: "nightmare_armor", cap: 1 }] }],
      ]),
    ],
  },
  warlord: {
    id: "warlord", name: "军阀国策", leftName: "互保联防", rightName: "丛林游击",
    focuses: [
      root("wl_root", "军阀整编", { income: { coins: 20 } }),
      ...line("left", [
        ["wl_l1", "攻守同盟", { peaceCoins: 15 }],
        ["wl_l2", "联合哨卡", { guard: { all: 0.05 } }],
        ["wl_l3", "军火走私", { foreignCut: 0.5, specials: [{ unitId: "pioneer_exo", cap: 3 }] }],
        ["wl_l4", "联防军", { levy: { category: "infantry", count: 3 }, income: { coins: 20 } }],
      ]),
      ...line("right", [
        ["wl_r1", "丛林行军", { costCut: { infantry: 0.15 } }],
        ["wl_r2", "伏击", { attack: { infantry: 0.1 } }],
        ["wl_r3", "游击补给", { income: { coins: 25, alloy: 5 } }],
        ["wl_r4", "游击战争", { attack: { all: 0.06 } }],
      ]),
    ],
  },
  institute: {
    id: "institute", name: "学院国策", leftName: "技术奇点", rightName: "阿尔法计划",
    focuses: [
      root("in_root", "智者议会", { income: { tech: 8 } }),
      ...line("left", [
        ["in_l1", "人造生态保护区", { income: { coins: 15, alloy: 5 } }],
        ["in_l2", "神经蜂群", { attack: { all: 0.05 } }],
        ["in_l3", "完型生命体研究", { guard: { infantry: 0.08 } }],
        ["in_l4", "技术奇点", { attack: { all: 0.06 }, income: { tech: 6 } }],
      ]),
      ...line("right", [
        ["in_r1", "调查司", { costCut: { infantry: 0.15 } }],
        ["in_r2", "信标行动", { attack: { infantry: 0.08 } }],
        ["in_r3", "特遣队扩编", { levy: { category: "infantry", count: 3 } }],
        ["in_r4", "阿尔法计划", { guard: { infantry: 0.08 }, attack: { infantry: 0.06 } }],
      ]),
    ],
  },
  celestial: {
    id: "celestial", name: "启蒙会国策", leftName: "先驱科技", rightName: "机械军团",
    focuses: [
      root("cl_root", "先驱觉醒", { income: { tech: 8 } }),
      ...line("left", [
        ["cl_l1", "能量护盾", { guard: { all: 0.05 } }],
        ["cl_l2", "激光武器", { attack: { all: 0.06 } }],
        ["cl_l3", "轨道补给", { income: { alloy: 15 } }],
        ["cl_l4", "天人降临", { guard: { all: 0.05 }, attack: { all: 0.04 } }],
      ]),
      ...line("right", [
        ["cl_r1", "仿生人产线", { specials: [{ unitId: "x16_android", cap: 3 }] }],
        ["cl_r2", "十字蛛", { costCut: { armor: 0.15 } }],
        ["cl_r3", "13号炮台", { guard: { artillery: 0.05 }, specials: [{ unitId: "enlightenment_turret", cap: 3 }] }],
        ["cl_r4", "机械浪潮", { levy: { category: "infantry", count: 3 } }],
      ]),
    ],
  },
};

/** 特殊兵种在征服模式里的造价（原数据里造价为 0 的剧情单位要补一个） */
export const SPECIAL_COST: Record<string, { coins: number; alloy: number }> = {
  wild_deathclaw: { coins: 260, alloy: 30 },
};
/** 各势力用哪棵树（没写的按王国） */
export const NATION_TREE: Partial<Record<FactionId, string>> = {
  alliance: "alliance", legion: "legion",
  falcon: "kingdom", lion: "kingdom", goldlizard: "kingdom", camel: "kingdom", borneo: "kingdom",
  raiders: "tribe", bloodhand: "tribe",
  mutants: "mutant",
  townguard: "city", redriver: "city",
  enterprise: "corp",
  torch: "cult",
  tiger: "warlord", panther: "warlord",
  celestials: "celestial",
  institute: "institute",
};
export function treeOf(f: FactionId): FocusTree {
  return FOCUS_TREES[NATION_TREE[f] ?? "kingdom"];
}
export function focusDef(id: string): FocusDef | undefined {
  for (const t of Object.values(FOCUS_TREES)) {
    const d = t.focuses.find((x) => x.id === id);
    if (d) return d;
  }
  return undefined;
}

const CAT_LABEL: Record<FocusCat, string> = {
  all: "全军", infantry: "步兵", armor: "装甲", artillery: "火炮", air: "空军", naval: "海军", aa_special: "防空",
} as Record<FocusCat, string>;
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** 国策效果的说明（界面和文档都用它，数字不手写） */
export function describeFocusEffect(e: FocusEffect, unitName: (id: string) => string = (id) => id): string {
  const parts: string[] = [];
  if (e.income) {
    const inc = [e.income.coins ? `${e.income.coins} 银币` : "", e.income.alloy ? `${e.income.alloy} 合金` : "", e.income.tech ? `${e.income.tech} 科技点` : ""].filter(Boolean);
    if (inc.length) parts.push(`每回合 +${inc.join(" / ")}`);
  }
  if (e.peaceCoins) parts.push(`每个和我方中立或结盟的势力，每回合 +${e.peaceCoins} 银币`);
  for (const [k, v] of Object.entries(e.attack ?? {})) parts.push(`${CAT_LABEL[k as FocusCat]}伤害 +${pct(v!)}`);
  for (const [k, v] of Object.entries(e.guard ?? {})) parts.push(`${CAT_LABEL[k as FocusCat]}受到伤害 -${pct(v!)}`);
  for (const [k, v] of Object.entries(e.costCut ?? {})) parts.push(`${CAT_LABEL[k as FocusCat]}造价 -${pct(v!)}`);
  if (e.foreignCut) parts.push(`外国兵种加价减免 ${pct(e.foreignCut)}`);
  for (const s of e.specials ?? []) parts.push(`解锁特殊兵种「${unitName(s.unitId)}」（同时最多 ${s.cap} 支）`);
  if (e.levy) parts.push(`完成时在首都旁免费征召 ${e.levy.count} 支本国最便宜的${CAT_LABEL[e.levy.category]}`);
  return parts.join("；");
}

/** 全部特殊兵种（各国策树里解锁的） */
export const SPECIAL_UNIT_IDS = new Set(Object.values(FOCUS_TREES).flatMap((t) => t.focuses.flatMap((f) => (f.effect.specials ?? []).map((x) => x.unitId))));
