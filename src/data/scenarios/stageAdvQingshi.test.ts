import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import type { AxialCoord, FactionId } from "../../engine/types";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV_QINGSHI_212 as st, ADV_QS_COORDS, ADV_QS_UIDS } from "./stageAdvQingshi212";
import { STAGE_QINGSHI_212 } from "./stageQingshi212";
import { allLines, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 307 章（新联盟兵临青石县）到 311 章（铁牙的援军在松林峪中伏）
const CHAPTER_END = 311;
const { SHIYA, HESHU, SKELETON, DEATH, PLANES, WENZI, PINCER, BURNING, FIRST, RELIEF } = ADV_QS_UIDS;
const { STORE, PRINT, HOUSING, CRASH, GUNS_S, GUNS_W, ROCKETS, TRENCH, OPEN } = ADV_QS_COORDS;
const start = () => createInitialGameState(st);
const tileAt = (s: { tiles: GameState["tiles"] }, c: AxialCoord) => s.tiles.find(t => key(t) === key(c))!;
const lose = (s: GameState, ...coords: AxialCoord[]) => ({ ...s, tiles: s.tiles.map(t => coords.some(c => key(c) === key(t)) ? { ...t, owner: "alliance" as FactionId } : t) });
const moveTo = (s: GameState, uid: string, c: AxialCoord) => ({ ...s, units: s.units.map(u => u.uid === uid ? { ...u, q: c.q, r: c.r } : u) });

describe("狂潮 · 狮牙 · 死守青石县：地图和原著约定", () => {
  it("牙氏族视角的逆转推演：排在牙氏族之后、松林峪之前，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["shiya"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-04-gangya-212", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-05-songlin-212");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "raiders", era: "212", hostileFactions: ["alliance"], maxTurns: 10 });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.unlockedUnitIds).toEqual([]);
    // 千人队的兵力不随难度变
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "raiders")).toHaveLength(st.units.filter(u => u.faction === "raiders").length);
  });

  it("狮牙、伯尼、铁牙用自己的立绘说原著里的话；河树、铁手这一关不开口", () => {
    for (const line of allLines(st)) expect(["河树", "铁手", "黑风", "强人所难"], line.text).not.toContain(line.speaker);
    for (const [name, id] of Object.entries({ 狮牙: "shiya", 伯尼: "boni", 铁牙: "tieya" })) {
      const said = allLines(st).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    expect(allLines(st).some(l => l.speaker === "旁白" && /伯尼/.test(l.text))).toBe(true);
  });

  it("地图沿用主线“青石县大捷”：地形、地名一格不动，只把两处炮兵阵地画成能守的据点", () => {
    expect(st.mapArtOrder).toBe(STAGE_QINGSHI_212.mapArtOrder);
    const gunSites = new Set([key(GUNS_S), key(GUNS_W)]);
    for (const t of st.tiles) {
      const main = tileAt(STAGE_QINGSHI_212, t);
      if (gunSites.has(key(t))) continue;
      expect([t.terrain, t.label], key(t)).toEqual([main.terrain, main.label]);
    }
    for (const c of [GUNS_S, GUNS_W]) expect(tileAt(st, c)).toMatchObject({ terrain: "city", isKeyObjective: true, owner: "raiders" });
    for (const c of [STORE, PRINT]) expect(tileAt(st, c).isKeyObjective).toBe(true);
    // 百货中心是战前修的钢筋大楼，印刷厂两侧是战壕
    expect(tileAt(st, STORE).structure?.kind).toBe("bunker");
    for (const c of TRENCH.filter(c => key(c) !== key(PRINT) && tileAt(st, c).structure)) expect(tileAt(st, c).structure?.kind).toBe("trench");
  });
});

