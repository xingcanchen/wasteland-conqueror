import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, evaluateOutcome, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName } from "../../engine/sides";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { ax } from "./mapBuilder";
import { STAGE_27_COUNTERS as COUNTERS, STAGE_27_PARADISE_215 as paradise, STAGE_27_SHENGZI as SHENGZI } from "./stage27Paradise215";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 第 27 关只做第 1050 章拉格朗日空间站主控机房一张图；1051~1074 全书收尾写进胜利对白
const CHAPTER_END = 1074;
const PARTITION = ax(5, 7), FRONT_ROOM = ax(7, 6), TERMINAL = ax(8, 5), BATTERY = ax(10, 2), MELT = ax(10, 3), RACK = ax(11, 5);
const celestials = (s: GameState) => s.units.filter(u => u.faction === "celestials");
const ally = (s: GameState, uid: string) => unit(s, uid)!;
// 简报 §5 的全部可走格：行 → [起列, 止列]；其余都是黑色的密封舱体和舱外虚空
const WALKABLE: Record<number, [number, number]> = { 1: [9, 13], 2: [9, 12], 3: [9, 12], 4: [9, 13], 5: [5, 13], 6: [4, 9], 7: [2, 8], 8: [1, 5], 9: [1, 5] };

/** 按原著顺序一路打到底：分区终端 → 前机房 → 正面终端 → 电池 → 熔穿 → 主控机架 */
function playThrough(start: GameState, opts: { skipLast?: boolean } = {}) {
  let s = capture(start, 5, 7, ally(start, "u27-vanguard"));
  s = capture(s, 7, 6, ally(s, "u27-assault-3"));
  // 正面终端和机架四周都站着守军：先打掉挡路的那一个再冲上去
  s = capture(without(s, "u27-rear-3"), 8, 5, ally(s, "u27-fangchang"));
  s = capture(s, 10, 2, ally(s, "u27-upper-1"));
  s = capture(s, 10, 3, ally(s, "u27-upper-2"));
  if (opts.skipLast) return s;
  s = without(s, "u27-rear-2");
  return capture(s, 11, 5, s.units.find(u => u.uid === "u27-laobai") ?? ally(s, "u27-upper-1"));
}

