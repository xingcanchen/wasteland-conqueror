import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { GRAYWOLF_UIDS, STAGE_GRAYWOLF_213 as gw } from "./stageGraywolf213";
import { allLines, allUnits, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 704~708 章
const CHAPTER_END = 708;
const { FANGCHANG, LAOBAI, CRABS, ASSAULT, DILIP_GUNS, TRENCH, TRENCH_GUNS, MANU, SECOND, MARKET_GUARD, DILIP, LAXI, MILITIA, CHARGE,
  POST, MARKET, CAMP, PALACE, HQ, TRENCHES, MG_NESTS } = GRAYWOLF_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(gw);
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "falcon"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const players = (s: GameState) => s.units.filter(u => u.faction === "alliance").map(u => u.uid);
const colOf = (c: { q: number; r: number }) => c.q + Math.floor(c.r / 2);
const take = (s: GameState, c: { q: number; r: number }, mover: string) => capture(s, colOf(c), c.r, s.units.find(u => u.uid === mover)!);

describe("金加仑港保卫战：地图和原著约定", () => {
  it("matches its blueprint; it follows the Golden Gallon landing and comes before the Ten Peaks", () => {
    expectStageContracts(gw, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["fangchang"] } });
    expect(gw.era).toBe("213");
    expect(gw.chapterRef).toMatch(/704~708/);
    expect(gw.theaterId).toBe("boluo_southsea");
    expectOrder(STAGE_ORDER.alliance, "all-17-goldgallon-213", "all-213-graywolf");
    expectOrder(STAGE_ORDER.alliance, "all-213-graywolf", "all-18-tenpeaks-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; Arayan, Dilip, Manu and the Killer's Dagger only appear in narration", () => {
    expectDialogueRules(gw, CHAPTER_END);
    for (const name of ["阿赖扬", "迪利普", "马努", "萨蒂什", "杀人之匕", "道具带师", "白给带狙"]) expect(allLines(gw).some(l => l.speaker === name), name).toBe(false);
  });

  it("the Gray Wolf trenches and Manu's post in the north, the Kalaba market in the middle, the cleared ground before the governor's palace", () => {
    expect(tile(gw, POST)).toMatchObject({ owner: "falcon", terrain: "city", isKeyObjective: true, label: "马努的观察哨" });
    expect(tile(gw, MARKET)).toMatchObject({ owner: "falcon", terrain: "city", isKeyObjective: true, label: "克拉芭集市" });
    expect(tile(gw, CAMP)).toMatchObject({ owner: "alliance", label: "罗威尔营地" });
    expect(tile(gw, PALACE)).toMatchObject({ owner: "alliance", terrain: "city", isKeyObjective: true, label: "总督府" });
    expect(tile(gw, HQ)).toMatchObject({ owner: "alliance", label: "港口临时指挥部" });
    for (const c of TRENCHES) expect(tile(gw, c).structure, key(c)).toMatchObject({ kind: "trench", faction: "falcon" });
    // 只有几处被炮火炸出的斜坡
    expect(TRENCHES.length).toBeLessThan(16);
    for (const c of MG_NESTS) expect(tile(gw, c).structure).toMatchObject({ kind: "bunker", faction: "alliance" });
    // 总督府前近六百米的空地上，连一栋房子都没剩下
    for (const row of [6, 7]) expect(gw.tiles.filter(t => t.r === row).every(t => t.terrain === "plains"), String(row)).toBe(true);
    expect(gw.tiles.filter(t => t.isKeyObjective).map(key).sort()).toEqual([POST, MARKET, PALACE].map(key).sort());
  });

  it("the Burning corps holds the palace; the king crabs come later; the enemy are Gray Wolf soldiers, with a few more fed in from turn 4", () => {
    expect(gw.units.find(u => u.uid === FANGCHANG)).toMatchObject({ generalId: "fangchang", faction: "alliance" });
    expect(gw.units.find(u => u.uid === LAOBAI)).toMatchObject({ generalId: "laobai", faction: "alliance" });
    expect(gw.units.filter(u => u.defId === "king_crab")).toHaveLength(0);
    for (const id of CRABS) expect(allUnits(gw).find(u => u.uid === id), id).toMatchObject({ defId: "king_crab", faction: "alliance" });
    for (const id of [...ASSAULT, ...TRENCH, ...SECOND, ...MARKET_GUARD, MANU]) expect(allUnits(gw).find(u => u.uid === id), id).toMatchObject({ defId: "graywolf_infantry", faction: "falcon" });
    for (const id of [...ASSAULT, ...SECOND]) expect(allUnits(gw).find(u => u.uid === id)!.aiOrder, id).toMatchObject({ kind: "attack", target: PALACE });
    expect(allUnits(gw).find(u => u.uid === LAXI)).toMatchObject({ generalId: "laxi", faction: "allies", aiOrder: { kind: "attack", target: MARKET } });
    for (const id of CHARGE) expect(allUnits(gw).find(u => u.uid === id)!.aiOrder, id).toMatchObject({ kind: "attack", target: POST });
    // 阿赖扬只派一支万人队分批接应：从第 4 回合起补少量灰狼军步兵
    expect(gw.enemyProduction).toEqual([expect.objectContaining({ faction: "falcon", unitIds: ["graywolf_infantry"], fromTurn: 4 })]);
    expect(gw.unlockedUnitIds).toEqual(["exo_infantry", "mortar_squad"]);
    expect(allUnits(gw).some(u => !["alliance", "falcon", "allies"].includes(u.faction))).toBe(false);
  });
});

describe("金加仑港保卫战：剧情和战局同步", () => {
  it("start: five thousand-man companies push into the outer streets and shells fall near the palace", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/五支千人队/);
    expect(unit(s1, "gw-palace")!.hp).toBeLessThan(unit(s1, "gw-palace")!.maxHp);
  });

  it("turn 2 counter-battery fire wipes out Dilip's guns and the second company comes up; turn 3 the king crabs strike the flank", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/六百米/);
    for (const id of DILIP_GUNS) expect(unit(s2, id), id).toBeUndefined();
    for (const id of SECOND) expect(unit(s2, id), id).toMatchObject({ faction: "falcon" });
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/测试下新装备/);
    for (const id of CRABS) expect(unit(s3, id), id).toMatchObject({ faction: "alliance" });
  });

  it("turn 4 the remnants fall back into the market and Laxi's militia move in; turn 5 Arayan's shells land around the market", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/围点打援/);
    for (const id of [...MARKET_GUARD, DILIP]) expect(unit(s4, id), id).toMatchObject({ faction: "falcon" });
    for (const id of [LAXI, ...MILITIA]) expect(unit(s4, id), id).toMatchObject({ faction: "allies" });
    expect(progress(s4, "obj-gw-palace").done).toBe(true);
    expect(texts(through(s4, 5))).toMatch(/五分之二/);
  });

  it("taking the market makes its defenders give up and sends the militia charging the trenches; taking Manu's post makes the trenches surrender and wins", () => {
    const s4 = through(start(), 4);
    const early = take(without(start(), ...ASSAULT), MARKET, FANGCHANG);
    expect(progress(early, "obj-gw-market").done).toBe(false);
    const market = take(without(s4, ...MARKET_GUARD, DILIP), MARKET, FANGCHANG);
    expect(texts(market)).toMatch(/剥了他们的皮/);
    for (const id of CHARGE) expect(unit(market, id), id).toMatchObject({ faction: "allies" });
    for (const id of TRENCH_GUNS) expect(unit(market, id)!.hp, id).toBeLessThan(unit(market, id)!.maxHp);
    const withGuard = take(s4, MARKET, FANGCHANG);
    expect(withGuard.surrenderedUids).toEqual(expect.arrayContaining([...MARKET_GUARD, DILIP]));
    expect(progress(market, "obj-gw-market").done).toBe(true);
    const won = take(without(market, MANU), POST, LAOBAI);
    expect(texts(won)).toMatch(/战壕太深/);
    expect(won.surrenderedUids).toEqual(expect.arrayContaining(TRENCH));
    expect(progress(won, "obj-gw-post").done).toBe(true);
    expect(won.outcome === "victory" || advanceTurnAndIncome(won).outcome === "victory").toBe(true);
  });

  it("losing the palace before the rout loses, and so does losing every unit; the second company and the trench guns are bonuses", () => {
    expect(advanceTurnAndIncome(owning(start(), PALACE, "falcon")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), ...players(start()))).outcome).toBe("defeat");
    expect(gw.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-gw-guns", "obj-gw-second"]);
    expect(progress(without(through(start(), 2), ...SECOND), "obj-gw-second").done).toBe(true);
    expect(progress(without(start(), ...TRENCH_GUNS), "obj-gw-guns").done).toBe(true);
  });

  it("intro and victory follow the book", () => {
    const intro = (gw.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/五支万人队/, /迪利普/, /双刀旗/, /六百米/, /帝王蟹/]) expect(intro).toMatch(w);
    const victory = (gw.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/战壕挖得太深/, /两万民兵/, /一百公里/, /停火/, /查拉斯/, /十峰山/]) expect(victory).toMatch(w);
  });
});
