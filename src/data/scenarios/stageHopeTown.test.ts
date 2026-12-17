import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { ax } from "./mapBuilder";
import { HOPETOWN_UIDS, STAGE_HOPETOWN_213 as hp } from "./stageHopeTown213";
import { allLines, allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 新插的主线关：原著 568~572 章
const CHAPTER_END = 572;
const { LUOYU, XINGHE, XIAOYU, TOWNSFOLK, OUGE, OUGE_CAR, DECURION, CARS, RIGHT, LAOBAI, YESHI, GATE, TOWNHALL, CHURCH, FARM, RUNWAY } = HOPETOWN_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(hp);
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "mutants"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const players = (s: GameState) => s.units.filter(u => u.faction === "alliance").map(u => u.uid);

describe("希望镇遇袭：地图和原著约定", () => {
  it("matches its blueprint; it follows the rearguard in the woods and comes before the Jinhe counterattack", () => {
    expectStageContracts(hp, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["luoyu"] } });
    expect(hp.era).toBe("213");
    expect(hp.chapterRef).toMatch(/568~572/);
    expectOrder(STAGE_ORDER.alliance, "all-213-rearguard", "all-213-hopetown");
    expectOrder(STAGE_ORDER.alliance, "all-213-hopetown", "all-15-jinhe-213");
  });

  it("dialogue: short lines, real portraits, speakers already debuted; Xinghe speaks with his own portrait; Kong Lingkai, the mayor and the mutants only appear in narration", () => {
    expectDialogueRules(hp, CHAPTER_END);
    for (const name of ["孔令开", "马贺昌", "吴文周", "佣兵头子"]) expect(allLines(hp).some(l => l.speaker === name), name).toBe(false);
    // 欧格有了立绘，只说原著第 572 章那一句
    expect(allLines(hp).filter(l => l.speaker === "欧格").map(l => [l.text, l.portraitId])).toEqual([["要把你们剁碎了做成馅饼！", "ouge"]]);
    expect(allLines(hp).filter(l => l.speaker === "星河").map(l => [l.portraitId, l.text])).toEqual([["xinghe", "你又在开玩笑了，放心交给兄弟，你打准点儿就行。"]]);
    expect(allLines(hp).filter(l => l.speaker === "戒烟").map(l => [l.portraitId, l.text])).toEqual([["jieyan", "他咋在这儿？"]]);
    expect(allLines(hp).filter(l => l.speaker === "落羽").every(l => l.portraitId === "luoyu")).toBe(true);
  });

  it("Hope Town's west wall and west gate, the town hall and the Torch church, Kong Lingkai's farm and its runway to the south", () => {
    expect(tile(hp, GATE)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "希望镇西门" });
    expect(tile(hp, TOWNHALL)).toMatchObject({ owner: "alliance", label: "希望镇镇公所" });
    expect(tile(hp, CHURCH)).toMatchObject({ label: "镇上的火炬教会教堂" });
    expect(tile(hp, FARM)).toMatchObject({ owner: "alliance", label: "希望农庄（孔令开的炮楼）" });
    expect(tile(hp, RUNWAY)).toMatchObject({ terrain: "road", label: "农庄东墙边的水泥跑道" });
    // 西墙只在西门开口
    for (const row of [0, 1, 2, 3, 5, 6]) expect(tile(hp, ax(8, row)).structure?.kind, `row ${row}`).toBe("trench");
    expect(hp.unlockedUnitIds).toEqual([]);
    expect(start().resources).toMatchObject({ respawnPoints: 0 });
    expect(hp.enemyProduction ?? []).toHaveLength(0);
  });

  it("Luoyu flies the second W-2, Xinghe and the Xiaoyu bodies wear K-10s; the town's militia hold the gate; Ouge's warband in the woods", () => {
    expect(hp.units.find(u => u.uid === LUOYU)).toMatchObject({ defId: "mosquito_bomber", generalId: "luoyu", ...RUNWAY });
    for (const id of [XINGHE, ...XIAOYU]) expect(hp.units.find(u => u.uid === id), id).toMatchObject({ defId: "k10_heavy_infantry", faction: "alliance" });
    for (const id of TOWNSFOLK) expect(hp.units.find(u => u.uid === id), id).toMatchObject({ faction: "allies", anchor: { q: GATE.q, r: GATE.r, radius: 1 } });
    expect(hp.alliesLabel).toBe("希望镇的民兵和佣兵");
    expect(hp.units.find(u => u.uid === OUGE)).toMatchObject({ defId: "mutant_cyborg", faction: "mutants", veterancy: 3, anchor: { radius: 2 } });
    expect(allUnits(hp).filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId).sort()).toEqual(["fangchang", "kuangfeng", "laobai", "luoyu", "yeshi"]);
    expect(allUnits(hp).find(u => u.uid === LAOBAI)).toMatchObject({ defId: "power_armor", generalId: "laobai" });
    expect(allUnits(hp).some(u => u.faction !== "alliance" && u.faction !== "mutants" && u.faction !== "allies")).toBe(false);
  });
});

