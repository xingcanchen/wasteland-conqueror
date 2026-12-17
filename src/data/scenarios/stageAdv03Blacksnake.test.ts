import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV03_BLACKSNAKE_212 as st, ADV03_COORDS, ADV03_UIDS } from "./stageAdv03Blacksnake212";
import { capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 229 章（车队出发）到 233 章（黑蛇千人队覆灭）
const CHAPTER_END = 233;
const { HEISHE, WEDES, HOWITZER, RETURNING, TRACKS, QUANSHUI } = ADV03_UIDS;
const { ROAD_CROSSING, PARKED } = ADV03_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);

describe("狂潮第3关 黑蛇千人队 · 突破雪原防线：地图和原著约定", () => {
  it("蛇氏族视角的逆转推演：黑蛇和维德斯必须上阵，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["heishe", "wedes"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-02-wetland-211", st.id);
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "raiders", era: "212", hostileFactions: ["alliance"] });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    // 两门炮在原著里一炮没开；推演里能开炮
    expect(unit(start(), HOWITZER)?.faction).toBe("raiders");
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "raiders")).toHaveLength(11);
    // 长久农庄不是目标
    expect(st.objectives.flatMap(o => o.targetCoords ?? []).map(key)).not.toContain(key(ADV03_COORDS.FARM));
  });
});

describe("狂潮第3关：剧情和战局同步", () => {
  it("第2回合火箭雨砸进车队原先停着的地方，调回来的百人队赶到；第3回合履带轻卡冲出来", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/别挤在车队中间/);
    // 不挪窝的部队挨炸，散开的不挨
    const parked = new Set(PARKED.map(key));
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/火箭/);
    for (const id of RETURNING) expect(unit(s2, id)?.faction, id).toBe("raiders");
    const hurt = s2.units.filter(u => u.faction === "raiders" && !RETURNING.includes(u.uid) && u.hp < u.maxHp);
    for (const u of hurt) expect(parked.has(key(st.units.find(v => v.uid === u.uid)!))).toBe(true);
    const s3 = through(s2, 3);
    for (const id of TRACKS) expect(unit(s3, id), id).toBeDefined();
    expect(unit(s3, QUANSHUI)!.generalId).toBe("quanshui");
    // 难度只加对面的人
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 3).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("冲上省际公路口过关；黑蛇阵亡判负，维德斯阵亡不判负", () => {
    const s = start();
    const won = capture(s, ...colRow(ROAD_CROSSING), s.units.find(u => u.uid === "a3-mob-1")!);
    expect(won.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), HEISHE)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), WEDES)).outcome).toBe("ongoing");
  });
});
