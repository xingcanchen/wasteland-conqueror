import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_NORTHISLAND_213 as ni, NORTHISLAND_COORDS, NORTHISLAND_UIDS } from "./stageNorthIsland213";
import { allLines, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 774~776 章
const CHAPTER_END = 776;
const { LAOBAI, SQUADS, LUOYU, GUARDS, MARINES, GATORS, PALACE_GUARD, FANGCHANG } = NORTHISLAND_UIDS;
const { AIRFIELD, GUARDHOUSE, HANGAR, PALACE } = NORTHISLAND_COORDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(ni);
const alive = (s: GameState, id: string) => s.units.some(x => x.uid === id && x.hp > 0);
const mover = (s: GameState, id: string) => s.units.find(x => x.uid === id)!;

describe("登陆北岛：地图和原著约定", () => {
  it("matches its blueprint; it comes right after Shazhou", () => {
    expectStageContracts(ni, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["laobai"] } });
    expect(ni.chapterRef).toMatch(/774~776/);
    expectOrder(STAGE_ORDER.alliance, "all-20-shazhou-213", "all-213-northisland");
    expectOrder(STAGE_ORDER.alliance, "all-213-northisland", "all-21-deathcoast-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(ni, CHAPTER_END);
  });

  it("the airfield, guardhouse, hangar and palace are the North Federation's; no recruiting", () => {
    expect(tile(ni, AIRFIELD)).toMatchObject({ owner: "raiders", isKeyObjective: true, label: "北岛机场（跑道）" });
    expect(tile(ni, GUARDHOUSE)).toMatchObject({ owner: "raiders", terrain: "shelter" });
    expect(tile(ni, HANGAR)).toMatchObject({ owner: "raiders", terrain: "shelter" });
    expect(tile(ni, PALACE)).toMatchObject({ owner: "raiders", isKeyObjective: true, label: "总统府" });
    expect(ni.unlockedUnitIds).toEqual([]);
    expect(ni.enemyProduction ?? []).toHaveLength(0);
  });

  it("Laobai's Burning Legion lands in power armor; Luoyu flies a Thunder; the marines are not on the map yet", () => {
    for (const id of [LAOBAI, ...SQUADS]) expect(unit(start(), id)).toMatchObject({ faction: "alliance", defId: "power_armor" });
    expect(unit(start(), LAOBAI)!.generalId).toBe("laobai");
    expect(unit(start(), LUOYU)).toMatchObject({ defId: "thunder_fighter", generalId: "luoyu" });
    for (const id of [...MARINES, ...GATORS, FANGCHANG]) expect(alive(start(), id), id).toBe(false);
    for (const id of [...GUARDS, ...PALACE_GUARD]) expect(unit(start(), id)!.faction).toBe("raiders");
    // 查拉斯、伦迪、杀人之匕、肾斗士、李明辉、威克没有立绘，不开口
    for (const name of ["查拉斯", "伦迪", "杀人之匕", "肾斗士", "李明辉", "威克"]) expect(allLines(ni).some(l => l.speaker === name)).toBe(false);
  });
});

describe("登陆北岛：剧情和战局同步", () => {
  it("turn 2 the marines come from the northwest, with the two Alligators", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/别让他们靠近跑道/);
    for (const id of GATORS) expect(unit(s2, id)).toMatchObject({ faction: "raiders", defId: "alligator_apc" });
  });

  it("taking the runway calls Chips Harbor; from turn 4 the Overlords land and the marines give up", () => {
    const s0 = through(start(), 2);
    const held = capture(s0, 10, 5, mover(s0, LAOBAI));
    expect(texts(held)).toMatch(/比原定计划快了10分钟/);
    const s3 = through(held, 3);
    expect(alive(s3, FANGCHANG)).toBe(false);
    const s4 = through(s3, 4);
    expect(unit(s4, FANGCHANG)).toMatchObject({ faction: "alliance", generalId: "fangchang" });
    for (const id of [...MARINES, ...GATORS]) expect(alive(s4, id), id).toBe(false);
    expect(texts(s4)).toMatch(/是我们输了/);
  });

  it("the palace only counts after the marines surrender; airfield plus palace wins", () => {
    const s0 = through(start(), 2);
    let s = capture(s0, 10, 5, mover(s0, LAOBAI));
    s = capture(s, 9, 4, mover(s, SQUADS[0]));
    s = capture(s, 8, 6, mover(s, SQUADS[1]));
    s = capture(s, 8, 1, mover(s, SQUADS[2]));
    expect(progress(s, "obj-ni-airfield").done).toBe(true);
    expect(progress(s, "obj-ni-palace").done).toBe(false);
    s = through(s, 4);
    expect(s.outcome).toBe("victory");
    expect(progress(without(through(start(), 2), ...GATORS), "obj-ni-gators").done).toBe(true);
  });

  it("running out the clock without the palace is a defeat", () => {
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= ni.maxTurns) s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (ni.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/拉肯号/, /EMP/, /釜底抽薪/, /不要误伤平民/, /二十五台动力装甲/]) expect(intro).toMatch(w);
    const victory = (ni.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/八点十五分/, /查拉斯的遗体/, /海涯号/, /永久开放/]) expect(victory).toMatch(w);
  });
});
