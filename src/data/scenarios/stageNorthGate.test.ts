import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { ax } from "./mapBuilder";
import { NORTH_GATE_UIDS, STAGE_NORTH_GATE_211 as ng } from "./stageNorthGate211";
import { allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit } from "./stageTestKit";

// 新插的主线第一关：原著 69 章（血手氏族的十人队南下）到 71 章（绞架、夏盐的警告、熊派猹去催）
const CHAPTER_END = 71;
const { CHUGUANG, HUAN, KIN, VETERAN_ONLY, HARDCORE, LAJIJUN } = NORTH_GATE_UIDS;
const [BRIDGE_COL, BRIDGE_ROW, CLEARING_COL, CLEARING_ROW] = [8, 2, 8, 3];
const GATE = ax(8, 6), MARKET = ax(8, 5), BRIDGE = ax(BRIDGE_COL, BRIDGE_ROW), CLEARING = ax(CLEARING_COL, CLEARING_ROW);
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "raiders"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(ng);

describe("北门首战：地图和原著约定", () => {
  it("matches its blueprint and deployment; it opens the alliance line, before the night raid and the wetland", () => {
    expectStageContracts(ng, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["chuguang"] } });
    expect(ng.era).toBe("211");
    expect(ng.chapterRef).toMatch(/69~71/);
    expect(ng.mapArtOrder).toBe(1);
    const line = STAGE_ORDER.alliance;
    expect(line.slice(0, 3)).toEqual(["all-211-northgate", "all-211-nightraid", "all-01-wetland-211"]);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(ng, CHAPTER_END);
  });

  it("the outpost: the north gate, the market outside it, the overpass bridgehead and the clearing", () => {
    expect(tile(ng, GATE)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "前哨基地北门" });
    expect(tile(ng, MARKET)).toMatchObject({ owner: "alliance", label: "北门外的集市" });
    // 只有据点格能占领，桥头和空地都得是据点
    expect(tile(ng, BRIDGE)).toMatchObject({ terrain: "city", owner: "raiders", isKeyObjective: true, label: "出城高架的桥头" });
    expect(tile(ng, CLEARING)).toMatchObject({ terrain: "city", owner: "raiders", isKeyObjective: true, label: "林间空地" });
    // 西边靠着菱湖
    for (let r = 5; r < 11; r++) expect(tile(ng, ax(0, r)).terrain, `0,${r}`).toBe("river");
    // 一场门口的遭遇战：不征兵、不复活，掠夺者也只来了这一队
    expect(ng.unlockedUnitIds).toEqual([]);
    expect(ng.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of ng.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("Chuguang and the reserves against Huan's squad; the extra raiders only come on harder settings", () => {
    const ours = ng.units.filter(u => u.faction === "alliance");
    expect(ours.every(u => u.defId === "scavenger_militia")).toBe(true);
    expect(ours.find(u => u.uid === CHUGUANG)!.generalId).toBe("chuguang");
    expect(ng.allowedGeneralIds).toEqual(["chuguang", "lajijun"]);
    const raiders = ng.units.filter(u => u.faction === "raiders");
    expect(raiders.map(u => u.uid).sort()).toEqual([HUAN, ...KIN].sort());
    expect(raiders.some(u => u.generalId)).toBe(false);
    expect(unit(start(), HUAN)).toMatchObject({ veterancy: 2, morale: "high" });
    for (const u of raiders) expect(u.anchor, u.uid).toMatchObject({ ...CLEARING, radius: 1 });
    const extra = ng.difficultyUnits!;
    expect(extra.veteranOnly!.map(u => u.uid)).toEqual(VETERAN_ONLY);
    expect(extra.hardcore!.map(u => u.uid)).toEqual(HARDCORE);
    const count = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(ng, d)).units.filter(u => u.faction === "raiders").length;
    expect([count("rookie"), count("veteran"), count("hardcore")]).toEqual([4, 7, 7]);
    // 难度加的人两个守桥头、一个直扑北门
    for (const d of [extra.veteranOnly!, extra.hardcore!]) expect(d.map(u => u.aiOrder?.kind ?? "hold")).toEqual(["hold", "hold", "attack"]);
    expect(ng.maxTurns).toBe(10);
    // 牛马小队当时在城里打猎，不上这张图
    expect(allUnits(ng).filter(u => u.generalId).map(u => u.generalId).sort()).toEqual(["chuguang", "lajijun"]);
  });
});

