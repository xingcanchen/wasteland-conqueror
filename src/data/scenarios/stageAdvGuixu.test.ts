import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { CAMPAIGN_SCENARIOS } from "./index";
import { STAGE_ADV_GUIXU_212 as st, GUIXU_COORDS, GUIXU_UIDS } from "./stageAdvGuixu212";
import { allLines, allUnits, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 508 章（“易海”自称归墟）到 513 章（顺着中继塔只找到一根信号线）
const CHAPTER_END = 513;
const { ZHUANGLAN, GUIDE, AIRSHIP, LVBEI, EMP_TEAM, CHUGUANG, DRONES, MORTARS, MUSTER, CHARGE, SCATTERED, BURNING, HUNTERS, X13 } = GUIXU_UIDS;
const { HQ, RELAY, VAULT, EXITS, EMP_ZONE } = GUIXU_COORDS;
const start = () => createInitialGameState(st);
const hostile = (s: GameState) => s.units.filter(u => st.hostileFactions.includes(u.faction));

/** 庄岚从撤离点旁边走出地图 */
const walkOut = (s: GameState): GameState => {
  const exit = EXITS[1];
  const beside = { q: exit.q + 1, r: exit.r };
  const cleared = { ...s, units: s.units.filter(u => u.uid === ZHUANGLAN || (key(u) !== key(beside) && key(u) !== key(exit)))
    .map(u => u.uid === ZHUANGLAN ? { ...u, ...beside, acted: false, hasMoved: false } : u) };
  return moveUnit(cleared, ZHUANGLAN, exit);
};
/** 把一支部队直接摆到某一格（测剧情打击用） */
const place = (s: GameState, uid: string, at: { q: number; r: number }): GameState =>
  ({ ...s, units: s.units.filter(u => u.uid === uid || key(u) !== key(at)).map(u => u.uid === uid ? { ...u, q: at.q, r: at.r } : u) });

describe("狂潮线 归墟 · X-13遗迹营地伏击：地图和原著约定", () => {
  it("启蒙会视角的逆转推演：不征兵、不复活；归墟是远程操控的身体，不上战场", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-06-westzhou-212", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-07-ouge-213");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "celestials", era: "212", theaterId: "luoxia_oasis",
      maxTurns: 8, hostileFactions: ["alliance", "enterprise", "legion"] });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.unlockedEliteIds).toEqual([]);
    expect(st.startingResources.respawnPoints).toBe(0);
    expect(st.enemyProduction ?? []).toEqual([]);
    expect(allUnits(st).some(u => u.generalId === "guixu")).toBe(false);
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    // 庄岚、引路人没有立绘：只在旁白里出现
    expect(allLines(st).some(l => /庄岚|引路人/.test(l.speaker))).toBe(false);
  });

  it("和外传黑石部落是同一片大荒漠，沿用那一关的地区画面", () => {
    const blackstone = CAMPAIGN_SCENARIOS.find(s => s.id === "tn-212-blackstone")!;
    expect(st.mapArtOrder).toBe(blackstone.mapArtOrder ?? blackstone.order);
  });

  it("地图：营地指挥所、集结点、东营房、工业大厦、中继信号塔和西南的撤离点", () => {
    const tiles = new Map(st.tiles.map(t => [key(t), t]));
    expect(tiles.get(key(HQ))).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "联军营地 · 指挥所" });
    expect(tiles.get(key(RELAY))).toMatchObject({ owner: "celestials", label: "中继信号塔" });
    expect(tiles.get(key(VAULT))?.label).toMatch(/0号避难所/);
    for (const exit of EXITS) expect(tiles.get(key(exit))).toMatchObject({ owner: "celestials", isKeyObjective: true });
    // EMP火箭筒打不到紧挨指挥所的格子
    expect(EMP_ZONE.map(key)).not.toContain(key(HQ));
  });
});

