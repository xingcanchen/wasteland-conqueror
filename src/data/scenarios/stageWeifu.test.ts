import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { hexDistance } from "../../engine/hexMath";
import { STAGE_WEIFU_213 as wf, WEIFU_COORDS, WEIFU_UIDS } from "./stageWeifu213";
import { allLines, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 749~751 章
const CHAPTER_END = 751;
const { LAB_CORPS, CHUGUANG, LUOYU, NODES, DEAD, DEAD_WAVE, TIDE, FRENZY, TENFIST, VESSEL, SKULL } = WEIFU_UIDS;
const { LAB, AIRFIELD } = WEIFU_COORDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(wf);
const alive = (s: GameState, id: string) => s.units.some(x => x.uid === id && x.hp > 0);

describe("卫府之夜：地图和原著约定", () => {
  it("matches its blueprint; it comes right after Blood Peak", () => {
    expectStageContracts(wf, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["chuguang"] } });
    expect(wf.chapterRef).toMatch(/749~751/);
    expectOrder(STAGE_ORDER.alliance, "all-19-bloodpeak-213", "all-213-weifu");
    expectOrder(STAGE_ORDER.alliance, "all-213-weifu", "all-20-shazhou-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(wf, CHAPTER_END);
  });

  it("the lab, the command post and the airfield are the alliance's; the fog to the south is the torch's; no recruiting", () => {
    expect(tile(wf, LAB)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "卫府基地的临时研究所" });
    expect(tile(wf, AIRFIELD)).toMatchObject({ owner: "alliance", label: "机场防空阵地" });
    expect(wf.tiles.filter(t => t.r >= 8).every(t => t.owner === "torch")).toBe(true);
    expect(wf.unlockedUnitIds).toEqual([]);
    expect(wf.enemyProduction ?? []).toHaveLength(0);
  });

  it("Chuguang stands at the lab in his power armor; the construction corps hold the building; Luoyu flies a Thunder; no Beast King yet", () => {
    expect(unit(start(), CHUGUANG)).toMatchObject({ defId: "power_armor", generalId: "chuguang" });
    expect(hexDistance(unit(start(), CHUGUANG)!, LAB)).toBe(1);
    expect(unit(start(), LAB_CORPS)).toMatchObject({ faction: "allies", q: LAB.q, r: LAB.r, anchor: { radius: 0 } });
    expect(unit(start(), LUOYU)).toMatchObject({ defId: "thunder_fighter", generalId: "luoyu" });
    expect(alive(start(), VESSEL)).toBe(false);
    for (const id of NODES) expect(unit(start(), id)).toMatchObject({ faction: "torch", defId: "torch_exo_raider" });
    // 小羽、十拳超人没有立绘，不开口；人皇、卡卡罗特、赫娅这一关没有原话
    for (const name of ["小羽", "人皇", "卡卡罗特", "十拳超人", "赫娅"]) expect(allLines(wf).some(l => l.speaker === name)).toBe(false);
  });
});

describe("卫府之夜：剧情和战局同步", () => {
  it("turn 2 the dead grow back and Xiaoyu answers; turn 3 the tide comes down from Blood Peak and the dead wither", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/再多生一些出来/);
    for (const id of DEAD_WAVE) expect(alive(s2, id), id).toBe(true);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/灰绿色的洪流/);
    for (const id of TIDE) expect(unit(s3, id)).toMatchObject({ faction: "allies", defId: "crawler_swarm" });
    for (const id of [...DEAD, ...DEAD_WAVE]) {
      const d = s3.units.find(x => x.uid === id);
      if (d) expect(d.hp, id).toBeLessThan(d.maxHp);
    }
  });

  it("turn 4 the Beast King takes Kubo's body and the bats go mad; turn 5 he crashes into the lab; turn 7 the Skeleton armor arrives", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/借我用一下，用完了还你/);
    for (const id of [...FRENZY, TENFIST]) expect(alive(s4, id), id).toBe(true);
    expect(alive(s4, VESSEL)).toBe(false);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/你在找我/);
    expect(unit(s5, VESSEL)).toMatchObject({ faction: "torch", defId: "plague_champion", generalId: "shouwang" });
    const s7 = through(s5, 7);
    for (const id of SKULL) expect(unit(s7, id)).toMatchObject({ faction: "alliance", defId: "skeleton_panzer" });
  });

  it("the Beast King's death is not done before he shows up; killing him while the lab holds wins", () => {
    expect(progress(start(), "obj-wf-vessel").done).toBe(false);
    const s5 = through(start(), 5);
    expect(progress(s5, "obj-wf-vessel").done).toBe(false);
    const won = advanceTurnAndIncome(without(s5, VESSEL));
    expect(won.outcome).toBe("victory");
    expect(progress(without(start(), ...NODES), "obj-wf-nodes").done).toBe(true);
  });

  it("losing the lab is a defeat; running out the night with the Beast King alive is a defeat", () => {
    const lost = { ...start(), tiles: start().tiles.map(t => key(t) === key(LAB) ? { ...t, owner: "torch" as const } : t) };
    expect(advanceTurnAndIncome(lost).outcome).toBe("defeat");
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= wf.maxTurns) s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (wf.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/白热化/, /天国/, /蝠翼人/, /机场/, /临时研究所/]) expect(intro).toMatch(w);
    const victory = (wf.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/就这/, /强弩之末/, /死在了我的锤下/, /14700/, /莱山/]) expect(victory).toMatch(w);
  });
});
