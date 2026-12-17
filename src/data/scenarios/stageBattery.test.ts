import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, battleStars, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName, playerCanRespawn } from "../../engine/sides";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { STAGE_ORDER } from "../campaignCatalog";
import { ax } from "./mapBuilder";
import {
  STAGE_BATTERY_211 as battery, STAGE_BATTERY_FLANK as FLANK, STAGE_BATTERY_SECOND_WAVE as SECOND_WAVE,
  STAGE_BATTERY_VILLAGERS as VILLAGERS,
} from "./stageBattery211";
import { allLines, allUnits, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 209 章电池厂死守（207 的动员写进开场，209 的善后写进胜利对白）
const CHAPTER_END = 209;
const FACTORY = ax(7, 5), WAREHOUSE = ax(7, 7), STATION = ax(3, 2);
const raiders = (s: GameState) => s.units.filter(u => u.faction === "raiders");
const tile = (c: { q: number; r: number }) => battery.tiles.find(t => key(t) === key(c))!;
const row = (c: { q: number; r: number }) => c.r;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "raiders"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });

describe("超威电池厂：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits right after Winter Willow", () => {
    expectStageContracts(battery, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["bianyuan"] } });
    expect(battery.era).toBe("211");
    expect(battery.chapterRef).toMatch(/207~209/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-211-winterwillow", "all-211-battery");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(battery, CHAPTER_END);
  });

  it("the factory and the rear warehouse are ours; the raiders come down the town road from the north", () => {
    expect(tile(FACTORY)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, cityLevel: 2 });
    expect(tile(WAREHOUSE)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "厂房后仓库" });
    expect(tile(STATION)).toMatchObject({ terrain: "city", owner: "raiders", label: "镇北旧加油站" });
    expect(tile(STATION).isKeyObjective).toBeFalsy();
    expect(battery.units.some(u => key(u) === key(STATION))).toBe(false);
    // 离家二十二公里：没有避难所，不能复活；适度开放征兵：拿起枪的村民能编成两队民兵
    expect(battery.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(playerCanRespawn(battery)).toBe(false);
    expect(battery.unlockedUnitIds).toEqual(["scavenger_militia"]);
    expect(battery.startingResources).toMatchObject({ coins: 100, alloy: 0, respawnPoints: 0 });
    // 北边三排是镇子和公路，归掠夺者
    for (const t of battery.tiles) expect(t.owner, key(t)).toBe(row(t) <= 2 ? "raiders" : "alliance");
  });

  it("Bianyuan's two squads and the guard Lyu Bei hold the plant; the raiders are Beaver's men with an armored pickup", () => {
    const ours = battery.units.filter(u => u.faction === "alliance");
    expect(ours.filter(u => u.generalId).map(u => u.generalId)).toEqual(["bianyuan", "lvbei"]);
    for (const u of ours) expect(row(u), u.uid).toBeGreaterThanOrEqual(4);
    expect(factionDisplayName(battery, "raiders")).toBe("嚼骨部落钢牙部");
    const enemy = allUnits(battery).filter(u => u.faction !== "alliance");
    expect(new Set(enemy.map(u => u.faction))).toEqual(new Set(["raiders"]));
    expect(new Set(enemy.map(u => u.defId))).toEqual(new Set(["raider_mob", "armed_pickup"]));
    expect(enemy.filter(u => u.defId === "armed_pickup").map(u => u.uid)).toEqual(["bt-truck-1", "bt-truck-2"]);
    expect(battery.enemyProduction).toEqual([expect.objectContaining({ faction: "raiders", unitIds: ["raider_mob"], maxProduced: 2 })]);
    expect(FREE_RECRUITS_AFTER_STAGE["all-211-battery"]).toBeUndefined();
  });
});

