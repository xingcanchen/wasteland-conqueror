import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV08_DELU_213 as st, ADV08_COORDS, ADV08_UIDS } from "./stageAdv08Delu213";
import { capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 597 章（锦河天国展开）到 599 章（德禄的反扑）
const CHAPTER_END = 599;
const { DELU, BAIYIN, BAIYIN_DIE, SECOND, RALLY, NORTH, FANGCHANG } = ADV08_UIDS;
const { STORE, OVERPASS } = ADV08_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);

describe("狂潮第8关 奇部落德禄 · 锦河反扑：地图和原著约定", () => {
  it("奇部落视角的逆转推演：德禄必须上阵，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["delu"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-07-ouge-213", st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "mutants", era: "213", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "mutants")).toHaveLength(15);
    // 伽恩在后方，不上这张图
    expect(start().units.some(u => u.generalId === "jiaen")).toBe(false);
  });
});

describe("狂潮第8关：剧情和战局同步", () => {
  it("开局越野车扫白银兵团；第2回合白银之爹挨了一梭子；第3回合联盟收缩到百货大楼，喽啰压上来；第6回合别的入口来人", () => {
    const s0 = start();
    for (const id of BAIYIN) expect(unit(s0, id)!.hp, id).toBeLessThan(unit(s0, id)!.maxHp);
    const s2 = through(s0, 2);
    expect(texts(s2)).toMatch(/白银之爹/);
    expect(unit(s2, BAIYIN_DIE)?.hp ?? 0).toBeLessThan(unit(s0, BAIYIN_DIE)!.hp);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/百货大楼/);
    for (const id of [...RALLY, ...SECOND]) expect(unit(s3, id), id).toBeDefined();
    // 来犯的人每回合清掉，单看剧情时间点
    let s = start();
    while (s.turn < 6 && s.outcome === "ongoing") s = advanceTurnAndIncome({ ...s, units: s.units.filter(u => u.faction === "mutants") });
    for (const id of NORTH) expect(unit(s, id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 3).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("拿下高架桥阵地和百货大楼过关；德禄阵亡判负；方长是可选目标", () => {
    const s = start();
    const mover = s.units.find(u => u.uid === "a8-m-1")!;
    const half = capture(s, ...colRow(OVERPASS), mover);
    expect(half.outcome).toBe("ongoing");
    const won = capture(half, ...colRow(STORE), half.units.find(u => u.uid === "a8-m-2")!);
    expect(won.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), DELU)).outcome).toBe("defeat");
    expect(st.objectives.find(o => o.targetUnitUids?.includes(FANGCHANG))?.optional).toBe(true);
    expect(st.tiles.find(t => key(t) === key(STORE))?.isKeyObjective).toBe(true);
  });
});
