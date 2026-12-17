import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_TN07_YONGYE_214 as st, TN07_COORDS, TN07_UIDS } from "./stageTn07Yongye214";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit } from "./stageTestKit";

// 原著 932 章：永夜港的光荣街，企业第 100 山地师截住城防军残部，丛林兵团拿下史丹佛
const CHAPTER_END = 932;
const { BREAKOUT } = TN07_UIDS;
const { CUTS, STREET } = TN07_COORDS;
const start = () => createInitialGameState(st);

describe("外传 永夜港 · 光荣街：地图和原著约定", () => {
  it("企业视角：敌人是永夜港城防军；不征兵、不复活；唐风没有立绘、不当将领", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.tech_navy, "tn-214-serik", st.id);
    expect(st).toMatchObject({ campaignLine: "tech_navy", playerFaction: "enterprise", era: "214", hostileFactions: ["legion"] });
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(start().units.some(u => u.generalId)).toBe(false);
    // 平民不做成兵牌
    expect(start().units.every(u => u.faction === "enterprise" || u.faction === "legion")).toBe(true);
    const t = new Map(st.tiles.map(x => [key(x), x]));
    for (const c of CUTS) expect(t.get(key(c))).toMatchObject({ isKeyObjective: true, owner: "enterprise" });
  });
});

describe("外传 永夜港：剧情和战局同步", () => {
  it("第2回合残部往路口冲；第4回合平民走上光荣街、机枪扫到企业的掩体；难度越高城防军越多", () => {
    const s2 = through(start(), 2);
    for (const id of BREAKOUT) expect(unit(s2, id), id).toBeDefined();
    const s3 = through(s2, 3);
    const onStreet = s3.units.find(u => u.faction === "enterprise" && STREET.some(c => key(c) === key(u)))!;
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/光荣街/);
    expect(unit(s4, onStreet.uid)!.hp).toBeLessThan(onStreet.hp);
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 2).units.filter(u => u.faction === "legion").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("守住两个路口到第8回合，丛林兵团端掉指挥部、城防军投降就赢；丢了路口判负", () => {
    const s7 = through(start(), 7);
    const s8 = advanceTurnAndIncome({ ...s7, tiles: s7.tiles.map(t => CUTS.some(c => key(c) === key(t)) ? { ...t, owner: "enterprise" as const } : t) });
    expect(texts(s8)).toMatch(/指挥部/);
    expect(s8.units.some(u => u.faction === "legion")).toBe(false);
    expect(s8.outcome).toBe("victory");
    const s0 = start();
    const lost = { ...s0, tiles: s0.tiles.map(t => key(t) === key(CUTS[1]) ? { ...t, owner: "legion" as const } : t) };
    expect(advanceTurnAndIncome(lost).outcome).toBe("defeat");
  });
});
