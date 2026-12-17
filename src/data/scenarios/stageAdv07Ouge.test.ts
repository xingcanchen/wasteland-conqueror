import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV07_OUGE_213 as st, ADV07_COORDS, ADV07_UIDS } from "./stageAdv07Ouge213";
import { allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 565 章（伽恩派欧格北上）到 567 章（断后的 23 人全部战死）
const CHAPTER_END = 567;
const { OUGE, PIDUO, TECHS, STRAGGLERS, REARGUARD } = ADV07_UIDS;
const { EDGE_TILES } = ADV07_COORDS;
const start = () => createInitialGameState(st);

describe("狂潮第7关 奇部落欧格 · 林间血战：地图和原著约定", () => {
  it("奇部落视角的逆转推演：不征兵、不复活；镇上的人已经撤空，战场上没有平民", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["ouge"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-212-guixu", st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "mutants", era: "213", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "mutants")).toHaveLength(13);
    // 对面只有断后的玩家：丛林兵团、垃圾君、静静
    const enemyDefs = new Set(allUnits(st).filter(u => u.faction === "alliance").map(u => u.defId));
    expect([...enemyDefs].sort()).toEqual(["exo_infantry", "jungle_corps", "k10_heavy_infantry"]);
  });
});

describe("狂潮第7关：剧情和战局同步", () => {
  it("第1回合火箭伏击车队；第2回合掉队的追上来；第3回合林子边上的陷阱只炸变种人", () => {
    const s0 = start();
    // 第1回合的事件开局就触发
    expect(texts(s0)).toMatch(/火箭/);
    for (const id of TECHS) expect(unit(s0, id)!.hp, id).toBeLessThan(unit(s0, id)!.maxHp);
    const s1 = through(s0, 1);
    const s2 = through(s1, 2);
    for (const id of STRAGGLERS) expect(unit(s2, id)?.faction, id).toBe("mutants");
    // 把一个变种人挪到林子边上，一个断后的人也站在边上：只炸变种人
    const edge = EDGE_TILES[0], edge2 = EDGE_TILES[1];
    const set = { ...s2, units: s2.units.map(u => u.uid === "a7-m-1" ? { ...u, q: edge.q, r: edge.r } : u.uid === REARGUARD[2] ? { ...u, q: edge2.q, r: edge2.r } : u) };
    const s3 = through(set, 3);
    expect(texts(s3)).toMatch(/肥老鼠/);
    expect(unit(s3, "a7-m-1")!.hp).toBeLessThan(unit(set, "a7-m-1")!.hp);
    expect(unit(s3, REARGUARD[2])!.hp).toBe(unit(set, REARGUARD[2])!.hp);
    // 难度只加对面的人
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 2).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("断后的人全部倒下就过关；欧格阵亡判负，匹多阵亡不判负", () => {
    const cleared = advanceTurnAndIncome(without(start(), ...REARGUARD));
    expect(cleared.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), OUGE)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), PIDUO)).outcome).toBe("ongoing");
    expect(st.tiles.find(t => key(t) === key(ADV07_COORDS.TOWN))?.label).toMatch(/撤空/);
  });
});
