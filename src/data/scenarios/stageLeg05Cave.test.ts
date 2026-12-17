import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_LEG05_CAVE_213 as st, LEG05_UIDS } from "./stageLeg05Cave213";
import { expectDialogueRules, expectStageContracts, texts, through, unit, without } from "./stageTestKit";

// 原著 737 章（军团夜半抢攻）到 738 章（撤退、云蜓救场、风暴兵团出发）
const CHAPTER_END = 738;
const { MODELIN, CHILIARCH, SECOND, CHASE, STORM } = LEG05_UIDS;
const start = () => createInitialGameState(st);

describe("军团第5关 断刃山洞 · 等待救援：地图和原著约定", () => {
  it("军团视角：莫德林在黑云山上指挥，第二千人队带着伤；不征兵、不复活；风暴兵团是友军", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["modelin"] } });
    expectDialogueRules(st, CHAPTER_END);
    expect(STAGE_ORDER.legion[4]).toBe(st.id);
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "213", hostileFactions: ["mutants"] });
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const id of [CHILIARCH, ...SECOND]) expect(unit(start(), id)!.hp, id).toBeLessThan(unit(start(), id)!.maxHp);
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "legion")).toHaveLength(13);
  });
});

describe("军团第5关：剧情和战局同步", () => {
  it("第2回合下令撤退、变种人追出来；第3回合哥布林的机枪往山下打；第5回合云蜓扫追兵；第7回合风暴兵团到", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/全部撤回黑云山/);
    for (const id of CHASE) expect(unit(s2, id), id).toBeDefined();
    const s3 = through(s2, 3);
    expect(unit(s3, "l5-first-3")!.hp).toBeLessThan(unit(s2, "l5-first-3")!.hp);
    const s4 = through(s3, 4);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/云蜓/);
    const hurt = s5.units.filter(u => u.faction === "mutants" && s4.units.some(v => v.uid === u.uid && v.hp > u.hp));
    expect(hurt.length).toBeGreaterThan(0);
    const s7 = through(s5, 7);
    for (const id of STORM) expect(unit(s7, id)?.faction, id).toBe("allies");
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 2).units.filter(u => u.faction === "mutants").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("撤退令之前走到黑云山也不离场；莫德林阵亡、千夫长阵亡都判负", () => {
    const s0 = start();
    const early = { ...s0, units: s0.units.map(u => u.uid === CHILIARCH ? { ...u, q: st.tiles.find(t => t.label === "府山前进营地")!.q, r: st.tiles.find(t => t.label === "府山前进营地")!.r } : u) };
    expect(unit(advanceTurnAndIncome(early), CHILIARCH)).toBeDefined();
    expect(advanceTurnAndIncome(without(start(), MODELIN)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(through(start(), 2), CHILIARCH)).outcome).toBe("defeat");
  });
});
