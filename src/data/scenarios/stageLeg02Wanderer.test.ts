import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_LEG02_WANDERER_212 as st, LEG02_UIDS } from "./stageLeg02Wanderer212";
import { expectDialogueRules, expectStageContracts, texts, through, unit, without } from "./stageTestKit";

// 原著 442 章（斯坦登场、作战开始、迈斯纳效应装甲）到 444 章（五辆坦歼全灭、斯坦派去的步兵没有回音）
const CHAPTER_END = 444;
const { STAN, HUNTER, OBSIDIAN, MOLES, TDS } = LEG02_UIDS;
const start = () => createInitialGameState(st);

describe("军团第2关 徘徊者 · 戈壁伏击", () => {
  it("军团视角：斯坦带着徘徊者和猎鹰王国第1装甲摩托千人队，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["stan"] } });
    expectDialogueRules(st, CHAPTER_END);
    expect(STAGE_ORDER.legion[1]).toBe(st.id);
    expect(st).toMatchObject({ playerFaction: "legion", era: "212", hostileFactions: ["alliance"] });
    expect(unit(start(), STAN)).toMatchObject({ defId: "wanderer_tank", generalId: "stan" });
    expect(unit(start(), MOLES)).toMatchObject({ faction: "alliance", generalId: "moles" });
    // 三档我方兵力一样，只多敌人
    const count = (d: "rookie" | "veteran" | "hardcore", f: string) => createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === f).length;
    expect(new Set(["rookie", "veteran", "hardcore"].map(d => count(d as "rookie", "legion"))).size).toBe(1);
    expect(count("hardcore", "alliance")).toBeGreaterThan(count("veteran", "alliance"));
    expect(count("veteran", "alliance")).toBeGreaterThan(count("rookie", "alliance"));
  });

  it("第1回合“猎手”“黑曜石”挨了电磁炮；第3回合钢针打不穿徘徊者", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/猎手/);
    expect(unit(s1, HUNTER)?.hp ?? 0).toBeLessThan(330);
    expect(unit(s1, OBSIDIAN)?.hp ?? 0).toBeLessThan(365);
    const s3 = through(s1, 3);
    expect(texts(s3)).toMatch(/一丝划痕都没有/);
  });

  it("五辆坦歼全灭就赢；徘徊者是次要目标，丢了不判负", () => {
    const s = start();
    expect(advanceTurnAndIncome(without(s, ...TDS)).outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(s, STAN)).outcome).toBe("ongoing");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-l2-stan", "obj-l2-tanks"]);
    expect(texts(advanceTurnAndIncome(without(s, ...TDS)))).toMatch(/线头/);
  });
});
