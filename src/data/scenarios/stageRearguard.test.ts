import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { REARGUARD_UIDS, STAGE_REARGUARD_213 as rg } from "./stageRearguard213";
import { allLines, allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 565~567 章
const CHAPTER_END = 567;
const { SHAJI, LAJIJUN, OUGE, PIDUO, TRUCKS, CREW, TIDE, GULU, LAST, TOWN, WEST, EDGE, EDGE_TILES } = REARGUARD_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(rg);
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "mutants"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const players = (s: GameState) => s.units.filter(u => u.faction === "alliance").map(u => u.uid);

describe("林间血战：地图和原著约定", () => {
  it("matches its blueprint; it follows the Champion institute night and comes before the Jinhe counterattack", () => {
    expectStageContracts(rg, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["lajijun", "shaji"] } });
    expect(rg.era).toBe("213");
    expect(rg.chapterRef).toMatch(/565~567/);
    expectOrder(STAGE_ORDER.alliance, "all-213-champion", "all-213-rearguard");
    expectOrder(STAGE_ORDER.alliance, "all-213-rearguard", "all-15-jinhe-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; the players and mutants without portraits only appear in narration", () => {
    expectDialogueRules(rg, CHAPTER_END);
    for (const name of ["皮城伞兵", "伏地劳模", "晓小笑书虫", "匹多", "戈摩", "秦柏天"]) expect(allLines(rg).some(l => l.speaker === name), name).toBe(false);
    // 欧格有了立绘，只说原著第 566 章那一句
    expect(allLines(rg).filter(l => l.speaker === "欧格").map(l => [l.text, l.portraitId])).toEqual([["冲进去！！杀光他们！！", "ouge"]]);
    for (const [name, id] of Object.entries({ 我想静静: "jingjing" })) {
      const said = allLines(rg).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    expect(allLines(rg).filter(l => l.speaker === "强人所难").length, "强人所难").toBeGreaterThan(0);
    expect(allLines(rg).filter(l => l.speaker === "强人所难").every(l => l.portraitId === "qiangrensuonan"), "强人所难").toBe(true);
  });

  it("the emptied Dust Town behind the woods, the two gaps in the forest edge; nobody recruits", () => {
    expect(tile(rg, TOWN)).toMatchObject({ terrain: "city", owner: "alliance", label: "尘埃镇（居民刚撤走）" });
    expect(tile(rg, WEST)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "林子西边的小路口" });
    expect(tile(rg, EDGE)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "丛林兵团的林缘阵地" });
    for (const c of EDGE_TILES) expect(tile(rg, c).terrain).toBe("forest");
    expect(rg.unlockedUnitIds).toEqual([]);
    expect(start().resources).toMatchObject({ respawnPoints: 0 });
    expect(rg.enemyProduction ?? []).toHaveLength(0);
  });

  it("twenty-three stay behind: Midnight Chicken's jungle corps in K-10 frames, Lajijun the deathclaw, Jingjing with the 20mm lance", () => {
    const mine = rg.units.filter(u => u.faction === "alliance");
    expect(mine).toHaveLength(7);
    expect(mine.find(u => u.uid === SHAJI)).toMatchObject({ defId: "jungle_corps", generalId: "shaji" });
    expect(mine.find(u => u.uid === LAJIJUN)).toMatchObject({ defId: "tamed_deathclaw", generalId: "lajijun" });
    expect(mine.filter(u => u.defId === "k10_heavy_infantry")).toHaveLength(4);
    expect(allUnits(rg).filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId).sort()).toEqual(["lajijun", "shaji"]);
    // 欧格坐在车上指挥，不往林子里冲；匹多是近四米高的义体变种人
    expect(rg.units.find(u => u.uid === OUGE)).toMatchObject({ defId: "mutant_cyborg", anchor: { radius: 1 } });
    expect(rg.units.find(u => u.uid === PIDUO)).toMatchObject({ defId: "mutant_cyborg", faction: "mutants" });
    for (const id of TRUCKS) expect(rg.units.find(u => u.uid === id), id).toMatchObject({ defId: "mutant_technical" });
  });
});

describe("林间血战：剧情和战局同步", () => {
  it("turn 1: four rockets stop three trucks; the mutants thrown out of them charge the woods", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/送死/);
    expect(texts(s1)).toMatch(/三辆卡车当场抛锚/);
    for (const id of TRUCKS) expect(unit(s1, id), id).toBeUndefined();
    for (const id of CREW) expect(unit(s1, id), id).toMatchObject({ faction: "mutants" });
  });

  it("turn 2 the next companies arrive; turn 3 the traps at the forest edge; turn 4 Gulu leads the charge into the woods", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/杀光他们/);
    for (const id of TIDE) expect(unit(s2, id), id).toMatchObject({ faction: "mutants" });
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/管理者大人万岁/);
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/伐木斧/);
    for (const id of [GULU, ...LAST]) expect(unit(s4, id), id).toMatchObject({ faction: "mutants" });
  });

  it("holding both gaps until the evacuees reach the hills wins on turn 5; losing either earlier, or every holdout, loses", () => {
    const s5 = through(start(), 5);
    expect(texts(s5)).toMatch(/走进了北边的山区/);
    expect(s5.outcome).toBe("victory");
    expect(advanceTurnAndIncome(owning(start(), WEST, "mutants")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(owning(through(start(), 3), EDGE, "mutants")).outcome).toBe("defeat");
    // 镇子本身不用守：居民已经撤走了
    expect(advanceTurnAndIncome(owning(start(), TOWN, "mutants")).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(without(start(), ...players(start()))).outcome).toBe("defeat");
    expect(rg.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-rg-gulu", "obj-rg-piduo"]);
    expect(progress(without(start(), PIDUO), "obj-rg-piduo").done).toBe(true);
  });

  it("intro and victory follow the book", () => {
    const intro = (rg.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/五支百人队/, /一个不留/, /至少五百/, /我打算留下来/, /送死没什么区别/, /LD-47/, /名字倒着写/, /咱就是来送死的/]) expect(intro).toMatch(w);
    const victory = (rg.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/山区/, /你爸爸/, /两百二十个/, /希望镇/]) expect(victory).toMatch(w);
    // 掏了匹多喉咙的那句只在匹多倒下时播
    expect(rg.victoryDialogues!.filter(l => /人头我先看上的/.test(l.text)).every(l => l.ifDead?.includes(PIDUO))).toBe(true);
  });
});
