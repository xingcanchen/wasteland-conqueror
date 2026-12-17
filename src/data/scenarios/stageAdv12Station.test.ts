import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV12_STATION_215 as st, ADV12_COORDS, ADV12_UIDS } from "./stageAdv12Station215";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 1049 章（信天翁登陆）到 1050 章（格式化天人）
const CHAPTER_END = 1050;
const { SHENGZI, KUANGFENG_SQUAD, WOKEN, DROP, SECOND, LAST } = ADV12_UIDS;
const { RACK } = ADV12_COORDS;
const start = () => createInitialGameState(st);

describe("狂潮第12关 天人 · 守住空间站：地图和原著约定", () => {
  it("天人视角的逆转推演：没有能带兵的天人将领，不征兵、不复活；天虹、莫尔顿、归墟都不上这张图", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-11-vault13-215", st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "celestials", era: "215", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "celestials")).toHaveLength(12);
    for (const g of ["tianhong", "morton", "guixu"]) expect(start().units.some(u => u.generalId === g), g).toBe(false);
    // 圣子只是一具仿生壳，不是原来的肉身
    expect(unit(start(), SHENGZI)).toMatchObject({ defId: "celestial_android", faction: "celestials" });
  });
});

describe("狂潮第12关：剧情和战局同步", () => {
  it("第2回合狂风的分队到；第3回合又唤醒两台机器人；第6回合老白熔穿机房穹顶跳下来", () => {
    const s2 = through(start(), 2);
    for (const id of KUANGFENG_SQUAD) expect(unit(s2, id), id).toBeDefined();
    const s3 = through(s2, 3);
    for (const id of WOKEN) expect(unit(s3, id)?.faction, id).toBe("celestials");
    const s6 = through(s3, 6);
    expect(texts(s6)).toMatch(/穹顶/);
    for (const id of [...SECOND, ...DROP]) expect(unit(s6, id), id).toBeDefined();
    for (const id of LAST) expect(unit(through(s6, 8), id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 6).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("守住主控机房撑满回合过关；圣子倒下不判负", () => {
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= st.maxTurns) s = advanceTurnAndIncome({ ...s, units: s.units.filter(u => u.faction === "celestials") });
    expect(s.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), SHENGZI)).outcome).toBe("ongoing");
    expect(st.tiles.find(t => key(t) === key(RACK))?.isKeyObjective).toBe(true);
  });
});