describe("狂潮线 归墟 · X-13遗迹营地伏击：按回合的剧情", () => {
  it("开局：相位炮打瘫两艘飞艇，钢铁之心号搁浅在营地旁，不归地面指挥；吕北守着指挥所", () => {
    const s = start();
    expect(texts(s)).toMatch(/称呼我为归墟/);
    expect(texts(s)).toMatch(/感到荣幸吧，这本来是为裁决者号准备的/);
    expect(texts(s)).toMatch(/相位炮/);
    expect(unit(s, AIRSHIP)?.dormant).toBe(true);
    expect(unit(s, LVBEI)).toMatchObject({ q: HQ.q, r: HQ.r, generalId: "lvbei" });
    expect(s.units.filter(u => u.faction === "celestials")).toHaveLength(18);
    // 庄岚还在避难所里
    expect(unit(s, ZHUANGLAN)).toBeUndefined();
  });

  it("第2回合：营地完成集结", () => {
    const s1 = start();
    for (const uid of MUSTER) expect(unit(s1, uid)).toBeUndefined();
    const s2 = through(start(), 2);
    for (const uid of MUSTER) expect(unit(s2, uid)).toBeDefined();
    expect(texts(s2)).toMatch(/这群家伙疯了吗/);
  });

  it("第3回合：楚光骑上死亡之爪，狼骑兵整队冲锋；庄岚带着X-13区的同胞从货梯口出来", () => {
    const s3 = through(start(), 3);
    expect(unit(s3, CHUGUANG)?.generalId).toBe("chuguang");
    for (const uid of CHARGE) expect(unit(s3, uid)).toBeDefined();
    for (const uid of SCATTERED) expect(unit(s3, uid)).toBeUndefined();
    expect(texts(s3)).toMatch(/碾碎他们/);
    for (const uid of X13) expect(unit(s3, uid)).toBeDefined();
    expect(unit(s3, GUIDE)).toBeDefined();
    expect(texts(s3)).toMatch(/引路人/);
  });

  it("做对了①：冲锋前打掉集结点，楚光身后只跟上来一骑", () => {
    const taken = capture(through(start(), 2), 12, 2);
    expect(taken.triggeredEvents).toContain("evt-gx-rally");
    const s3 = through(taken, 3);
    expect(unit(s3, CHUGUANG)).toBeDefined();
    for (const uid of CHARGE) expect(unit(s3, uid)).toBeUndefined();
    for (const uid of SCATTERED) expect(unit(s3, uid)).toBeDefined();
    expect(s3.triggeredEvents).not.toContain("evt-gx-charge");
    // 冲锋已经发生，再打掉集结点就没有用了
    const late = capture(through(start(), 3), 12, 2);
    expect(late.triggeredEvents).not.toContain("evt-gx-rally");
  });

  it("第3、5回合：东营房的EMP火箭筒轰一轮，飞进那一片的无人机挨打", () => {
    const zone = EMP_ZONE[EMP_ZONE.length - 1];
    const s3 = advanceTurnAndIncome(place(through(start(), 2), DRONES[0], zone));
    expect(unit(s3, DRONES[0])?.hp).toBe(175 - 90);
    const outside = unit(s3, DRONES[1])!;
    expect(outside.hp).toBe(outside.maxHp);
    // 敌军自己的人不挨打
    expect(unit(s3, EMP_TEAM)?.hp).toBe(unit(start(), EMP_TEAM)?.hp);
    const s5 = advanceTurnAndIncome(place(through(start(), 4), DRONES[1], zone));
    expect(unit(s5, DRONES[1])?.hp).toBe(175 - 90);
    expect(texts(s5)).toMatch(/又打了一轮/);
  });

  it("做对了②：先拿下东营房，EMP火箭筒就哑了", () => {
    const taken = capture(through(start(), 2), 10, 6);
    expect(taken.triggeredEvents).toContain("evt-gx-emp-site");
    const s5 = through(place(taken, DRONES[0], EMP_ZONE[EMP_ZONE.length - 1]), 5);
    expect(s5.triggeredEvents).not.toContain("evt-gx-emp-1");
    expect(s5.triggeredEvents).not.toContain("evt-gx-emp-2");
    expect(unit(s5, DRONES[0])?.hp).toBe(175);
  });

  it("第4回合：钢铁之心号的400mm主炮掀翻后排的迫击炮阵地；燃烧兵团的精锐压上来", () => {
    const s3 = through(start(), 3);
    for (const uid of BURNING) expect(unit(s3, uid)).toBeUndefined();
    const s4 = through(start(), 4);
    for (const uid of MORTARS) expect(unit(s4, uid)?.hp).toBe(120 - 70);
    for (const uid of BURNING) expect(unit(s4, uid)).toBeDefined();
    expect(texts(s4)).toMatch(/400mm/);
  });

  it("第5回合：狼骑兵散开搜索；第7回合雷云往南移", () => {
    const s5 = through(start(), 5);
    for (const uid of HUNTERS) expect(unit(s5, uid)).toBeDefined();
    expect(texts(s5)).toMatch(/中继信号塔/);
    expect(texts(through(start(), 7))).toMatch(/向着南方的天空缓缓移动/);
  });
});

describe("狂潮线 归墟 · X-13遗迹营地伏击：胜负", () => {
  it("攻下营地指挥所、庄岚撤出地图才算赢", () => {
    const s3 = through(start(), 3);
    // 只拿下指挥所、或只把庄岚送出去，都不算赢
    const taken = capture(s3, 8, 5);
    expect(taken.outcome).toBe("ongoing");
    const only = walkOut(s3);
    expect(only.outcome).toBe("ongoing");
    const out = walkOut(taken);
    expect(unit(out, ZHUANGLAN)).toBeUndefined();
    expect(out.outcome).toBe("victory");
    expect(texts(out)).toMatch(/速战速决/);
  });

  it("庄岚阵亡判负；八个回合打不下指挥所判负；次要目标丢了不判负", () => {
    const s3 = through(start(), 3);
    expect(advanceTurnAndIncome(without(s3, ZHUANGLAN)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(s3, ...DRONES)).outcome).toBe("ongoing");
    expect(through(start(), 9).outcome).toBe("defeat");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-gx-rally", "obj-gx-drones", "obj-gx-relay"]);
  });

  it("难度越高，营地里的人越多", () => {
    const count = (d: "rookie" | "veteran" | "hardcore") => hostile(through(createInitialGameState(applyDifficulty(st, d)), 5)).length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });
});
