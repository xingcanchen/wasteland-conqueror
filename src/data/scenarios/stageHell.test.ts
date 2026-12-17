import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { HELL_UIDS, STAGE_HELL_213 as hl } from "./stageHell213";
import { allLines, allUnits, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 635~640 章
const CHAPTER_END = 640;
const { BIANYUAN, DAYAN, GONGDI, TRUCKS, KNIGHT0, NEST_GUARD, TITAN, KNIGHTS_A, KNIGHTS_B, KNIGHTS, MOLES, IRENA, FUGUI, RAILGUNS, XIA, TUNNEL, OVERPASS, NEST, RING_ROAD } = HELL_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(hl);
const players = (s: GameState) => s.units.filter(u => u.faction === "alliance").map(u => u.uid);
const colOf = (c: { q: number; r: number }) => c.q + Math.floor(c.r / 2);
const intoTunnel = (s: GameState, mover = MOLES) => capture(s, colOf(TUNNEL), TUNNEL.r, s.units.find(u => u.uid === mover)!);

describe("北二环的泰坦与西娅：地图和原著约定", () => {
  it("matches its blueprint; it follows the penal battalion at the Boulder wall and closes the wave arc", () => {
    expectStageContracts(hl, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["bianyuan"] } });
    expect(hl.era).toBe("213");
    expect(hl.chapterRef).toMatch(/635~640/);
    expectOrder(STAGE_ORDER.alliance, "all-213-wall", "all-213-hell");
    expectOrder(STAGE_ORDER.alliance, "all-213-hell", "all-17-goldgallon-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; Xia, Xiaoyu, Luoyu and Laobai only appear in narration", () => {
    expectDialogueRules(hl, CHAPTER_END);
    for (const name of ["西娅", "小羽", "落羽", "老白", "方长", "卡卡罗特", "蚊子"]) expect(allLines(hl).some(l => l.speaker === name), name).toBe(false);
    // 大眼和工地少年与砖可能已经倒下：他们的话只在还活着时播
    for (const l of allLines(hl).filter(x => x.speaker === "负债大眼")) expect(l.ifAlive).toEqual([DAYAN]);
    for (const l of allLines(hl).filter(x => x.speaker === "工地少年与砖")) expect(l.ifAlive).toEqual([GONGDI]);
  });

  it("the Second Ring road in the north, the collapsed overpass in the middle, the tunnel to Xia in the south", () => {
    expect(tile(hl, RING_ROAD)).toMatchObject({ owner: "alliance", terrain: "road", label: "北二环线" });
    expect(tile(hl, OVERPASS).label).toBe("坍塌的高架路桥");
    expect(tile(hl, TUNNEL)).toMatchObject({ owner: "mutants", terrain: "city", isKeyObjective: true, label: "地下隧道入口" });
    expect(tile(hl, NEST).label).toBe("西娅脚下的猩红菌毯");
    expect(hl.unlockedUnitIds).toEqual([]);
    expect(start().resources).toMatchObject({ respawnPoints: 0 });
    expect(hl.enemyProduction ?? []).toHaveLength(0);
  });

  it("the death corps in armed trucks; the Skeleton corps with railgun tank destroyers comes later; the titan and Xia are one of a kind", () => {
    expect(hl.units.find(u => u.uid === BIANYUAN)).toMatchObject({ defId: "death_corps_guard", generalId: "bianyuan" });
    for (const id of TRUCKS) expect(hl.units.find(u => u.uid === id), id).toMatchObject({ defId: "armed_pickup", faction: "alliance" });
    expect(hl.units.filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId)).toEqual(["bianyuan"]);
    expect(allUnits(hl).find(u => u.uid === MOLES)).toMatchObject({ defId: "skeleton_panzer", generalId: "moles" });
    expect(allUnits(hl).find(u => u.uid === IRENA)).toMatchObject({ generalId: "irena" });
    for (const id of RAILGUNS) expect(allUnits(hl).find(u => u.uid === id), id).toMatchObject({ defId: "alliance_tank_2b" });
    for (const id of KNIGHTS) expect(allUnits(hl).find(u => u.uid === id), id).toMatchObject({ defId: "rotten_knight", faction: "mutants" });
    expect(allUnits(hl).filter(u => u.defId === "mold_titan").map(u => u.uid)).toEqual([TITAN]);
    expect(allUnits(hl).filter(u => u.defId === "xia").map(u => u.uid)).toEqual([XIA]);
    expect(allUnits(hl).some(u => u.faction !== "alliance" && u.faction !== "mutants")).toBe(false);
  });
});

