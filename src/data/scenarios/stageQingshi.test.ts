import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, battleStars, createInitialGameState, objectiveProgress, recruitUnit, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { hexDistance } from "../../engine/hexMath";
import { factionDisplayName } from "../../engine/sides";
import { STAGE_ORDER } from "../campaignCatalog";
import { stageEliteIds } from "../elites";
import { UNIT_DEFS } from "../roster";
import { ax } from "./mapBuilder";
import { QINGSHI_UIDS, STAGE_QINGSHI_212 as qs } from "./stageQingshi212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 306~310 章（304~307 的铜矿幌子和出征写进开场，310 开头的善后写进胜利对白）
const CHAPTER_END = 310;
const { MOLES, IRENA, PW_MORTAR, PW_REM, GUNS, HESHU, PINCER, ZHANDILAO, SISI, BURNING } = QINGSHI_UIDS;
const CP = ax(7, 10), PRINT = ax(7, 7), HOUSING = ax(5, 5), STORE = ax(8, 2), ROAD_N = ax(8, 0);
const tile = (c: { q: number; r: number }) => qs.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "raiders"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(qs);

describe("青石县大捷：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between the hive and the march on West Zhou", () => {
    expectStageContracts(qs, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["moles"] } });
    expect(qs.era).toBe("212");
    expect(qs.chapterRef).toMatch(/306~310/);
    expect(qs.mapArtOrder).toBe(7);
    const line = STAGE_ORDER.alliance;
    // 母巢陷落之后先是丛林激战（289~291），再到青石县（306~310）
    expectOrder(line, "all-212-hive", "all-212-jungle");
    expectOrder(line, "all-212-fuelrod", "all-212-qingshi");
    expect(line.indexOf("all-07-westzhou-212")).toBeGreaterThan(line.indexOf("all-212-qingshi"));
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(qs, CHAPTER_END);
  });

  it("the forest edge and the pier are ours; the print works, the housing blocks, the store and the road north are Shiya's", () => {
    expect(tile(CP)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "高架桥墩 · 临时指挥所" });
    expect(tile(PRINT)).toMatchObject({ terrain: "city", owner: "raiders", isKeyObjective: true, label: "印刷厂 · 第一道防线" });
    expect(tile(HOUSING)).toMatchObject({ terrain: "city", owner: "raiders", isKeyObjective: true, label: "废弃居民区 · 第二道防线" });
    expect(tile(STORE)).toMatchObject({ terrain: "city", owner: "raiders", isKeyObjective: true, label: "青石县百货中心 · 狮牙指挥所", cityLevel: 3 });
    expect(tile(ROAD_N)).toMatchObject({ terrain: "city", owner: "raiders", label: "通往西洲的公路口" });
    for (const t of qs.tiles) expect(t.owner, key(t)).toBe(t.r >= 8 ? "alliance" : "raiders");
    // 从南到北依次是印刷厂、居民区、百货中心、公路口
    expect([PRINT.r, HOUSING.r, STORE.r, ROAD_N.r]).toEqual([7, 5, 2, 0]);
    expect(factionDisplayName(qs, "raiders")).toBe("嚼骨部落牙氏族 · 狮牙千人队");
    // 离存档点八十公里：没有避难所；适度开放征兵，只补普通步兵，不另派精英
    expect(qs.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(qs.unlockedUnitIds).toEqual(["graycoat_infantry", "scavenger_militia"]);
    expect(qs.startingResources).toMatchObject({ coins: 200, alloy: 30 });
    expect(stageEliteIds(qs)).toEqual([]);
    // 开局的钱够补两队灰外套：守在临时指挥所上的部队走开，就能在那里征兵
    const s0 = without(start(), "qs-first-corps");
    const one = recruitUnit(s0, "graycoat_infantry", tile(CP));
    expect(one.units).toHaveLength(s0.units.length + 1);
    expect(one.resources).toMatchObject({ coins: 200 - UNIT_DEFS.graycoat_infantry.costCoins, alloy: 30 - UNIT_DEFS.graycoat_infantry.costAlloy });
  });

  it("the Skeleton Corps with its two AA trucks leads, the Death Corps beside it; Wenzi is in the air and Chuguang watches from the pier", () => {
    const ours = qs.units.filter(u => u.faction === "alliance");
    expect(ours.filter(u => u.generalId).map(u => u.generalId)).toEqual(["moles", "irena", "bianyuan", "luoyu"]);
    for (const u of ours) expect(u.r, u.uid).toBeGreaterThanOrEqual(8);
    expect(ours.filter(u => u.defId === "aa_quad_truck")).toHaveLength(2);
    expect(unit(start(), MOLES)!.defId).toBe("aa_quad_truck");
    expect(ours.filter(u => u.defId === "goblin_rocket")).toHaveLength(2);
    // 蚊子坠机后被埋到战后，楚光在桥墩上看无人机：都只在剧情里
    expect(allUnits(qs).some(u => u.generalId === "wenzi" || u.generalId === "chuguang")).toBe(false);
    // 敌方不带将领；狮牙、伯尼、河树、铁牙用自己的立绘说原著里的话，铁手等人没有立绘、不开口
    expect(allUnits(qs).some(u => u.faction === "raiders" && u.generalId)).toBe(false);
    for (const name of ["铁手", "强人所难"]) expect(allLines(qs).some(l => l.speaker === name)).toBe(false);
    for (const [name, id] of Object.entries({ 狮牙: "shiya", 伯尼: "boni", 河树: "heshu", 铁牙: "tieya", 精灵王富贵: "fugui", 肉肉: "rourou" })) {
      const said = allLines(qs).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("the two captured 100 mm guns sit unmanned under their timber cover, out of range of our start line", () => {
    const guns = qs.units.filter(u => GUNS.includes(u.uid));
    expect(guns).toHaveLength(2);
    for (const g of guns) {
      expect(g).toMatchObject({ defId: "howitzer_100mm", faction: "raiders", anchor: { radius: 0 } });
      for (const u of qs.units.filter(x => x.faction === "alliance"))
        expect(hexDistance(g, u), `${g.uid}->${u.uid}`).toBeGreaterThan(UNIT_DEFS.howitzer_100mm.rangeMax);
    }
  });
});

describe("青石县大捷：剧情和战局同步", () => {
  it("turn 1: tracers light the fuel on the roofs and the town burns", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/自由开火/);
    expect(texts(s1)).toMatch(/只要坚守到援军抵达/);
    expect(unit(s1, "qs-hs-hq")!.hp).toBe(UNIT_DEFS.raider_mob.maxHp - 30);
    // 印刷厂的守军没被火烧到，我方也没有
    expect(unit(s1, "qs-pw-hq")!.hp).toBe(UNIT_DEFS.slum_gang_gunmen.maxHp);
    for (const u of s1.units.filter(x => x.faction === "alliance")) expect(u.hp, u.uid).toBe(u.maxHp);
  });

  it("turn 1 too: Wenzi bombs the depot, rakes the guns, then crashes; Heshu's whole company closes in on him", () => {
    const s2 = start();
    expect(texts(s2)).toMatch(/新年快乐/);
    expect(texts(s2)).toMatch(/追我一个开飞机的有毛用/);
    for (const id of GUNS) expect(unit(s2, id), id).toBeUndefined();
    expect(unit(s2, "qs-depot")).toBeUndefined();
    expect(HESHU.every(id => unit(s2, id))).toBe(true);
    for (const id of HESHU) expect(unit(s2, id)!.anchor, id).toMatchObject({ radius: 0 });
    expect(s2.triggeredEvents).toEqual(expect.arrayContaining(["evt-qs-depot", "evt-qs-crash"]));
  });

  it("turn 2: 'fire on my position' wipes out Heshu's company; Chuguang issues plan 2 and the print works is shelled", () => {
    const s2 = start();
    const s3 = through(s2, 2);
    expect(texts(s3)).toMatch(/向老子的坐标开炮/);
    expect(texts(s3)).toMatch(/2号作战计划/);
    expect(texts(s3)).toMatch(/砸烂他们的门牙/);
    expect(texts(s3)).toMatch(/炮手上高爆/);
    for (const id of HESHU) expect(unit(s3, id), id).toBeUndefined();
    expect(unit(s3, PW_MORTAR)).toBeUndefined();
    expect(unit(s3, "qs-pw-hq")!.hp).toBe(unit(s2, "qs-pw-hq")!.hp - 45);
    // 先是火箭弹，再是作战计划，最后才是印刷厂前的炮火准备
    const order = ["evt-qs-rockets", "evt-qs-plan", "evt-qs-prep"].map(id => s3.triggeredEvents.indexOf(id));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[0]).toBeGreaterThanOrEqual(0);
    expect(s3.outcome).toBe("ongoing");
  });

  it("if Moles has fallen, his lines are skipped", () => {
    const s3 = through(without(start(), MOLES), 2);
    expect(texts(s3)).not.toMatch(/炮手上高爆/);
    expect(texts(s3)).toMatch(/四联装防空炮喷出火舌/);
  });

  it("the print works taken before the barrage: its scene waits for the barrage, the housing scene waits for the print works", () => {
    const early = capture(capture(start(), 5, 5), 7, 7);
    expect(early.triggeredEvents).not.toContain("evt-qs-print");
    expect(early.triggeredEvents).not.toContain("evt-qs-housing");
    expect(PINCER.some(id => unit(early, id))).toBe(false);
    const s2 = through(early, 2);
    const order = ["evt-qs-prep", "evt-qs-print", "evt-qs-housing"].map(id => s2.triggeredEvents.indexOf(id));
    expect(order[0]).toBeGreaterThanOrEqual(0);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(PINCER.every(id => unit(s2, id))).toBe(true);
  });

  it("taking the print works: twelve prisoners, then the Jungle and Storm Corps enter the town", () => {
    const s3 = through(start(), 3);
    expect(PINCER.some(id => unit(s3, id))).toBe(false);
    const took = capture(s3, 7, 7, unit(s3, IRENA)!);
    expect(took.triggeredEvents).toContain("evt-qs-print");
    expect(texts(took)).toMatch(/缴枪不/);
    expect(texts(took)).toMatch(/彻底疯狂/);
    expect(unit(took, PW_REM)).toBeUndefined();
    expect(took.surrenderedUids).toContain(PW_REM);
    expect(PINCER.every(id => unit(took, id))).toBe(true);
    expect(PINCER.map(id => unit(took, id)!.generalId).filter(Boolean)).toEqual(["shaji", "quanshui", "zhandilao", "sisi"]);
    expect(progress(took, "obj-qs-print").done).toBe(true);
  });

  it("turn 4: the Burning Corps is already behind the town; taking the road north springs their ambush", () => {
    const s4 = through(start(), 3);
    expect(BURNING.some(id => unit(s4, id))).toBe(false);
    // 提前拿下公路口不播燃烧兵团的戏
    expect(capture(s4, 8, 0).triggeredEvents).not.toContain("evt-qs-road");
    const s5 = through(s4, 4);
    expect(BURNING.map(id => unit(s5, id)!.generalId)).toEqual(["laobai", "fangchang", "yeshi", "lajijun"]);
    for (const id of BURNING) expect(unit(s5, id)!.r, id).toBeLessThanOrEqual(1);
    const road = capture(s5, 8, 0, unit(s5, BURNING[0])!);
    expect(road.triggeredEvents).toContain("evt-qs-road");
    expect(texts(road)).toMatch(/一共二十三个/);
    expect(progress(road, "obj-qs-road").done).toBe(true);
  });

  it("the barricade: the raiders loose a mutant bear and the white bear pins it; needs the Storm Corps on the field", () => {
    const s3 = through(start(), 3);
    expect(capture(s3, 10, 4).triggeredEvents).not.toContain("evt-qs-bear");
    const took = capture(s3, 7, 7);
    const bear = capture(took, 10, 4, unit(took, SISI)!);
    expect(bear.triggeredEvents).toContain("evt-qs-bear");
    expect(texts(bear)).toMatch(/第二头坐骑/);
    expect(progress(bear, "obj-qs-barricade").done).toBe(true);
    const noSisi = capture(without(took, SISI), 10, 4);
    expect(texts(noSisi)).not.toMatch(/第二头坐骑/);
    expect(texts(noSisi)).toMatch(/不杀战俘/);
  });

  it("the store only counts once both lines are broken; then Zhandilao kicks the door in, Shiya is taken alive and every raider surrenders", () => {
    const s3 = through(start(), 3);
    // 抢先占下百货中心：不播剧情，也不算赢
    const early = capture(s3, 8, 2);
    expect(early.triggeredEvents).not.toContain("evt-qs-lion");
    expect(progress(early, "obj-qs-store")).toMatchObject({ done: false });
    expect(early.outcome).toBe("ongoing");
    const print = capture(s3, 7, 7);
    const housing = capture(print, 5, 5);
    expect(housing.triggeredEvents).toContain("evt-qs-housing");
    expect(texts(housing)).toMatch(/第二道防线已经被死亡兵团拿下了/);
    expect(texts(housing)).toMatch(/我看悬/);
    expect(housing.outcome).toBe("ongoing");
    const won = capture(housing, 8, 2, unit(housing, ZHANDILAO)!);
    expect(won.triggeredEvents).toContain("evt-qs-lion");
    expect(texts(won)).toMatch(/都别动！双手抱头/);
    expect(won.units.some(u => u.faction === "raiders")).toBe(false);
    expect(won.outcome).toBe("victory");
    expect(battleStars(won)).toBeGreaterThanOrEqual(1);
  });

  it("the store taken first: the capture scene fires the moment the second line falls", () => {
    const s3 = through(start(), 3);
    const store = capture(capture(s3, 7, 7), 8, 2);
    expect(store.triggeredEvents).not.toContain("evt-qs-lion");
    const won = capture(store, 5, 5);
    expect(won.triggeredEvents).toEqual(expect.arrayContaining(["evt-qs-housing", "evt-qs-lion"]));
    expect(won.outcome).toBe("victory");
  });

  it("without Zhandilao the narrator tells the door scene", () => {
    const s3 = through(start(), 3);
    const housing = capture(capture(s3, 7, 7), 5, 5);
    const won = capture(without(housing, ZHANDILAO), 8, 2);
    expect(allLines(qs).filter(l => l.speaker === "战地佬")).toHaveLength(1);
    expect(won.pendingDialogues.some(l => l.speaker === "战地佬")).toBe(false);
    expect(texts(won)).toMatch(/都别动！双手抱头/);
  });

  it("losing the command post under the pier is an immediate defeat; running out of turns is a defeat too", () => {
    const s3 = through(start(), 3);
    expect(advanceTurnAndIncome(owning(s3, CP, "raiders")).outcome).toBe("defeat");
    let s = through(start(), qs.maxTurns);
    expect(s.outcome).toBe("ongoing");
    s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (qs.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/铜矿是幌子/, /利刃出鞘/, /一千对阵三万/, /永不撤退！永不谈判！永不妥协/, /1137名/, /强人所难/, /人类玩意儿——Die/]) expect(intro).toMatch(w);
    const victory = (qs.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/快三个小时/, /再往前推进十公里/, /措手不及/, /松林峪/, /论坛上摇了半天人/, /铁牙/]) expect(victory).toMatch(w);
    // 原著对火场在城南还是城北写得前后不一：对白里不给火场写方位
    for (const l of allLines(qs)) if (/火海|火场/.test(l.text)) expect(l.text, l.text).not.toMatch(/城南|城北|南部|北部/);
  });
});

