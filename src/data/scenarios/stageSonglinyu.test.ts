import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, recruitUnit, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { UNIT_DEFS } from "../roster";
import { ax } from "./mapBuilder";
import { SONGLINYU_UIDS, STAGE_SONGLINYU_212 as sl } from "./stageSonglinyu212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 323~327 章（323 的对峙和人工降雨写进开场，327 迪隆、熊牙的下落写进胜利对白）
const CHAPTER_END = 327;
const { BIANYUAN, DEATH, E1, E23, E45, LUOYU_KILL, TANKS, ALL_AA, XIONGYA, OCCUPIERS, FALL_AA, COUNTER, MOLES, SHAJI } = SONGLINYU_UIDS;
const GUNLINE = ax(8, 10), HEIGHTS = ax(8, 7), NORTH = ax(8, 1);
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "raiders"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(sl);
const raiders = (s: GameState) => s.units.filter(u => u.faction === "raiders");

describe("松林峪大捷：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between Qingshi and the march on West Zhou", () => {
    expectStageContracts(sl, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["bianyuan"] } });
    expect(sl.era).toBe("212");
    expect(sl.chapterRef).toMatch(/323~327/);
    const line = STAGE_ORDER.alliance;
    // 青石县之后先是四月的南坡阻击（310~313），再到五月的松林峪大捷
    expectOrder(line, "all-212-qingshi", "all-212-southslope");
    // 中间还隔着四月的敌后空降（314~318）
    expect(line.indexOf("all-212-songlinyu")).toBeGreaterThan(line.indexOf("all-212-southslope"));
    expect(line.indexOf("all-07-westzhou-212")).toBeGreaterThan(line.indexOf("all-212-songlinyu"));
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(sl, CHAPTER_END);
  });

  it("the south heights and the gun line behind them are ours; the pine valley and the north heights are Dilong's", () => {
    expect(tile(sl, GUNLINE)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "松林峪南坡 · 炮兵阵地" });
    expect(tile(sl, HEIGHTS)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "南侧高地 · 死亡兵团阵地" });
    expect(tile(sl, NORTH)).toMatchObject({ terrain: "city", owner: "raiders", isKeyObjective: true, label: "北侧高地 · 迪隆指挥所" });
    for (const t of sl.tiles) expect(t.owner, key(t)).toBe(t.r >= 7 ? "alliance" : "raiders");
    // 南侧高地上是壕沟
    for (const col of [6, 7, 8, 9, 10]) expect(tile(sl, ax(col, 7)).structure, `${col},7`).toEqual({ kind: "trench", faction: "alliance" });
    // 前线没有避难所，不能征兵；迪隆的兵都写在剧情里，北侧高地不造兵
    expect(sl.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(sl.unlockedUnitIds).toEqual([]);
    expect(sl.enemyProduction ?? []).toHaveLength(0);
    const rich = { ...start(), resources: { coins: 9999, alloy: 9999, tech: 0, respawnPoints: 0 } };
    expect(recruitUnit(rich, "graycoat_infantry", tile(sl, GUNLINE))).toBe(rich);
  });

  it("the Death Corps holds the trenches alone; the first echelon is three tanks with AA trucks and infantry between them", () => {
    const ours = sl.units.filter(u => u.faction === "alliance");
    expect(ours.filter(u => u.generalId).map(u => u.generalId)).toEqual(["bianyuan"]);
    expect(DEATH.every(id => ours.some(u => u.uid === id))).toBe(true);
    for (const id of DEATH) expect([7, 8], id).toContain(ours.find(u => u.uid === id)!.r);
    expect(sl.units.filter(u => u.defId === "conqueror_10").map(u => u.uid)).toEqual(E1);
    for (const id of E1) expect(sl.units.find(u => u.uid === id)!.anchor, id).toMatchObject({ radius: 1 });
    expect(sl.units.filter(u => u.faction === "raiders" && u.defId === "aa_quad_truck")).toHaveLength(2);
    // 全图一共九辆坦克，代表原著的二十七辆
    expect(allUnits(sl).filter(u => u.defId === "conqueror_10").map(u => u.uid).sort()).toEqual([...TANKS].sort());
    expect(TANKS).toHaveLength(9);
    // 蚊子、落羽、楚光只在剧情里；迪隆、熊牙、图门不带将领，用自己的立绘说原著里的话
    expect(allUnits(sl).some(u => ["wenzi", "luoyu", "chuguang"].includes(u.generalId ?? ""))).toBe(false);
    expect(allUnits(sl).some(u => u.faction === "raiders" && u.generalId)).toBe(false);
    for (const name of ["巴格罗", "瓦布", "伏地劳模"]) expect(allLines(sl).some(l => l.speaker === name)).toBe(false);
    for (const [name, id] of Object.entries({ 迪隆: "dilong", 熊牙: "xiongya", 图门: "tumen" })) {
      const said = allLines(sl).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });
});