describe("北二环的泰坦与西娅：剧情和战局同步", () => {
  it("start: the rotten knight smashes the lead truck and shrugs off Big Eye's suicide drone", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/我就知道这任务没这么简单/);
    expect(unit(s1, TRUCKS[0])).toBeUndefined();
    expect(texts(s1)).toMatch(/龙骑兵/);
    expect(unit(s1, KNIGHT0)!.hp).toBeLessThan(unit(s1, KNIGHT0)!.maxHp);
    expect(unit(s1, KNIGHT0)).toMatchObject({ faction: "mutants" });
  });

  it("turn 2 the titan steps out of the fog with its knights; turn 3 more knights burst from the ruins; turn 4 the burning corps is swallowed", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/完犊子了/);
    for (const id of [TITAN, ...KNIGHTS_A]) expect(unit(s2, id), id).toMatchObject({ faction: "mutants" });
    const s3 = through(s2, 3);
    for (const id of KNIGHTS_B) expect(unit(s3, id), id).toMatchObject({ faction: "mutants" });
    expect(texts(through(s3, 4))).toMatch(/血盆大口/);
  });

  it("Big Eye's and the construction kid's lines are skipped once they have fallen", () => {
    expect(texts(createInitialGameState({ ...hl, units: hl.units.filter(u => u.uid !== DAYAN && u.uid !== GONGDI) }))).not.toMatch(/这任务没这么简单|有点不对劲/);
    expect(texts(through(without(start(), GONGDI), 2))).not.toMatch(/完犊子了/);
  });

  it("turn 5 the spore cloud collapses and hurts every mutant; turn 6 the titan kneels, the first kill goes to the death corps, the Skeleton corps arrives", () => {
    const s4 = through(start(), 4);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/缓缓崩塌/);
    for (const id of KNIGHTS_A) expect(unit(s5, id)!.hp, id).toBeLessThan(unit(s4, id)!.hp);
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/首次击杀/);
    expect(unit(s6, TITAN)).toBeUndefined();
    for (const id of [MOLES, IRENA, FUGUI, ...RAILGUNS]) expect(unit(s6, id), id).toMatchObject({ faction: "alliance" });
  });

  it("the tunnel opens only after the titan falls: taking it brings out Xia; killing her wins", () => {
    const early = intoTunnel(without(start(), ...NEST_GUARD), BIANYUAN);
    expect(unit(early, XIA)).toBeUndefined();
    expect(progress(early, "obj-hl-xia").done).toBe(false);
    const s6 = through(start(), 6);
    const opened = intoTunnel(without(s6, ...NEST_GUARD));
    expect(texts(opened)).toMatch(/拥抱光荣的进化/);
    expect(unit(opened, XIA)).toMatchObject({ defId: "xia", faction: "mutants" });
    expect(progress(opened, "obj-hl-xia").done).toBe(false);
    const won = without(opened, XIA);
    expect(progress(won, "obj-hl-xia").done).toBe(true);
    expect(won.outcome === "victory" || advanceTurnAndIncome(won).outcome === "victory").toBe(true);
  });

  it("losing every unit loses; running out of turns without Xia loses; the knights and the tunnel lurkers are bonuses", () => {
    expect(advanceTurnAndIncome(without(start(), ...players(start()))).outcome).toBe("defeat");
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= hl.maxTurns) s = advanceTurnAndIncome(s);
    expect(s.outcome).not.toBe("victory");
    expect(hl.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-hl-knights", "obj-hl-nest"]);
    expect(progress(without(through(start(), 3), ...KNIGHTS), "obj-hl-knights").done).toBe(true);
    expect(progress(without(start(), ...NEST_GUARD), "obj-hl-nest").done).toBe(true);
  });

  it("intro and victory follow the book", () => {
    const intro = (hl.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/三千名死亡兵团/, /地精兵团/, /愚蠢和狂妄/, /燃烧兵团/, /核弹坑/, /动力装甲/, /杀了他们/]) expect(intro).toMatch(w);
    const victory = (hl.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/近百人/, /MVP/, /加餐/, /回收素材/, /名人堂|击败西娅/, /半小时/, /87000/, /71000/, /十一万一千/, /八万分/, /黑幕/]) expect(victory).toMatch(w);
  });
});
