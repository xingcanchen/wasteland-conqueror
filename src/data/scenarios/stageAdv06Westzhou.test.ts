import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV06_WESTZHOU_212 as st, ADV06_COORDS, ADV06_UIDS } from "./stageAdv06Westzhou212";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 329 章（金牙得知松林峪失守）到 332 章（斩首行动，金牙被炸死）
const CHAPTER_END = 332;
const { JINYA, YANYA, RAFT, DAWN } = ADV06_UIDS;
const { COMMAND, WEST, WEST_ZONE } = ADV06_COORDS;
const start = () => createInitialGameState(st);
const tile = (s: ReturnType<typeof start>, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;

describe("狂潮第6关 碎颅者的反击 · 死守西洲：地图和原著约定", () => {
  it("牙氏族视角的逆转推演：金牙必须上阵，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["jinya"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-05-songlin-212", st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "raiders", era: "212", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "raiders")).toHaveLength(13);
    // 开局岩牙的人还是友军
    for (const id of YANYA) expect(unit(start(), id)?.faction, id).toBe("allies");
  });
});

describe("狂潮第6关：剧情和战局同步", () => {
  it("第3回合岩牙倒戈、西侧防区落到新联盟手里；第4回合木筏摸进来；第7回合天亮前总攻", () => {
    const s3 = through(start(), 3);
    expect(texts(s3)).toMatch(/岩牙/);
    for (const id of YANYA) expect(unit(s3, id)?.faction, id).toBe("alliance");
    for (const c of WEST_ZONE) expect(tile(s3, c).owner).toBe("alliance");
    const s4 = through(s3, 4);
    for (const id of RAFT) expect(unit(s4, id)?.faction, id).toBe("alliance");
    // 金牙挪出指挥部、来犯的人每回合清掉，单看剧情时间点
    const quiet = (s: ReturnType<typeof start>, turn: number) => {
      s = { ...s, units: s.units.map(u => u.uid === JINYA ? { ...u, q: 7, r: 1 } : u) };
      while (s.turn < turn && s.outcome === "ongoing") s = advanceTurnAndIncome({ ...s, units: s.units.filter(u => u.faction !== "alliance") });
      return s;
    };
    const s7 = quiet(start(), 7);
    for (const id of DAWN) expect(unit(s7, id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => quiet(createInitialGameState(applyDifficulty(st, d)), 7).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("第6回合炮弹钻进指挥部：待在屋里的挨炸，挪出去的不挨", () => {
    const s5 = through(start(), 5);
    expect(texts(s5)).toMatch(/别待在那屋里/);
    const inside = through(s5, 6);
    expect(unit(inside, JINYA)?.hp ?? 0).toBeLessThan(unit(s5, JINYA)!.hp);
    const out = { ...s5, units: s5.units.map(u => u.uid === JINYA ? { ...u, q: 7, r: 1 } : u) };
    const moved = through(out, 6);
    expect(unit(moved, JINYA)!.hp).toBe(unit(out, JINYA)!.hp);
  });

  it("撑到天亮、指挥部没丢就过关；金牙阵亡判负；西侧防区缺口能夺回", () => {
    // 只留金牙在北边，指挥部周围的敌人都清掉：撑满回合即胜
    const s = start();
    const calm = { ...s, units: s.units.filter(u => u.faction === "raiders") .map(u => u.uid === JINYA ? { ...u, q: 7, r: 1 } : u) };
    let end = calm;
    while (end.outcome === "ongoing" && end.turn <= st.maxTurns) end = advanceTurnAndIncome({ ...end, units: end.units.filter(u => u.faction === "raiders") });
    expect(end.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), JINYA)).outcome).toBe("defeat");
    expect(st.objectives.find(o => o.id === "obj-a6-west")).toMatchObject({ targetCoords: [WEST], afterEventIds: ["evt-a6-yanya"], optional: true });
    expect(tile(start(), COMMAND).isKeyObjective).toBe(true);
  });
});
