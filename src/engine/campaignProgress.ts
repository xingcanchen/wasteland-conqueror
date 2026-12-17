/**
 * 战役线解锁进度：每条线存“最远通关到哪一关”的关卡 id，解锁到它的下一关。
 * 按 id 存，前面插进新关时，已有进度不会错位；插在已通关范围里的新关直接可玩。
 */

/**
 * 第 6 批以前主线 27 关的旧序号：旧版存档（v1）存的是“解锁到第 N 关”，按这张表换成关卡 id。
 * 这张表只用于迁移，插关、重排以后也不要改。
 */
export const LEGACY_ALLIANCE_STAGE_IDS: readonly string[] = [
  "all-01-wetland-211",
  "all-02-bette-211",
  "all-03-brokensword-211",
  "all-04-springthunder-212",
  "all-05-redriver-212",
  "all-06-65street-212",
  "all-07-westzhou-212",
  "all-08-ironheart-212",
  "all-09-530base-212",
  "all-10-lostvalley-212",
  "all-11-g40line-212",
  "all-12-honeybadger-212",
  "all-13-griffin-212",
  "all-14-boulder-212",
  "all-15-jinhe-213",
  "all-16-singularity-213",
  "all-17-goldgallon-213",
  "all-18-tenpeaks-213",
  "all-19-bloodpeak-213",
  "all-20-shazhou-213",
  "all-21-deathcoast-213",
  "all-22-leedsbour-214",
  "all-23-boarcounter-214",
  "all-24-northwind-214",
  "all-25-avent-214",
  "all-26-vault13-215",
  "all-27-paradise-215",
];

/** 插关前的旧序号（主线第几关）；新关是 0。只给按旧序号写的老测试和迁移用 */
export const legacyAllianceOrder = (id: string) => LEGACY_ALLIANCE_STAGE_IDS.indexOf(id) + 1;

/** 每条战役线最远通关的关卡 id；没通关过 = null 或没有这一项 */
export type ClearedByLine = Partial<Record<string, string | null>>;

export interface StageRef {
  id: string;
  order: number;
  campaignLine?: string;
}

const lineOf = (s: StageRef) => s.campaignLine ?? "alliance";

/** 旧版“解锁到第 N 关”（v1）换成“最远通关到哪一关”（v2） */
export function migrateUnlockV1(v1: Record<string, unknown>, stages: readonly StageRef[]): ClearedByLine {
  const out: ClearedByLine = {};
  for (const [line, value] of Object.entries(v1)) {
    const clearedOrder = Math.floor(Number(value)) - 1;
    if (!(clearedOrder >= 1)) {
      out[line] = null;
      continue;
    }
    if (line === "alliance") {
      out[line] = LEGACY_ALLIANCE_STAGE_IDS[Math.min(clearedOrder, LEGACY_ALLIANCE_STAGE_IDS.length) - 1];
      continue;
    }
    // 支线在换存法时还没插过关，现有序号就是旧序号：取不超过它的最后一关
    const passed = stages.filter((s) => lineOf(s) === line && s.order <= clearedOrder).sort((a, b) => a.order - b.order);
    out[line] = passed.at(-1)?.id ?? null;
  }
  return out;
}

/** 这条线按当前排序解锁到第几关：最远通关那一关的下一关；没通关过是第 1 关 */
export function unlockedOrderOnLine(line: string, cleared: ClearedByLine, stages: readonly StageRef[]): number {
  const id = cleared[line];
  const stage = id ? stages.find((s) => s.id === id && lineOf(s) === line) : undefined;
  return stage ? stage.order + 1 : 1;
}

/** 通关后往前推最远通关；重打前面的关不倒退。没变时原样返回 */
export function advanceCleared(prev: ClearedByLine, stage: StageRef, stages: readonly StageRef[]): ClearedByLine {
  const line = lineOf(stage);
  const orderOf = (id: string | null | undefined) => (id ? stages.find((s) => s.id === id)?.order ?? 0 : 0);
  const order = orderOf(stage.id) || stage.order;
  if (order <= orderOf(prev[line])) return prev;
  return { ...prev, [line]: stage.id };
}