describe("超威电池厂：剧情和战局同步", () => {
  it("turn 1: an RPG hits the plant wall by the gate and only hurts our side", () => {
    const s = createInitialGameState(battery);
    expect(s.triggeredEvents).toContain("evt-bt-rpg");
    expect(texts(s)).toMatch(/RPG/);
    const rpg = battery.events!.find(e => e.id === "evt-bt-rpg")!.bombard!;
    expect(rpg.targetFactions).toEqual(["alliance"]);
    const gate = battery.units.find(u => u.uid === "bt-bianyuan")!;
    expect(unit(s, "bt-bianyuan")!.hp).toBe(gate.hp - rpg.damage);
  });

  it("turn 2: Makabazi's twelve-tube 'Jab' knocks out the first armored pickup", () => {
    const start = createInitialGameState(battery);
    expect(unit(start, "bt-truck-1")).toBeDefined();
    const s = through(start, 2);
    expect(s.triggeredEvents).toContain("evt-bt-fist");
    expect(unit(s, "bt-truck-1")).toBeUndefined();
    expect(texts(s)).toMatch(/刺拳/);
  });

  it("turn 3: a second pickup parks behind the wreck; turn 4: a squad circles to the rear wall", () => {
    const s3 = through(createInitialGameState(battery), 3);
    for (const uid of SECOND_WAVE) expect(unit(s3, uid)?.faction, uid).toBe("raiders");
    expect(unit(s3, "bt-truck-2")!.anchor).toMatchObject({ ...ax(8, 1), radius: 1 });
    expect(texts(s3)).toMatch(/残骸当掩体/);
    const s4 = through(s3, 4);
    for (const uid of FLANK) {
      expect(unit(s4, uid)?.faction, uid).toBe("raiders");
      expect(row(unit(s4, uid)!), uid).toBeGreaterThanOrEqual(9);
    }
    expect(texts(s4)).toMatch(/绕到了厂区的后面/);
  });

  it("turn 5: the villagers crowd into the warehouse and ten armed villagers join Lyu Bei's second line", () => {
    const s = through(createInitialGameState(battery), 5);
    for (const uid of VILLAGERS) expect(unit(s, uid)).toMatchObject({ faction: "alliance", defId: "town_guard" });
    expect(texts(s)).toMatch(/最后的防线/);
    expect(texts(through(s, 7))).toMatch(/疯子/);
  });

  it("losing the warehouse with a hundred households inside loses the battle at once", () => {
    const s = through(createInitialGameState(battery), 4);
    const lost = advanceTurnAndIncome(owning(s, WAREHOUSE, "raiders"));
    expect(lost.outcome).toBe("defeat");
    expect(lost.outcomeReason).toMatch(/失守/);
    // 厂房丢了不算输（原著里掠夺者一度占了厂房）
    expect(advanceTurnAndIncome(owning(s, FACTORY, "raiders")).outcome).toBe("ongoing");
  });

  it("holding to the end: Gangya orders the retreat, the raiders pull out north — a retreat, not a surrender — and we win", () => {
    const s8 = through(createInitialGameState(battery), 8);
    expect(s8.outcome).toBe("ongoing");
    expect(s8.triggeredEvents).not.toContain("evt-bt-retreat");
    const s = advanceTurnAndIncome(s8);
    expect(s.triggeredEvents).toContain("evt-bt-retreat");
    expect(raiders(s)).toHaveLength(0);
    const log = s.combatLog.map(l => l.text).join("");
    expect(log).toMatch(/往北撤走了/);
    expect(log).not.toMatch(/投降/);
    expect(s.outcome).toBe("victory");
    expect(texts(s)).toMatch(/钢牙大人让我们撤退/);
    expect(texts(s)).toMatch(/真正的勇士/);
  });

  it("the warehouse must hold; keeping the factory and destroying the second pickup are optional, and the pickup driving off does not count", () => {
    const main = battery.objectives.find(o => o.id === "obj-bt-warehouse")!;
    expect(main).toMatchObject({ type: "survive", targetCoords: [WAREHOUSE] });
    expect(main.optional).toBeFalsy();
    expect(battery.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-bt-factory", "obj-bt-truck"]);
    const won = through(createInitialGameState(battery), 9);
    expect(won.outcome).toBe("victory");
    const truck = battery.objectives.find(o => o.id === "obj-bt-truck")!;
    expect(objectiveProgress(truck, won.scenario, won.tiles, won.units, won.turn, won.triggeredEvents, won.surrenderedUids).done).toBe(false);
    expect(battleStars(won)).toBe(2);
    // 撤退前打掉第二辆皮卡、厂房也守住：3 星
    const killed = through(without(through(createInitialGameState(battery), 3), "bt-truck-2"), 9);
    expect(killed.outcome).toBe("victory");
    expect(battleStars(killed)).toBe(3);
  });

  it("intro covers 207 (the call-up, the betting, the ambush at the gate); victory covers 209 and plays the right line for Bianyuan", () => {
    const intro = battery.introDialogues!.map(l => l.text).join("");
    for (const word of [/冬柳营地/, /两支十人小队/, /二十二公里/, /死亡大乐透/, /吕北/, /李中/, /敌袭/]) expect(intro).toMatch(word);
    const victory = battery.victoryDialogues!.map(l => l.text).join("");
    for (const word of [/泉水/, /全员阵亡/, /近三十具尸体/, /真正的勇士/, /TS市/]) expect(victory).toMatch(word);
    const alive = through(createInitialGameState(battery), 9);
    expect(texts(alive)).toMatch(/掉线两回/);
    expect(texts(alive)).not.toMatch(/VM堆在一起/);
    const fallen = through(without(createInitialGameState(battery), "bt-bianyuan"), 9);
    expect(fallen.outcome).toBe("victory");
    expect(texts(fallen)).toMatch(/VM堆在一起/);
    expect(texts(fallen)).not.toMatch(/掉线两回/);
    // 玛卡巴子、李中、河狸没有立绘，只由旁白转述
    for (const name of ["玛卡巴子", "李中", "河狸"]) expect(allLines(battery).some(l => l.speaker === name)).toBe(false);
  });
});

describe("超威电池厂：难度", () => {
  it("rookie adds nothing; veteran and hardcore each add raiders of their own in the town", () => {
    const extra = (d: "rookie" | "veteran" | "hardcore") => applyDifficulty(battery, d).units.filter(u => /^bt-(vb|hb)-/.test(u.uid));
    expect(extra("rookie")).toHaveLength(0);
    expect(extra("veteran").map(u => u.uid)).toEqual(["bt-vb-1"]);
    expect(extra("hardcore").map(u => u.uid)).toEqual(["bt-hb-1", "bt-hb-2", "bt-hb-3"]);
    for (const d of ["veteran", "hardcore"] as const) for (const u of extra(d)) {
      expect(u.defId).toBe("raider_mob");
      expect(tile(u).owner, u.uid).toBe("raiders");
    }
  });
});