describe("北门首战：剧情和战局同步", () => {
  it("turn 1: Huan's squad shoots up the market; Chuguang sends the reserves out of both gates", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/以哨声为号/);
    expect(texts(s1)).not.toMatch(/自由开火/); // fire only opens on the turn-2 whistle
    expect(texts(s1)).toMatch(/两人一杆转轮步枪/);
    expect(tile(s1, MARKET).owner).toBe("raiders");
  });

  it("turn 2: the whistle, fire from both flanks pins them down fifty metres back", () => {
    const s1 = start();
    const before = unit(s1, HUAN)!.hp;
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/哨声/);
    expect(texts(s2)).toMatch(/自由开火/);
    expect(texts(s2)).toMatch(/散开后撤一百米集结/);
    expect(unit(s2, HUAN)!.hp).toBe(before - 15);
  });

  it("turn 4: more players arrive, Lajijun among them", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/垃圾君/);
    expect(unit(s4, LAJIJUN)).toMatchObject({ faction: "alliance", generalId: "lajijun" });
  });

  it("the bridgehead brings the flank, Wenzi's flamethrower, then the clearing is open; Huan surrenders on the second whistle", () => {
    const s1 = start();
    // 蚊子还没喷火之前，林间空地不算
    expect(progress(owning(s1, CLEARING, "alliance"), "obj-ng-clearing")).toMatchObject({ done: false, waiting: true });
    // 先占林间空地不算数，也不会提前逼降
    const early = capture(s1, CLEARING_COL, CLEARING_ROW);
    expect(early.triggeredEvents).not.toContain("evt-ng-charge");
    const flanked = capture(s1, BRIDGE_COL, BRIDGE_ROW);
    expect(flanked.triggeredEvents).toContain("evt-ng-flank");
    expect(texts(flanked)).toMatch(/跟他们拼了/);
    const s2 = advanceTurnAndIncome({ ...flanked, pendingDialogues: [] });
    expect(s2.triggeredEvents).toContain("evt-ng-wenzi");
    expect(texts(s2)).toMatch(/感受老子的火热吧/);
    const won = capture(s2, CLEARING_COL, CLEARING_ROW);
    expect(won.triggeredEvents).toContain("evt-ng-charge");
    expect(texts(won)).toMatch(/我们投降/);
    expect(won.surrenderedUids).toEqual(expect.arrayContaining([HUAN, ...KIN]));
    expect(won.outcome).toBe("victory");
  });

  it("losing the north gate is a defeat; the kin squad and the market are side goals", () => {
    const s2 = through(start(), 2);
    expect(advanceTurnAndIncome(owning(s2, GATE, "raiders")).outcome).toBe("defeat");
    expect(ng.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-ng-kin", "obj-ng-market"]);
    expect(progress(owning(s2, MARKET, "alliance"), "obj-ng-market").done).toBe(true);
  });

  it("intro and victory follow the book", () => {
    const intro = (ng.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/血手氏族/, /十个人，还牵着三条狗/, /有掠夺者攻过来了/, /疗养院电梯/]) expect(intro).toMatch(w);
    const victory = (ng.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/四十五人/, /七名玩家受伤，一个没死/, /三个被俘/, /城里打猎/, /乘胜追击/, /战争已经开始了/, /去地狱忏悔吧/, /并没有表面上看起来那么弱/, /派人去催/]) expect(victory).toMatch(w);
  });
});
