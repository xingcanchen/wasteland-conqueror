import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { WALL_UIDS, STAGE_WALL_213 as wl } from "./stageWall213";
import { allLines, allUnits, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 633~638 章
const CHAPTER_END = 638;
const { PENAL, FORWARD, GUNS, TIDE, BUTCHERS, BEHEMOTH, RAGE, MOLES, CHIMERAS, MILITIA, POSTS, HATCHERIES, GATE } = WALL_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(wl);
const owning = (s: GameState, cs: { q: number; r: number }[], owner: "alliance" | "mutants"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => cs.some(c => key(t) === key(c)) ? { ...t, owner } : t) });
const players = (s: GameState) => s.units.filter(u => u.faction === "alliance").map(u => u.uid);

describe("巨壁下的惩戒营：地图和原著约定", () => {
  it("matches its blueprint; it follows the radio at zone 06; nobody is locked because Moles only arrives with the relief", () => {
    expectStageContracts(wl, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expect(wl.era).toBe("213");
    expect(wl.chapterRef).toMatch(/633~638/);
    expect(wl.theaterId).toBe("river_valley");
    expectOrder(STAGE_ORDER.alliance, "all-213-wave", "all-213-wall");
    expectOrder(STAGE_ORDER.alliance, "all-213-wall", "all-17-goldgallon-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; Joey, Bit, Kakarot and Xia only appear in narration", () => {
    expectDialogueRules(wl, CHAPTER_END);
    for (const name of ["乔伊", "比特", "西娅", "督战队"]) expect(allLines(wl).some(l => l.speaker === name), name).toBe(false);
    for (const [name, id] of Object.entries({ 卡卡罗特: "kakaluote" })) {
      const said = allLines(wl).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("the Boulder wall to the west, one street per penal company, three hatcheries where the tide comes from", () => {
    expect(tile(wl, GATE)).toMatchObject({ owner: "alliance", label: "巨石城西门" });
    expect(wl.tiles.filter(t => t.label === "巨壁炮位")).toHaveLength(2);
    expect(POSTS.map(c => tile(wl, c).label)).toEqual(["惩戒营1号阵地", "惩戒营2号阵地", "惩戒营3号阵地"]);
    for (const c of POSTS) expect(tile(wl, c)).toMatchObject({ owner: "alliance", isKeyObjective: true });
    for (const c of HATCHERIES) expect(tile(wl, c)).toMatchObject({ owner: "mutants", terrain: "city", label: "孵化室", isKeyObjective: true });
    expect(wl.tiles.filter(t => t.q + Math.floor(t.r / 2) === 0 && t.terrain === "mountain").length).toBe(8);
    // 敌人的孵化室一直在造啃食者：巨石城也一批批补上惩戒营
    expect(wl.unlockedUnitIds).toEqual(["penal_infantry"]);
    expect(start().resources).toMatchObject({ coins: 120, respawnPoints: 0 });
  });

  it("penal companies and the wall guns at the start; Moles' Skeleton corps and the militia only come with the relief", () => {
    for (const id of [...PENAL, ...FORWARD]) expect(wl.units.find(u => u.uid === id), id).toMatchObject({ defId: "penal_infantry", faction: "alliance" });
    for (const id of GUNS) expect(wl.units.find(u => u.uid === id), id).toMatchObject({ defId: "howitzer_100mm" });
    expect(wl.units.some(u => u.faction === "alliance" && u.generalId)).toBe(false);
    expect(allUnits(wl).find(u => u.uid === MOLES)).toMatchObject({ defId: "skeleton_panzer", generalId: "moles" });
    for (const id of CHIMERAS) expect(allUnits(wl).find(u => u.uid === id), id).toMatchObject({ defId: "chimera_ifv" });
    expect(allUnits(wl).find(u => u.uid === MILITIA[0])).toMatchObject({ defId: "power_armor" });
    expect(allUnits(wl).find(u => u.uid === BEHEMOTH)).toMatchObject({ defId: "stitched_behemoth", faction: "mutants" });
    // 孵化室把营养物质转化成新的子实体：只造啃食者
    expect(wl.enemyProduction).toEqual([expect.objectContaining({ faction: "mutants", unitIds: ["crawler_swarm"] })]);
    expect(allUnits(wl).some(u => u.faction !== "alliance" && u.faction !== "mutants")).toBe(false);
  });
});

describe("巨壁下的惩戒营：剧情和战局同步", () => {
  it("start: Xia's silent cry and the wall guns firing into the streets", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/吞噬他们/);
    for (const id of [TIDE[0], TIDE[2], TIDE[4]]) expect(unit(s1, id)!.hp, id).toBeLessThan(unit(s1, id)!.maxHp);
  });

  it("turn 2 two forward companies are wiped out and Xia's rage sends more; turn 3 the Skeleton corps cuts in from the side", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/两支百人队硬生生被打没了/);
    for (const id of FORWARD) expect(unit(s2, id), id).toBeUndefined();
    for (const id of RAGE) expect(unit(s2, id), id).toMatchObject({ faction: "mutants" });
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/是骷髅兵团/);
    for (const id of [MOLES, ...CHIMERAS, ...MILITIA]) expect(unit(s3, id), id).toMatchObject({ faction: "alliance" });
    expect(progress(s3, "obj-wl-line").done).toBe(true);
    expect(texts(through(s3, 4))).toMatch(/赞美联盟/);
  });

  it("losing a post before the relief loses; the hatcheries only count after the relief; taking all three wins", () => {
    for (const c of POSTS) expect(advanceTurnAndIncome(owning(start(), [c], "mutants")).outcome, key(c)).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), ...players(start()))).outcome).toBe("defeat");
    expect(progress(owning(start(), HATCHERIES, "alliance"), "obj-wl-hatch").done).toBe(false);
    const s3 = through(start(), 3);
    let s = s3;
    for (const c of HATCHERIES) s = capture(s, c.q + Math.floor(c.r / 2), c.r, s.units.find(u => u.uid === MOLES)!);
    expect(progress(s, "obj-wl-hatch").done).toBe(true);
    expect(s.outcome === "victory" || advanceTurnAndIncome(s).outcome === "victory").toBe(true);
  });

  it("the behemoth and the two tyrants are bonuses", () => {
    expect(wl.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-wl-behemoth", "obj-wl-butchers"]);
    expect(progress(without(start(), BEHEMOTH), "obj-wl-behemoth").done).toBe(true);
    expect(progress(without(start(), ...BUTCHERS), "obj-wl-butchers").done).toBe(true);
  });

  it("intro and victory follow the book", () => {
    const intro = (wl.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/乔伊/, /曙光城/, /惩戒营/, /闪电/, /核武器/, /加速黏菌的进化/, /百人队/, /大角鹿神/]) expect(intro).toMatch(w);
    const victory = (wl.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/局势已经扭转/, /营养膏/, /泰坦/, /全速前进/, /吃了独食/, /撤退/, /追上去/, /反攻的时候到了/]) expect(victory).toMatch(w);
  });
});
