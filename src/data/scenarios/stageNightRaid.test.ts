import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { ax } from "./mapBuilder";
import { NIGHT_RAID_UIDS, STAGE_NIGHT_RAID_211 as nr } from "./stageNightRaid211";
import { allUnits, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线第二关：原著 79 章（烂尾楼守株待兔）到 82 章（拍卖会）
const CHAPTER_END = 82;
const { FANGCHANG, CHUGUANG, SLAVES, SCAR, DRUGGED, WEST, CHA, TRENCH_SQUADS, LAJIJUN, VO_DRUGGED, VO_WEST, HC_DRUGGED, HC_WEST } = NIGHT_RAID_UIDS;
const NORTH = ax(8, 6), WESTGATE = ax(2, 8), BUILDING = ax(11, 2), RALLY = ax(2, 1);
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "raiders"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(nr);

describe("夜袭：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between the north gate and the wetland", () => {
    expectStageContracts(nr, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["fangchang", "chuguang"] } });
    expect(nr.era).toBe("211");
    expect(nr.chapterRef).toMatch(/79~82/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-211-northgate", "all-211-nightraid");
    expectOrder(line, "all-211-nightraid", "all-01-wetland-211");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(nr, CHAPTER_END);
  });

  it("the Z-shaped trench in front of the wall, the two gates, the unfinished building and the rally point", () => {
    expect(tile(nr, NORTH)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "前哨基地北门" });
    expect(tile(nr, WESTGATE)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "前哨基地西门" });
    expect(tile(nr, BUILDING)).toMatchObject({ terrain: "ruins", owner: "alliance", label: "工地旁的烂尾楼" });
    expect(tile(nr, RALLY)).toMatchObject({ owner: "raiders", label: "掠夺者的集合点" });
    const trenches = nr.tiles.filter(t => t.structure?.kind === "trench");
    expect(trenches).toHaveLength(11);
    for (const t of trenches) expect(t.structure!.faction, key(t)).toBe("alliance");
    // 战壕有一段往前错开，才是 Z 字形
    expect(new Set(trenches.map(t => t.r)).size).toBeGreaterThan(1);
    expect(nr.unlockedUnitIds).toEqual([]);
    expect(nr.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
  });

  it("the ox squad waits in the building; the night raiders only show up at midnight", () => {
    const s = start();
    const ox = ["fangchang", "laobai", "yeshi", "kuangfeng"];
    for (const g of ox) expect(nr.units.find(u => u.generalId === g), g).toBeDefined();
    expect(nr.allowedGeneralIds).toEqual(["fangchang", "laobai", "yeshi", "kuangfeng", "chuguang", "lajijun"]);
    expect(s.units.filter(u => u.faction === "raiders").map(u => u.uid).sort()).toEqual([...SLAVES].sort());
    for (const id of SLAVES) expect(unit(s, id)!.aiOrder).toMatchObject({ kind: "attack", target: BUILDING });
    expect(nr.difficultyUnits ?? {}).toEqual({});
    const at4 = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(nr, d)), 4).units
      .filter(u => u.faction === "raiders" && !u.uid.startsWith("nr-slave")).length;
    expect([at4("rookie"), at4("veteran"), at4("hardcore")]).toEqual([6, 11, 11]);
    expect(nr.maxTurns).toBe(10);
    expect(allUnits(nr).filter(u => u.generalId).map(u => u.generalId).sort())
      .toEqual(["chuguang", "fangchang", "kuangfeng", "lajijun", "laobai", "yeshi"]);
  });
});