describe("狂潮 · 狮牙 · 死守青石县：剧情和战局同步", () => {
  it("第1回合火海和空袭：飞机升空，蚊子坠在坠机点；楼顶燃料点着的街区挨烧", () => {
    const s = start();
    expect(texts(s)).toMatch(/伯尼/);
    for (const id of PLANES) expect(unit(s, id)?.faction, id).toBe("alliance");
    expect(unit(s, WENZI)).toMatchObject({ faction: "alliance", q: CRASH.q, r: CRASH.r });
    const inFire = s.units.find(u => u.faction === "raiders" && key(u) === key(HOUSING))!;
    expect(inFire.hp).toBeLessThan(inFire.maxHp);
  });

  it("第2回合火箭雨：追到坠机点的百人队被炸没，没去追的不挨炸；蚊子被埋进废墟", () => {
    let s = start();
    // 一队去追飞行员，另外两队留在火场
    const [chaser, stay] = HESHU;
    s = moveTo(s, chaser, ROCKETS[0]);
    const before = unit(s, stay)!.hp;
    const s2 = through(s, 2);
    expect(texts(s2)).toMatch(/向老子的坐标开炮/);
    expect(unit(s2, chaser)).toBeUndefined();
    expect(unit(s2, stay)!.hp).toBe(before);
    expect(unit(s2, WENZI)).toBeUndefined();
  });

  it("第2回合 2 号作战计划：骷髅、死亡兵团离开待命位置；扫射只打街上露头的人", () => {
    const s1 = start();
    for (const id of [...SKELETON, ...DEATH]) expect(unit(s1, id)?.anchor, id).toBeDefined();
    const s2 = through(s1, 2);
    for (const id of [...SKELETON, ...DEATH]) expect(unit(s2, id)?.anchor, id).toBeUndefined();
    for (const c of OPEN) {
      expect(["plains", "road"], key(c)).toContain(tileAt(st, c).terrain);
      expect(tileAt(st, c).structure, key(c)).toBeUndefined();
    }
    // 躲在废墟里的不挨扫射，站在街上的挨
    const ruins = s1.units.find(u => u.faction === "raiders" && tileAt(st, u).terrain === "ruins" && !TRENCH.some(c => key(c) === key(u)) && !ROCKETS.some(c => key(c) === key(u)))!;
    const street = s1.units.find(u => u.faction === "raiders" && OPEN.some(c => key(c) === key(u)))!;
    const s2b = through(s1, 2);
    expect(unit(s2b, ruins.uid)!.hp).toBe(ruins.hp);
    expect(unit(s2b, street.uid)!.hp).toBeLessThan(street.hp);
  });

  it("第4回合钳形攻势压上来、飞机返航；第5回合燃烧兵团守在县城背后；第7回合第一兵团压上", () => {
    const s4 = through(start(), 4);
    for (const id of PINCER.filter(id => st.events!.some(e => e.id === "evt-aq-pincer" && e.spawnUnits!.some(u => u.uid === id)))) expect(unit(s4, id), id).toBeDefined();
    for (const id of PLANES) expect(unit(s4, id), id).toBeUndefined();
    const s5 = through(s4, 5);
    for (const id of BURNING) expect(unit(s5, id)?.anchor, id).toBeDefined();
    const s7 = through(s5, 7);
    for (const id of FIRST) expect(unit(s7, id), id).toBeDefined();
  });

  it("老玩家和硬核：压上来的新联盟一档比一档多", () => {
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 7).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });
});

describe("狂潮 · 狮牙 · 死守青石县：胜负", () => {
  it("撑到第10回合西洲援军赶到就过关；印刷厂丢了、河树百人队没了、飞机没打下来都不影响", () => {
    let s = lose(without(start(), ...HESHU), PRINT);
    s = through(s, 10);
    for (const id of RELIEF) expect(unit(s, id)?.faction, id).toBe("raiders");
    expect(s.outcome).toBe("victory");
  });

  it("百货中心丢了、两处炮兵阵地全丢了、狮牙倒下都判负；只丢一处炮兵阵地还能打", () => {
    expect(advanceTurnAndIncome(lose(start(), STORE)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(lose(start(), GUNS_S)).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(lose(start(), GUNS_W)).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(lose(start(), GUNS_S, GUNS_W)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), SHIYA)).outcome).toBe("defeat");
    // 丢一处炮兵阵地照样能撑到援军
    expect(through(lose(start(), GUNS_S), 10).outcome).toBe("victory");
  });
});
