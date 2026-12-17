import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV05_SONGLIN_212 as st, ADV05_COORDS, ADV05_UIDS } from "./stageAdv05Songlin212";
import { capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit } from "./stageTestKit";

// 原著 323 章（牙氏族的装甲运到松林峪）到 326 章（楚光反攻夺回高地）
const CHAPTER_END = 326;
const { TANKS, INFANTRY, BOMBERS, COUNTER } = ADV05_UIDS;
const { HEIGHTS, GUNLINE, PITS } = ADV05_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);

describe("狂潮第5关 牙氏族 · 松林峪坦克突击：地图和原著约定", () => {
  it("牙氏族视角的逆转推演：没有将领，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-212-dragnet", st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "raiders", era: "212", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "raiders")).toHaveLength(17);
  });
});

describe("狂潮第5关：剧情和战局同步", () => {
  it("第2回合坑道炸开：先上去的挨炸；第3回合W-2俯冲；第5回合无人机；第6回合反攻", () => {
    // 把一辆坦克开到坑道口上
    const s0 = start();
    const pit = PITS[2];
    const moved = { ...s0, units: s0.units.map(u => u.uid === TANKS[0] ? { ...u, q: pit.q, r: pit.r } : u) };
    const s2 = through(moved, 2);
    expect(texts(s2)).toMatch(/坑道/);
    expect(unit(s2, TANKS[0])!.hp).toBeLessThan(unit(s2, TANKS[0])!.maxHp);
    // 没上去的步兵不挨炸
    expect(unit(s2, INFANTRY[3])!.hp).toBe(unit(s2, INFANTRY[3])!.maxHp);
    const s3 = through(s2, 3);
    for (const id of BOMBERS) expect(unit(s3, id)?.faction, id).toBe("alliance");
    const s5 = through(s3, 5);
    expect(texts(s5)).toMatch(/无人机/);
    const s6 = through(s5, 6);
    for (const id of COUNTER) expect(unit(s6, id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 6).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("南侧高地和炮兵阵地都拿下才过关", () => {
    const s = start();
    const heights = capture(s, ...colRow(HEIGHTS), s.units.find(u => u.uid === INFANTRY[2])!);
    expect(heights.outcome).toBe("ongoing");
    const both = capture(heights, ...colRow(GUNLINE), heights.units.find(u => u.uid === INFANTRY[0])!);
    expect(both.outcome).toBe("victory");
    expect(key(HEIGHTS)).not.toBe(key(GUNLINE));
  });

  it("全军覆没判负", () => {
    const s = start();
    expect(advanceTurnAndIncome({ ...s, units: s.units.filter(u => u.faction !== "raiders") }).outcome).toBe("defeat");
  });
});