describe("夜袭：剧情和战局同步", () => {
  it("turns 1~3: the slaves walk into the trap, the can of powder, then they are tied up", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/开团/);
    expect(unit(s1, SLAVES[0])!.hp).toBe(Math.round(unit(s1, SLAVES[0])!.maxHp * 0.8) - 40);
    const s3 = through(s1, 3);
    expect(s3.triggeredEvents).toEqual(expect.arrayContaining(["evt-nr-can", "evt-nr-bind", "evt-nr-dusk"]));
    expect(texts(s3)).toMatch(/欢迎来到废土/);
    for (const id of SLAVES) if (unit(s3, id)) expect(s3.surrenderedUids).toContain(id);
    expect(s3.heldObjectiveIds).toContain("obj-nr-building");
  });

  it("turn 4: Xiaoqi sees eleven men to the north and ten to the west; the trench squads take their places", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/521米/);
    expect(texts(s4)).toMatch(/611米/);
    for (const id of [SCAR, ...DRUGGED, ...WEST]) expect(unit(s4, id)?.faction, id).toBe("raiders");
    for (const id of DRUGGED) expect(unit(s4, id)!.aiOrder).toMatchObject({ kind: "attack", target: NORTH });
    // 猹带的人看见战壕就停在林子边上，萌新档没人冲西门；老玩家、硬核加的人才冲
    for (const id of WEST) expect(unit(s4, id)!.aiOrder).toBeUndefined();
    const vet4 = through(createInitialGameState(applyDifficulty(nr, "veteran")), 4);
    for (const id of VO_WEST) expect(unit(vet4, id)!.aiOrder, id).toMatchObject({ kind: "attack", target: WESTGATE });
    for (const id of [...TRENCH_SQUADS, LAJIJUN]) expect(unit(s4, id)?.faction, id).toBe("alliance");
    expect(unit(s4, LAJIJUN)!.generalId).toBe("lajijun");
    expect(unit(s4, CHA)).toBeUndefined();
  });

  it("turns 5~7: the trench volley, Cha runs for the rally point, one hammer blow and the rest surrender", () => {
    const s4 = through(start(), 4);
    const before = unit(s4, DRUGGED[0])!.hp;
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/一轮齐射/);
    if (unit(s5, DRUGGED[0])) expect(unit(s5, DRUGGED[0])!.hp).toBeLessThanOrEqual(before - 45);
    const s6 = through(s5, 6);
    expect(unit(s6, CHA)).toMatchObject({ faction: "raiders", aiOrder: { kind: "attack", target: RALLY } });
    const s7 = through(s6, 7);
    expect(texts(s7)).toMatch(/B模式/);
    expect(unit(s7, CHA)).toBeUndefined();
    for (const id of [SCAR, ...WEST]) if (unit(s7, id)) expect(s7.surrenderedUids, id).toContain(id);
    // 打了兴奋剂的奴隶兵不投降
    for (const id of DRUGGED) expect(s7.surrenderedUids, id).not.toContain(id);
  });

  it("the drugged slaves count only after the hammer; losing either gate is a defeat", () => {
    const s5 = through(start(), 5);
    expect(progress(without(s5, ...DRUGGED), "obj-nr-drugged")).toMatchObject({ done: false });
    expect(advanceTurnAndIncome(owning(s5, NORTH, "raiders")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(owning(s5, WESTGATE, "raiders")).outcome).toBe("defeat");
    const s7 = through(start(), 7);
    const won = advanceTurnAndIncome({ ...without(s7, ...DRUGGED, ...VO_DRUGGED, ...HC_DRUGGED), pendingDialogues: [] });
    expect(won.outcome).toBe("victory");
    expect(nr.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-nr-building", "obj-nr-scar"]);
    // 难度加的兴奋剂奴隶兵也要打垮
    expect(nr.objectives.find(o => o.id === "obj-nr-drugged")!.targetUnitUids).toEqual([...DRUGGED, ...VO_DRUGGED, ...HC_DRUGGED]);
    for (const id of [...VO_WEST, ...HC_WEST]) expect(nr.events!.find(e => e.id === "evt-nr-surrender")!.surrenderUnitUids).toContain(id);
  });

  it("intro and victory follow the book", () => {
    const intro = (nr.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/从不轻敌/, /十夫长翻倍/, /咋还没有人来/, /放几个奴隶冲过去/]) expect(intro).toMatch(w);
    const victory = (nr.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/六十七名玩家，轻伤五人/, /死十四，降七/, /五百六十七枚/, /滑铲/]) expect(victory).toMatch(w);
    expect(unit(start(), FANGCHANG)!.generalId).toBe("fangchang");
    expect(nr.units.find(u => u.uid === CHUGUANG)!.generalId).toBe("chuguang");
  });
});
