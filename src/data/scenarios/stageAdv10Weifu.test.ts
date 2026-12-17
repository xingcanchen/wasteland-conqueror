import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV10_WEIFU_213 as st, ADV10_COORDS, ADV10_UIDS } from "./stageAdv10Weifu213";
import { capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 749 章（蝠翼人围攻卫府基地）到 751 章（基地解围）
const CHAPTER_END = 751;
const { SHOUWANG, SECOND_SWARM, SKULL, AA } = ADV10_UIDS;
const { LAB } = ADV10_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);

describe("狂潮第10关 兽王 · 夜袭卫府：地图和原著约定", () => {
  it("兽王视角的逆转推演：兽王必须上阵，不征兵、不复活；只用蝠翼人和使徒", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["shouwang"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-09-bloodpeak-213", st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "torch", era: "213", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "torch")).toHaveLength(10);
    // 不写被菌丝操纵的傀儡
    expect(new Set(start().units.filter(u => u.faction === "torch").map(u => u.defId))).toEqual(new Set(["plague_champion", "batwing", "torch_exo_raider"]));
  });
});

describe("狂潮第10关：剧情和战局同步", () => {
  it("开局防空和机枪阵地先挨打；第3回合又一拨蝠翼人；第6回合骷髅兵团的装甲到", () => {
    const s0 = start();
    for (const id of ["a10-aa-field", "a10-mg-1", "a10-mg-2"]) expect(unit(s0, id)!.hp, id).toBeLessThan(unit(s0, id)!.maxHp);
    expect(unit(s0, AA)!.hp).toBe(unit(s0, AA)!.maxHp);
    const s3 = through(s0, 3);
    for (const id of SECOND_SWARM) expect(unit(s3, id)?.faction, id).toBe("torch");
    let s = start();
    while (s.turn < 6 && s.outcome === "ongoing") s = advanceTurnAndIncome({ ...s, units: s.units.filter(u => u.faction === "torch" || !u.anchor || key(u.anchor) !== key(LAB)) });
    expect(texts(s)).toMatch(/骷髅兵团/);
    for (const id of SKULL) expect(unit(s, id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 3).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("撞进临时研究所过关；兽王倒下判负", () => {
    const s = start();
    const won = capture(s, ...colRow(LAB), s.units.find(u => u.uid === "a10-apo-2")!);
    expect(won.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), SHOUWANG)).outcome).toBe("defeat");
  });
});
