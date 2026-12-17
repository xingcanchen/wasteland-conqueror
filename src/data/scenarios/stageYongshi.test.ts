import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { UNIT_DEFS, UNIQUE_UNIT_IDS } from "../roster";
import { ax } from "./mapBuilder";
import { YONGSHI_UIDS, STAGE_YONGSHI_212 as yz } from "./stageYongshi212";
import { allLines, allUnits, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 393~394 章
const CHAPTER_END = 394;
const { WEIBA, ZHIMAHU, JUVENILE, YONGSHI, BROOD, BIANYUAN, SISI, DEATH } = YONGSHI_UIDS;
const LIBRARY = ax(1, 5), MEET = ax(8, 5), LAIR = ax(13, 2);
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "mutants"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(yz);
const col = (u: { q: number; r: number }) => u.q + Math.floor(u.r / 2);

describe("雾色中的血战：地图和原著约定", () => {
  it("matches its blueprint and deployment; it follows the Vault 79 raid and comes before the Iron Heart", () => {
    expectStageContracts(yz, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["weiba"] } });
    expect(yz.era).toBe("212");
    expect(yz.chapterRef).toMatch(/393~394/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-212-vault79", "all-212-yongshi");
    expectOrder(line, "all-212-yongshi", "all-08-ironheart-212");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(yz, CHAPTER_END);
  });

  it("Xiangling Street in the fog: the library town behind us, the meeting corner, the lair to the east", () => {
    expect(tile(yz, LIBRARY)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "香菱镇 · 市立图书馆" });
    expect(tile(yz, MEET)).toMatchObject({ terrain: "city", owner: "mutants", label: "约定的街口" });
    expect(tile(yz, LAIR)).toMatchObject({ terrain: "city", owner: "mutants", label: "死亡之爪的巢穴" });
    for (const t of yz.tiles) expect(t.owner, key(t)).toBe(col(t) <= 3 ? "alliance" : "mutants");
    expect(yz.tiles.some(t => ["mountain", "river", "shelter"].includes(t.terrain))).toBe(false);
    // 香菱镇不是我们的据点：没有钱也没有收入，敌人也不会现造
    expect(yz.unlockedUnitIds).toEqual([]);
    expect(yz.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of yz.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("two of the White Bear Knights keep the appointment; Yongshi is the one and only matriarch", () => {
    expect(yz.units.filter(u => u.faction === "alliance").map(u => u.uid)).toEqual([WEIBA, ZHIMAHU]);
    expect(yz.units.find(u => u.uid === WEIBA)!.generalId).toBe("weiba");
    expect(yz.units.filter(u => u.faction === "mutants").map(u => u.uid)).toEqual([JUVENILE]);
    expect(yz.units.find(u => u.uid === JUVENILE)!.hp).toBeLessThan(UNIT_DEFS.wild_deathclaw.maxHp * 0.2);
    expect(allUnits(yz).filter(u => u.defId === "deathclaw_matriarch").map(u => u.uid)).toEqual([YONGSHI]);
    expect(UNIQUE_UNIT_IDS.has("deathclaw_matriarch")).toBe(true);
    expect(UNIT_DEFS.deathclaw_matriarch.canonScope).toMatch(/唯一.*第385~394章/);
    expect(UNIT_DEFS.deathclaw_matriarch.maxHp).toBeGreaterThan(UNIT_DEFS.wild_deathclaw.maxHp * 2);
    // 永氏、吴涛没有立绘，不开口；肉肉、芝麻糊用自己的立绘说原著里的话；战地佬只在胜利对白里出现，不上图
    for (const name of ["永氏", "嗷嗷芝麻糊", "吴涛", "收音机"]) expect(allLines(yz).some(l => l.speaker === name)).toBe(false);
    expect(allLines(yz).filter(l => l.speaker === "肉肉").length, "肉肉").toBeGreaterThan(0);
    expect(allLines(yz).filter(l => l.speaker === "肉肉").every(l => l.portraitId === "rourou"), "肉肉").toBe(true);
    expect(allLines(yz).filter(l => l.speaker === "芝麻糊").length, "芝麻糊").toBeGreaterThan(0);
    expect(allLines(yz).filter(l => l.speaker === "芝麻糊").every(l => l.portraitId === "zhimahu"), "芝麻糊").toBe(true);
    expect(allUnits(yz).some(u => u.generalId === "zhandilao")).toBe(false);
    expect(allUnits(yz).some(u => u.faction === "mutants" && u.generalId)).toBe(false);
  });
});

describe("雾色中的血战：剧情和战局同步", () => {
  it("turn 1: the test injection kills the crippled juvenile, then Yongshi walks out of the fog and offers “evolution”", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/不到一分钟就没了呼吸和心跳/);
    expect(texts(s1)).toMatch(/超大号垃圾君/);
    expect(texts(s1)).toMatch(/报酬是……进化/);
    expect(texts(s1)).toMatch(/熊更可爱一点/);
    expect(texts(s1)).toMatch(/两枚缩短了引信的手榴弹/);
    expect(unit(s1, JUVENILE)).toBeUndefined();
    expect(unit(s1, YONGSHI)).toMatchObject({ defId: "deathclaw_matriarch", hp: UNIT_DEFS.deathclaw_matriarch.maxHp });
    expect(s1.triggeredEvents.indexOf("evt-yz-inject")).toBeLessThan(s1.triggeredEvents.indexOf("evt-yz-fog"));
    expect(BROOD.some(id => unit(s1, id))).toBe(false);
    expect(DEATH.some(id => unit(s1, id))).toBe(false);
    // 孩子们还没现身：次要目标不算数
    expect(progress(s1, "obj-yz-brood").done).toBe(false);
    expect(s1.outcome).toBe("ongoing");
  });

  it("turn 2: Sisi's 37 mm and the Legion's three shells take half its health; the brood and 270 of the Death Corps come out of the fog", () => {
    const s1 = start();
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/37mm穿甲燃烧弹/);
    expect(texts(s2)).toMatch(/B计划——快躲开/);
    expect(texts(s2)).toMatch(/三发100mm高爆弹/);
    expect(texts(s2)).toMatch(/血清也炸得稀碎/);
    expect(texts(s2)).toMatch(/我们也摇人了/);
    expect(texts(s2)).toMatch(/二百七十人/);
    expect(texts(s2)).toMatch(/德玛西亚/);
    expect(unit(s2, YONGSHI)!.hp).toBe(unit(s1, YONGSHI)!.hp - 260);
    expect(BROOD.every(id => unit(s2, id)?.defId === "wild_deathclaw")).toBe(true);
    expect(DEATH.every(id => unit(s2, id))).toBe(true);
    expect(unit(s2, BIANYUAN)!.generalId).toBe("bianyuan");
    expect(unit(s2, SISI)).toMatchObject({ generalId: "sisi", defId: "exo_infantry" });
    // 死亡兵团从西边和街口两侧冲出来，孩子们在永氏身后
    for (const id of DEATH) expect(col(unit(s2, id)!), id).toBeLessThanOrEqual(8);
    for (const id of BROOD) expect(col(unit(s2, id)!), id).toBeGreaterThanOrEqual(9);
    expect(s2.triggeredEvents.indexOf("evt-yz-shot")).toBeLessThan(s2.triggeredEvents.indexOf("evt-yz-charge"));
    expect(progress(s2, "obj-yz-brood")).toMatchObject({ done: false, current: 0, total: BROOD.length });
  });

  it("the fight goes on with no speeches needed; later turns only mark the hour", () => {
    const s3 = through(start(), 3);
    expect(texts(s3)).toMatch(/一群疯子/);
    const s5 = through(s3, 5);
    expect(texts(s5)).toMatch(/恢复力是有极限的/);
    expect(texts(s5)).toMatch(/铁链/);
    const s8 = through(s5, 8);
    expect(texts(s8)).toMatch(/雾快散了/);
  });

  it("felling Yongshi wins; the brood is a side goal; losing the library or the fog lifting is a defeat", () => {
    const s2 = through(start(), 2);
    expect(s2.outcome).toBe("ongoing");
    expect(progress(without(s2, ...BROOD), "obj-yz-brood").done).toBe(true);
    expect(advanceTurnAndIncome(without(s2, ...BROOD)).outcome).toBe("ongoing");
    const won = advanceTurnAndIncome(without(s2, YONGSHI));
    expect(won.outcome).toBe("victory");
    expect(advanceTurnAndIncome(owning(s2, LIBRARY, "mutants")).outcome).toBe("defeat");
    let s = through(start(), yz.maxTurns);
    expect(s.outcome).toBe("ongoing");
    s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (yz.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/大雾/, /四肢被咬断/, /左上角的那支血清/, /试毒/, /二百七十人/, /三发100mm炮弹/]) expect(intro).toMatch(w);
    const victory = (yz.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/铁链/, /你不是死了吗/, /强大有很多种/, /这把斧头可是专门为你准备的/, /B计划……就是没有计划/, /干就是完了/, /百夫长/, /十七只/, /一部分属于那家伙的权限/, /79号避难所/]) expect(victory).toMatch(w);
  });
});
