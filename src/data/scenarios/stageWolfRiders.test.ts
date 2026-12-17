import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { ax } from "./mapBuilder";
import { WOLF_RIDERS_UIDS, STAGE_WOLF_RIDERS_212 as wr } from "./stageWolfRiders212";
import { allLines, allUnits, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 399~400 章
const CHAPTER_END = 400;
const { RIDERS, MARINES, RETAINERS, OFFICER, EXITS, MALL } = WOLF_RIDERS_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(wr);
/** 把骑兵直接摆到撤离点上再走一步离场：这里只看撤离点开没开、凑不凑得够人 */
const evacuated = (s: GameState, uids: string[]): GameState =>
  ({ ...s, units: s.units.filter(u => !uids.includes(u.uid)), surrenderedUids: [...(s.surrenderedUids ?? []), ...uids] });

describe("引蛇出洞：地图和原著约定", () => {
  it("matches its blueprint; it follows the fog fight with Yongshi and comes before the Iron Heart", () => {
    expectStageContracts(wr, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expect(wr.chapterRef).toMatch(/399~400/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-212-yongshi", "all-212-wolfriders");
    expectOrder(line, "all-212-wolfriders", "all-08-ironheart-212");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(wr, CHAPTER_END);
  });

  it("the decoy mall in the middle of the street, dark alleys to the west; no recruiting, nobody comes back", () => {
    expect(tile(wr, MALL)).toMatchObject({ terrain: "city", owner: "legion", label: "被炸塌的商场（无线电诱饵）" });
    for (const c of EXITS) expect(tile(wr, c)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "钻进黑暗的小巷" });
    expect(wr.unlockedUnitIds).toEqual([]);
    expect(wr.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, respawnPoints: 0 });
  });

  it("seventeen riders on deathclaws against a retainer company and one ten-man marine squad; nobody named rides", () => {
    expect(wr.units.filter(u => u.faction === "alliance").map(u => u.uid)).toEqual(RIDERS);
    for (const id of RIDERS) expect(wr.units.find(u => u.uid === id)!.defId).toBe("tamed_deathclaw");
    expect(wr.units.filter(u => MARINES.includes(u.uid)).every(u => u.defId === "exo_infantry" && u.faction === "legion")).toBe(true);
    expect(wr.units.filter(u => RETAINERS.includes(u.uid)).every(u => u.defId === "scavenger_militia")).toBe(true);
    expect(allUnits(wr).some(u => u.generalId)).toBe(false);
    // 战地佬在商场里当他的“穿山甲”，坟头捉鬼、李八没有立绘：都不上图、不开口
    for (const name of ["坟头捉鬼", "李八", "麦克伦", "雷契尔"]) expect(allLines(wr).some(l => l.speaker === name)).toBe(false);
  });
});

describe("引蛇出洞：剧情和战局同步", () => {
  it("turn 1: amber eyes in the dark, then a round of grenades and armour-piercing rounds hits the street", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/特制破甲弹/);
    for (const id of MARINES) expect(unit(s1, id)!.hp, id).toBeLessThanOrEqual(unit(s1, id)!.maxHp - 80);
    expect(texts(s1)).toMatch(/琥珀色的瞳孔/);
    expect(texts(s1)).toMatch(/背上骑着人/);
    for (const id of [...MARINES, ...RETAINERS]) expect(unit(s1, id)!.hp, id).toBeLessThan(unit(s1, id)!.maxHp);
    for (const id of RIDERS) expect(unit(s1, id)!.hp, id).toBe(unit(s1, id)!.maxHp);
  });

  it("turn 2 the airship can only watch; turn 4 the riders pull out and so do the survivors; turns 5~6 the streets burn", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/不要开枪把那些怪物引来/);
    expect(progress(s2, "obj-wr-out").done).toBe(false);
    const s3 = through(s2, 3);
    expect(s3.triggeredEvents).not.toContain("evt-wr-pullout");
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/冲完一轮就撤/);
    expect(texts(s4)).toMatch(/从后门撤了/);
    expect(unit(s4, OFFICER)).toBeUndefined();
    expect(RETAINERS.some(id => unit(s4, id))).toBe(false);
    // 十人队不撤：没打掉的还在街上
    expect(MARINES.filter(id => unit(s4, id)).length).toBeGreaterThan(0);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/炮火照得通亮/);
    // 还留在商场那几条街上的骑兵挨炸，钻进西边楼群的不挨
    const inStreet = RIDERS.filter(id => unit(s4, id) && s4.scenario.events!.find(e => e.id === "evt-wr-barrage")!.bombard!.coords.some(c => key(c) === key(unit(s4, id)!)));
    for (const id of inStreet) expect(unit(s5, id)?.hp ?? 0, id).toBeLessThan(unit(s4, id)!.hp);
  });

  it("the squad must fall and five riders must get out after the pull-out call; losing three riders is a defeat", () => {
    const s3 = through(start(), 4);
    const cleared = without(s3, ...MARINES);
    expect(progress(cleared, "obj-wr-marines").done).toBe(true);
    expect(advanceTurnAndIncome(evacuated(cleared, RIDERS.slice(0, 4))).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(evacuated(cleared, RIDERS.slice(0, 5))).outcome).toBe("victory");
    // 撤出所有人才算次要目标
    expect(progress(evacuated(cleared, RIDERS.slice(0, 5)), "obj-wr-all").done).toBe(false);
    expect(progress(evacuated(cleared, RIDERS), "obj-wr-all").done).toBe(true);
    // 十人队还在，人撤光了也不算赢
    expect(advanceTurnAndIncome(evacuated(s3, RIDERS.slice(0, 5))).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(without(s3, ...RIDERS.slice(0, 3))).outcome).toBe("defeat");
    let s = through(start(), wr.maxTurns);
    s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
  });

  it("the alleys do not take anyone before the pull-out call", () => {
    const o = wr.objectives.find(x => x.id === "obj-wr-out")!;
    expect(o.afterEventIds).toEqual(["evt-wr-pullout"]);
    expect(wr.events!.find(e => e.id === "evt-wr-pullout")!.turn).toBe(4);
    expect(EXITS.every(c => c.q === ax(0, c.r).q)).toBe(true);
  });

  it("intro and victory follow the book", () => {
    const intro = (wr.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/第三天/, /连枪都没带/, /等天黑吧/, /九发100mm/, /相声/, /十人队/, /双料特工/]) expect(intro).toMatch(w);
    const victory = (wr.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/不到三分钟/, /他们……已经死了/, /十多分钟/, /骑在死亡之爪身上/, /垃圾君的面/, /9号绿洲/, /唯一的机会/]) expect(victory).toMatch(w);
  });
});
