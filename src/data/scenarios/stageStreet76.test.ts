import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { UNIT_DEFS } from "../roster";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_STREET76_211 as st, STREET76_COORDS, STREET76_UIDS } from "./stageStreet76211";
import { allUnits, expectDialogueRules, expectStageContracts, key, texts, through, unit, expectOrder } from "./stageTestKit";

// 原著 130 章（第一次去76号街，十个打一个）到 132 章（街口遭遇战、楚光一锤、吴铁斧领命）
const CHAPTER_END = 132;
const { BIANYUAN, WENZI, FANGCHANG, HUNTERS, PUSHERS, ELITE, CHUGUANG, RELIEF, ALL_MUTANTS } = STREET76_UIDS;
const { COVER, PARK_GATE, NORTH_SHOPS, SOUTH_SHOPS } = STREET76_COORDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "mutants"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const start = () => createInitialGameState(st);

describe("76号街遭遇战：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between Bette Street and the Yumu snow night", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["bianyuan"] } });
    expect(st.era).toBe("211");
    expect(st.chapterRef).toMatch(/130~132/);
    expect(st.mapArtOrder).toBe(1);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-02-bette-211", "all-211-street76");
    expectOrder(line, "all-211-street76", "all-211-yumu");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(st, CHAPTER_END);
  });

  it("a new 211 unit: the green-skin hunter with a hunting bow", () => {
    expect(UNIT_DEFS.mutant_hunter).toMatchObject({ category: "infantry", minEra: "211", rangeMin: 1, rangeMax: 2 });
    expect(UNIT_DEFS.mutant_hunter.canonScope).toMatch(/76号街/);
    // 血厚：比掠夺者狂徒和拾荒民兵都硬得多
    expect(UNIT_DEFS.mutant_hunter.maxHp).toBeGreaterThan(UNIT_DEFS.raider_mob.maxHp * 1.4);
  });

  it("the street: the cover behind the wrecked cars, the park gate, the shopfronts on both sides", () => {
    expect(tile(st, COVER)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "汽车残骸后的掩体" });
    expect(tile(st, PARK_GATE)).toMatchObject({ owner: "alliance", label: "湿地公园东门" });
    expect(tile(st, NORTH_SHOPS)).toMatchObject({ terrain: "city", owner: "mutants", label: "北侧门面" });
    expect(tile(st, SOUTH_SHOPS)).toMatchObject({ terrain: "city", owner: "mutants", label: "南侧门面" });
    // 一场街口的遭遇战：不征兵、不复活，变种人的老巢不在图上
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of st.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("Bianyuan's squad pinned at the cover, the Ox squad behind; seven hunters in the shopfronts, eleven in all", () => {
    const s = start();
    expect(unit(s, BIANYUAN)).toMatchObject({ generalId: "bianyuan", faction: "alliance" });
    expect(unit(s, WENZI)!.generalId).toBe("wenzi");
    // 方长肚子上插着箭
    expect(unit(s, FANGCHANG)!.hp).toBeLessThan(unit(s, FANGCHANG)!.maxHp * 0.6);
    const mutants = st.units.filter(u => u.faction === "mutants");
    expect(mutants.map(u => u.uid)).toEqual(HUNTERS);
    expect(mutants.every(u => u.defId === "mutant_hunter" && u.anchor)).toBe(true);
    const count = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "mutants").length;
    // 难度不加兵：三档都是原著的十一个（开局七个、第 4 回合三个往前推、精英一个），老玩家和硬核只是更耐打
    expect([count("rookie"), count("veteran"), count("hardcore")]).toEqual([7, 7, 7]);
    expect(st.difficultyUnits).toBeUndefined();
    expect(ALL_MUTANTS).toHaveLength(11);
    // 剧情将领七人；楚光第 4 回合才带援军到场
    expect(new Set(allUnits(st).filter(u => u.generalId && u.faction === "alliance").map(u => u.generalId))).toEqual(new Set(st.allowedGeneralIds));
    expect(st.units.some(u => u.uid === CHUGUANG)).toBe(false);
  });
});

describe("76号街遭遇战：剧情和战局同步", () => {
  it("turn 1: the front two are shot full of arrows; Fangchang takes a hooked arrow", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/射成刺猬/);
    expect(texts(s1)).toMatch(/带钩子/);
  });

  it("turn 2: the Molotov leaves one hunter badly hurt; turn 3: Wenzi's rocket burns another", () => {
    const s1 = start();
    const hp0 = unit(s1, HUNTERS[0])!.hp;
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/燃烧瓶/);
    expect(unit(s2, HUNTERS[0])!.hp).toBe(hp0 - 90);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/废艾尔/);
    expect(unit(s3, HUNTERS[1])).toBeUndefined();
    expect(texts(s3)).toMatch(/至少还有10个/);
  });

  it("turn 4: the hunters push forward and the relief charges out of the park; turn 5 the hammer", () => {
    const s5 = through(start(), 4);
    expect(texts(s5)).toMatch(/把我的VM带回去/);
    for (const id of PUSHERS) expect(unit(s5, id)!.aiOrder).toMatchObject({ kind: "attack" });
    expect(texts(s5)).toMatch(/为了管理者陛下/);
    expect(unit(s5, CHUGUANG)).toMatchObject({ faction: "alliance", generalId: "chuguang" });
    for (const id of RELIEF) expect(unit(s5, id)?.faction).toBe("alliance");
    expect(unit(s5, ELITE)).toMatchObject({ faction: "mutants", veterancy: 2, morale: "high" });
    expect(unit(s5, ELITE)!.aiOrder).toMatchObject({ kind: "attack" });
    const s6 = through(s5, 5);
    expect(texts(s6)).toMatch(/再见/);
    expect(unit(s6, ELITE)).toBeUndefined();
  });

  it("losing the cover before the relief arrives is a defeat; after that the street fight goes on", () => {
    const s2 = through(start(), 2);
    expect(advanceTurnAndIncome(owning(s2, COVER, "mutants")).outcome).toBe("defeat");
    const s4 = through(start(), 4);
    expect(advanceTurnAndIncome(owning(s4, COVER, "mutants")).outcome).not.toBe("defeat");
  });

  it("only wiping out the ambush wins: nobody surrenders", () => {
    expect(st.events!.some(e => e.surrenderFactions?.length || e.surrenderUnitUids?.length)).toBe(false);
    const ambush = st.objectives.find(o => o.id === "obj-76-ambush")!;
    expect(ambush.targetUnitUids).toEqual(ALL_MUTANTS);
    const s5 = through(start(), 4);
    const cleared = { ...s5, units: s5.units.filter(u => u.faction !== "mutants") };
    expect(advanceTurnAndIncome(cleared).outcome).toBe("victory");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-76-shops"]);
  });

  it("intro and victory follow the book", () => {
    const intro = (st.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/限十人/, /一死一伤/, /半人高的大箱子/, /对蛾装备/, /温室遗址/, /遇上麻烦了/]) expect(intro).toMatch(w);
    const victory = (st.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/101人，15死6伤/, /11死/, /乘胜追击/, /培养舱/, /故意示弱/, /至少有三十人/]) expect(victory).toMatch(w);
  });
});