describe("希望镇遇袭：剧情和战局同步", () => {
  it("start: the W-2 dives with its siren wailing and wrecks Ouge's off-roader", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/孔老爷的飞机/);
    expect(unit(s1, OUGE_CAR)).toBeUndefined();
    expect(unit(s1, OUGE)).toMatchObject({ faction: "mutants" });
  });

  it("turn 2: Xinghe hits the right flank and the cannon finds the squad sent to help; the Burning Legion opens fire from behind", () => {
    const s1 = start();
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/措手不及/);
    for (const id of RIGHT) expect(unit(s2, id)?.hp ?? 0, id).toBeLessThan(unit(s1, id)!.hp);
    expect(texts(s2)).toMatch(/给鸡兄报仇/);
    expect(unit(s2, LAOBAI)).toMatchObject({ faction: "alliance", generalId: "laobai" });
    expect(unit(s2, YESHI)).toMatchObject({ faction: "alliance" });
    // 燃烧兵团是从变种人背后（林子西边）打进来的
    expect(unit(s2, LAOBAI)!.q).toBeLessThan(unit(s2, OUGE)!.q);
  });

  it("turn 3: Ouge dodges Yeshi's gauss round and goes for Laobai", () => {
    const s3 = through(through(start(), 2), 3);
    expect(texts(s3)).toMatch(/子弹时间/);
    expect(texts(s3)).toMatch(/交给我/);
  });

  it("killing Ouge wins; losing the west gate at any time loses; the decurion and the cars are bonuses", () => {
    expect(advanceTurnAndIncome(without(start(), OUGE)).outcome).toBe("victory");
    expect(advanceTurnAndIncome(owning(start(), GATE, "mutants")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(owning(without(start(), OUGE), GATE, "mutants")).outcome).toBe("defeat");
    // 镇公所、农庄不用守
    expect(advanceTurnAndIncome(owning(start(), FARM, "mutants")).outcome).toBe("ongoing");
    // 燃烧兵团第 2 回合才到：他们到场之后全军覆没才算输
    expect(advanceTurnAndIncome(without(start(), ...players(start()))).outcome).toBe("ongoing");
    const s2 = through(start(), 2);
    expect(advanceTurnAndIncome(without(s2, ...players(s2))).outcome).toBe("defeat");
    expect(hp.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-hp-cars", "obj-hp-decurion"]);
    expect(progress(without(start(), DECURION), "obj-hp-decurion").done).toBe(true);
    expect(progress(without(start(), ...CARS), "obj-hp-cars").done).toBe(true);
    // 撑到回合上限还没干掉欧格算输
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= hp.maxTurns) s = advanceTurnAndIncome(s);
    expect(s.outcome).not.toBe("victory");
  });

  it("intro and victory follow the book", () => {
    const intro = (hp.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/要吃人/, /快跑/, /马贺昌/, /吴文周/, /希望农庄/, /标记目标/, /打准点儿/, /风大我听不见/, /坐稳咯/]) expect(intro).toMatch(w);
    const victory = (hp.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/追着往南边跑/, /牛逼坏了/, /翻了白眼/, /松果木农庄/, /顺风车/, /火炬教会/, /纳果/]) expect(victory).toMatch(w);
  });
});
