import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV01_BADGER_211 as st, ADV01_COORDS, ADV01_UIDS } from "./stageAdv01Badger211";
import { capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 69 章（獾的十人队南下、燃烧瓶上墙）到 70 章（哨声、两路包抄、獾投降）
const CHAPTER_END = 70;
const { HUAN, GATE_GUARD, CHUGUANG, WHISTLE, LATE } = ADV01_UIDS;
const { NORTH_GATE, EXITS } = ADV01_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);
const walkOut = (s: GameState): GameState => {
  const exit = EXITS[1];
  const beside = { q: exit.q, r: exit.r + 1 };
  const cleared = { ...s, units: s.units.filter(u => u.uid === HUAN || (key(u) !== key(beside) && key(u) !== key(exit)))
    .map(u => u.uid === HUAN ? { ...u, ...beside, acted: false, hasMoved: false } : u) };
  return moveUnit(cleared, HUAN, exit);
};

describe("狂潮第1关 血手獾 · 火烧北门：地图和原著约定", () => {
  it("血手氏族视角的逆转推演：十夫长獾亲自带队（锁定），不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["huan"] } });
    expectDialogueRules(st, CHAPTER_END);
    expect(STAGE_ORDER.adversaries[0]).toBe(st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "raiders", era: "211", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(st.allowedGeneralIds).toEqual(["huan"]);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    // 三档我方兵力一样
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "raiders")).toHaveLength(5);
  });
});

describe("狂潮第1关：剧情和战局同步", () => {
  it("第1回合燃烧瓶上墙；第2回合哨声响起，两门杀出、楚光绕向桥头", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/助助兴/);
    expect(unit(s1, GATE_GUARD[1])!.hp).toBeLessThan(unit(s1, GATE_GUARD[1])!.maxHp);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/哨声/);
    for (const id of WHISTLE) expect(unit(s2, id)?.faction, id).toBe("alliance");
    expect(unit(s2, CHUGUANG)!.generalId).toBe("chuguang");
    // 难度只加对面的人
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 2).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
    const s4 = through(s2, 4);
    for (const id of LATE) expect(unit(s4, id), id).toBeDefined();
  });

  it("北门炸开之前撤不出去；炸开之后獾走上高架就离开战场，过关", () => {
    expect(unit(walkOut(start()), HUAN)).toBeDefined();
    const s = start();
    const breached = capture(s, ...colRow(NORTH_GATE), s.units.find(u => u.uid === "a1-kin-1")!);
    expect(texts(breached)).toMatch(/撤回出城高架/);
    const out = walkOut(breached);
    expect(unit(out, HUAN)).toBeUndefined();
    expect(out.outcome).toBe("victory");
    // 獾是最后一个活着的，走上高架也算撤出去，不算全军覆没
    const alone = { ...breached, units: breached.units.filter(u => u.faction !== "raiders" || u.uid === HUAN) };
    expect(walkOut(alone).outcome).toBe("victory");
  });

  it("獾阵亡判负", () => {
    expect(advanceTurnAndIncome(without(start(), HUAN)).outcome).toBe("defeat");
  });
});
