import { CAMPAIGN_TECHS, campaignTechLevel } from "../data/campaignTech";
import { CONQUEST_TECHS, conquestTechLevel } from "../data/conquestTech";
import type { FactionId, GeneralRank, HqProgression } from "./types";
import { GENERAL_DEFS } from "../data/roster";
import { MAX_SKILL_LEVEL, topCombatStars } from "./branches";
import { profileKey } from "./testerMode";

const HQ_STORAGE_KEY = "wc404_hq_progression_v1";

export const RANK_LABELS: Record<GeneralRank, string> = {
  1: "少尉",
  2: "上校",
  3: "少将",
  4: "上将",
  5: "元帅",
};

export const ELITE_UPGRADE_COSTS: Record<number, number> = {
  1: 90,
  2: 150,
  3: 240,
  4: 360,
};

export const GENERAL_PROMOTE_COSTS: Record<number, number> = {
  1: 70,
  2: 120,
  3: 190,
  4: 280,
};

export const DEFAULT_HQ_PROGRESSION: HqProgression = {
  merit: 200,
  techLevels: {},
  eliteLevels: {
    orbital_shock: 1,
    death_corps_guard: 1,
    iron_crossbow: 1,
    celestial_mech: 1,
  },
  generalRanks: {
    chuguang: 2,
    fangchang: 2,
    bianyuan: 1,
    yeshi: 1,
    laobai: 1,
    kuangfeng: 1,
    quanshui: 1,
    zhandilao: 1,
    moles: 1,
    lajijun: 1,
    heya: 1,
    xiayan: 1,
    yinfang: 1,
    yanya: 1,
    wenzi: 1,
    liminghui: 2,
  },
};

export function loadHqProgression(): HqProgression {
  try {
    const raw = localStorage.getItem(profileKey(HQ_STORAGE_KEY));
    if (!raw) return cloneDefault();
    const parsed = JSON.parse(raw) as Partial<HqProgression>;
    return {
      merit: typeof parsed.merit === "number" ? parsed.merit : DEFAULT_HQ_PROGRESSION.merit,
      eliteLevels: { ...DEFAULT_HQ_PROGRESSION.eliteLevels, ...(parsed.eliteLevels ?? {}) },
      generalRanks: { ...DEFAULT_HQ_PROGRESSION.generalRanks, ...(parsed.generalRanks ?? {}) },
      ...(Array.isArray(parsed.recruited) ? { recruited: parsed.recruited.filter((id) => typeof id === "string") } : {}),
      techLevels: Object.fromEntries([
        ...CAMPAIGN_TECHS.map(t => [t.id, campaignTechLevel(parsed.techLevels, t)]),
        ...CONQUEST_TECHS.map(t => [t.id, conquestTechLevel(parsed.techLevels, t.id)]),
      ].filter(([, lv]) => Number(lv) > 0)),
      ...(parsed.skillLevels ? { skillLevels: { ...parsed.skillLevels } } : {}),
      ...(parsed.purchased ? { purchased: { ...parsed.purchased } } : {}),
    };
  } catch {
    return cloneDefault();
  }
}

function cloneDefault(): HqProgression {
  return {
    merit: DEFAULT_HQ_PROGRESSION.merit,
    techLevels: {},
    eliteLevels: { ...DEFAULT_HQ_PROGRESSION.eliteLevels },
    generalRanks: { ...DEFAULT_HQ_PROGRESSION.generalRanks },
  };
}

export function saveHqProgression(prog: HqProgression): void {
  try {
    localStorage.setItem(profileKey(HQ_STORAGE_KEY), JSON.stringify(prog));
  } catch {}
}

export function getEliteHpMultiplier(level: number): number {
  return 1 + Math.max(0, level - 1) * 0.14;
}

export function getGeneralRankHpBonus(rank: GeneralRank | undefined): number {
  return Math.max(0, (rank ?? 1) - 1) * 22;
}

export function upgradeEliteWithMerit(prog: HqProgression, eliteDefId: string): HqProgression {
  const curLv = prog.eliteLevels[eliteDefId] ?? 1;
  if (curLv >= 5) return prog;
  const cost = ELITE_UPGRADE_COSTS[curLv];
  if (!cost || prog.merit < cost) return prog;
  const next: HqProgression = {
    ...prog,
    merit: prog.merit - cost,
    eliteLevels: {
      ...prog.eliteLevels,
      [eliteDefId]: curLv + 1,
    },
  };
  saveHqProgression(next);
  return next;
}