describe("松林峪大捷：剧情和战局同步", () => {
  it("turn 1: ten minutes of 100 mm fire on the trenches, then seven tanks on the far hill", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/一共七辆/);
    expect(texts(s1)).toMatch(/不给他们撤退的机会/);
    expect(unit(s1, "sl-death-1")!.hp).toBe(UNIT_DEFS.graycoat_infantry.maxHp - 20);
    expect(unit(s1, BIANYUAN)!.hp).toBe(UNIT_DEFS.graycoat_infantry.maxHp);
    // 壕沟外的人没挨炸
    expect(unit(s1, "sl-death-5")!.hp).toBe(UNIT_DEFS.graycoat_infantry.maxHp);
    expect(unit(s1, "sl-howitzer-1")!.hp).toBe(UNIT_DEFS.howitzer_100mm.maxHp);
    for (const u of raiders(s1)) expect(u.hp, u.uid).toBe(u.maxHp);
  });

  it("turn 2: Bianyuan calls five rounds onto the middle of the valley; the tunnels break the first echelon's tracks", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/覆盖射击五轮/);
    expect(texts(s2)).toMatch(/成为他们的坟墓/);
    expect(texts(s2)).toMatch(/扑向了履带/);
    expect(unit(s2, E1[0])).toBeUndefined();
    expect(unit(s2, E1[2])).toBeUndefined();
    // 剩下的那辆挨了炮击，但还在
    expect(unit(s2, E1[1])!.hp).toBe(UNIT_DEFS.conqueror_10.maxHp - 35);
    expect(s2.triggeredEvents.indexOf("evt-sl-call")).toBeLessThan(s2.triggeredEvents.indexOf("evt-sl-tunnel"));
    const noLeader = through(without(start(), BIANYUAN), 2);
    expect(texts(noLeader)).not.toMatch(/成为他们的坟墓/);
    expect(texts(noLeader)).toMatch(/覆盖射击五轮/);
  });

  it("turn 3: the second and third echelons fan out, the fourth and fifth follow; Wenzi's fifty planes take off", () => {
    const s3 = through(start(), 3);
    expect(texts(s3)).toMatch(/我做了防水/);
    expect(texts(s3)).toMatch(/奥利给/);
    expect(texts(s3)).toMatch(/二十分钟/);
    for (const id of [...E23, ...E45]) expect(unit(s3, id), id).toBeDefined();
    expect(E23.map(id => unit(s3, id)!.q + Math.floor(unit(s3, id)!.r / 2) < 8)).toEqual([true, true, false, false]);
  });

  it("turn 4: the rain stops; the dive on the fourth and fifth echelons, and Luoyu rams a tank for the first kill", () => {
    const s3 = through(start(), 3);
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/人工降雨/);
    expect(texts(s4)).toMatch(/把航弹扔下去再死/);
    expect(texts(s4)).toMatch(/爷跟你们拼了/);
    expect(texts(s4)).toMatch(/全服公告：恭喜玩家“落羽”成功拿下本场战役坦克首杀/);
    expect(texts(s4)).toMatch(/三天后见/);
    expect(unit(s4, LUOYU_KILL)).toBeUndefined();
    expect(unit(s4, E45[1])!.hp).toBe(unit(s3, E45[1])!.hp - 60);
    expect(s4.triggeredEvents.indexOf("evt-sl-airraid")).toBeLessThan(s4.triggeredEvents.indexOf("evt-sl-luoyu"));
  });

  it("turn 5: the drones finish every tank; the hold order is done, the Death Corps stays, and Xiongya comes up through the pines", () => {
    const s4 = through(start(), 4);
    expect(XIONGYA.some(id => unit(s4, id))).toBe(false);
    // 熊牙还没上来：次要目标不算数
    expect(progress(s4, "obj-sl-xiongya").done).toBe(false);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/二十米/);
    expect(texts(s5)).toMatch(/二十七辆坦克，全灭/);
    expect(texts(s5)).toMatch(/死亡黑车/);
    expect(texts(s5)).toMatch(/战斗至最后一刻/);
    expect(texts(s5)).toMatch(/永不撤退/);
    for (const id of TANKS) expect(unit(s5, id), id).toBeUndefined();
    expect(XIONGYA.every(id => unit(s5, id))).toBe(true);
    expect(progress(s5, "obj-sl-xiongya")).toMatchObject({ done: false, current: 0, total: XIONGYA.length });
    expect(progress(without(s5, ...XIONGYA), "obj-sl-xiongya").done).toBe(true);
    expect(s5.outcome).toBe("ongoing");
  });

  it("turn 8: the heights fall with no prisoners taken; the gunship kills the last AA trucks and the whole army counterattacks", () => {
    const s7 = through(start(), 7);
    expect(tile(s7, HEIGHTS).owner).toBe("alliance");
    expect(COUNTER.some(id => unit(s7, id))).toBe(false);
    const s8 = through(s7, 8);
    expect(texts(s8)).toMatch(/最后一颗手榴弹/);
    expect(texts(s8)).toMatch(/两百七十具尸体/);
    expect(texts(s8)).toMatch(/联盟会记住你们的牺牲/);
    expect(texts(s8)).toMatch(/全军——前进/);
    expect(texts(s8)).toMatch(/收人头/);
    // 死亡兵团没有一个人被俘
    for (const id of DEATH) expect(unit(s8, id), id).toBeUndefined();
    for (const id of DEATH) expect(s8.surrenderedUids, id).not.toContain(id);
    for (const col of [6, 7, 8, 9, 10]) expect(tile(s8, ax(col, 7)).owner, `${col},7`).toBe("raiders");
    expect(OCCUPIERS.every(id => unit(s8, id))).toBe(true);
    // 十二枚 100mm 炮弹落在高地上
    for (const id of OCCUPIERS) expect(unit(s8, id)!.hp, id).toBe(UNIT_DEFS.raider_mob.maxHp - 40);
    for (const id of [...ALL_AA, ...FALL_AA]) expect(unit(s8, id), id).toBeUndefined();
    expect(COUNTER.map(id => unit(s8, id)!.generalId).filter(Boolean)).toEqual(["moles", "irena", "shaji", "quanshui", "zhandilao"]);
    expect(unit(s8, MOLES)!.defId).toBe("aa_quad_truck");
    const order = ["evt-sl-fall", "evt-sl-gunship", "evt-sl-charge"].map(id => s8.triggeredEvents.indexOf(id));
    expect(order[0]).toBeGreaterThanOrEqual(0);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // 炮兵阵地还在：没有输
    expect(s8.outcome).toBe("ongoing");
    expect(progress(s8, "obj-sl-heights").done).toBe(false);
  });

  it("retaking the heights, then the Skeleton Corps on the north heights: every raider left surrenders", () => {
    const s8 = through(start(), 8);
    // 抢先冲上北侧高地：不播剧情，也不算赢
    const early = capture(s8, 8, 1, unit(s8, MOLES)!);
    expect(early.triggeredEvents).not.toContain("evt-sl-north");
    expect(early.outcome).toBe("ongoing");
    const retaken = capture(s8, 8, 7, unit(s8, SHAJI)!);
    expect(retaken.triggeredEvents).toContain("evt-sl-retake");
    expect(texts(retaken)).toMatch(/投降不/);
    expect(texts(retaken)).toMatch(/你怎么不早说/);
    expect(progress(retaken, "obj-sl-heights").done).toBe(true);
    expect(progress(retaken, "obj-sl-gunline").done).toBe(true);
    expect(retaken.outcome).toBe("ongoing");
    const won = capture(retaken, 8, 1, unit(retaken, MOLES)!);
    expect(won.triggeredEvents).toContain("evt-sl-north");
    expect(texts(won)).toMatch(/都炸了也太可惜了/);
    expect(raiders(won)).toHaveLength(0);
    expect(won.outcome).toBe("victory");
    // 抢先占了北侧高地：夺回南侧高地的那一刻两段剧情接着播
    const both = capture(early, 8, 7, unit(early, SHAJI)!);
    expect(both.triggeredEvents).toEqual(expect.arrayContaining(["evt-sl-retake", "evt-sl-north"]));
    expect(both.outcome).toBe("victory");
  });

  it("without Shaji or Moles the narrator carries their scenes", () => {
    const s8 = through(start(), 8);
    const retaken = capture(without(s8, SHAJI), 8, 7);
    expect(texts(retaken)).not.toMatch(/投降不/);
    expect(texts(retaken)).toMatch(/南侧高地夺了回来/);
    const won = capture(without(capture(s8, 8, 7, unit(s8, SHAJI)!), MOLES), 8, 1);
    expect(texts(won)).not.toMatch(/都炸了也太可惜了/);
    expect(won.outcome).toBe("victory");
  });

  it("clearing the trenches is a side goal that only counts after the heights have fallen", () => {
    const s7 = through(start(), 7);
    expect(progress(s7, "obj-sl-trench").done).toBe(false);
    const s8 = through(s7, 8);
    expect(progress(s8, "obj-sl-trench")).toMatchObject({ done: false, total: OCCUPIERS.length });
    expect(progress(without(s8, ...OCCUPIERS), "obj-sl-trench").done).toBe(true);
  });

  it("losing the gun line is an immediate defeat; running out of turns is a defeat too", () => {
    const s3 = through(start(), 3);
    expect(advanceTurnAndIncome(owning(s3, GUNLINE, "raiders")).outcome).toBe("defeat");
    let s = through(start(), sl.maxTurns);
    expect(s.outcome).toBe("ongoing");
    s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (sl.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/松林峪/, /军师迪隆/, /二十七辆/, /暴雨/, /拒马/, /那我就帮你们一把好了/, /干冰/, /一号作战方案/]) expect(intro).toMatch(w);
    const victory = (sl.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/瓦布/, /副手图门/, /37mm/, /逃兵/, /战斗至最后一刻/, /一切底牌/]) expect(victory).toMatch(w);
  });
});

