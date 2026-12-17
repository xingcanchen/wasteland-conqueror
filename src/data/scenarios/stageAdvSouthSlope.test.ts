import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import type { AxialCoord } from "../../engine/types";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV_SOUTH_SLOPE_212 as st, ADV_SS_COORDS, ADV_SS_UIDS } from "./stageAdvSouthSlope212";
import { STAGE_SOUTH_SLOPE_212 } from "./stageSouthSlope212";
import { allLines, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 311 章（金牙骂废物、熊牙请战）到 313 章（熊牙强攻南坡受挫、后撤五公里）
const CHAPTER_END = 313;
const { XIONGYA, ASSAULT, COVER, RESERVE, ARMOR, ALL, MG, LAOBAI, ROCKETS, LAJI, SUPPLY, SUB, HMG } = ADV_SS_UIDS;
const { HEIGHTS, WEST, EAST, ROCKET_SITE, ROCKET_ZONE } = ADV_SS_COORDS;
const start = () => createInitialGameState(st);
const tileAt = (s: { tiles: GameState["tiles"] }, c: AxialCoord) => s.tiles.find(t => key(t) === key(c))!;
const col = (c: AxialCoord) => c.q + (c.r - (c.r & 1)) / 2;
const hp = (s: GameState, uid: string) => unit(s, uid)?.hp ?? 0;

describe("狂潮 · 熊牙 · 强攻松林峪南坡：地图和原著约定", () => {
  it("牙氏族视角的逆转推演：排在死守青石县之后、松林峪之前，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["xiongya"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-212-qingshi", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-05-songlin-212");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "raiders", era: "212", hostileFactions: ["alliance"], maxTurns: 10 });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.unlockedUnitIds).toEqual([]);
    // 千人队的兵力不随难度变
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "raiders")).toHaveLength(st.units.filter(u => u.faction === "raiders").length);
    // 伤亡上限数的是开局十支加上等来的三支
    expect(ALL).toHaveLength(13);
    expect(st.objectives.find(o => o.id === "obj-xs-losses")).toMatchObject({ type: "protect", minCount: 11, targetUnitUids: ALL });
  });

  it("熊牙、图门、乌伦用自己的立绘说原著里的话；戒烟、白银之爹、铁牙这一关不开口", () => {
    for (const line of allLines(st)) expect(["戒烟", "白银之爹", "铁牙"], line.text).not.toContain(line.speaker);
    for (const [name, id] of Object.entries({ 熊牙: "xiongya", 图门: "tumen", 乌伦: "wulun" })) {
      const said = allLines(st).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("地图沿用主线“松林峪南坡阻击”：地形、地名一格不动，只改高地、两段战壕和山路口", () => {
    expect(st.mapArtOrder).toBe(STAGE_SOUTH_SLOPE_212.mapArtOrder);
    const changed = new Set([WEST, EAST, HEIGHTS, ROCKET_SITE].map(key));
    for (const t of st.tiles) {
      const main = tileAt(STAGE_SOUTH_SLOPE_212, t);
      if (changed.has(key(t))) continue;
      expect([t.terrain, t.label], key(t)).toEqual([main.terrain, main.label]);
    }
    for (const c of [WEST, EAST]) expect(tileAt(st, c)).toMatchObject({ terrain: "city", isKeyObjective: true, owner: "alliance", structure: { kind: "trench" } });
    expect(tileAt(st, HEIGHTS)).toMatchObject({ owner: "alliance", structure: { kind: "trench" } });
    expect(tileAt(st, ROCKET_SITE)).toMatchObject({ terrain: "city", isKeyObjective: true, owner: "alliance" });
    // 火箭弹只砸北坡，不碰松林里往前推的百人队
    for (const c of ROCKET_ZONE) expect(c.r, key(c)).toBeLessThanOrEqual(2);
  });
});

describe("狂潮 · 熊牙 · 强攻松林峪南坡：剧情和战局同步", () => {
  it("第2回合图门看出防炮洞；第3回合载具和100mm炮开上来", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/防炮洞/);
    for (const id of ARMOR) expect(unit(s2, id), id).toBeUndefined();
    const s3 = through(s2, 3);
    for (const id of ARMOR) expect(unit(s3, id)?.faction, id).toBe("raiders");
  });

  it("第4回合100mm炮砸坡顶战壕里的机枪手，不伤自己人", () => {
    const s3 = through(start(), 3);
    const s4 = through(s3, 4);
    for (const id of MG) expect(hp(s4, id), id).toBeLessThan(hp(s3, id));
    for (const id of [XIONGYA, ...ASSAULT]) expect(hp(s4, id), id).toBe(hp(s3, id));
  });

  it("第5回合五十枚火箭弹砸北坡：站在北坡上的挨炸，松林里往前推的不挨", () => {
    const s4 = through(start(), 4);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/130mm/);
    expect(hp(s5, XIONGYA)).toBeLessThan(hp(s4, XIONGYA));
    expect(hp(s5, COVER)).toBeLessThan(hp(s4, COVER));
    for (const id of [...ASSAULT, RESERVE[0], RESERVE[1]]) expect(hp(s5, id), id).toBe(hp(s4, id));
  });

  it("抢先端掉山路口的火箭阵地：火箭车撤走，第5回合北坡安静，第8回合补给也开不上来", () => {
    let s = start();
    s = capture(s, col(ROCKET_SITE), ROCKET_SITE.r, unit(s, ASSAULT[1])!);
    for (const id of ROCKETS) expect(unit(s, id), id).toBeUndefined();
    const before = hp(s, XIONGYA);
    const s5 = through(s, 5);
    expect(texts(s5)).toMatch(/一片安静/);
    expect(texts(s5)).not.toMatch(/130mm/);
    expect(hp(s5, XIONGYA)).toBe(before);
    const s8 = through(s5, 8);
    for (const id of SUPPLY) expect(unit(s8, id), id).toBeUndefined();
  });

  it("两辆火箭车都打掉了、没占山路口：第5回合也不再有火箭齐射", () => {
    const s = without(start(), ...ROCKETS);
    const before = hp(s, XIONGYA);
    const s5 = through(s, 5);
    expect(s5.triggeredEvents).not.toContain("evt-xs-rockets");
    expect(texts(s5)).not.toMatch(/130mm/);
    expect(texts(s5)).toMatch(/一片安静/);
    expect(hp(s5, XIONGYA)).toBe(before);
  });

  it("第6回合垃圾君冲下坡；第8回合老白的补给开上山路口", () => {
    const s5 = through(start(), 5);
    expect(unit(s5, LAJI)).toBeUndefined();
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/除了垃圾兄/);
    expect(unit(s6, LAJI)).toMatchObject({ faction: "alliance", generalId: "lajijun", aiOrder: { kind: "attack" } });
    expect(unit(s6, LAOBAI)).toBeDefined();
    const s8 = through(s6, 8);
    for (const id of SUPPLY) expect(unit(s8, id)?.faction, id).toBe("alliance");
  });

  it("老玩家和硬核：防炮洞口蹲着的替补、开上来的重机枪一档比一档多", () => {
    const at8 = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 8);
    const count = (d: "rookie" | "veteran" | "hardcore") => at8(d).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
    for (const id of [...SUB, ...HMG]) expect(unit(at8("rookie"), id), id).toBeUndefined();
    for (const id of [SUB[0], ...HMG]) expect(unit(at8("veteran"), id), id).toBeDefined();
  });
});