export function promoteGeneralWithMerit(prog: HqProgression, generalId: string): HqProgression {
  const curRank = (prog.generalRanks[generalId] ?? 1) as GeneralRank;
  if (curRank >= 5) return prog;
  const cost = GENERAL_PROMOTE_COSTS[curRank];
  if (!cost || prog.merit < cost) return prog;
  const next: HqProgression = {
    ...prog,
    merit: prog.merit - cost,
    generalRanks: {
      ...prog.generalRanks,
      [generalId]: (curRank + 1) as GeneralRank,
    },
  };
  saveHqProgression(next);
  return next;
}

export function awardBattleMerit(prog: HqProgression, amount: number): HqProgression {
  if (amount <= 0) return prog;
  const next: HqProgression = {
    ...prog,
    merit: prog.merit + amount,
  };
  saveHqProgression(next);
  return next;
}

// ───────────── 将领入伍、提前招募、技能等级（设定：docs/systems_allies_generals.md） ─────────────

/** 别国统帅：由友军 AI 带，不进司令部 */
export const ALLY_GENERAL_IDS: ReadonlySet<string> = new Set(["saien", "yade"]);
/** 开局就在司令部的元老 */
export const STARTING_RECRUITS = ["chuguang", "fangchang", "yeshi"];
/** 主线：通关某关后免费入伍，按关卡 id 记（不早于他在剧情里第一次出场的那一关） */
const ALLIANCE_FREE_RECRUITS: Record<string, string[]> = {
  "all-01-wetland-211": ["laobai", "kuangfeng"],
  "all-02-bette-211": ["bianyuan", "moles"],
  "all-03-brokensword-211": ["quanshui", "irena", "wenzi"],
  "all-04-springthunder-212": ["sisi", "shaji"],
  "all-05-redriver-212": ["xiayan"],
  "all-06-65street-212": ["zhandilao"],
  "all-07-westzhou-212": ["yanya", "weiba"],
  "all-08-ironheart-212": ["yinfang"],
  "all-14-boulder-212": ["banshou"],
  "all-15-jinhe-213": ["lajijun"],
  "all-16-singularity-213": ["lvbei"],
  // 拉西第 699 章在金加仑港获释后亲自带民兵打营地（第 17 关里是友军），通关后入伍
  "all-17-goldgallon-213": ["laxi"],
  // 落羽第 861 章雷霆编队亲战、护伤机返航（第 22 关里飞两回合）
  "all-22-leedsbour-214": ["luoyu"],
  // 塔兰第 883~897 章带沙漠兵团查永夜港、守广播站（第 23 关胜利对白里亲口交代，不上阿卡勒主图）
  "all-23-boarcounter-214": ["talan"],
};
/**
 * 军团线、企业线、对手线：通关一关，这一关的剧情将领入伍（每人只在他第一次带队的那一关发）。
 * 这几条线没有开局就在的人；剧情将领在自己那一关总能带，入伍之后才能在同阵营的其他关里委派。
 */
export const LINE_FREE_RECRUITS: Record<string, string[]> = {
  "leg-01-ironheart-212": ["kewei"],
  "leg-02-wanderer-212": ["stan"],
  "leg-03-hill330-212": ["ximengde"],
  "leg-05-cave-213": ["modelin"],
  "leg-214-sulak": ["luosi", "aoleite"],
  "leg-214-sunrise": ["yuehan", "ruien"],
  "leg-214-akale": ["baodewen", "tuolan"],
  "leg-07-ravinka-214": ["lubisi"],
  "tn-01-pioneer-211": ["luyang"],
  "tn-212-blackstone": ["yunsong", "suming"],
  "tn-04-brokenblade-213": ["linshangwen"],
  "tn-05-shazhou-213": ["zhangruowen"],
  "tn-214-serik": ["liminghui"],
  "adv-01-bloodhand-211": ["huan"],
  "adv-02-wetland-211": ["xiong"],
  "adv-211-zhongzhou": ["ka"],
  "adv-03-blacksnake-212": ["heishe", "wedes"],
  "adv-212-qingshi": ["shiya", "tieya", "boni"],
  "adv-212-southslope": ["xiongya", "tumen"],
  "adv-212-dragnet": ["dilong"],
  "adv-06-westzhou-212": ["jinya"],
  "adv-212-guixu": ["zhuanglan"],
  "adv-07-ouge-213": ["ouge"],
  "adv-08-delu-213": ["delu"],
  "adv-213-gaen": ["jiaen"],
  "adv-213-hoge": ["huoge"],
  "adv-213-fushan": ["gerui"],
  "adv-213-brokenblade": ["oulong"],
  "adv-09-bloodpeak-213": ["suoduo"],
  "adv-10-weifu-213": ["shouwang"],
  "adv-213-luosong": ["basijin"],
  "adv-11-vault13-215": ["tianhong", "morton"],
};
export const FREE_RECRUITS_AFTER_STAGE: Record<string, string[]> = { ...ALLIANCE_FREE_RECRUITS, ...LINE_FREE_RECRUITS };
export const SKILL_UPGRADE_COSTS: Record<number, number> = { 1: 50, 2: 90, 3: 140, 4: 200 };

