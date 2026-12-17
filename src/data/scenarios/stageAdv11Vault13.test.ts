import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV11_VAULT13_215 as st, ADV11_COORDS, ADV11_UIDS } from "./stageAdv11Vault13215";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 1043 章（13 号分赃会议）到 1048 章（地表肃清）
const CHAPTER_END = 1048;
const { TIANHONG, MORTON, HIVES, OUTER, NORTH2, SOUTH2, LAST } = ADV11_UIDS;
const { GATE } = ADV11_COORDS;
const start = () => createInitialGameState(st);
// 来犯的人每回合清掉，单看剧情时间点
const quiet = (s: ReturnType<typeof start>, turn: number) => {
  while (s.turn < turn && s.outcome === "ongoing") s = advanceTurnAndIncome({ ...s, units: s.units.filter(u => u.faction === "celestials") });
  return s;
};

describe("狂潮第11关 审判之日 · 13号地表最后防线：地图和原著约定", () => {
  it("启蒙会视角的逆转推演：天虹和莫尔顿的复制体必须上阵，不征兵、不复活；天雷之后只剩机器", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["tianhong", "morton"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-213-luosong", st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "celestials", era: "215", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "celestials")).toHaveLength(17);
    // 天雷照过之后没有活人守军和变种人
    expect(new Set(start().units.filter(u => u.faction === "celestials").map(u => u.defId))).toEqual(new Set(["celestial_android", "celestial_mech", "enlightenment_turret"]));
    // 归墟在地下被俘，不上地表
    expect(start().units.some(u => u.generalId === "guixu")).toBe(false);
  });
});

describe("狂潮第11关：剧情和战局同步", () => {
  it("第2回合雷霆的EMP打外线；第3回合北面第二梯队；第4回合巡洋舰的脉冲打蜂房；第5、7回合南面和最后的预备队", () => {
    const s0 = start();
    const s2 = through(s0, 2);
    for (const id of OUTER) expect(unit(s2, id)!.hp, id).toBeLessThan(unit(s0, id)!.hp);
    expect(unit(s2, TIANHONG)!.hp).toBe(unit(s0, TIANHONG)!.hp);
    const s4 = quiet(start(), 4);
    const s3 = through(start(), 3);
    for (const id of NORTH2) expect(unit(s3, id), id).toBeDefined();
    for (const id of HIVES) expect(unit(s4, id)!.hp, id).toBeLessThan(unit(s0, id)!.maxHp);
    const s7 = quiet(start(), 7);
    expect(texts(s7)).toMatch(/战斗到最后一刻/);
    const s5 = through(start(), 5);
    for (const id of SOUTH2) expect(unit(s5, id), id).toBeDefined();
    let s = start();
    while (s.turn < 7 && s.outcome === "ongoing") s = advanceTurnAndIncome({ ...s, units: s.units.filter(u => u.faction === "celestials" || !LAST.includes(u.uid)) });
    for (const id of LAST) expect(unit(s, id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 5).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("守住门前广场撑到天亮过关；天虹或莫尔顿倒下判负", () => {
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= st.maxTurns) s = advanceTurnAndIncome({ ...s, units: s.units.filter(u => u.faction === "celestials") });
    expect(s.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), TIANHONG)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), MORTON)).outcome).toBe("defeat");
    expect(st.tiles.find(t => key(t) === key(GATE))?.isKeyObjective).toBe(true);
  });
});
