import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, battleStars, createInitialGameState, objectiveProgress, recruitUnit, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName } from "../../engine/sides";
import { STAGE_ORDER } from "../campaignCatalog";
import { UNIQUE_UNIT_IDS, UNIT_DEFS } from "../roster";
import { ax } from "./mapBuilder";
import { HIVE_UIDS, STAGE_HIVE_212 as hive } from "./stageHive212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 276~279 章决战夜（276、277 的战前准备写进开场，279 的善后写进胜利对白）
const CHAPTER_END = 279;
const { LAOBAI, SLIME, QUEEN, TRUCKS, AA, ACOMPANY } = HIVE_UIDS;
const LINE = ax(8, 3), OVERPASS = ax(2, 7), STREET65 = ax(8, 7), HIVE = ax(8, 9);
const tile = (c: { q: number; r: number }) => hive.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "mutants"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
/** 让牛马小队端掉天桥：先清掉卡车，再由老白占下天桥 */
const takeOverpass = (s: GameState) => capture(without(s, ...TRUCKS), 2, 7, unit(s, LAOBAI)!);
/** 推进到反攻：第 6 回合蚊子炸掉坦克，再端掉天桥 */
const toCounterattack = () => takeOverpass(through(createInitialGameState(hive), 6));

describe("母巢陷落：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits right after the 65th Street stand", () => {
    expectStageContracts(hive, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["laobai"] } });
    expect(hive.era).toBe("212");
    expect(hive.chapterRef).toMatch(/276~279/);
    expect(hive.mapArtOrder).toBe(6);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-06-65street-212", "all-212-hive");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(hive, CHAPTER_END);
  });

  it("68th Street line, the AA towers and the command post are ours; 67th Street southwards, the overpass and the clock tower belong to the tide", () => {
    expect(tile(LINE)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "68号街防线" });
    expect(tile(OVERPASS)).toMatchObject({ terrain: "city", owner: "mutants", isKeyObjective: true, label: "坍塌天桥 · 菌毯卡车" });
    expect(tile(HIVE)).toMatchObject({ terrain: "city", owner: "mutants", isKeyObjective: true, label: "65号街钟楼 · 母巢", cityLevel: 3 });
    expect(tile(STREET65)).toMatchObject({ terrain: "city", owner: "mutants", isKeyObjective: true, label: "65号街主干道" });
    for (const t of hive.tiles) expect(t.owner, key(t)).toBe(t.r <= 3 ? "alliance" : "mutants");
    // 西边那条小路一路通到天桥，东边隔着堵死的楼缝
    for (let row = 3; row <= 7; row++) expect(hive.tiles.find(t => key(t) === key(ax(1, row)))!.terrain, `1,${row}`).not.toBe("mountain");
    for (let row = 4; row <= 6; row++) expect(hive.tiles.find(t => key(t) === key(ax(3, row)))!.terrain, `3,${row}`).toBe("mountain");
    expect(factionDisplayName(hive, "mutants")).toBe("清泉母巢变异体浪潮");
  });

  it("the Death Corps, Quanshui and Zhandilao hold the line; the Niuma squad waits at its west end; Laobai leads them", () => {
    const ours = hive.units.filter(u => u.faction === "alliance");
    expect(ours.filter(u => u.generalId).map(u => u.generalId)).toEqual(
      ["laobai", "yeshi", "lajijun", "fangchang", "kuangfeng", "quanshui", "bianyuan", "moles", "zhandilao", "irena"]);
    for (const u of ours) expect(u.r, u.uid).toBeLessThanOrEqual(3);
    for (const id of ["laobai", "yeshi", "lajijun", "fangchang", "kuangfeng"]) expect(ours.find(u => u.generalId === id)!.q + 0, id).toBeLessThanOrEqual(4);
    expect(ours.filter(u => u.defId === "aa_quad_truck").map(u => u.uid)).toEqual(AA);
    // 蚊子开着滑翔机单干，只在剧情里出手；楚光在指挥所里看无人机画面
    expect(allUnits(hive).some(u => u.generalId === "wenzi" || u.generalId === "chuguang")).toBe(false);
  });

  it("the story units (slime tank, the four spore trucks, the queen) only arrive through the script and nobody can recruit them", () => {
    expect(UNIQUE_UNIT_IDS.has("slime_tank") && UNIQUE_UNIT_IDS.has("hive_queen")).toBe(true);
    for (const id of ["slime_tank", "spore_launcher_truck", "hive_queen"]) {
      expect(UNIT_DEFS[id].minEra, id).toBe("212");
      expect(hive.unlockedUnitIds).not.toContain(id);
      expect(hive.enemyProduction!.flatMap(p => p.unitIds)).not.toContain(id);
    }
    const s = { ...createInitialGameState(hive), resources: { coins: 9999, alloy: 9999, tech: 0, respawnPoints: 0 } };
    expect(recruitUnit(s, "slime_tank", tile(LINE))).toBe(s);
    // 卡车停在天桥旁一动不动；坦克和女皇都只有一个
    const trucks = hive.units.filter(u => u.defId === "spore_launcher_truck");
    expect(trucks.map(u => u.uid)).toEqual(TRUCKS);
    for (const t of trucks) expect(t.anchor, t.uid).toMatchObject({ q: t.q, r: t.r, radius: 0 });
    expect(allUnits(hive).filter(u => u.defId === "slime_tank").map(u => u.uid)).toEqual([SLIME]);
    expect(allUnits(hive).filter(u => u.defId === "hive_queen").map(u => u.uid)).toEqual([QUEEN]);
  });
});

