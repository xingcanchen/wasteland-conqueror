import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { G53_UIDS, STAGE_G53_FEINT_212 as g53 } from "./stageG53Feint212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 459~462 章
const CHAPTER_END = 462;
const { TRENCH, MG, PICKET, TRUCKS, PANGOLIN, SORTIE, SLOPE, CAMP, TRENCH_LINE } = G53_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(g53);
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "legion"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
/** 清掉坡下的潜听哨，再从旁边真走上去占领 */
const takeSlope = (s: GameState) => capture(without(s, ...PICKET, "g53-pk-v1", "g53-pk-h1"), 8, 5);

describe("萌新送人头：地图和原著约定", () => {
  it("matches its blueprint; it follows the Lost Valley and comes before the G40 blitz", () => {
    expectStageContracts(g53, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expect(g53.chapterRef).toMatch(/459~462/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-10-lostvalley-212", "all-212-g53feint");
    expectOrder(line, "all-212-g53feint", "all-212-g40blitz");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(g53, CHAPTER_END);
  });

  it("one trench line with a single heavy machine gun; the dune slope a kilometre out; the camp can truck in more rookies", () => {
    for (const c of TRENCH_LINE) expect(tile(g53, c).owner).toBe("legion");
    expect(tile(g53, SLOPE)).toMatchObject({ owner: "legion", isKeyObjective: true, label: "沙丘坡下（离阵地一公里）" });
    expect(tile(g53, CAMP)).toMatchObject({ owner: "alliance", label: "风暴兵团前线营地" });
    expect(allUnits(g53).filter(u => u.defId === "hyena_apc").map(u => u.uid)).toEqual([MG]);
    expect(g53.unlockedUnitIds).toEqual(["scavenger_militia"]);
    expect(g53.enemyProduction ?? []).toHaveLength(0);
    // 战壕里的人不出来；冲锋的都是没留名字的萌新
    for (const id of TRENCH) expect(g53.units.find(u => u.uid === id)!.anchor?.radius).toBe(0);
    expect(allUnits(g53).some(u => u.generalId)).toBe(false);
    // 我最黑用自己的立绘说话；卡卡罗特这一关没有原话；潘妮、阿捏没有立绘，只在旁白里出现；穿山甲在对面，不带将领上图
    for (const name of ["卡卡罗特", "潘妮", "阿捏", "手握棋盘", "博福特"]) expect(allLines(g53).some(l => l.speaker === name)).toBe(false);
    for (const [name, id] of Object.entries({ 我最黑: "wozuihei" })) {
      const said = allLines(g53).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });
});

describe("萌新送人头：剧情和战局同步", () => {
  it("turn 2 eight trucks of rookies arrive; turn 3 Griffin sends the G53 sector more ammunition", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/一百二十把老步枪/);
    expect(texts(s2)).toMatch(/我用手枪就够了/);
    for (const id of TRUCKS) expect(unit(s2, id), id).toBeDefined();
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/优先满足G53防区的弹药/);
    expect(unit(s3, "g53-rs-1")).toBeDefined();
  });

  it("taking the dune slope fires twelve gas-canister rockets on the trench; next turn the Pangolin comes out", () => {
    const s3 = through(start(), 3);
    const taken = takeSlope(s3);
    expect(texts(taken)).toMatch(/十二枚煤气罐火箭/);
    expect(texts(taken)).toMatch(/比100mm火炮还响/);
    for (const id of TRENCH) expect(unit(taken, id)!.hp, id).toBe(unit(s3, id)!.hp - 30);
    expect(unit(taken, PANGOLIN)).toBeUndefined();
    const s4 = advanceTurnAndIncome(taken);
    expect(texts(s4)).toMatch(/收了那帮狗东西/);
    for (const id of SORTIE) expect(unit(s4, id)?.aiOrder, id).toEqual({ kind: "attack", target: SLOPE });
  });

  it("the slope has to be ours when dusk falls on turn 9; holding it earlier does not end the battle", () => {
    const taken = takeSlope(through(start(), 3));
    let s = through(taken, 8);
    expect(owning(s, SLOPE, "alliance").outcome).toBe("ongoing");
    s = owning(s, SLOPE, "alliance");
    const dusk = advanceTurnAndIncome(s);
    expect(dusk.triggeredEvents).toContain("evt-g53-dusk");
    expect(dusk.outcome).toBe("victory");
    expect(advanceTurnAndIncome(owning(s, SLOPE, "legion")).outcome).toBe("ongoing");
    expect(progress(without(dusk, MG), "obj-g53-mg").done).toBe(true);
    // 坡下一直丢着，天黑之后撑到回合上限也算输
    let lost = owning(s, SLOPE, "legion");
    while (lost.outcome === "ongoing" && lost.turn <= g53.maxTurns) lost = advanceTurnAndIncome(owning(lost, SLOPE, "legion"));
    expect(lost.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (g53.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/弹药却见了底/, /只有一挺重机枪/, /负债大眼/, /下一波该风暴兵团了/, /你自个儿撤回来/]) expect(intro).toMatch(w);
    const victory = (g53.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/一个千人队/, /优先满足G53防区的弹药/, /突破口/, /手下留情显得太假了/, /G40号防区的弹药/]) expect(victory).toMatch(w);
  });
});
