import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_TN08_SIEGE177TH_215 as st, TN08_COORDS, TN08_UIDS } from "./stageTn08Siege177th215";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit } from "./stageTestKit";

// 原著 949 章：企业第 100、101 师重挫南方军团的援兵，围困三天后第 177 万人队投降
const CHAPTER_END = 949;
const { RELIEF } = TN08_UIDS;
const { RING, TOWN_TILES } = TN08_COORDS;
const start = () => createInitialGameState(st);
const holdRing = (s: ReturnType<typeof start>) => ({ ...s, tiles: s.tiles.map(t => RING.some(c => key(c) === key(t)) ? { ...t, owner: "enterprise" as const } : t) });

describe("外传 围歼第177万人队：地图和原著约定", () => {
  it("企业视角：敌人是第177万人队；不征兵、不复活；没有“全部消灭”的目标", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.tech_navy, "tn-07-yongye-214", st.id);
    expect(st).toMatchObject({ campaignLine: "tech_navy", playerFaction: "enterprise", era: "215", hostileFactions: ["legion"] });
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(start().units.some(u => u.generalId)).toBe(false);
    // 原著只写了围困和投降：唯一的消灭目标是可选的打退援兵
    expect(st.objectives.filter(o => o.type === "eliminate").every(o => o.optional)).toBe(true);
    const t = new Map(st.tiles.map(x => [key(x), x]));
    for (const c of RING) expect(t.get(key(c))).toMatchObject({ isKeyObjective: true, owner: "enterprise" });
  });
});

describe("外传 围歼第177万人队：剧情和战局同步", () => {
  it("第2回合南海联盟的舰炮落在镇子里；第4回合援兵从北面压上来；难度越高敌人越多", () => {
    const s1 = through(start(), 1);
    const inTown = s1.units.find(u => u.faction === "legion" && TOWN_TILES.some(c => key(c) === key(u)))!;
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/舰炮/);
    expect(unit(s2, inTown.uid)!.hp).toBeLessThan(inTown.hp);
    const s4 = through(s2, 4);
    for (const id of RELIEF) expect(unit(s4, id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "legion").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("三处阵地守到第7回合，第177万人队和援兵放下武器就赢；丢了一处阵地判负", () => {
    const s6 = through(start(), 6);
    const s7 = advanceTurnAndIncome(holdRing(s6));
    expect(texts(s7)).toMatch(/枪声停了/);
    expect(s7.units.some(u => u.faction === "legion")).toBe(false);
    expect(s7.outcome).toBe("victory");
    const s0 = start();
    const lost = { ...s0, tiles: s0.tiles.map(t => key(t) === key(RING[1]) ? { ...t, owner: "legion" as const } : t) };
    expect(advanceTurnAndIncome(lost).outcome).toBe("defeat");
  });
});
