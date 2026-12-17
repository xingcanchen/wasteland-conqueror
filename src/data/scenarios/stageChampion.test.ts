import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { UNIT_DEFS } from "../roster";
import { CHAMPION_UIDS, STAGE_CHAMPION_213 as ch } from "./stageChampion213";
import { allLines, allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 561~563 章
const CHAPTER_END = 563;
const { YESHI, FANGCHANG, GUERRILLAS, MG, CONVOY, OULU, STAIR, INSTITUTE, STREET, MG_NEST, ROOFTOP, PARKING } = CHAMPION_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(ch);
// 把一支部队摆到停车场旁边，再走上停车场
const exitAt = (s: GameState, uid: string): GameState => {
  const nextTo = ch.tiles.find(t => key(t) !== key(PARKING) && Math.max(Math.abs(t.q - PARKING.q), Math.abs(t.r - PARKING.r), Math.abs(t.q + t.r - PARKING.q - PARKING.r)) === 1 &&
    !s.units.some(x => key(x) === key(t)))!;
  const placed = { ...s, units: s.units.map(x => x.uid === uid ? { ...x, q: nextTo.q, r: nextTo.r, acted: false, hasMoved: false } : x) };
  return moveUnit(placed, uid, PARKING);
};

describe("黑夜中的混战：地图和原著约定", () => {
  it("matches its blueprint; it follows the Dust Town battle and comes before the Jinhe counterattack", () => {
    expectStageContracts(ch, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["yeshi"] } });
    expect(ch.era).toBe("213");
    expect(ch.chapterRef).toMatch(/561~563/);
    expectOrder(STAGE_ORDER.alliance, "all-213-dusttown", "all-213-champion");
    expectOrder(STAGE_ORDER.alliance, "all-213-champion", "all-15-jinhe-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; 欧鲁 only appears in narration, 戒烟 speaks with his own portrait", () => {
    expectDialogueRules(ch, CHAPTER_END);
    for (const name of ["欧鲁", "吴文周", "落羽"]) expect(allLines(ch).some(l => l.speaker === name)).toBe(false);
    expect(allLines(ch).filter(l => l.speaker === "戒烟").map(l => [l.portraitId, l.text])).toEqual([["jieyan", "兄弟，一百万呢！把你丢下不是亏麻了！"]]);
    expect(allLines(ch).filter(l => l.speaker === "李锦荣").every(l => l.portraitId === "lijinrong")).toBe(true);
  });

  it("the institute's towers to the north, North 13th Street, the half-collapsed building, Yeshi's rooftop and the parking lot", () => {
    expect(tile(ch, INSTITUTE)).toMatchObject({ terrain: "city", owner: "mutants", label: "“冠军”生物制药研究所" });
    expect(tile(ch, STREET)).toMatchObject({ terrain: "road", label: "北13号街" });
    expect(tile(ch, MG_NEST)).toMatchObject({ terrain: "ruins", label: "半塌的高楼" });
    expect(tile(ch, ROOFTOP)).toMatchObject({ terrain: "ruins", label: "废弃大厦的楼顶" });
    expect(tile(ch, PARKING)).toMatchObject({ owner: "alliance", label: "露天停车场（蝰蛇）" });
    // 小股部队夜里潜进城：不征兵、没有存档点；变种人也不造兵
    expect(ch.unlockedUnitIds).toEqual([]);
    expect(start().resources).toMatchObject({ respawnPoints: 0 });
    expect(ch.enemyProduction ?? []).toHaveLength(0);
  });

  it("Yeshi in power armour on the rooftop, Fangchang's B squad, Kuangfeng's recon, four guerrilla teams; the mutants of the Qi tribe", () => {
    expect(ch.units.find(u => u.uid === YESHI)).toMatchObject({ defId: "power_armor", generalId: "yeshi", ...ROOFTOP });
    expect(ch.units.find(u => u.uid === FANGCHANG)).toMatchObject({ generalId: "fangchang" });
    for (const id of GUERRILLAS) expect(ch.units.find(u => u.uid === id), id).toMatchObject({ defId: "tieta_guerrilla", faction: "alliance" });
    expect(UNIT_DEFS.tieta_guerrilla).toMatchObject({ category: "infantry", tier: 1, minEra: "213" });
    expect(allUnits(ch).find(u => u.uid === OULU)).toMatchObject({ defId: "mutant_cyborg", faction: "mutants" });
    for (const id of MG) expect(ch.units.find(u => u.uid === id)!.anchor, id).toMatchObject({ q: MG_NEST.q, r: MG_NEST.r });
    expect(allUnits(ch).filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId).sort()).toEqual(["fangchang", "kuangfeng", "yeshi"]);
    expect(allUnits(ch).some(u => u.faction !== "alliance" && u.faction !== "mutants")).toBe(false);
  });
});