describe("母巢陷落：剧情和战局同步", () => {
  it("turn 2: the slime tank crawls out of the spores and parks 200 m from the line; armour-piercing rounds do nothing", () => {
    const s1 = createInitialGameState(hive);
    expect(texts(s1)).toMatch(/马克沁/);
    expect(unit(s1, SLIME)).toBeUndefined();
    const s2 = through(s1, 2);
    expect(unit(s2, SLIME)).toMatchObject({ q: ax(8, 5).q, r: ax(8, 5).r, anchor: { radius: 0 } });
    expect(unit(s2, SLIME)!.hp).toBe(UNIT_DEFS.slime_tank.maxHp);
    expect(texts(s2)).toMatch(/那是什么鬼玩意儿/);
    // 装甲几乎打不动：灰外套一枪只能刮掉一点
    expect(UNIT_DEFS.slime_tank.defense).toBeGreaterThanOrEqual(250);
    // 第 3 回合：高爆弹炸断触须
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/得上高爆弹/);
    expect(unit(s3, SLIME)!.hp).toBe(UNIT_DEFS.slime_tank.maxHp - 40);
  });

  it("turn 4: suicide flyers knock out the AA guns, the drone finds the trucks and Laobai's squad gets the mission; turn 6: Wenzi's bombs blow the tank apart", () => {
    const s3 = through(createInitialGameState(hive), 3);
    const aaHp = AA.map(id => unit(s3, id)!.hp);
    const s4 = through(s3, 4);
    expect(AA.map(id => unit(s4, id)!.hp)).toEqual(aaHp.map(hp => hp - 45));
    expect(texts(s4)).toMatch(/摧毁敌方炮兵阵地/);
    expect(texts(s4)).toMatch(/徐进弹幕/);
    expect(s4.triggeredEvents).toEqual(expect.arrayContaining(["evt-hv-drones", "evt-hv-barrage"]));
    expect(unit(s4, "hv-relief")).toBeDefined();
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/别浪费弹药了/);
    expect(AA.map(id => unit(s5, id)?.hp ?? 0)).toEqual(AA.map(id => Math.max(0, unit(s4, id)!.hp - 30)));
    const s6 = through(s5, 6);
    expect(unit(s6, SLIME)).toBeUndefined();
    expect(texts(s6)).toMatch(/人头——是老子的/);
    expect(texts(s6)).toMatch(/得亏老子选的是敏捷/);
    expect(s6.outcome).toBe("ongoing");
  });

  it("taking the overpass early kills the remaining trucks and stops the flyers, but the counterattack whistle waits for Wenzi's bombs", () => {
    const s2 = through(createInitialGameState(hive), 2);
    const took = takeOverpass(s2);
    expect(took.triggeredEvents).toContain("evt-hv-overpass");
    expect(texts(took)).toMatch(/敌方炮兵阵地已摧毁/);
    expect(took.triggeredEvents).not.toContain("evt-hv-whistle");
    expect(progress(took, "obj-hv-overpass").done).toBe(true);
    const s4 = through(took, 4);
    expect(s4.triggeredEvents).not.toContain("evt-hv-drones");
    expect(s4.triggeredEvents).not.toContain("evt-hv-barrage");
    expect(through(s4, 5).triggeredEvents).not.toContain("evt-hv-drones-2");
    // 第 6 回合蚊子炸掉坦克的同时，哨声响起
    const s6 = through(owning(s4, OVERPASS, "alliance"), 6);
    expect(s6.triggeredEvents).toEqual(expect.arrayContaining(["evt-hv-bomb", "evt-hv-whistle"]));
    expect(ACOMPANY.every(id => unit(s6, id))).toBe(true);
    expect(progress(s6, "obj-hv-line").done).toBe(true);
  });

  it("the counterattack: taking 65th Street brings the queen out, Wenzi rams her the next turn, then burning the clock tower wins", () => {
    const counter = toCounterattack();
    expect(counter.triggeredEvents).toContain("evt-hv-whistle");
    expect(texts(counter)).toMatch(/决战时刻/);
    // 钟楼还不能算：要等女皇的事了结
    expect(progress(owning(owning(counter, STREET65, "alliance"), HIVE, "alliance"), "obj-hv-hive")).toMatchObject({ done: false, waiting: true });
    const street = capture(counter, 8, 7);
    expect(street.triggeredEvents).toContain("evt-hv-queen");
    expect(texts(street)).toMatch(/那个女皇/);
    const q = unit(street, QUEEN)!;
    expect(q).toMatchObject({ q: HIVE.q, r: HIVE.r, anchor: { radius: 0 } });
    expect(q.hp).toBe(UNIT_DEFS.hive_queen.maxHp - 90);
    expect(street.triggeredEvents).not.toContain("evt-hv-crash");
    const rammed = advanceTurnAndIncome(street);
    expect(rammed.triggeredEvents).toContain("evt-hv-crash");
    expect(unit(rammed, QUEEN)).toBeUndefined();
    expect(texts(rammed)).toMatch(/首次击杀/);
    expect(rammed.outcome).toBe("ongoing");
    const won = capture(rammed, 8, 9);
    expect(won.triggeredEvents).toContain("evt-hv-burn");
    expect(won.outcome).toBe("victory");
    expect(texts(won)).toMatch(/胜利属于我们/);
  });

  it("if the players kill the queen first, Wenzi still dives into the hall but no kill is announced", () => {
    const street = capture(toCounterattack(), 8, 7);
    const rammed = advanceTurnAndIncome(without(street, QUEEN));
    expect(rammed.triggeredEvents).toContain("evt-hv-crash");
    expect(texts(rammed)).toMatch(/女皇已经倒下了/);
    expect(texts(rammed)).not.toMatch(/首次击杀/);
  });

  it("losing the 68th Street line is an immediate defeat; without the overpass there is no counterattack and the night runs out", () => {
    const s3 = through(createInitialGameState(hive), 3);
    expect(advanceTurnAndIncome(owning(s3, LINE, "mutants")).outcome).toBe("defeat");
    let s = through(createInitialGameState(hive), 15);
    expect(s.outcome).toBe("ongoing");
    expect(s.triggeredEvents).not.toContain("evt-hv-whistle");
    s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
  });

  it("optional objectives: both AA towers held to the counterattack, and both hatcheries burned", () => {
    const counter = toCounterattack();
    expect(progress(counter, "obj-hv-aa").done).toBe(true);
    expect(counter.heldObjectiveIds).toEqual(expect.arrayContaining(["obj-hv-line", "obj-hv-aa"]));
    // 哨声吹响时两座都在手就记下了：反攻途中再丢一座不翻旧账，68号街防线也一样
    expect(progress(owning(counter, ax(5, 2), "mutants"), "obj-hv-aa").done).toBe(true);
    expect(advanceTurnAndIncome(owning(counter, ax(8, 3), "mutants")).outcome).not.toBe("defeat");
    // 哨声吹响前就丢了一座、没夺回来：不算守到反攻
    const lostEarly = takeOverpass(owning(through(createInitialGameState(hive), 6), ax(5, 2), "mutants"));
    expect(lostEarly.triggeredEvents).toContain("evt-hv-whistle");
    expect(lostEarly.heldObjectiveIds).not.toContain("obj-hv-aa");
    expect(progress(lostEarly, "obj-hv-aa").done).toBe(false);
    const burned = owning(owning(counter, ax(6, 9), "alliance"), ax(10, 9), "alliance");
    expect(progress(counter, "obj-hv-hatch").done).toBe(false);
    expect(progress(burned, "obj-hv-hatch").done).toBe(true);
    const won = capture(advanceTurnAndIncome(capture(burned, 8, 7)), 8, 9);
    expect(won.outcome).toBe("victory");
    expect(battleStars(won)).toBeGreaterThanOrEqual(2);
  });

  it("intro and victory follow the book: the RPG sale and the glider, 'all your savings', the burning clock tower and the seven-day notice", () => {
    const intro = (hive.introDialogues ?? []).map(l => l.text).join("\n");
    expect(intro).toMatch(/85mm火箭筒/);
    expect(intro).toMatch(/全部家底/);
    expect(intro).toMatch(/天亮前/);
    const victory = (hive.victoryDialogues ?? []).map(l => l.text).join("\n");
    expect(victory).toMatch(/鱼肚白/);
    expect(victory).toMatch(/千人规模/);
    expect(victory).toMatch(/浪潮将在7日内结束/);
    // 我最黑用自己的立绘说话；戒烟、精灵王富贵、西红柿炒蛋这一关没有原话：只在旁白里
    for (const name of ["戒烟", "精灵王富贵", "西红柿炒蛋"]) expect(allLines(hive).some(l => l.speaker === name)).toBe(false);
    for (const [name, id] of Object.entries({ 我最黑: "wozuihei" })) {
      const said = allLines(hive).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });
});

describe("母巢陷落：难度", () => {
  it("rookie adds nothing; veteran and hardcore each add crawlers south of the line", () => {
    const extra = (d: "rookie" | "veteran" | "hardcore") => applyDifficulty(hive, d).units.filter(u => /^hv-(vb|hb)-/.test(u.uid));
    expect(extra("rookie")).toHaveLength(0);
    expect(extra("veteran").map(u => u.uid)).toEqual(["hv-vb-1", "hv-vb-2", "hv-vb-3"]);
    expect(extra("hardcore").map(u => u.uid)).toEqual(["hv-hb-1", "hv-hb-2", "hv-hb-3", "hv-hb-4", "hv-hb-5", "hv-hb-6"]);
    for (const d of ["veteran", "hardcore"] as const) for (const u of extra(d)) {
      expect(u.defId).toBe("crawler_swarm");
      expect(u.r, u.uid).toBeGreaterThanOrEqual(4);
    }
  });
});
