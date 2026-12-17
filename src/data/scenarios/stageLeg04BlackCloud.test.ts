import { describe, expect, it } from "vitest";
import { createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_LEG04_BLACKCLOUD_213 as st, LEG04_COORDS, LEG04_UIDS } from "./stageLeg04BlackCloud213";
import { capture, expectDialogueRules, expectStageContracts, key, texts, through, unit } from "./stageTestKit";

// 原著 732 章（白天强攻失败）到 733 章（夜取黑云峰）
const CHAPTER_END = 733;
const { AMBUSH, BURROW, PURGE } = LEG04_UIDS;
const { PEAK, MIDSLOPE, TUNNEL } = LEG04_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);

describe("军团第4关 黑云峰 · 夜取：地图和原著约定", () => {
  it("军团视角：第31万人队和肃清小组上山，利乌姆不下山带兵；不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expect(STAGE_ORDER.legion[3]).toBe(st.id);
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "213", hostileFactions: ["mutants"] });
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(start().units.some(u => u.generalId === "liumu")).toBe(false);
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "legion")).toHaveLength(12);
    // 只有一条羊肠小道：山顶在最北，两侧都是绝壁
    const t = new Map(st.tiles.map(x => [key(x), x]));
    expect(t.get(key(PEAK))?.isKeyObjective).toBe(true);
    expect(t.get(key(MIDSLOPE))?.isKeyObjective).toBe(true);
    for (let row = 0; row < 11; row++) expect(st.tiles.filter(x => x.r === row && x.terrain === "mountain").length, `${row}`).toBeGreaterThanOrEqual(5);
  });
});

describe("军团第4关：剧情和战局同步", () => {
  it("第3回合哥布林从背后跳出来，第5回合坑道里又钻出大只佬；先封住坑道口就都不来", () => {
    const s5 = through(start(), 5);
    for (const id of [...AMBUSH, ...BURROW]) expect(unit(s5, id), id).toBeDefined();
    const s0 = start();
    const sealed = capture(s0, ...colRow(TUNNEL), s0.units.find(u => u.uid === PURGE[0])!);
    expect(texts(sealed)).toMatch(/坑道口封住了/);
    const later = through(sealed, 5);
    for (const id of [...AMBUSH, ...BURROW]) expect(unit(later, id), id).toBeUndefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 3).units.filter(u => u.faction === "mutants").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("拿下半山腰和山顶过关", () => {
    const s0 = start();
    const half = capture(s0, ...colRow(MIDSLOPE), s0.units.find(u => u.uid === "l4-first-1")!);
    expect(half.outcome).toBe("ongoing");
    const won = capture(half, ...colRow(PEAK), half.units.find(u => u.uid === PURGE[1])!);
    expect(won.outcome).toBe("victory");
  });
});
