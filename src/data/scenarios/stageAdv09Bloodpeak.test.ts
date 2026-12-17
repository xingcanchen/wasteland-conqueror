import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV09_BLOODPEAK_213 as st, ADV09_COORDS, ADV09_UIDS } from "./stageAdv09Bloodpeak213";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 743 章（第13队潜入失败、重炮覆盖）到 745 章（第二波阿尔法、第四阶段天国）
const CHAPTER_END = 745;
const { SUODUO, NOON, SECOND } = ADV09_UIDS;
const { ALTAR, BARRAGE, FOG } = ADV09_COORDS;
const start = () => createInitialGameState(st);

describe("狂潮第9关 兽王 · 血山红雾：地图和原著约定", () => {
  it("血蹄氏族视角的逆转推演：索多必须上阵，不征兵、不复活；对面只有学院的阿尔法", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["suoduo"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-213-brokenblade", st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "mutants", era: "213", hostileFactions: ["institute"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "mutants")).toHaveLength(13);
    expect(new Set(start().units.filter(u => u.faction !== "mutants").map(u => u.defId))).toEqual(new Set(["alpha_commando"]));
    // 瘟疫冠军要到第 747 章才被唤醒
    expect(start().units.some(u => u.defId === "plague_champion")).toBe(false);
  });
});

describe("狂潮第9关：剧情和战局同步", () => {
  it("开局重炮只砸洞口的血蹄氏族；第2回合红雾只伤阿尔法；第3回合撤回两个中队；第5回合第二波", () => {
    const s0 = start();
    const barrage = new Set(BARRAGE.map(key));
    for (const u of s0.units) {
      const hit = u.hp < u.maxHp;
      expect(hit, u.uid).toBe(u.faction === "mutants" && barrage.has(key(st.units.find(v => v.uid === u.uid)!)));
    }
    // 把一个阿尔法挪进雾里
    const fog = FOG[0];
    const set = { ...s0, units: s0.units.map(u => u.uid === "a9-a-1" ? { ...u, q: fog.q, r: fog.r } : u) };
    const s2 = through(set, 2);
    expect(texts(s2)).toMatch(/暗红色的雾/);
    expect(unit(s2, "a9-a-1")?.hp ?? 0).toBeLessThan(unit(set, "a9-a-1")!.hp);
    const s3 = through(s2, 3);
    for (const id of NOON) expect(unit(s3, id), id).toBeUndefined();
    const s5 = through(s3, 5);
    for (const id of SECOND) expect(unit(s5, id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 5).units.filter(u => u.faction === "institute").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("守住祭坛撑满回合过关；索多阵亡判负", () => {
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= st.maxTurns) s = advanceTurnAndIncome({ ...s, units: s.units.filter(u => u.faction === "mutants") });
    expect(s.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), SUODUO)).outcome).toBe("defeat");
    expect(st.tiles.find(t => key(t) === key(ALTAR))?.isKeyObjective).toBe(true);
  });
});