describe("黑夜中的混战：剧情和战局同步", () => {
  it("start: the guerrillas open fire on North 13th Street; turn 1 Fangchang asks Yeshi to take out the machine gun", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/北13号街发现交火/);
    expect(texts(s1)).toMatch(/打掉他们/);
  });

  it("turn 2: the mutant convoy arrives and Kuangfeng's Switchblade knocks out the lead vehicle", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/弹簧刀/);
    expect(unit(s2, CONVOY[0])).toBeUndefined();
    for (const id of CONVOY.slice(1)) expect(unit(s2, id), id).toMatchObject({ faction: "mutants" });
  });

  it("turn 3: the elevator cable is cut, Yeshi is hurt, Oulu and the stairwell mutants come for him; turn 4 the C4 brings the floor down", () => {
    const s2 = through(start(), 2);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/炸断了缆绳/);
    expect(unit(s3, YESHI)!.hp).toBeLessThan(unit(s2, YESHI)!.hp);
    expect(unit(s3, YESHI)!.hp).toBeGreaterThan(0);
    expect(unit(s3, OULU)).toMatchObject({ faction: "mutants" });
    for (const id of STAIR) expect(unit(s3, id), id).toMatchObject({ faction: "mutants" });
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/下来吧你/);
    for (const id of STAIR) expect(unit(s4, id)?.hp ?? 0, id).toBeLessThan(unit(s3, id)!.hp);
  });

  it("the guerrillas can leave on the Viper any time; Yeshi only once he is out on the street", () => {
    const early = exitAt(start(), YESHI);
    expect(unit(early, YESHI)).toBeDefined();
    const s4 = through(start(), 4);
    const out = exitAt(s4, YESHI);
    expect(unit(out, YESHI)).toBeUndefined();
    expect(progress(out, "obj-ch-yeshi").done).toBe(true);
    const g = exitAt(exitAt(start(), GUERRILLAS[0]), GUERRILLAS[1]);
    expect(progress(g, "obj-ch-guerrillas").done).toBe(true);
    // 游击队和夜十都撤出去才算赢
    expect(advanceTurnAndIncome(g).outcome).toBe("ongoing");
    const both = exitAt(exitAt(out, GUERRILLAS[0]), GUERRILLAS[1]);
    expect(advanceTurnAndIncome(both).outcome).toBe("victory");
  });

  it("losing Yeshi, or three of the four guerrilla teams, loses; the machine gun and Oulu are only bonuses", () => {
    expect(advanceTurnAndIncome(without(start(), YESHI)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), ...GUERRILLAS.slice(0, 2))).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(without(start(), ...GUERRILLAS.slice(0, 3))).outcome).toBe("defeat");
    expect(ch.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-ch-mg", "obj-ch-oulu"]);
    expect(progress(without(start(), ...MG), "obj-ch-mg").done).toBe(true);
    // 撑到回合上限还没撤出去也算输
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= ch.maxTurns) s = advanceTurnAndIncome(s);
    expect(s.outcome).not.toBe("victory");
  });

  it("intro and victory follow the book", () => {
    const intro = (ch.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/冠军/, /液态氦三/, /上百个/, /不是我们的枪声/, /十二辆/, /带两个活的回来/, /A、C、D组后撤/]) expect(intro).toMatch(w);
    const victory = (ch.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/一百万/, /量身定做/, /铁塔/, /举着火把的神棍儿/, /海涯行省/, /兵团长/, /我们可以等/]) expect(victory).toMatch(w);
  });
});
