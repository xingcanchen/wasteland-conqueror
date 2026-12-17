import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { UNIT_DEFS } from "../roster";
import { DUST_TOWN_UIDS, STAGE_DUST_TOWN_213 as dt } from "./stageDustTown213";
import { allLines, allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 557~560 章
const CHAPTER_END = 560;
const { LAJIJUN, VILLAGERS, RALLY, LAOBAI, YESHI, FANGCHANG, KUANGFENG, ZEALOTS, MISSIONARY, TOWNHALL, MILL, GATE, YARD } = DUST_TOWN_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(dt);
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "torch"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });

describe("信仰之战：地图和原著约定", () => {
  it("matches its blueprint; it follows the Boulder City crackdown and comes before the Jinhe counterattack", () => {
    expectStageContracts(dt, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["lajijun"] } });
    expect(dt.era).toBe("213");
    expect(dt.chapterRef).toMatch(/557~560/);
    expectOrder(STAGE_ORDER.alliance, "all-14-boulder-212", "all-213-dusttown");
    expectOrder(STAGE_ORDER.alliance, "all-213-dusttown", "all-15-jinhe-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; the players without portraits only appear in narration", () => {
    expectDialogueRules(dt, CHAPTER_END);
    for (const name of ["强人所难", "戒烟", "陈雨桐", "秦柏天", "张正阳", "罗乾"]) expect(allLines(dt).some(l => l.speaker === name)).toBe(false);
    for (const [name, id] of Object.entries({ 我想静静: "jingjing" })) {
      const said = allLines(dt).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("the town hall behind the low wall and its gate, the mill Lajijun built, the logging yard two kilometres north", () => {
    expect(tile(dt, TOWNHALL)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "尘埃镇镇公所" });
    expect(tile(dt, MILL)).toMatchObject({ terrain: "city", owner: "alliance", label: "垃圾君带人盖的风车磨坊" });
    expect(tile(dt, GATE)).toMatchObject({ terrain: "road", label: "两人高的栅栏门" });
    expect(tile(dt, YARD)).toMatchObject({ terrain: "city", label: "北边两公里的废弃伐木场" });
    expect(dt.tiles.filter(t => t.structure?.kind === "trench")).toHaveLength(7);
    // 镇上能把村民编成民兵；没有存档点，倒下的玩家回不来；敌方不造兵
    expect(dt.unlockedUnitIds).toEqual(["scavenger_militia"]);
    expect(dt.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(start().resources).toMatchObject({ coins: 100, respawnPoints: 0 });
    expect(dt.enemyProduction ?? []).toHaveLength(0);
  });

  it("Lajijun is a deathclaw in a hunter exoskeleton; the zealots are drugged believers; the missionary never fights", () => {
    expect(dt.units.find(u => u.uid === LAJIJUN)).toMatchObject({ defId: "tamed_deathclaw", generalId: "lajijun" });
    for (const id of ZEALOTS) expect(dt.units.find(u => u.uid === id), id).toMatchObject({ defId: "nago_zealot", faction: "torch", aiOrder: { kind: "attack", target: TOWNHALL } });
    expect(UNIT_DEFS.nago_zealot).toMatchObject({ category: "infantry", tier: 1, minEra: "213" });
    expect(dt.units.find(u => u.uid === MISSIONARY)).toMatchObject({ dormant: true, faction: "torch" });
    // 燃烧兵团开局不在图上
    for (const id of [LAOBAI, YESHI, FANGCHANG, KUANGFENG]) expect(dt.units.some(u => u.uid === id), id).toBe(false);
    expect(allUnits(dt).filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId).sort()).toEqual(["fangchang", "kuangfeng", "lajijun", "laobai", "yeshi"]);
  });
});

describe("信仰之战：剧情和战局同步", () => {
  it("turn 1: two minutes are up, the unseen guns hit the mill; the zealots open fire", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/时间到了/);
    expect(texts(s1)).toMatch(/给老子打/);
    // 火炮没什么准头：矮墙边的民兵只掉一点血
    for (const id of VILLAGERS) expect(unit(s1, id)!.hp, id).toBeGreaterThan(unit(s1, id)!.maxHp * 0.85);
  });

  it("turn 2: the zealots feel no pain; Laobai calls in; two rockets land before the gate and group one lands at the logging yard", () => {
    const s1 = start();
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/嗑药了/);
    expect(texts(s2)).toMatch(/红名/);
    expect(texts(s2)).toMatch(/两枚火箭弹/);
    for (const id of [LAOBAI, YESHI, FANGCHANG, KUANGFENG]) expect(unit(s2, id), id).toMatchObject({ faction: "alliance" });
  });

  it("turn 3: hunting time; the missionary flees into the woods; turn 4 the villagers climb over the wall", () => {
    const s3 = through(start(), 3);
    expect(texts(s3)).toMatch(/猎杀时刻到了/);
    expect(unit(s3, MISSIONARY)).toBeUndefined();
    expect(s3.surrenderedUids).toContain(MISSIONARY);
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/神罚/);
    for (const id of RALLY) expect(unit(s4, id), id).toMatchObject({ faction: "alliance" });
  });

  it("beating the zealots wins; losing the town hall at any time loses; the mill is only a bonus", () => {
    const won = advanceTurnAndIncome(without(start(), ...ZEALOTS));
    expect(won.outcome).toBe("victory");
    expect(advanceTurnAndIncome(owning(start(), TOWNHALL, "torch")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(owning(through(start(), 4), TOWNHALL, "torch")).outcome).toBe("defeat");
    expect(dt.objectives.find(o => o.id === "obj-dt-mill")).toMatchObject({ optional: true });
    expect(progress(owning(start(), MILL, "torch"), "obj-dt-mill").done).toBe(false);
    // 教徒一直没打垮，撑到回合上限也算输
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= dt.maxTurns) s = advanceTurnAndIncome(s);
    expect(s.outcome).not.toBe("victory");
  });

  it("intro and victory follow the book", () => {
    const intro = (dt.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/213年1月1日/, /火炬教会/, /一支百人队/, /伐木场南侧的空地/, /随时准备支援/, /两分钟/]) expect(intro).toMatch(w);
    const victory = (dt.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/他跑不了/, /张正阳/, /罗乾/, /圣域/, /圣水/, /九十二名/, /十一人/, /这时间卡的也太巧了/]) expect(victory).toMatch(w);
  });
});