describe("松林峪大捷：难度", () => {
  it("rookie adds nothing; on veteran and hardcore the men who found no dugout fall back into the pines and fight on", () => {
    const left = (d: "rookie" | "veteran" | "hardcore") =>
      through(createInitialGameState(applyDifficulty(sl, d)), 8).units.filter(u => /^sl-(v|vo|h)-fall-/.test(u.uid));
    expect(left("rookie")).toHaveLength(0);
    expect(left("veteran").filter(u => u.uid.startsWith("sl-v-"))).toHaveLength(2);
    expect(left("veteran").filter(u => u.uid.startsWith("sl-vo-"))).toHaveLength(9);
    expect(left("hardcore").filter(u => u.uid.startsWith("sl-v-"))).toHaveLength(2);
    expect(left("hardcore").filter(u => u.uid.startsWith("sl-h-"))).toHaveLength(2);
    expect(left("hardcore").some(u => u.uid.startsWith("sl-vo-"))).toBe(false);
    for (const d of ["veteran", "hardcore"] as const) for (const u of left(d)) {
      expect(u).toMatchObject({ faction: "raiders", defId: "raider_mob" });
      expect(u.anchor, u.uid).toBeDefined();
      // 都在松林里，不在我方反攻部队的出发线上
      expect(u.r, u.uid).toBeLessThanOrEqual(6);
    }
    // 北侧高地一拿下，他们和其余的人一起投降
    const s8 = through(createInitialGameState(applyDifficulty(sl, "veteran")), 8);
    const won = capture(capture(s8, 8, 7, unit(s8, SHAJI)!), 8, 1, unit(s8, MOLES)!);
    expect(won.outcome).toBe("victory");
    expect(raiders(won)).toHaveLength(0);
  });
});