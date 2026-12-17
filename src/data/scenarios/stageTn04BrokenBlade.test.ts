import { describe, expect, it } from "vitest";
import { createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_TN04_BROKENBLADE_213 as st, TN04_COORDS, TN04_UIDS } from "./stageTn04BrokenBlade213";
import { capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit } from "./stageTestKit";

// 原著 735 章（云蜓空袭、佣兵攻到半山腰后撤退）到 737 章（两天一夜三轮攻势、佣兵伤亡三百多人）
const CHAPTER_END = 737;
const { MERCS, CLOUDWINGS, UNDEAD } = TN04_UIDS;
const { HALFWAY, START, SHELLED } = TN04_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);

describe("外传 断刃山之战 · 云蜓空袭：地图和原著约定", () => {
  it("企业视角：三个佣兵连和两支云蜓编队，没有能带兵的将领；不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.tech_navy, "tn-212-blackstone", st.id);
    expectOrder(STAGE_ORDER.tech_navy, st.id, "tn-05-shazhou-213");
    expect(st).toMatchObject({ campaignLine: "tech_navy", playerFaction: "enterprise", era: "213", hostileFactions: ["mutants"] });
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(start().units.filter(u => u.faction === "enterprise" && u.defId === "enterprise_mercenary")).toHaveLength(6);
    for (const id of CLOUDWINGS) expect(unit(start(), id)?.defId).toBe("cloudwing_gunship");
    const t = new Map(st.tiles.map(x => [key(x), x]));
    for (const c of [HALFWAY, START]) expect(t.get(key(c))?.isKeyObjective).toBe(true);
  });
});

describe("外传 断刃山：剧情和战局同步", () => {
  it("第1回合联盟炮火洗山腰；第4回合云蜓打光弹药返航、“丧变”冲上来；难度越高山上的变种人越多", () => {
    const s1 = through(start(), 1);
    const hit = s1.units.filter(u => u.faction === "mutants" && SHELLED.some(c => key(c) === key(u)) && st.units.some(v => v.uid === u.uid && v.hp > u.hp));
    expect(hit.length).toBeGreaterThan(0);
    const s4 = through(s1, 4);
    for (const id of CLOUDWINGS) expect(unit(s4, id), id).toBeUndefined();
    for (const id of UNDEAD) expect(unit(s4, id)?.defId, id).toBe("zombie_mutant");
    expect(texts(s4)).toMatch(/打光了弹药/);
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 4).units.filter(u => u.faction === "mutants").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("没攻上半山腰就不下撤退令；攻上去之后第5回合起下令，撤回四块佣兵牌就赢", () => {
    const noHalf = through(start(), 6);
    expect(noHalf.triggeredEvents).not.toContain("evt-tn4-retreat");
    const s0 = start();
    const half = capture(s0, ...colRow(HALFWAY), unit(s0, MERCS[2])!);
    expect(texts(half)).toMatch(/打到了半山腰/);
    // 撤退令之前回到出发阵地不算撤离
    expect(unit(capture(half, ...colRow(START), unit(half, MERCS[0])!), MERCS[0])).toBeDefined();
    let s = through(half, 5);
    expect(s.triggeredEvents).toContain("evt-tn4-retreat");
    expect(texts(s)).toMatch(/让前线的佣兵撤退/);
    for (const id of MERCS.slice(0, 4)) s = capture(s, ...colRow(START), unit(s, id)!);
    expect(s.outcome).toBe("victory");
  });
});