describe("青石县大捷：难度", () => {
  it("rookie adds nothing; veteran garrisons the three lines, hardcore adds another layer on top", () => {
    const extra = (d: "rookie" | "veteran" | "hardcore") => applyDifficulty(qs, d).units.filter(u => /^qs-(vb|hb)-/.test(u.uid));
    expect(extra("rookie")).toHaveLength(0);
    expect(extra("veteran").every(u => u.uid.startsWith("qs-vb-"))).toBe(true);
    expect(extra("hardcore").filter(u => u.uid.startsWith("qs-vb-"))).toHaveLength(extra("veteran").length);
    expect(extra("hardcore").length).toBeGreaterThan(extra("veteran").length);
    for (const d of ["veteran", "hardcore"] as const) for (const u of extra(d)) {
      expect(["slum_gang_gunmen", "armed_pickup"], u.uid).toContain(u.defId);
      // 守在工事里，不出来送死
      expect(u.anchor, u.uid).toBeDefined();
      expect(u.r, u.uid).toBeLessThanOrEqual(7);
    }
  });

  it("veteran and hardcore: the West Zhou vanguard's pickups arrive as each line falls; rookie sees none", () => {
    const wave = (d: "rookie" | "veteran" | "hardcore") => {
      const s = through(createInitialGameState(applyDifficulty(qs, d)), 2);
      const print = capture(s, 7, 7);
      return print.units.filter(u => /^qs-(v|vo|h)-pr-/.test(u.uid));
    };
    expect(wave("rookie")).toHaveLength(0);
    expect(wave("veteran").map(u => u.uid).sort()).toEqual(["qs-v-pr-1", "qs-v-pr-2", "qs-v-pr-3", "qs-vo-pr-1", "qs-vo-pr-2"]);
    expect(wave("hardcore").map(u => u.uid).sort()).toEqual(["qs-h-pr-1", "qs-h-pr-3", "qs-v-pr-1", "qs-v-pr-2", "qs-v-pr-3"]);
    for (const u of wave("hardcore")) expect(u.faction).toBe("raiders");
    // 狮牙就擒后，援军先头不再开来，燃烧兵团的埋伏也不用再打
    const s3 = through(createInitialGameState(applyDifficulty(qs, "veteran")), 3);
    const won = capture(capture(capture(s3, 7, 7), 5, 5), 8, 2);
    expect(won.outcome).toBe("victory");
    expect(won.units.some(u => u.faction === "raiders")).toBe(false);
  });
});