describe("狂潮 · 熊牙 · 强攻松林峪南坡：胜负", () => {
  const takeBoth = (s: GameState) => capture(capture(s, col(WEST), WEST.r, unit(s, ASSAULT[0])!), col(EAST), EAST.r, unit(s, ASSAULT[2])!);

  it("载具到了以后拿下东西两段战壕就过关；只拿一段还得打", () => {
    const s3 = through(start(), 3);
    const one = capture(s3, col(WEST), WEST.r, unit(s3, ASSAULT[0])!);
    expect(advanceTurnAndIncome(one).outcome).toBe("ongoing");
    const both = takeBoth(s3);
    expect([both.outcome, advanceTurnAndIncome(both).outcome]).toContain("victory");
  });

  it("载具还没到就拿下两段战壕：等载具开上来、人数够了才算赢", () => {
    const early = takeBoth(start());
    expect(early.outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(early).outcome).toBe("ongoing");
    expect(through(early, 3).outcome).toBe("victory");
  });

  it("十三支丢两支还能打，丢三支伤亡过两成判负；熊牙倒下判负；拖过第10回合判负", () => {
    expect(advanceTurnAndIncome(without(start(), RESERVE[0], RESERVE[1])).outcome).toBe("ongoing");
    const short = advanceTurnAndIncome(without(start(), ...RESERVE));
    expect(short.outcome).toBe("defeat");
    expect(short.outcomeReason).toMatch(/凑不够/);
    expect(advanceTurnAndIncome(without(start(), XIONGYA)).outcome).toBe("defeat");
    const late = through(start(), 11);
    expect(late.outcome).toBe("defeat");
  });
});
