import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_FUSHAN_213 as fs, FUSHAN_UIDS } from "./stageFushan213";
import { allLines, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 727~729 章
const CHAPTER_END = 729;
const { BIANYUAN, RIDERS, CORPS, GERUI, WARBAND, GARRISON, BASE, NEST, PEAK } = FUSHAN_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(fs);
const bianyuan = (s: GameState) => s.units.find(u => u.uid === BIANYUAN)!;

describe("府山：地图和原著约定", () => {
  it("matches its blueprint; it comes after Gold Gallon and before the Broken Blade", () => {
    expectStageContracts(fs, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["bianyuan"] } });
    expect(fs.chapterRef).toMatch(/727~729/);
    expectOrder(STAGE_ORDER.alliance, "all-213-graywolf", "all-213-fushan");
    expectOrder(STAGE_ORDER.alliance, "all-213-fushan", "all-18-tenpeaks-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(fs, CHAPTER_END);
  });

  it("rail line and the Weifu base to the north, the Wei river in the middle, Fushan to the south; no recruiting", () => {
    expect(tile(fs, BASE)).toMatchObject({ owner: "allies", label: "卫府军事基地" });
    expect(tile(fs, NEST)).toMatchObject({ owner: "mutants", isKeyObjective: true, label: "石角氏族巢穴（孵化室）" });
    expect(tile(fs, PEAK)).toMatchObject({ owner: "mutants", isKeyObjective: true, label: "府山最高峰" });
    // 河道中段被 902 毫米炮弹蒸干，能过河；其余是河
    const row4 = fs.tiles.filter(t => t.r === 4);
    expect(row4.filter(t => t.terrain !== "river").length).toBeGreaterThanOrEqual(3);
    expect(row4.filter(t => t.terrain === "river").length).toBeGreaterThanOrEqual(10);
    expect(fs.unlockedUnitIds).toEqual([]);
    expect(fs.enemyProduction ?? []).toHaveLength(0);
    expect(fs.startingResources.respawnPoints).toBe(0);
  });

  it("the Death Legion rides deathclaws; the shell already halved Gerui's thousand; the junk guy is not on the map", () => {
    for (const id of [BIANYUAN, ...RIDERS]) expect(unit(start(), id)).toMatchObject({ faction: "alliance", defId: "tamed_deathclaw" });
    for (const id of WARBAND) expect(unit(start(), id)!.hp, id).toBeLessThan(unit(start(), id)!.maxHp);
    for (const id of CORPS) expect(unit(start(), id)).toMatchObject({ faction: "allies" });
    expect(fs.units.some(u => u.generalId === "lajijun")).toBe(false);
    // 杨凯没有立绘，不开口；比特用自己的立绘说原话；强人所难这一关没有原话；格瑞用自己的立绘喊原著里那一句
    for (const name of ["杨凯", "强人所难", "午夜带伞不带刀"]) expect(allLines(fs).some(l => l.speaker === name)).toBe(false);
    for (const [name, id] of Object.entries({ 比特: "bite" })) {
      const said = allLines(fs).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    expect(allLines(fs).filter(l => l.speaker === "格瑞").map(l => [l.portraitId, l.text])).toEqual([["gerui", "散开！冲锋！"]]);
  });
});

describe("府山：剧情和战局同步", () => {
  it("turn 2 the construction corps watch; turn 3 Bianyuan turns down the camp and leads the charge uphill; turn 4 Fuzhai turns up", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/大角鹿神在上/);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/莫让远方的朋友们看扁了/);
    expect(texts(s3)).toMatch(/把我们的旗帜插在他们的山顶/);
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/你们咋不修个桥/);
  });

  it("taking the nest frees the prisoners; killing Gerui and holding the nest and the peak wins", () => {
    const nest = capture(start(), 7, 8, bianyuan(start()));
    expect(texts(nest)).toMatch(/送她们去奇点城吧/);
    expect(progress(nest, "obj-fs-nest").done).toBe(true);
    const peak = capture(nest, 7, 10, nest.units.find(u => u.uid === RIDERS[0])!);
    expect(progress(peak, "obj-fs-peak").done).toBe(true);
    expect(peak.outcome).toBe("ongoing");
    const won = advanceTurnAndIncome(without(peak, GERUI));
    expect(won.outcome).toBe("victory");
    // 一个也不放回南岸只算次要目标
    expect(progress(without(start(), ...WARBAND), "obj-fs-river").done).toBe(true);
  });

  it("running out the day without the peak is a defeat", () => {
    let s = without(start(), GERUI, ...GARRISON);
    while (s.outcome === "ongoing" && s.turn <= fs.maxTurns) s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (fs.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/902毫米/, /凯旋城/, /南方建设兵团/, /格瑞/, /什么玩意儿/, /散开！冲锋！/, /骑枪/]) expect(intro).toMatch(w);
    const victory = (fs.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/府山的最高峰/, /浮桥/, /只要参团了就不算混/, /四十里/, /此战大捷/]) expect(victory).toMatch(w);
  });
});
