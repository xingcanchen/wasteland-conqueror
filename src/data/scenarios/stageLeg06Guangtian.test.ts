import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_LEG06_GUANGTIAN_213 as st, LEG06_COORDS, LEG06_UIDS } from "./stageLeg06Guangtian213";
import { capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 796 章（广田攻坚、体育馆里的俘虏、火炬指挥官拒绝投降）到 797 章
const CHAPTER_END = 797;
const { KEWEI, AMBUSH, GLORY } = LEG06_UIDS;
const { STORE, LINE, STADIUM, BARRAGE } = LEG06_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);

describe("军团第6关 广田 · 三天的攻坚：地图和原著约定", () => {
  it("军团视角：科尔威带第37万人队和光荣军攻城；不征兵、不复活；守方是火炬和瘸腿氏族", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["kewei"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.legion, "leg-213-heaven", st.id);
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "213", hostileFactions: ["torch", "mutants"] });
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(unit(start(), KEWEI)?.generalId).toBe("kewei");
    for (const id of GLORY) expect(unit(start(), id)?.defId, id).toBe("legion_clone");
    expect(start().units.filter(u => u.defId === "conqueror_5")).toHaveLength(3);
    const t = new Map(st.tiles.map(x => [key(x), x]));
    for (const c of [STORE, LINE]) expect(t.get(key(c))?.isKeyObjective).toBe(true);
    expect(t.get(key(STADIUM))?.label).toMatch(/体育馆/);
  });
});

describe("军团第6关：剧情和战局同步", () => {
  it("第1回合炮火先压环城路以南；第2回合瘸腿氏族的猎手摸到身后；难度越高守军越多", () => {
    const s1 = through(start(), 1);
    const hit = s1.units.filter(u => u.faction !== "legion" && BARRAGE.some(c => key(c) === key(u)) && st.units.some(v => v.uid === u.uid && v.hp > u.hp));
    expect(hit.length).toBeGreaterThan(0);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/瘸腿氏族的猎手/);
    for (const id of AMBUSH) expect(unit(s2, id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 2).units.filter(u => u.faction !== "legion").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("拿下体育馆放出俘虏；突破最后一道防线后火炬指挥官拒绝投降，拿下百货大楼过关；科尔威倒下判负", () => {
    const s0 = start();
    const stadium = capture(s0, ...colRow(STADIUM), unit(s0, "l6-inf-1")!);
    expect(texts(stadium)).toMatch(/黏共体的救助机构/);
    const line = capture(s0, ...colRow(LINE), unit(s0, "l6-inf-1")!);
    expect(texts(line)).toMatch(/拒绝投降/);
    expect(line.outcome).toBe("ongoing");
    const won = capture(line, ...colRow(STORE), unit(line, "l6-inf-2")!);
    expect(won.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), KEWEI)).outcome).toBe("defeat");
  });
});
