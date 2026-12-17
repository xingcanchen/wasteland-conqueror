import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { FOG_UIDS, STAGE_FOG_213 as fg } from "./stageFog213";
import { allLines, allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 592~596 章
const CHAPTER_END = 596;
const { SHAJI, LAOMO, PICHENG, SHUCHONG, SQUADS, KURU, COLUMN, REAR, ELITES, BOWL, LINE, CITY, FARM_ROAD, TOWER, CABIN } = FOG_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(fg);
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "mutants"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const players = (s: GameState) => s.units.filter(u => u.faction === "alliance").map(u => u.uid);

describe("起雾了：地图和原著约定", () => {
  it("matches its blueprint; it follows the tribunal at the pinecone farm and comes before the Jinhe counterattack", () => {
    expectStageContracts(fg, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["shaji"] } });
    expect(fg.era).toBe("213");
    expect(fg.chapterRef).toMatch(/592~596/);
    expectOrder(STAGE_ORDER.alliance, "all-213-tribunal", "all-213-fog");
    expectOrder(STAGE_ORDER.alliance, "all-213-fog", "all-15-jinhe-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; the players, Kuru, Luo Qian and the hunter only appear in narration", () => {
    expectDialogueRules(fg, CHAPTER_END);
    for (const name of ["皮城伞兵", "晓小笑书虫", "肖岳", "库鲁", "罗乾", "刘有熊", "日蚀", "山隼", "好狗", "风清"]) expect(allLines(fg).some(l => l.speaker === name), name).toBe(false);
    for (const [name, id] of Object.entries({ 伏地劳模: "fudilaomo" })) {
      const said = allLines(fg).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("the open plain in the fog: the jungle corps' line, the city to the west, the farm road east, the water tower and the cabin on the slope", () => {
    expect(tile(fg, LINE)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "丛林兵团的阵地" });
    expect(tile(fg, CITY)).toMatchObject({ owner: "mutants", label: "锦河市城区方向" });
    expect(tile(fg, FARM_ROAD)).toMatchObject({ owner: "alliance", terrain: "road", label: "往东二十五公里是松果木农庄" });
    expect(tile(fg, TOWER).label).toBe("废弃的塔式水箱");
    expect(tile(fg, CABIN).label).toBe("缓坡上的废弃木屋");
    expect(fg.unlockedUnitIds).toEqual([]);
    expect(start().resources).toMatchObject({ respawnPoints: 0 });
    expect(fg.enemyProduction ?? []).toHaveLength(0);
  });

  it("Midnight Chicken's jungle corps in K-10 frames; Kuru with his new cybernetic arm and the cyborg elites in the fog", () => {
    expect(fg.units.find(u => u.uid === SHAJI)).toMatchObject({ defId: "jungle_corps", generalId: "shaji" });
    for (const id of [LAOMO, PICHENG, SHUCHONG, ...SQUADS]) expect(fg.units.find(u => u.uid === id), id).toMatchObject({ defId: "k10_heavy_infantry", faction: "alliance" });
    expect(allUnits(fg).filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId)).toEqual(["shaji"]);
    expect(fg.units.find(u => u.uid === KURU)).toMatchObject({ defId: "mutant_cyborg", faction: "mutants", veterancy: 3 });
    for (const id of ELITES) expect(allUnits(fg).find(u => u.uid === id), id).toMatchObject({ defId: "mutant_cyborg", faction: "mutants" });
    expect(allUnits(fg).some(u => u.faction !== "alliance" && u.faction !== "mutants")).toBe(false);
  });
});

describe("起雾了：剧情和战局同步", () => {
  it("start: the 400mm shell lands in the column, the creeping barrage rolls west, Kuru crawls out and challenges them", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/曼陀罗/);
    for (const id of COLUMN) expect(unit(s1, id), id).toBeUndefined();
    for (const id of REAR) expect(unit(s1, id)!.hp, id).toBeLessThan(unit(s1, id)!.maxHp);
    expect(unit(s1, KURU)).toMatchObject({ faction: "mutants" });
    expect(texts(s1)).toMatch(/一条野狗/);
  });

  it("turn 2 the mutants close in from every side like a bowl; turn 3 the melee in the fog; turn 4 Luo Qian watches from the sanctum", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/为了联盟/);
    for (const id of BOWL) expect(unit(s2, id), id).toMatchObject({ faction: "mutants" });
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/彻底疯狂/);
    expect(unit(s3, ELITES[1])).toMatchObject({ faction: "mutants" });
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/人间重建/);
  });

  it("killing Kuru wins; losing the line or every soldier loses; the cyborg elites and the flankers are bonuses", () => {
    expect(advanceTurnAndIncome(without(start(), KURU)).outcome).toBe("victory");
    expect(advanceTurnAndIncome(owning(start(), LINE, "mutants")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(owning(without(start(), KURU), LINE, "mutants")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), ...players(start()))).outcome).toBe("defeat");
    expect(fg.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-fg-bowl", "obj-fg-elites"]);
    expect(progress(without(through(through(start(), 2), 3), ...ELITES), "obj-fg-elites").done).toBe(true);
    expect(progress(without(through(start(), 2), ...BOWL), "obj-fg-bowl").done).toBe(true);
    // 撑到回合上限还没砍倒库鲁算输
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= fg.maxTurns) s = advanceTurnAndIncome(s);
    expect(s.outcome).not.toBe("victory");
  });

  it("intro and victory follow the book", () => {
    const intro = (fg.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/孢子/, /山隼/, /一起下地狱/, /机械手臂/, /一个不留/, /李锦荣/, /X-233/, /徐进弹幕/]) expect(intro).toMatch(w);
    const victory = (fg.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/你叫什么名字/, /二十一个/, /九十七/, /刚好破纪录/, /丛林兵团的弟兄/, /罗乾/, /尽力了/, /不过还活着/]) expect(victory).toMatch(w);
  });
});
