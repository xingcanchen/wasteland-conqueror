import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV04_GANGYA_212 as st, ADV04_COORDS, ADV04_UIDS } from "./stageAdv04Gangya212";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 233 章（两百多名玩家沿森林边缘行军，尾巴发现雪坡上的人）到 234 章（钢牙撤进林子，羽带来黑蛇覆灭的消息）
const CHAPTER_END = 234;
const { GANGYA, HELI, TIEXI, SLOPE, COMPANY, WEIBA, SISI, FLANK, SECOND } = ADV04_UIDS;
const { EXITS } = ADV04_COORDS;
const start = () => createInitialGameState(st);
const walkOut = (s: GameState, uid: string, exit = EXITS[2]): GameState => {
  const beside = { q: exit.q, r: exit.r + 1 };
  const cleared = { ...s, units: s.units.filter(u => u.uid === uid || (key(u) !== key(beside) && key(u) !== key(exit)))
    .map(u => u.uid === uid ? { ...u, ...beside, acted: false, hasMoved: false } : u) };
  return moveUnit(cleared, uid, exit);
};

describe("狂潮第4关 钢牙百人队 · 雪坡突围：地图和原著约定", () => {
  it("黑蛇部视角的逆转推演：钢牙的十个小队，没有将领，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-03-blacksnake-212", st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "raiders", era: "212", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    // 三档我方兵力一样，难度只加追兵
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "raiders")).toHaveLength(10);
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 2).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
    // 撤离点都在森林深处
    for (const c of EXITS) expect(st.tiles.find(t => key(t) === key(c))?.terrain).toBe("forest");
  });
});

describe("狂潮第4关：剧情和战局同步", () => {
  it("第1回合一排枪落在半坡上；第2回合尾巴、斯斯顺着林子边追来；第3回合后面的人赶上来", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/上百只步枪/);
    for (const id of SLOPE) expect(unit(s1, id)!.hp, id).toBeLessThan(unit(s1, id)!.maxHp);
    expect(unit(s1, GANGYA)!.hp).toBe(unit(s1, GANGYA)!.maxHp);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/至少一百个/);
    for (const id of FLANK) expect(unit(s2, id)?.faction, id).toBe("alliance");
    expect(unit(s2, WEIBA)!.generalId).toBe("weiba");
    expect(unit(s2, SISI)!.generalId).toBe("sisi");
    const s3 = through(s2, 3);
    for (const id of SECOND) expect(unit(s3, id), id).toBeDefined();
  });

  it("钢牙和至少六个小队走进森林深处才过关；十夫长跟着撤出去算次要目标", () => {
    let s = start();
    s = walkOut(walkOut(s, HELI, EXITS[1]), TIEXI, EXITS[3]);
    expect(unit(s, HELI)).toBeUndefined();
    expect(s.outcome).toBe("ongoing");
    // 钢牙先走，人数还不够
    s = walkOut(s, GANGYA);
    expect(s.outcome).toBe("ongoing");
    s = walkOut(walkOut(s, COMPANY[3], EXITS[0]), COMPANY[4], EXITS[4]);
    expect(s.outcome).toBe("ongoing");
    s = walkOut(s, SLOPE[0], EXITS[1]);
    expect(s.outcome).toBe("victory");
    expect(st.objectives.find(o => o.id === "obj-a4-company")).toMatchObject({ minCount: 6 });
  });

  it("钢牙阵亡判负；丢掉的小队多到凑不够六个判负，丢四个还能打", () => {
    expect(advanceTurnAndIncome(without(start(), GANGYA)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), HELI, TIEXI)).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(without(start(), ...SLOPE.slice(0, 4))).outcome).toBe("ongoing");
    const short = advanceTurnAndIncome(without(start(), ...SLOPE));
    expect(short.outcome).toBe("defeat");
    expect(short.outcomeReason).toMatch(/凑不够/);
  });
});
