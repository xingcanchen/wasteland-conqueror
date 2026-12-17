import { describe, expect, it } from "vitest";
import { effectiveUnlockedOrder } from "../../engine/progression";
import { advanceCleared, LEGACY_ALLIANCE_STAGE_IDS, migrateUnlockV1, unlockedOrderOnLine, type ClearedByLine } from "../../engine/campaignProgress";
import { CAMPAIGN_FACTION_LINES, THEATER_META } from "../campaignCatalog";
import { STAGE_DEPLOYMENT } from "./deployment";
import { CAMPAIGN_SCENARIOS } from "./index";

describe("stage unlocks skip numbers that are not built yet", () => {
  it("moves past a missing stage to the next built one, and stops at the end", () => {
    expect(effectiveUnlockedOrder(17, [15, 16, 18, 19])).toBe(18);
    expect(effectiveUnlockedOrder(16, [15, 16, 18, 19])).toBe(16);
    expect(effectiveUnlockedOrder(20, [15, 16, 18, 19])).toBe(20);
    // 以后补上第 17 关，它重新排在前面
    expect(effectiveUnlockedOrder(17, [15, 16, 17, 18, 19])).toBe(17);
  });

  it("every built stage of every campaign line can be reached by clearing stages in order", () => {
    const lines = new Set(CAMPAIGN_SCENARIOS.map(s => s.campaignLine ?? "alliance"));
    for (const line of lines) {
      const orders = CAMPAIGN_SCENARIOS.filter(s => (s.campaignLine ?? "alliance") === line).map(s => s.order);
      const reached = new Set<number>();
      let unlocked = 1;
      let cleared: ClearedByLine = {};
      for (let guard = 0; guard < 300; guard++) {
        const current = effectiveUnlockedOrder(unlocked, orders);
        if (!orders.includes(current) || reached.has(current)) break;
        reached.add(current);
        // 与 App 通关时的写法一致：记下最远通关的关卡 id，解锁到它的下一关
        cleared = advanceCleared(cleared, CAMPAIGN_SCENARIOS.find(s => (s.campaignLine ?? "alliance") === line && s.order === current)!, CAMPAIGN_SCENARIOS);
        unlocked = unlockedOrderOnLine(line, cleared, CAMPAIGN_SCENARIOS);
      }
      expect([...reached].sort((a, b) => a - b), line).toEqual([...orders].sort((a, b) => a - b));
    }
  });
});

describe("campaign progress is kept by stage id, so inserted stages do not shift it", () => {
  it("the legacy table lists the 27 mainline stages that existed before stages were inserted", () => {
    expect(LEGACY_ALLIANCE_STAGE_IDS).toHaveLength(27);
    for (const id of LEGACY_ALLIANCE_STAGE_IDS) {
      expect(CAMPAIGN_SCENARIOS.find(s => s.id === id && (s.campaignLine ?? "alliance") === "alliance"), id).toBeDefined();
    }
  });

  it("migrates the old 'unlocked up to stage N' to 'cleared stage N-1' by id", () => {
    expect(migrateUnlockV1({ alliance: 7 }, CAMPAIGN_SCENARIOS)).toEqual({ alliance: "all-06-65street-212" });
    expect(migrateUnlockV1({ alliance: 1, legion: 1 }, CAMPAIGN_SCENARIOS)).toEqual({ alliance: null, legion: null });
    // 调试时写过超大的序号：按已通关全部 27 关算
    expect(migrateUnlockV1({ alliance: 99 }, CAMPAIGN_SCENARIOS)).toEqual({ alliance: "all-27-paradise-215" });
    expect(migrateUnlockV1({ alliance: "x" }, CAMPAIGN_SCENARIOS)).toEqual({ alliance: null });
    // 支线还没有关：迁成没通关
    expect(migrateUnlockV1({ legion: 3 }, [])).toEqual({ legion: null });
    expect(migrateUnlockV1({ legion: 3 }, [{ id: "l1", order: 1, campaignLine: "legion" }, { id: "l2", order: 2, campaignLine: "legion" }, { id: "l3", order: 3, campaignLine: "legion" }])).toEqual({ legion: "l2" });
  });

  it("after a stage is inserted earlier, the same cleared stage still unlocks the stage right after it", () => {
    const before = [{ id: "a", order: 1 }, { id: "b", order: 2 }, { id: "c", order: 3 }];
    const after = [{ id: "a", order: 1 }, { id: "new", order: 2 }, { id: "b", order: 3 }, { id: "c", order: 4 }];
    const cleared: ClearedByLine = { alliance: "b" };
    expect(unlockedOrderOnLine("alliance", cleared, before)).toBe(3);
    // 插进来的新关在已通关范围里，直接可玩；下一关仍是 c
    expect(unlockedOrderOnLine("alliance", cleared, after)).toBe(4);
    expect(unlockedOrderOnLine("alliance", {}, after)).toBe(1);
    expect(unlockedOrderOnLine("legion", cleared, after)).toBe(1);
  });

  it("clearing an earlier stage again never moves progress back", () => {
    const stages = [{ id: "a", order: 1 }, { id: "b", order: 2 }, { id: "c", order: 3 }];
    const prev: ClearedByLine = { alliance: "b" };
    expect(advanceCleared(prev, stages[0], stages)).toBe(prev);
    expect(advanceCleared(prev, stages[1], stages)).toBe(prev);
    expect(advanceCleared(prev, stages[2], stages)).toEqual({ alliance: "c" });
    expect(advanceCleared({}, { id: "x", order: 1, campaignLine: "legion" }, [{ id: "x", order: 1, campaignLine: "legion" }])).toEqual({ legion: "x" });
  });

  it("every stage has its own map art order and deployment entry by id", () => {
    LEGACY_ALLIANCE_STAGE_IDS.forEach((id, i) => expect(CAMPAIGN_SCENARIOS.find(s => s.id === id)!.mapArtOrder, id).toBe(i + 1));
    // 插进来的新关、支线关都要自己写 mapArtOrder（地区画面），不能借用会变的序号
    for (const s of CAMPAIGN_SCENARIOS) expect(s.mapArtOrder, s.id).toBeDefined();
    for (const s of CAMPAIGN_SCENARIOS) expect(STAGE_DEPLOYMENT[s.id], s.id).toBeDefined();
    for (const id of Object.keys(STAGE_DEPLOYMENT)) expect(CAMPAIGN_SCENARIOS.some(s => s.id === id), id).toBe(true);
  });
});

describe("campaign line and theater blurbs do not hard-code stage counts", () => {
  it("names, comparisons and summaries never say how many stages there are (the hall shows the live count; stages keep being inserted)", () => {
    const count = /\d+\s*[关场]|[一二三四五六七八九十两]+场/;
    for (const l of CAMPAIGN_FACTION_LINES) for (const t of [l.name, l.wc4Analog, l.summary]) expect(t, l.id).not.toMatch(count);
    for (const [id, m] of Object.entries(THEATER_META)) expect(m.summary, id).not.toMatch(count);
  });
});
