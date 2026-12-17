import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { ORCA_CRASH_UIDS, STAGE_ORCA_CRASH_212 as oc } from "./stageOrcaCrash212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 475~481 章
const CHAPTER_END = 481;
const { LAOBAI, JIEYAN, LUOYU, ZHENGHAO, A_SQUAD, XUANFENG, ZHAOXIAO, B_SQUAD, CRASH, HILL } = ORCA_CRASH_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(oc);
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "institute"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
/** 把赵啸挪下山坡（不打死他），再从旁边真走上去占领 */
const takeHill = (s: GameState) => {
  const off = { ...s, units: s.units.map(u => u.uid === ZHAOXIAO ? { ...u, q: HILL.q + 1, r: HILL.r + 1 } : u) };
  return capture(off, 12, 5, off.units.find(u => u.uid === LAOBAI)!);
};

describe("救援与坠落：地图和原著约定", () => {
  it("matches its blueprint; it follows the G40 line and comes before the Honey Badger restoration", () => {
    expectStageContracts(oc, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["laobai"] } });
    expect(oc.chapterRef).toMatch(/475~481/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-11-g40line-212", "all-212-orcacrash");
    expectOrder(line, "all-212-orcacrash", "all-12-honeybadger-212");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(oc, CHAPTER_END);
  });

  it("the crash site in the southwest, the only high point east of the reeds; no recruiting, nobody comes back", () => {
    expect(tile(oc, CRASH)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "“虎鲸”运输机坠机点" });
    expect(tile(oc, CRASH).structure).toEqual({ kind: "trench", faction: "alliance" });
    expect(tile(oc, HILL)).toMatchObject({ owner: "institute", isKeyObjective: true, label: "芦苇荡东侧的山坡（附近唯一的高点）" });
    expect(oc.unlockedUnitIds).toEqual([]);
    expect(oc.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, respawnPoints: 0 });
  });

  it("the Burning Corps rescue team against the Beacon squad; Luoyu hides in the reeds, Jiang Xuezhou stays in the tracked vehicle", () => {
    expect(oc.units.find(u => u.uid === LAOBAI)).toMatchObject({ defId: "power_armor", generalId: "laobai" });
    expect(oc.units.filter(u => u.faction === "alliance" && u.uid !== LAOBAI).every(u => u.defId === "exo_infantry")).toBe(true);
    expect(oc.units.find(u => u.uid === ZHENGHAO)).toMatchObject({ faction: "institute", generalId: "zhenghao" });
    expect(oc.units.find(u => u.uid === XUANFENG)).toMatchObject({ defId: "x16_android", veterancy: 3 });
    expect(oc.units.some(u => u.uid === LUOYU)).toBe(false);
    expect(allUnits(oc).filter(u => u.generalId === "jiangxuezhou")).toHaveLength(0);
    // 道具带师用自己的立绘说话；杀人之匕这一关没有原话；孙泽、陈雨桐、易川、玄枫、赵啸没有立绘：只在旁白里出现
    for (const name of ["杀人之匕", "孙泽", "陈雨桐", "易川", "玄枫", "赵啸"]) expect(allLines(oc).some(l => l.speaker === name)).toBe(false);
    for (const [name, id] of Object.entries({ 道具带师: "daojudaishi" })) {
      const said = allLines(oc).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    // 戒烟用自己的立绘说原著里的话
    expect(allLines(oc).filter(l => l.speaker === "戒烟").map(l => [l.portraitId, l.text])).toEqual([["jieyan", "我看到他——"], ["jieyan", "草！狙击手！"]]);
  });
});

describe("救援与坠落：剧情和战局同步", () => {
  it("turn 1: the hive is dropped on the crash site and Laobai's EMP grenade kills it; A group charges the crash site", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/投送‘蜂巢’/);
    expect(texts(s1)).toMatch(/EMP手雷/);
    expect(texts(s1)).toMatch(/一组、二组随我迎击/);
    for (const u of s1.units.filter(x => x.faction === "alliance")) expect(u.hp, u.uid).toBe(u.maxHp);
    for (const id of [ZHENGHAO, ...A_SQUAD]) expect(unit(s1, id)!.aiOrder, id).toEqual({ kind: "attack", target: CRASH });
  });

  it("turn 2: the sniper on the hill drops Jieyan in the reeds", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/戒烟他又凉了/);
    expect(unit(s2, JIEYAN)).toBeUndefined();
  });

  it("taking the hill: Xiaoyu's tentacles bind Xuanfeng, Luoyu captures Zhao Xiao and joins up — and that wins", () => {
    const s1 = start();
    const taken = takeHill(s1);
    expect(taken.triggeredEvents).toContain("evt-oc-hill");
    expect(texts(taken)).toMatch(/猩红色的触须/);
    expect(texts(taken)).toMatch(/最后一次，立刻放下武器/);
    expect(texts(taken)).toMatch(/成功和来接我的人汇合/);
    expect(unit(taken, XUANFENG)).toBeUndefined();
    expect(unit(taken, ZHAOXIAO)).toBeUndefined();
    expect(taken.surrenderedUids).toEqual(expect.arrayContaining([XUANFENG, ZHAOXIAO]));
    expect(unit(taken, LUOYU)).toMatchObject({ faction: "alliance", generalId: "luoyu" });
    expect(taken.outcome).toBe("victory");
    // 被俘的不算打垮：B组次要目标只看没被俘的三个人
    expect(progress(taken, "obj-oc-bgroup").done).toBe(false);
    expect(progress(without(taken, ...B_SQUAD), "obj-oc-bgroup").done).toBe(true);
  });

  it("if Zhao Xiao and Xuanfeng are already dead, their capture lines are skipped", () => {
    const taken = takeHill(without(start(), XUANFENG, ZHAOXIAO));
    expect(texts(taken)).not.toMatch(/猩红色的触须/);
    expect(texts(taken)).not.toMatch(/最后一次，立刻放下武器/);
    expect(texts(taken)).toMatch(/成功和来接我的人汇合/);
  });

  it("losing the crash site at any time is a defeat; the A group is only a bonus", () => {
    expect(advanceTurnAndIncome(owning(start(), CRASH, "institute")).outcome).toBe("defeat");
    const late = through(start(), 5);
    expect(advanceTurnAndIncome(owning(late, CRASH, "institute")).outcome).toBe("defeat");
    expect(oc.objectives.find(o => o.id === "obj-oc-agroup")).toMatchObject({ optional: true, targetUnitUids: A_SQUAD });
    expect(progress(without(start(), ...A_SQUAD), "obj-oc-agroup").done).toBe(true);
    // 山坡一直没拿下，撑到回合上限也算输
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= oc.maxTurns) s = advanceTurnAndIncome(owning(s, HILL, "institute"));
    expect(s.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (oc.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/彷徨沼泽/, /虎鲸/, /黏菌母体/, /击落它/, /左侧引擎起火/, /没装雷达/, /飞机修好之前守住这里/]) expect(intro).toMatch(w);
    const victory = (oc.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/撤退！/, /任务要紧/, /我军不杀俘虏/, /8号绿洲/, /知性插件/, /我打算留下/]) expect(victory).toMatch(w);
  });
});
