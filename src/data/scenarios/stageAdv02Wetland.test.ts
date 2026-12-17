import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV02_WETLAND_211 as st, ADV02_COORDS, ADV02_UIDS } from "./stageAdv02Wetland211";
import { capture, expectDialogueRules, expectStageContracts, texts, through, unit, without } from "./stageTestKit";

// 原著 89 章（海恩被俘）到 92 章（木火箭落下、熊被楚光一锤砸倒）
const CHAPTER_END = 92;
const { XIONG, MA, CHUGUANG, WENZI, FLANKS, RESERVES } = ADV02_UIDS;
const { TRENCH } = ADV02_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);

describe("狂潮第2关 血手熊 · 湿地夜战", () => {
  it("血手氏族视角的逆转推演：熊骑犀牛带队，不征兵、不复活；三档我方兵力一样", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["xiong"] } });
    expectDialogueRules(st, CHAPTER_END);
    expect(STAGE_ORDER.adversaries[1]).toBe(st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "raiders", era: "211", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(unit(start(), XIONG)).toMatchObject({ defId: "bloodhand_rhino", generalId: "xiong" });
    expect(unit(start(), MA)!.hp).toBeLessThan(unit(start(), MA)!.maxHp);
    expect(unit(start(), CHUGUANG)!.generalId).toBe("chuguang");
    const count = (d: "rookie" | "veteran" | "hardcore", f: string) => createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === f).length;
    expect(new Set((["rookie", "veteran", "hardcore"] as const).map(d => count(d, "raiders"))).size).toBe(1);
    expect(count("hardcore", "alliance")).toBeGreaterThan(count("veteran", "alliance"));
    expect(count("veteran", "alliance")).toBeGreaterThan(count("rookie", "alliance"));
  });

  it("第1回合砖窑炸了；第2回合鞭炮假枪声、两翼包抄；第3回合木火箭；第5回合哨声", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/五声爆炸/);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/不是枪声/);
    for (const id of FLANKS) expect(unit(s2, id)?.faction, id).toBe("alliance");
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/艺术——就是爆炸/);
    expect(unit(s3, WENZI)!.generalId).toBe("wenzi");
    const s5 = through(s3, 5);
    for (const id of RESERVES) expect(unit(s5, id), id).toBeDefined();
  });

  it("冲进战壕就赢；熊倒下判负；马和放火箭的是次要目标", () => {
    const s = start();
    const won = capture(s, ...colRow(TRENCH), unit(s, "a2-dec-1")!);
    expect(won.outcome).toBe("victory");
    expect(texts(won)).toMatch(/枪托/);
    expect(advanceTurnAndIncome(without(s, XIONG)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(s, MA)).outcome).toBe("ongoing");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-a2-ma", "obj-a2-wenzi"]);
  });
});