/**
 * 没有自己战役线的阵营，将领跟着哪一方出征：猎鹰王国是凯旋城（东方军团）的附庸，
 * 国王一心盼着凯旋城对理想城宣战（原著 489~490 章），近卫队长米达尔并进军团。
 * 学院和企业在原著里是两家，不并；学院暂时没有能打的关卡，它的将领先不进司令部。
 */
export const GENERAL_POOL_FACTION: Partial<Record<FactionId, FactionId>> = { falcon: "legion" };
/** 有玩家关卡的阵营（和战役里各关的玩家阵营一致，测试里核对） */
export const HQ_FACTIONS: ReadonlySet<FactionId> = new Set<FactionId>(["alliance", "legion", "enterprise", "raiders", "mutants", "torch", "celestials"]);

/** 将领跟着哪个阵营出征：一般是自己的阵营，猎鹰并进军团 */
export function generalPoolFaction(generalId: string): FactionId | undefined {
  const g = GENERAL_DEFS[generalId];
  return g && (GENERAL_POOL_FACTION[g.faction] ?? g.faction);
}

/** 司令部里的将领：有玩家关卡的各阵营将领，去掉由友军 AI 带的别国统帅；只能在自己阵营的关卡里委派 */
export function hqGeneralIds(): string[] {
  return Object.values(GENERAL_DEFS)
    .filter((g) => !ALLY_GENERAL_IDS.has(g.id) && HQ_FACTIONS.has(generalPoolFaction(g.id)!))
    .map((g) => g.id);
}

/**
 * 阵营线的将领进司令部之前，存档里已经打过的阵营线关卡：把该发的人补上（只加不减，重复调用不变）。
 */
export function grantClearedLineRecruits(prog: HqProgression, clearedStageIds: string[]): HqProgression {
  const have = new Set(prog.recruited ?? STARTING_RECRUITS);
  const add = [...new Set(clearedStageIds.flatMap((id) => LINE_FREE_RECRUITS[id] ?? []))].filter((id) => !have.has(id));
  if (!add.length) return prog;
  return { ...prog, recruited: [...(prog.recruited ?? STARTING_RECRUITS), ...add] };
}

/** 免费入伍的关卡 id（没有 = 后续剧情关才入伍） */
export function freeRecruitStage(generalId: string): string | undefined {
  return Object.entries(FREE_RECRUITS_AFTER_STAGE).find(([, ids]) => ids.includes(generalId))?.[0];
}

/** 提前招募价格：按最强一项战斗星级，5 星 400、4 星 250、3 星及以下 150 */
export function recruitPrice(generalId: string): number {
  const gen = GENERAL_DEFS[generalId];
  if (!gen) return Infinity;
  const top = topCombatStars(gen);
  return top >= 5 ? 400 : top === 4 ? 250 : 150;
}

export function isRecruited(prog: HqProgression, generalId: string): boolean {
  return prog.recruited ? prog.recruited.includes(generalId) : true;
}

/** 技能等级：缺省 1，且不高于军衔 */
export function getGeneralSkillLevel(prog: HqProgression, generalId: string): number {
  const rank = prog.generalRanks[generalId] ?? 1;
  return Math.max(1, Math.min(rank, MAX_SKILL_LEVEL, prog.skillLevels?.[generalId] ?? 1));
}

/**
 * 旧司令部存档第一次读到时补齐入伍名单：开局三人 + 已通关关卡该发的 + 升过军衔的将领。
 * 别国统帅（塞恩、亚德）退出司令部，花在他们军衔上的军功原数退回。已有入伍名单的存档原样返回。
 */
export function migrateHqProgression(prog: HqProgression, clearedStageIds: string[]): HqProgression {
  if (!prog.techLevels) prog = { ...prog, techLevels: {} };
  if (prog.recruited) return prog;
  const recruited = new Set(STARTING_RECRUITS);
  for (const stageId of clearedStageIds) for (const id of FREE_RECRUITS_AFTER_STAGE[stageId] ?? []) recruited.add(id);
  for (const id of hqGeneralIds()) {
    const defaultRank = DEFAULT_HQ_PROGRESSION.generalRanks[id] ?? 1;
    if ((prog.generalRanks[id] ?? 1) > defaultRank) recruited.add(id);
  }
  let refund = 0;
  const generalRanks = { ...prog.generalRanks };
  for (const id of ALLY_GENERAL_IDS) {
    const rank = generalRanks[id] ?? 1;
    for (let r = 1; r < rank; r++) refund += GENERAL_PROMOTE_COSTS[r];
    delete generalRanks[id];
  }
  return { ...prog, merit: prog.merit + refund, generalRanks, recruited: hqGeneralIds().filter((id) => recruited.has(id)) };
}