describe("stage 27: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules (the main map is the 1050 machine-room assault)", () => {
    expectStageContracts(paradise, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["laobai", "fangchang"] } });
    expect(paradise.era).toBe("215");
    expect(paradise.chapterRef).toMatch(/1049~1074/);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(paradise, CHAPTER_END);
  });

  it("the station is sealed cabins in black vacuum: exactly the brief's walkable tiles, everything else is river (never mountain), no shelter", () => {
    for (const t of paradise.tiles) {
      const row = t.r, col = t.q + (row - (row & 1)) / 2;
      const span = WALKABLE[row];
      const walkable = !!span && col >= span[0] && col <= span[1];
      expect(t.terrain === "river", `${col},${row}`).toBe(!walkable);
      expect(t.terrain, `${col},${row}`).not.toMatch(/mountain|shelter|forest/);
    }
    for (const c of [PARTITION, FRONT_ROOM, TERMINAL, BATTERY, MELT, RACK]) {
      const t = paradise.tiles.find(x => key(x) === key(c))!;
      expect(t).toMatchObject({ terrain: "city", owner: "celestials", isKeyObjective: true });
    }
    expect(paradise.tiles.find(t => key(t) === key(ax(3, 9)))).toMatchObject({ terrain: "city", owner: "alliance", label: "登陆补给舱" });
  });

  it("only the Burning Corps' Albatross assault teams fight, against the Celestials' machines; no aircraft, navy, recruits or respawns (brief §2, §9, §11)", () => {
    const ours = allUnits(paradise).filter(u => u.faction === "alliance");
    expect(new Set(ours.map(u => u.defId))).toEqual(new Set(["orbital_shock"]));
    const enemy = allUnits(paradise).filter(u => u.faction !== "alliance");
    expect(new Set(enemy.map(u => u.faction))).toEqual(new Set(["celestials"]));
    expect(new Set(enemy.map(u => u.defId))).toEqual(new Set(["celestial_android", "celestial_mech"]));
    expect(paradise.enemyProduction!.flatMap(p => p.unitIds)).toEqual(["celestial_android"]);
    // 仿生兵从库存唤醒、从别的舱段调来，有上限；格式化之后不再造
    expect(paradise.enemyProduction![0]).toMatchObject({ fromTurn: 2, untilTurn: 14, maxProduced: 10 });
    expect(paradise.unlockedUnitIds).toEqual([]);
    expect(paradise.unlockedEliteIds).toEqual([]);
    expect(paradise.startingResources.respawnPoints).toBe(0);
    expect(paradise.hostileFactions).toEqual(["celestials"]);
    expect(factionDisplayName(paradise, "celestials")).toBe("天人空间站守备系统");
    // 夜十没赶上、楚光在后方；天虹和莫尔顿的躯壳上一关已毁，归墟在地面押着，天启锁在13号
    const onMap = new Set(allUnits(paradise).map(u => u.generalId).filter(Boolean));
    expect(onMap).toEqual(new Set(["laobai", "fangchang", "kuangfeng", "shengzi"]));
    for (const id of ["yeshi", "tianhong", "morton", "guixu"]) expect(allLines(paradise).some(l => l.portraitId === id), id).toBe(false);
    // 楚光只在战后的尾声里开口，不在机房现场
    const battleLines = [...paradise.introDialogues!, ...paradise.events!.flatMap(e => e.dialogues)];
    expect(battleLines.some(l => l.portraitId === "chuguang")).toBe(false);
    for (const name of ["天启", "夜十", "蒋雪洲"]) expect(allLines(paradise).some(l => l.speaker === name), name).toBe(false);
    // 空间站没有中子鱼雷，天雷是联盟在地面用掉的一次性武器，信天翁也没有偏导护盾
    expect(allLines(paradise).map(l => l.text).join("")).not.toMatch(/中子|天雷|偏导护盾/);
  });

  it("losing every assault team is a defeat even after respawn points pile up: there is no shelter to come back at", () => {
    const s = advanceTurnAndIncome(advanceTurnAndIncome(createInitialGameState(paradise)));
    expect(s.resources.respawnPoints).toBeGreaterThan(0);
    const pool = s.units.filter(u => u.faction === "alliance")
      .map(u => ({ uid: u.uid, defId: u.defId, generalId: u.generalId, veterancy: 0 as const, respawnCostPoints: 1, respawnCostCoins: 0 }));
    expect(pool.length).toBeGreaterThan(0);
    const result = evaluateOutcome(paradise, s.tiles, celestials(s), s.turn, pool, s.resources.respawnPoints);
    expect(result.outcome).toBe("defeat");
    expect(result.outcomeReason).toContain("全军覆没");
  });

  it("Laobai starts in the upper corridor and Fangchang at the landing zone; Shengzi is a bionic shell; holders sit on the partition, front room and rack", () => {
    const start = createInitialGameState(paradise);
    expect(ally(start, "u27-laobai")).toMatchObject({ defId: "orbital_shock", generalId: "laobai" });
    expect(ally(start, "u27-laobai").r).toBe(1);
    expect(ally(start, "u27-fangchang")).toMatchObject({ defId: "orbital_shock", generalId: "fangchang" });
    expect(ally(start, "u27-fangchang").r).toBeGreaterThanOrEqual(8);
    expect(unit(start, "u27-kuangfeng")).toBeUndefined();
    expect(unit(start, SHENGZI)).toMatchObject({ defId: "celestial_android", generalId: "shengzi", faction: "celestials" });
    for (const c of [PARTITION, FRONT_ROOM, RACK]) expect(start.units.find(u => key(u) === key(c))?.anchor?.radius, key(c)).toBe(0);
    for (const e of paradise.events!.filter(x => x.bombard)) expect(e.bombard!.targetFactions, e.id).toEqual(["celestials"]);
  });
});

