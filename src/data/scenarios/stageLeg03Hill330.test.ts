import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_LEG03_HILL330_212 as st, LEG03_COORDS, LEG03_UIDS } from "./stageLeg03Hill330212";
import { expectDialogueRules, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 468 章（西蒙德接管 330 高地）到 470 章（战斗持续一个小时、高地失守、死亡兵团的伤亡）
const CHAPTER_END = 470;
const { XIMENGDE, AA, RIDERS, BIANYUAN, WAVE, FEINT } = LEG03_UIDS;
const { SUMMIT } = LEG03_COORDS;
const start = () => createInitialGameState(st);

describe("军团第3关 330高地 · 西蒙德死守", () => {
  it("军团视角：西蒙德的直属千人队和约特的支援中队，不征兵、不复活；三档我方兵力一样", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["ximengde"] } });
    expectDialogueRules(st, CHAPTER_END);
    expect(STAGE_ORDER.legion[2]).toBe(st.id);
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "212", maxTurns: 6 });
    expect(unit(start(), XIMENGDE)!.generalId).toBe("ximengde");
    expect(AA.filter(id => unit(start(), id)?.defId === "legion_quad_aa")).toHaveLength(4);
    const count = (d: "rookie" | "veteran" | "hardcore", f: string) => createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === f).length;
    expect(new Set((["rookie", "veteran", "hardcore"] as const).map(d => count(d, "legion"))).size).toBe(1);
    expect(count("hardcore", "alliance")).toBeGreaterThan(count("veteran", "alliance"));
    expect(count("veteran", "alliance")).toBeGreaterThan(count("rookie", "alliance"));
  });

  it("第1回合照明弹；第2回合无人机敲掉三门高炮、EMP；第3回合狼骑冲坡；第5回合佯攻的步兵跟上", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/照明弹/);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/EMP/);
    for (const id of AA.slice(0, 3)) expect(unit(s2, id), id).toBeUndefined();
    expect(unit(s2, AA[3])).toBeDefined();
    const s3 = through(s2, 3);
    for (const id of RIDERS) expect(unit(s3, id)?.defId, id).toBe("tamed_deathclaw");
    expect(unit(s3, BIANYUAN)!.generalId).toBe("bianyuan");
    const s5 = through(s3, 5);
    for (const id of WAVE) expect(unit(s5, id), id).toBeDefined();
  });

  it("观察哨失守判负；撑满第 6 回合就赢；佯攻步兵和西蒙德是次要目标", () => {
    const s = start();
    const lost = { ...s, tiles: s.tiles.map(t => key(t) === key(SUMMIT) ? { ...t, owner: "alliance" as const } : t) };
    expect(advanceTurnAndIncome(lost).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(s, XIMENGDE)).outcome).toBe("ongoing");
    const last = { ...through(s, 6), units: through(s, 6).units.filter(u => u.faction === "legion") };
    expect(advanceTurnAndIncome(last).outcome).toBe("victory");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-l3-feint", "obj-l3-ximengde"]);
    expect(FEINT).toHaveLength(3);
    expect((st.victoryDialogues ?? []).map(l => l.text).join("")).toMatch(/一百二十/);
  });
});
