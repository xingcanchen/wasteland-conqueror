import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { INSTITUTE_UIDS, STAGE_INSTITUTE_213 as ins } from "./stageInstitute213";
import { allLines, allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 611~612 章
const CHAPTER_END = 612;
const { MOLES, SHAJI, IRENA, FUGUI, PICHENG, HOG, GUARD, HALL_GUARD, STREET_GUARD, CORE, STORE, ESCAPE, HALL, GATE, STREET, BARRICADES } = INSTITUTE_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(ins);
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "mutants"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
// 把一支部队摆到某格旁边，再走进去（格子上没人时）
const walkInto = (s: GameState, uid: string, c: { q: number; r: number }): GameState => {
  const cleared = { ...s, units: s.units.filter(x => key(x) !== key(c)) };
  const nextTo = ins.tiles.find(t => key(t) !== key(c) && Math.max(Math.abs(t.q - c.q), Math.abs(t.r - c.r), Math.abs(t.q + t.r - c.q - c.r)) === 1 &&
    !cleared.units.some(x => key(x) === key(t)))!;
  const placed = { ...cleared, units: cleared.units.map(x => x.uid === uid ? { ...x, q: nextTo.q, r: nextTo.r, acted: false, hasMoved: false } : x) };
  return moveUnit(placed, uid, c);
};

describe("冠军研究所攻坚：地图和原著约定", () => {
  it("matches its blueprint; it follows the night on the Iron Heart", () => {
    expectStageContracts(ins, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["moles", "shaji", "irena"] } });
    expect(ins.era).toBe("213");
    expect(ins.chapterRef).toMatch(/611~612/);
    expectOrder(STAGE_ORDER.alliance, "all-16-singularity-213", "all-213-institute");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; Piltover Paratrooper, Fudi Laomo and Yul only appear in narration", () => {
    expectDialogueRules(ins, CHAPTER_END);
    for (const name of ["伏地劳模", "尤尔", "罗乾", "吕北"]) expect(allLines(ins).some(l => l.speaker === name), name).toBe(false);
    for (const [name, id] of Object.entries({ 皮城伞兵: "pichengsanbing" })) {
      const said = allLines(ins).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    expect(allLines(ins).filter(l => l.speaker === "霍格").every(l => l.portraitId === "huoge")).toBe(true);
  });

  it("the institute from the front gate down to the power room; the street barricades along North 13th Street", () => {
    expect(tile(ins, CORE)).toMatchObject({ owner: "mutants", isKeyObjective: true, label: "地下动力室（纳果核心）" });
    expect(tile(ins, STORE)).toMatchObject({ owner: "mutants", label: "备用仓库（核燃料）" });
    expect(tile(ins, ESCAPE)).toMatchObject({ owner: "mutants", label: "地下研究区消防通道", structure: { kind: "trench" } });
    expect(tile(ins, HALL).label).toBe("研究所一层大厅");
    expect(tile(ins, GATE)).toMatchObject({ owner: "mutants", label: "研究所正门" });
    expect(tile(ins, STREET).label).toBe("北13号街");
    for (const c of BARRICADES) expect(tile(ins, c).structure).toMatchObject({ kind: "trench", faction: "mutants" });
    expect(ins.unlockedUnitIds).toEqual([]);
    expect(start().resources).toMatchObject({ respawnPoints: 0 });
    expect(ins.enemyProduction ?? []).toHaveLength(0);
  });

  it("Moles in the Chimera, Midnight Chicken's chainsaw, Irena and Fugui of the Skeleton corps; Hog holds the power room", () => {
    expect(ins.units.find(u => u.uid === MOLES)).toMatchObject({ defId: "chimera_ifv", generalId: "moles" });
    expect(ins.units.find(u => u.uid === SHAJI)).toMatchObject({ defId: "jungle_corps", generalId: "shaji" });
    expect(ins.units.find(u => u.uid === IRENA)).toMatchObject({ generalId: "irena" });
    expect(ins.units.find(u => u.uid === FUGUI)).toMatchObject({ faction: "alliance" });
    expect(ins.units.find(u => u.uid === PICHENG)).toMatchObject({ defId: "k10_heavy_infantry" });
    expect(allUnits(ins).filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId).sort()).toEqual(["irena", "moles", "shaji"]);
    expect(ins.units.find(u => u.uid === HOG)).toMatchObject({ defId: "mutant_cyborg", veterancy: 3, ...CORE, anchor: { radius: 1 } });
    expect(allUnits(ins).some(u => u.faction !== "alliance" && u.faction !== "mutants")).toBe(false);
  });
});

describe("冠军研究所攻坚：剧情和战局同步", () => {
  it("start: the eight o'clock barrage shreds the barricades; Moles shouts forward", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/真正的铁拳/);
    for (const id of STREET_GUARD) expect(unit(s1, id)!.hp, id).toBeLessThan(unit(s1, id)!.maxHp);
  });

  it("taking the front gate: the Chimera rams the hall wall and Midnight Chicken goes berserk", () => {
    const s = walkInto(start(), SHAJI, GATE);
    expect(texts(s)).toMatch(/彻底疯狂/);
    for (const id of HALL_GUARD) expect(unit(s, id)?.hp ?? 0, id).toBeLessThan(unit(start(), id)!.hp);
  });

  it("turn 3 someone is stuck in the fire escape; turn 4 Hog silences the whispers", () => {
    const s3 = through(through(start(), 2), 3);
    expect(texts(s3)).toMatch(/伏地劳模让我不要告诉别人/);
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/族长大人现在好好的/);
  });

  it("taking the fire escape: Fugui's thermobaric round burns Hog and his guard; then planting the charge on the core wins", () => {
    const opened = walkInto(start(), PICHENG, ESCAPE);
    expect(texts(opened)).toMatch(/温压弹/);
    for (const id of [HOG, ...GUARD]) expect(unit(opened, id), id).toBeUndefined();
    expect(progress(opened, "obj-in-hog").done).toBe(true);
    expect(opened.outcome).toBe("ongoing");
    const planted = walkInto(opened, IRENA, CORE);
    expect(progress(planted, "obj-in-core").done).toBe(true);
    expect(planted.outcome === "victory" || advanceTurnAndIncome(planted).outcome === "victory").toBe(true);
  });

  it("the core does not count before the thermobaric round; the storehouse and the street are bonuses; running out of turns loses", () => {
    const early = walkInto(without(start(), HOG, ...GUARD), IRENA, CORE);
    expect(progress(early, "obj-in-core").done).toBe(false);
    expect(ins.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-in-store", "obj-in-street"]);
    expect(progress(without(start(), ...STREET_GUARD), "obj-in-street").done).toBe(true);
    expect(progress(owning(start(), STORE, "alliance"), "obj-in-store").done).toBe(true);
    const players = (s: GameState) => s.units.filter(u => u.faction === "alliance").map(u => u.uid);
    expect(advanceTurnAndIncome(without(start(), ...players(start()))).outcome).toBe("defeat");
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= ins.maxTurns) s = advanceTurnAndIncome(s);
    expect(s.outcome).not.toBe("victory");
  });

  it("intro and victory follow the book", () => {
    const intro = (ins.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/八点整/, /还在那里/, /阿尔祖/, /往南走/, /挣扎下去/, /霍格/, /做成沙发/]) expect(intro).toMatch(w);
    const victory = (ins.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/纳果核心/, /半分钟/, /倒车/, /两个多世纪/, /尤尔/, /保证不了/, /早二十年/, /奇点城/]) expect(victory).toMatch(w);
  });
});
