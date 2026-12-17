import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_TRIBUNAL_213 as tc, TRIBUNAL_UIDS } from "./stageTribunal213";
import { allLines, allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 573~584 章
const CHAPTER_END = 584;
const { FANGCHANG, LUOYU, XIAOYU, YESHI, GOLIATH, WAVE1, RPG, LIJIE, EXECS, LAOBAI, HAOGOU, MANSION, ANNEX, LAWN, WOODS, MANOR_GATE } = TRIBUNAL_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(tc);
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "torch"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
// 把方长摆到主楼旁边，再走进主楼（主楼里没人时）
const board = (s: GameState): GameState => {
  const cleared = { ...s, units: s.units.filter(x => key(x) !== key(MANSION)) };
  const nextTo = tc.tiles.find(t => key(t) !== key(MANSION) && Math.max(Math.abs(t.q - MANSION.q), Math.abs(t.r - MANSION.r), Math.abs(t.q + t.r - MANSION.q - MANSION.r)) === 1 &&
    !cleared.units.some(x => key(x) === key(t)))!;
  const placed = { ...cleared, units: cleared.units.map(x => x.uid === FANGCHANG ? { ...x, q: nextTo.q, r: nextTo.r, acted: false, hasMoved: false } : x) };
  return moveUnit(placed, FANGCHANG, MANSION);
};

describe("火炬的裁判庭：地图和原著约定", () => {
  it("matches its blueprint; it follows Hope Town and comes before the Jinhe counterattack", () => {
    expectStageContracts(tc, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["fangchang", "yeshi"] } });
    expect(tc.era).toBe("213");
    expect(tc.chapterRef).toMatch(/573~584/);
    expectOrder(STAGE_ORDER.alliance, "all-213-hopetown", "all-213-tribunal");
    expectOrder(STAGE_ORDER.alliance, "all-213-tribunal", "all-15-jinhe-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; Luo Qian, Li Jie, Haogou and the townsfolk only appear in narration", () => {
    expectDialogueRules(tc, CHAPTER_END);
    for (const name of ["罗乾", "赵天干", "李捷", "好狗", "好名字都让狗取了", "墙角老六", "杨小羊", "吴文周", "陈雨桐", "戒烟"]) expect(allLines(tc).some(l => l.speaker === name), name).toBe(false);
  });

  it("the Zhao mansion and its garden, the annex by the servants' quarters, the north lawn, the east woods and the manor gate", () => {
    expect(tile(tc, MANSION)).toMatchObject({ terrain: "city", owner: "torch", isKeyObjective: true, label: "赵府主楼（花园里的城堡）" });
    expect(tile(tc, ANNEX)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "赵府别馆（回字形）" });
    expect(tile(tc, LAWN).label).toBe("北门前的草地");
    expect(tile(tc, WOODS)).toMatchObject({ terrain: "forest", label: "庄园东边的树林" });
    expect(tile(tc, MANOR_GATE)).toMatchObject({ owner: "torch", label: "庄园府邸的大门" });
    expect(tc.unlockedUnitIds).toEqual([]);
    expect(start().resources).toMatchObject({ respawnPoints: 0 });
    expect(tc.enemyProduction ?? []).toHaveLength(0);
  });

  it("Fangchang's team at the mansion door with Luoyu's K-10 Xiaoyu bodies, Yeshi in the annex; the Goliath in the hall; executioners in optical camo", () => {
    expect(tc.units.find(u => u.uid === FANGCHANG)).toMatchObject({ generalId: "fangchang" });
    expect(tc.units.find(u => u.uid === LUOYU)).toMatchObject({ generalId: "luoyu" });
    for (const id of XIAOYU) expect(tc.units.find(u => u.uid === id), id).toMatchObject({ defId: "k10_heavy_infantry" });
    expect(tc.units.find(u => u.uid === YESHI)).toMatchObject({ generalId: "yeshi", ...ANNEX });
    expect(tc.units.find(u => u.uid === GOLIATH)).toMatchObject({ defId: "goliath_bioweapon", faction: "torch", ...MANSION });
    for (const id of [...RPG, LIJIE, ...EXECS]) expect(allUnits(tc).find(u => u.uid === id), id).toMatchObject({ defId: "inquisitor_executioner", faction: "torch" });
    expect(allUnits(tc).filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId).sort()).toEqual(["fangchang", "laobai", "luoyu", "yeshi"]);
    expect(allUnits(tc).some(u => u.faction !== "alliance" && u.faction !== "torch")).toBe(false);
  });
});

describe("火炬的裁判庭：剧情和战局同步", () => {
  it("start: Kuangfeng's first two missiles hit the Goliath; turn 2 the second pair finishes it, the drone is hijacked and the whole settlement comes", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/只是个傀儡/);
    expect(unit(s1, GOLIATH)!.hp).toBeLessThan(unit(s1, GOLIATH)!.maxHp);
    expect(unit(s1, GOLIATH)!.hp).toBeGreaterThan(0);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/无人机被劫持/);
    expect(unit(s2, GOLIATH)).toBeUndefined();
    for (const id of WAVE1) expect(unit(s2, id), id).toMatchObject({ faction: "torch" });
  });

  it("turn 3 the Viper hovers at the top floor and the RPG comes from the east woods; turn 4 Li Jie's squad on the north lawn; turn 5 the tripwire", () => {
    const s3 = through(through(start(), 2), 3);
    expect(texts(s3)).toMatch(/RPG/);
    for (const id of RPG) expect(unit(s3, id), id).toBeDefined();
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/03号方案/);
    expect(unit(s4, LIJIE)).toMatchObject({ faction: "torch" });
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/风筝线/);
    for (const id of EXECS.slice(0, 2)) expect(unit(s5, id)?.hp ?? 0, id).toBeLessThan(unit(s4, id)!.hp);
  });

  it("Fangchang can only board once the Viper is there; holding the annex until the landing and getting Fangchang out wins", () => {
    const early = board(start());
    expect(unit(early, FANGCHANG)).toBeDefined();
    const s3 = through(through(start(), 2), 3);
    const out = board(s3);
    expect(unit(out, FANGCHANG)).toBeUndefined();
    expect(progress(out, "obj-tc-fangchang").done).toBe(true);
    // 蝰蛇降进天井（第 7 回合）之前还不算赢
    const s5 = through(through(through(out, 4), 5), 6);
    expect(s5.outcome).toBe("ongoing");
    const s6 = through(s5, 7);
    expect(texts(s6)).toMatch(/天井/);
    expect(unit(s6, LAOBAI)).toMatchObject({ generalId: "laobai" });
    expect(unit(s6, HAOGOU)).toBeDefined();
    expect(s6.outcome).toBe("victory");
  });

  it("losing the annex before the landing, or Fangchang, loses; Li Jie and the RPG team are bonuses", () => {
    expect(advanceTurnAndIncome(owning(start(), ANNEX, "torch")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), FANGCHANG)).outcome).toBe("defeat");
    expect(tc.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-tc-lijie", "obj-tc-rpg"]);
    expect(progress(without(through(through(through(start(), 2), 3), 4), LIJIE), "obj-tc-lijie").done).toBe(true);
  });

  it("intro and victory follow the book", () => {
    const intro = (tc.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/松果木农庄/, /赵天干/, /罗飞辉/, /肉山/, /罗乾/, /心灵干涉装置/, /傀儡/, /杨河的女儿/]) expect(intro).toMatch(w);
    const victory = (tc.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/杨小羊/, /陈雨桐/, /洗脑解除/, /使徒/, /库鲁/]) expect(victory).toMatch(w);
  });
});
