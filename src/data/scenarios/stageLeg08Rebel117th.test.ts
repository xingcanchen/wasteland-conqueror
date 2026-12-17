import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_LEG08_117TH_214 as st, LEG08_COORDS, LEG08_UIDS } from "./stageLeg08Rebel117th214";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 940 章（奥弗莱烧木筏、被斩首）到 941 章（柏菲卡守到天亮，联合邦的舰队来接人）
const CHAPTER_END = 941;
const { BAFFICA, CHARGE_2, CHARGE_3 } = LEG08_UIDS;
const { DOCK, CAMPS } = LEG08_COORDS;
const start = () => createInitialGameState(st);

describe("军团第8关 第117万人队 · 不向同胞开枪：地图和原著约定", () => {
  it("军团视角：背靠大海，敌人是仆从军第10万人队和“铁弩”；不征兵、不复活；没有能带兵的将领", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.legion, "leg-07-ravinka-214", st.id);
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "214", hostileFactions: ["townguard"] });
    expect(st.factionLabels?.townguard).toMatch(/仆从军第10万人队/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(start().units.some(u => u.generalId)).toBe(false);
    // 北面整排是海
    expect(st.tiles.filter(t => t.r === 0).every(t => t.terrain === "river")).toBe(true);
    const t = new Map(st.tiles.map(x => [key(x), x]));
    for (const c of [DOCK, ...CAMPS]) expect(t.get(key(c))?.isKeyObjective).toBe(true);
  });
});

describe("军团第8关：剧情和战局同步", () => {
  it("第3、5回合仆从军一轮一轮往上冲；难度越高冲上来的人越多", () => {
    const s3 = through(start(), 3);
    for (const id of CHARGE_2) expect(unit(s3, id), id).toBeDefined();
    const s5 = through(s3, 5);
    for (const id of CHARGE_3) expect(unit(s5, id), id).toBeDefined();
    expect(texts(s5)).toMatch(/火炮支援/);
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 3).units.filter(u => u.faction === "townguard").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("守住营地和码头撑到第7回合天亮就赢；柏菲卡倒下、丢了营地都判负", () => {
    let s = start();
    for (let i = 0; i < 7 && s.outcome === "ongoing"; i++) s = advanceTurnAndIncome(s);
    expect(texts(s)).toMatch(/巍峨的影子/);
    expect(s.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), BAFFICA)).outcome).toBe("defeat");
    const s0 = start();
    const lost = { ...s0, tiles: s0.tiles.map(t => key(t) === key(CAMPS[0]) ? { ...t, owner: "townguard" as const } : t) };
    expect(advanceTurnAndIncome(lost).outcome).toBe("defeat");
  });
});