describe("stage 27: 1049~1050 story synchronization", () => {
  it("turn 2: Kuangfeng's squad answers Fangchang's call, and the west side cabins counter-attack the front room", () => {
    const s = through(createInitialGameState(paradise), 2);
    expect(ally(s, "u27-kuangfeng")).toMatchObject({ defId: "orbital_shock", generalId: "kuangfeng" });
    expect(texts(s)).toMatch(/方长那边需要增援/);
    for (const uid of COUNTERS.west) expect(unit(s, uid), uid).toMatchObject({ faction: "celestials", anchor: { ...FRONT_ROOM, radius: 2 } });
  });

  it("taking the partition terminal first cuts that cabin off: its point defence goes dark and the west counter-attack never comes", () => {
    const start = createInitialGameState(paradise);
    const s = capture(start, 5, 7, ally(start, "u27-vanguard"));
    expect(s.triggeredEvents).toContain("evt-27-partition");
    expect(texts(s)).toMatch(/病毒/);
    const later = through(s, 2);
    for (const uid of COUNTERS.west) expect(unit(later, uid), uid).toBeUndefined();
  });

  it("the front room falls: Corner Six and Fangchang trade lines, the machines fall back to a rear line, and the east counter-attack is cancelled", () => {
    const start = createInitialGameState(paradise);
    const s = capture(start, 7, 6, ally(start, "u27-assault-3"));
    expect(s.triggeredEvents).toContain("evt-27-front-room");
    expect(texts(s)).toMatch(/铁疙瘩/);
    for (const uid of COUNTERS.rear) expect(unit(s, uid), uid).toBeDefined();
    const later = through(s, 4);
    for (const uid of COUNTERS.east) expect(unit(later, uid), uid).toBeUndefined();
    const untouched = through(start, 4);
    for (const uid of COUNTERS.east) expect(unit(untouched, uid), uid).toBeDefined();
  });

  it("the front terminal waits for the partition and the front room; then Shengzi walks into the fire and his shell is destroyed", () => {
    const start = createInitialGameState(paradise);
    const early = capture(start, 8, 5, ally(start, "u27-fangchang"));
    expect(early.triggeredEvents).not.toContain("evt-27-terminal");
    expect(unit(early, SHENGZI)).toBeDefined();
    // 正面终端四周都站着守军：先打掉隔断后面那个仿生兵
    const s1 = without(capture(capture(start, 5, 7, ally(start, "u27-vanguard")), 7, 6, ally(start, "u27-assault-3")), "u27-rear-3");
    const s = capture(s1, 8, 5, ally(s1, "u27-fangchang"));
    expect(s.triggeredEvents).toContain("evt-27-terminal");
    expect(texts(s)).toMatch(/意义是什么/);
    expect(texts(s)).toMatch(/打成了筛子/);
    expect(unit(s, SHENGZI)).toBeUndefined();
    // 圣子的壳先被打掉了：只回顾，不再开口
    const gone = without(s1, SHENGZI);
    const t = capture(gone, 8, 5, ally(gone, "u27-fangchang"));
    expect(texts(t)).not.toMatch(/意义是什么|打成了筛子/);
    expect(texts(t)).toMatch(/早倒在了火线上/);
  });

  it("the battery pile and the front pin must both be ready before the ceiling melts; the burning oxidiser hits only the machines around the rack", () => {
    const start = createInitialGameState(paradise);
    const noFront = capture(capture(start, 10, 2, ally(start, "u27-upper-1")), 10, 3, ally(start, "u27-upper-2"));
    expect(noFront.triggeredEvents).toContain("evt-27-battery");
    expect(noFront.triggeredEvents).not.toContain("evt-27-melt");
    const s = playThrough(start, { skipLast: true });
    expect(s.triggeredEvents).toContain("evt-27-melt");
    expect(texts(s)).toMatch(/烧穿/);
    expect(unit(s, "u27-up-mech-2")!.hp).toBeLessThan(unit(s, "u27-up-mech-2")!.maxHp);
    for (const u of s.units.filter(x => x.faction === "alliance")) expect(u.hp, u.uid).toBe(u.maxHp);
  });

  it("the rack only counts after the meltdown; formatting shuts every machine down (shutdown, not surrender), stops production, Xiaoqi takes over and the war is won", () => {
    const start = createInitialGameState(paradise);
    const early = capture(start, 11, 5, ally(start, "u27-laobai"));
    expect(early.triggeredEvents).not.toContain("evt-27-format");
    const obj = paradise.objectives.find(o => o.id === "obj-27-station")!;
    expect(obj).toMatchObject({ type: "capture", targetCoords: [PARTITION, FRONT_ROOM, TERMINAL, BATTERY, MELT, RACK], afterEventIds: ["evt-27-format"] });
    expect(objectiveProgress(obj, early.scenario, early.tiles, early.units, early.turn, early.triggeredEvents).done).toBe(false);
    const s = playThrough(start);
    expect(s.triggeredEvents).toContain("evt-27-format");
    expect(texts(s)).toMatch(/抱歉，我还真没想过/);
    expect(texts(s)).toMatch(/小柒全部接管/);
    expect(celestials(s)).toHaveLength(0);
    expect(s.combatLog.map(l => l.text).join("")).toMatch(/停机/);
    expect(s.combatLog.map(l => l.text).join("")).not.toMatch(/投降/);
    expect(paradise.events!.find(e => e.id === "evt-27-format")).toMatchObject({ surrenderFactions: ["celestials"], endProductionFactions: ["celestials"] });
    expect(s.outcome).toBe("victory");
  });

  it("if Laobai has fallen, his lines drop out and someone else plugs in his drive — he is not brought back", () => {
    const start = without(createInitialGameState(paradise), "u27-laobai");
    const s = playThrough(start);
    expect(s.triggeredEvents).toContain("evt-27-format");
    expect(texts(s)).not.toMatch(/抱歉，我还真没想过|结束了。/);
    expect(unit(s, "u27-laobai")).toBeUndefined();
    expect(s.outcome).toBe("victory");
  });

  it("victory closes the whole book: 1000 survivors, Guixu's trial, 777 restarts, the new era, 1 Jan 2345, the manager post retired, public test, Xiaoqi, Truth and Orion", () => {
    const victory = paradise.victoryDialogues!.map(l => l.text).join("");
    for (const word of [/一千人/, /没有返航/, /归墟/, /吊死/, /777次/, /两个世界都是真实的/, /新纪元开始了/, /2345年1月1日/, /基修/, /潘妮/, /多莉/,
      /管理者/, /公测/, /99700/, /天仓五/, /新纪元3年五月/, /蒋雪洲/]) expect(victory).toMatch(word);
    expect(paradise.victoryDialogues!.some(l => l.speaker === "小柒")).toBe(true);
    // 不是一场梦、不是楚光自杀，空间站是夺回不是炸毁
    expect(victory).not.toMatch(/梦醒|自杀|自尽|炸毁空间站/);
    expect(paradise.victoryDialogues!.at(-1)!.text).toMatch(/每一段冒险都有终点/);
    expect(FREE_RECRUITS_AFTER_STAGE["all-27-paradise-215"]).toBeUndefined();
  });

  it("difficulty only adds androids: rookie none; veteran and hardcore share a pair and each get two of their own", () => {
    const count = (d: "rookie" | "veteran" | "hardcore", prefix: string) => applyDifficulty(paradise, d).units.filter(u => u.uid.startsWith(prefix)).length;
    expect(count("rookie", "v27-") + count("rookie", "h27-") + count("rookie", "vo27-")).toBe(0);
    expect(count("veteran", "v27-")).toBe(2);
    expect(count("hardcore", "v27-")).toBe(2);
    expect(count("veteran", "vo27-")).toBe(2);
    expect(count("veteran", "h27-")).toBe(0);
    expect(count("hardcore", "vo27-")).toBe(0);
    expect(count("hardcore", "h27-")).toBe(2);
    for (const d of ["veteran", "hardcore"] as const) {
      const x = applyDifficulty(paradise, d);
      for (const u of x.units.filter(v => /^(v|vo|h)27-/.test(v.uid))) expect(u).toMatchObject({ defId: "celestial_android", faction: "celestials" });
    }
  });
});