/** 提前招募：花军功让还没入伍的将领入伍 */
export function recruitGeneralWithMerit(prog: HqProgression, generalId: string): HqProgression {
  if (isRecruited(prog, generalId) || !hqGeneralIds().includes(generalId)) return prog;
  const price = recruitPrice(generalId);
  if (prog.merit < price) return prog;
  const next: HqProgression = {
    ...prog,
    merit: prog.merit - price,
    recruited: [...(prog.recruited ?? []), generalId],
    purchased: { ...prog.purchased, [generalId]: price },
  };
  saveHqProgression(next);
  return next;
}

/** 通关后按发放表免费入伍；提前招募过的退还一半军功（只退一次） */
export function grantStageRecruits(prog: HqProgression, stageId: string): { prog: HqProgression; granted: string[]; refund: number } {
  const ids = FREE_RECRUITS_AFTER_STAGE[stageId] ?? [];
  const granted = ids.filter((id) => !isRecruited(prog, id));
  let refund = 0;
  const purchased = { ...prog.purchased };
  for (const id of ids) {
    if (purchased[id] !== undefined) { refund += Math.floor(purchased[id] / 2); delete purchased[id]; }
  }
  if (!granted.length && !refund) return { prog, granted, refund };
  const next: HqProgression = {
    ...prog,
    merit: prog.merit + refund,
    recruited: [...(prog.recruited ?? STARTING_RECRUITS), ...granted],
    purchased,
  };
  saveHqProgression(next);
  return { prog: next, granted, refund };
}

/** 技能升级：花军功，等级不能高于军衔 */
export function skillUpgradeBlockReason(prog: HqProgression, generalId: string): string | null {
  const lv = getGeneralSkillLevel(prog, generalId);
  if (lv >= MAX_SKILL_LEVEL) return "技能已满级";
  if (lv >= (prog.generalRanks[generalId] ?? 1)) return "先晋升军衔";
  if (prog.merit < SKILL_UPGRADE_COSTS[lv]) return "军功不足";
  return null;
}
export function upgradeSkillWithMerit(prog: HqProgression, generalId: string): HqProgression {
  if (skillUpgradeBlockReason(prog, generalId)) return prog;
  const lv = getGeneralSkillLevel(prog, generalId);
  const next: HqProgression = {
    ...prog,
    merit: prog.merit - SKILL_UPGRADE_COSTS[lv],
    skillLevels: { ...prog.skillLevels, [generalId]: lv + 1 },
  };
  saveHqProgression(next);
  return next;
}


/**
 * 实际已解锁到第几关：存的解锁序号是“上一关通关 + 1”。这一关还没做出来（中间缺关）时，
 * 顺延到下一个已实装的关，免得后面做好的关卡被一个空号挡住；以后补上缺的关，它会重新排在前面。
 */
export function effectiveUnlockedOrder(unlocked: number, implementedOrders: number[]): number {
  if (implementedOrders.includes(unlocked)) return unlocked;
  const later = implementedOrders.filter((o) => o > unlocked);
  return later.length ? Math.min(...later) : unlocked;
}

/** 战役科技和征服科技共用一张等级表；两边按各自的满级算 */
function hqTechDef(id: string): { id: string; maxLevel: number; costs: number[]; prerequisites: { id: string; level: number }[] } | undefined {
  return CAMPAIGN_TECHS.find(t => t.id === id) ?? CONQUEST_TECHS.find(t => t.id === id);
}
function hqTechLevel(prog: HqProgression, id: string): number {
  const c = CAMPAIGN_TECHS.find(t => t.id === id);
  return c ? campaignTechLevel(prog.techLevels, c) : conquestTechLevel(prog.techLevels, id);
}
export function techPurchaseBlockReason(prog: HqProgression, id: string): string | null {
  const def = hqTechDef(id);
  if (!def) return "科技不存在";
  const lv = hqTechLevel(prog, id);
  if (lv >= def.maxLevel) return "科技已满级";
  if (def.prerequisites.some(p => (prog.techLevels?.[p.id] ?? 0) < p.level)) return "前置科技未满足";
  if (prog.merit < def.costs[lv]) return "军功不足";
  return null;
}
export function purchaseCampaignTech(prog: HqProgression, id: string): HqProgression {
  if (techPurchaseBlockReason(prog, id)) return prog;
  const def = hqTechDef(id)!;
  const lv = hqTechLevel(prog, id);
  const next = { ...prog, merit: prog.merit - def.costs[lv], techLevels: { ...prog.techLevels, [id]: lv + 1 } };
  saveHqProgression(next);
  return next;
}
