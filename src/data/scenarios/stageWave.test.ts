import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { WAVE_UIDS, STAGE_WAVE_213 as wv } from "./stageWave213";
import { allLines, allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 629~634 章
const CHAPTER_END = 634;
const { QUANSHUI, KAKA, FENTOU, GUNS, FRONT, TYRANTS, SURGE, CLAWS, MAIN, SECOND, RADIO, BASTIONS, KEY_BASTIONS, POSTS, SUBWAY } = WAVE_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(wv);
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "mutants"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const players = (s: GameState) => s.units.filter(u => u.faction === "alliance").map(u => u.uid);

describe("浪潮再临·保镖电台：地图和原著约定", () => {
  it("matches its blueprint; it follows the Champion institute and comes before Golden Gallon", () => {
    expectStageContracts(wv, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["quanshui"] } });
    expect(wv.era).toBe("213");
    expect(wv.chapterRef).toMatch(/629~634/);
    expectOrder(STAGE_ORDER.alliance, "all-213-institute", "all-213-wave");
    expectOrder(STAGE_ORDER.alliance, "all-213-wave", "all-17-goldgallon-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; Kakarot, the ghost hunter, Xia and Mosquito only appear in narration", () => {
    expectDialogueRules(wv, CHAPTER_END);
    for (const name of ["西娅", "母巢", "比特", "乔伊", "蚊子", "方长"]) expect(allLines(wv).some(l => l.speaker === name), name).toBe(false);
    for (const [name, id] of Object.entries({ 坟头捉鬼: "fentouzhuogui" })) {
      const said = allLines(wv).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    for (const [name, id] of Object.entries({ 卡卡罗特: "kakaluote" })) {
      const said = allLines(wv).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("zone 06: the radio behind the line, bastion towers joined by concrete walls, three forward posts and the subway exits", () => {
    expect(tile(wv, RADIO)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "“保镖”战地电台" });
    for (const c of BASTIONS) expect(tile(wv, c)).toMatchObject({ owner: "alliance", terrain: "city", label: "火力支点大楼" });
    expect(wv.tiles.filter(t => t.isKeyObjective).map(key).sort()).toEqual([RADIO, ...KEY_BASTIONS].map(key).sort());
    expect(wv.tiles.filter(t => t.structure?.kind === "trench" && t.structure.faction === "alliance")).toHaveLength(11);
    expect(POSTS.map(c => tile(wv, c).label)).toEqual(["06号防区1号阵地", "06号防区2号阵地", "06号防区3号阵地"]);
    for (const c of SUBWAY) expect(tile(wv, c)).toMatchObject({ owner: "mutants", label: "地铁站出入口" });
    expect(wv.tiles.filter(t => t.label === "155mm炮阵地")).toHaveLength(2);
    expect(wv.unlockedUnitIds).toEqual([]);
    expect(start().resources).toMatchObject({ respawnPoints: 0 });
    expect(wv.enemyProduction ?? []).toHaveLength(0);
  });

  it("Quanshui's storm corps and the zone's 155mm guns; the tide charges the three towers, the death claws go round for the radio", () => {
    expect(wv.units.find(u => u.uid === QUANSHUI)).toMatchObject({ defId: "storm_shield_squad", generalId: "quanshui" });
    for (const id of GUNS) expect(wv.units.find(u => u.uid === id), id).toMatchObject({ defId: "field_gun_155", faction: "alliance" });
    expect(allUnits(wv).filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId)).toEqual(["quanshui"]);
    for (const id of TYRANTS) expect(allUnits(wv).find(u => u.uid === id), id).toMatchObject({ defId: "mold_tyrant", faction: "mutants" });
    for (const id of CLAWS) expect(allUnits(wv).find(u => u.uid === id), id).toMatchObject({ defId: "mold_deathclaw", faction: "mutants" });
    const targets = [RADIO, ...KEY_BASTIONS].map(key);
    for (const x of allUnits(wv).filter(u => u.faction === "mutants")) {
      expect(x.aiOrder?.kind, x.uid).toBe("attack");
      expect(targets, x.uid).toContain(key((x.aiOrder as { target: { q: number; r: number } }).target));
    }
    for (const id of CLAWS) expect(allUnits(wv).find(u => u.uid === id)!.aiOrder, id).toMatchObject({ target: RADIO });
    expect(allUnits(wv).some(u => u.faction !== "alliance" && u.faction !== "mutants")).toBe(false);
  });
});

describe("浪潮再临·保镖电台：剧情和战局同步", () => {
  it("start: Xia sends her children in and acid shells burst on the forward line", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/吞噬他们/);
    for (const id of [QUANSHUI, KAKA, FENTOU]) expect(unit(s1, id)!.hp, id).toBeLessThan(unit(s1, id)!.maxHp);
    for (const id of FRONT) expect(unit(s1, id), id).toMatchObject({ faction: "mutants" });
  });

  it("turn 2 spawn floods out of the subway; turn 3 three death claws creep up and the snipers blow the first one's head off", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/地下通道/);
    for (const id of SURGE) expect(unit(s2, id), id).toMatchObject({ faction: "mutants" });
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/射爆了头颅/);
    expect(unit(s3, CLAWS[0])).toBeUndefined();
    for (const id of CLAWS.slice(1)) expect(unit(s3, id), id).toMatchObject({ faction: "mutants" });
  });

  it("turn 4 the main body with two more tyrants; turn 5 the death corps turns for Xia while the next wave reaches the towers; turn 6 Xia panics", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/不要犹豫/);
    for (const id of [...MAIN, TYRANTS[1], TYRANTS[2]]) expect(unit(s4, id), id).toMatchObject({ faction: "mutants" });
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/前进/);
    for (const id of SECOND) expect(unit(s5, id), id).toMatchObject({ faction: "mutants" });
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/他们发现我了/);
  });

  it("holding the radio and the three towers until turn 7 wins; losing any of them or every defender loses; the claws and the tyrants are bonuses", () => {
    const held = through(start(), 7);
    expect(progress(held, "obj-wv-radio").done).toBe(true);
    expect(held.outcome === "victory" || advanceTurnAndIncome(held).outcome === "victory").toBe(true);
    for (const c of [RADIO, ...KEY_BASTIONS]) expect(advanceTurnAndIncome(owning(start(), c, "mutants")).outcome, key(c)).toBe("defeat");
    expect(advanceTurnAndIncome(owning(start(), BASTIONS[0], "mutants")).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(without(start(), ...players(start()))).outcome).toBe("defeat");
    expect(wv.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-wv-claws", "obj-wv-tyrants"]);
    expect(progress(without(through(start(), 3), ...CLAWS), "obj-wv-claws").done).toBe(true);
    expect(progress(without(through(start(), 4), ...TYRANTS), "obj-wv-tyrants").done).toBe(true);
  });

  it("intro and victory follow the book", () => {
    const intro = (wv.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/西娅/, /浪潮再临/, /北五环线/, /防线背后的所有人/, /保镖/, /喇叭/, /只因/, /上钩了/, /一场硬仗/]) expect(intro).toMatch(w);
    const victory = (wv.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/死亡兵团/, /北二环线/, /滑翔机/, /不便宜/, /多大点事儿/, /斧子/, /地狱级难度/]) expect(victory).toMatch(w);
  });
});
