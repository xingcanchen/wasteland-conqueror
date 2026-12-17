import { describe, expect, it } from "vitest";
import { createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName } from "../../engine/sides";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { ax } from "./mapBuilder";
import { STAGE_26_GUARDS as GUARDS, STAGE_26_HIVES as HIVES, STAGE_26_OUTER_MECHS as OUTER_MECHS, STAGE_26_RESERVES as RESERVES,
  STAGE_26_VAULT13_215 as vault } from "./stage26Vault13215";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 第 26 关只做第 1047~1048 章 13 号避难所地表一张图，胜利对白停在 1048 清晨（燃烧兵团还在拉格朗日点，不抢第 27 关）
const CHAPTER_END = 1048;
const N_OUTER = ax(5, 2), S_OUTER = ax(11, 8), N_SECOND = ax(8, 3), S_SECOND = ax(8, 7), GATE = ax(8, 5), DISPATCH = ax(12, 5);
const moles = (s: GameState) => unit(s, "u26-moles")!;
const celestials = (s: GameState) => s.units.filter(u => u.faction === "celestials");
const owned = (s: GameState, ...coords: { q: number; r: number }[]): GameState =>
  ({ ...s, tiles: s.tiles.map(t => coords.some(c => key(c) === key(t)) ? { ...t, owner: "alliance" as const } : t) });

describe("stage 26: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules (the main map is one night in 215)", () => {
    expectStageContracts(vault, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["moles", "bianyuan"] } });
    expect(vault.era).toBe("215");
    expect(vault.chapterRef).toMatch(/987~1048/);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(vault, CHAPTER_END);
  });

  it("after the 'Heavenly Thunder' only machines are left: no living troops or mutants, no Albatross, no tank 3 renamed as tank 4 (brief §11)", () => {
    const enemy = allUnits(vault).filter(u => u.faction !== "alliance");
    expect(new Set(enemy.map(u => u.faction))).toEqual(new Set(["celestials"]));
    expect(new Set(enemy.map(u => u.defId))).toEqual(new Set(["celestial_mech", "celestial_android", "enlightenment_turret"]));
    expect(vault.enemyProduction!.flatMap(p => p.unitIds)).toEqual(["celestial_android"]);
    const ids = [...allUnits(vault).map(u => u.defId), ...vault.unlockedUnitIds, ...vault.unlockedEliteIds];
    for (const id of ["orbital_shock", "alliance_tank_3", "spider_drone", "iron_heart_airship", "orca_gunship", "batwing", "mutant_gunner", "grey_mutant_merc", "power_armor"]) expect(ids, id).not.toContain(id);
    expect(allUnits(vault).filter(u => u.defId === "alliance_tank_4").every(u => u.faction === "alliance")).toBe(true);
    expect(vault.hostileFactions).toEqual(["celestials"]);
    expect(factionDisplayName(vault, "celestials")).toBe("启蒙会—天人地表防卫军");
    // 燃烧在拉格朗日点、楚光在后方、战地佬在政治线、赫娅在搞科研；归墟被关在地下，最后活着被押出来
    const onMap = new Set(allUnits(vault).map(u => u.generalId).filter(Boolean));
    for (const id of ["laobai", "fangchang", "kuangfeng", "yeshi", "chuguang", "zhandilao", "heya", "yinfang", "banshou", "guixu", "shengzi", "orion_ai"]) expect(onMap.has(id), id).toBe(false);
    expect(allLines(vault).some(l => l.portraitId === "guixu")).toBe(false);
    for (const name of ["庄岚", "医学奇迹", "冯志恒", "天启", "芒格", "卢墨"]) expect(allLines(vault).some(l => l.speaker === name), name).toBe(false);
  });

  it("the 'Heavenly Thunder' is the alliance's one-shot strike before the map: nobody intercepts it, and no event ever hits our side", () => {
    expect(allLines(vault).map(l => l.text).join("")).not.toMatch(/拦截/);
    for (const e of vault.events!.filter(x => x.bombard)) expect(e.bombard!.targetFactions, e.id).toEqual(["celestials"]);
    // 机器照旧命令打到最后：没有整国投降，也没有人撤走
    for (const e of vault.events!) {
      expect(e.surrenderFactions, e.id).toBeUndefined();
      expect(e.surrenderUnitUids, e.id).toBeUndefined();
      expect(e.withdrawUnitUids, e.id).toBeUndefined();
    }
  });

  it("Moles rides a Chimera (1047), Tianhong and the Morton copy wear human-sized combat bionics, not three-metre mechs", () => {
    const start = createInitialGameState(vault);
    expect(moles(start)).toMatchObject({ defId: "chimera_ifv", generalId: "moles" });
    expect(unit(start, "u26-bianyuan")).toMatchObject({ defId: "tamed_deathclaw", generalId: "bianyuan" });
    expect(unit(start, "u26-talan")).toMatchObject({ defId: "desert_raiders", generalId: "talan" });
    expect(unit(start, "u26-tianhong")).toMatchObject({ defId: "celestial_android", generalId: "tianhong", faction: "celestials" });
    expect(unit(start, "u26-morton")).toMatchObject({ defId: "celestial_android", generalId: "morton", faction: "celestials" });
    // 骷髅兵团在北面，死亡和沙漠兵团在南面
    for (const id of ["u26-moles", "u26-tank-1", "u26-tank-2", "u26-tank-3"]) expect(unit(start, id)!.r, id).toBeLessThanOrEqual(1);
    for (const id of ["u26-bianyuan", "u26-rider-1", "u26-rider-2", "u26-talan"]) expect(unit(start, id)!.r, id).toBeGreaterThanOrEqual(9);
    // 每条防线的据点开局都有守军钉在格子上；回收调度点空着，仿生兵从那里调出来
    for (const c of [N_OUTER, S_OUTER, N_SECOND, S_SECOND, GATE]) expect(start.units.find(u => key(u) === key(c))?.anchor?.radius, key(c)).toBe(0);
    expect(start.units.some(u => key(u) === key(DISPATCH))).toBe(false);
  });
});

describe("stage 26: 1047~1048 story synchronization", () => {
  it("turn 2: the Thunder jets drop two EMP missiles on the outer lines (enemy only)", () => {
    const s = through(createInitialGameState(vault), 2);
    expect(s.triggeredEvents).toContain("evt-26-thunder");
    expect(texts(s)).toMatch(/EMP导弹/);
    for (const uid of OUTER_MECHS) expect(unit(s, uid)!.hp, uid).toBeLessThan(unit(s, uid)!.maxHp);
    expect(moles(s).hp).toBe(moles(s).maxHp);
  });

  it("the first outer line to fall brings the South Sea cruiser's EMP: both drone hives go down, and it only happens once", () => {
    const start = createInitialGameState(vault);
    const s = capture(start, 5, 2, moles(start));
    expect(s.triggeredEvents).toEqual(expect.arrayContaining(["evt-26-cruiser-n", "evt-26-drones-n"]));
    expect(texts(s)).toMatch(/南海联盟的导弹巡洋舰/);
    expect(texts(s)).toMatch(/雨点/);
    for (const uid of HIVES) expect(unit(s, uid), uid).toBeUndefined();
    // 后撤的战甲也挨了脉冲（仿生兵不挨），我方不受影响
    for (const uid of ["u26-ns-mech-1", "u26-ss-mech"]) expect(unit(s, uid)!.hp, uid).toBeLessThan(unit(s, uid)!.maxHp);
    expect(unit(s, "u26-ss-hold")!.hp).toBe(unit(s, "u26-ss-hold")!.maxHp);
    const t = capture(s, 11, 8, unit(s, "u26-bianyuan")!);
    expect(t.triggeredEvents).not.toContain("evt-26-cruiser-s");
    expect(t.triggeredEvents).not.toContain("evt-26-drones-s");
    expect(texts(t)).not.toMatch(/巡洋舰|雨点/);
    // 南线先破也一样
    const south = capture(start, 11, 8, unit(start, "u26-bianyuan")!);
    expect(south.triggeredEvents).toEqual(expect.arrayContaining(["evt-26-cruiser-s", "evt-26-drones-s"]));
    for (const uid of HIVES) expect(unit(south, uid), uid).toBeUndefined();
  });

  it("the recycling dispatch point sends mechs to the second lines on turns 4 and 8 — unless it has already been taken, which also stops production", () => {
    const s4 = through(createInitialGameState(vault), 4);
    for (const uid of RESERVES.slice(0, 2)) expect(unit(s4, uid), uid).toBeDefined();
    const s8 = through(s4, 8);
    for (const uid of RESERVES) expect(unit(s8, uid), uid).toBeDefined();
    const start = createInitialGameState(vault);
    const taken = capture(start, 12, 5, unit(start, "u26-talan")!);
    expect(taken.triggeredEvents).toContain("evt-26-dispatch");
    const later = through(taken, 8);
    for (const uid of RESERVES) expect(unit(later, uid), uid).toBeUndefined();
    expect(vault.events!.find(e => e.id === "evt-26-dispatch")).toMatchObject({ endProductionFactions: ["celestials"] });
  });

  it("both second lines broken: the deathclaw riders charge, Tianhong leads Morton's guard forward and roars — only while he still stands", () => {
    const start = createInitialGameState(vault);
    const south = capture(start, 8, 7, unit(start, "u26-bianyuan")!);
    expect(texts(south)).toMatch(/准备战斗/);
    expect(south.triggeredEvents).not.toContain("evt-26-breach");
    const s = capture(south, 8, 3, unit(south, "u26-moles")!);
    expect(s.triggeredEvents).toEqual(expect.arrayContaining(["evt-26-second-n", "evt-26-breach"]));
    expect(texts(s)).toMatch(/蓝地鼠|屠杀殆尽/);
    expect(texts(s)).toMatch(/刷BOSS/);
    for (const uid of GUARDS) expect(unit(s, uid), uid).toBeDefined();
    const headless = without(createInitialGameState(vault), "u26-tianhong");
    const t = capture(capture(headless, 8, 7, unit(headless, "u26-bianyuan")!), 8, 3, unit(headless, "u26-moles")!);
    expect(t.triggeredEvents).toContain("evt-26-breach");
    expect(texts(t)).not.toMatch(/屠杀殆尽|刷BOSS/);
    expect(texts(t)).toMatch(/亲卫照着/);
  });

  it("the gate plaza only counts after the breach; victory also needs Tianhong and the Morton copy destroyed — the machines never surrender", () => {
    const start = createInitialGameState(vault);
    const early = capture(start, 8, 5, moles(start));
    expect(early.triggeredEvents).not.toContain("evt-26-gate");
    const lines = vault.objectives.find(o => o.id === "obj-26-lines")!;
    expect(lines).toMatchObject({ type: "capture", targetCoords: [N_OUTER, S_OUTER, N_SECOND, S_SECOND, GATE], afterEventIds: ["evt-26-breach", "evt-26-gate"] });
    const bosses = vault.objectives.find(o => o.id === "obj-26-commanders")!;
    expect(bosses).toMatchObject({ type: "eliminate", targetUnitUids: ["u26-tianhong", "u26-morton"] });
    expect(vault.objectives.find(o => o.id === "obj-26-dispatch")).toMatchObject({ optional: true, targetCoords: [DISPATCH] });
    const held = owned(start, N_OUTER, S_OUTER, N_SECOND, S_SECOND, GATE);
    const done = (o: typeof lines, s: GameState, extra: string[] = []) => objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, [...s.triggeredEvents, ...extra]).done;
    expect(done(lines, held)).toBe(false);
    expect(done(lines, held, ["evt-26-breach", "evt-26-gate"])).toBe(true);
    expect(done(bosses, held)).toBe(false);
    expect(done(bosses, without(held, "u26-tianhong", "u26-morton"))).toBe(true);
    // 真打一遍：二线全破、广场拿下、两具躯壳都拆了才赢；其余机器还在图上也算赢
    const s1 = capture(capture(start, 8, 7, unit(start, "u26-bianyuan")!), 8, 3, moles(start));
    const s2 = capture(capture(s1, 5, 2, unit(s1, "u26-tank-1")!), 11, 8, unit(s1, "u26-rider-2")!);
    const s3 = capture(without(s2, "u26-tianhong", "u26-morton"), 8, 5, unit(s2, "u26-rider-1")!);
    expect(s3.triggeredEvents).toContain("evt-26-gate");
    expect(s3.outcome).toBe("victory");
    expect(celestials(s3).length).toBeGreaterThan(0);
  });

  it("victory recap: Talan takes Tianhong's head, Bianyuan answers the Morton copy, twenty thousand casualties, the First Army, scavengers, Guixu led out alive, and the Burning Corps still in space", () => {
    const victory = vault.victoryDialogues!.map(l => l.text).join("");
    for (const word of [/塔兰/, /边缘划水/, /两个世纪/, /两万/, /1\.1万/, /第一军/, /黑箱/, /拾荒者/, /归墟/, /拉格朗日点/]) expect(victory).toMatch(word);
    // 死了的不再开口
    expect(vault.victoryDialogues!.some(l => l.portraitId === "tianhong" || l.portraitId === "morton")).toBe(false);
    expect(vault.victoryDialogues!.at(-1)!.text).toMatch(/还没打完/);
    for (const l of allLines(vault)) expect(l.text).not.toMatch(/格式化|老白熔穿|拉格朗日.*(攻下|拿下|胜利)/);
    expect(FREE_RECRUITS_AFTER_STAGE["all-26-vault13-215"]).toBeUndefined();
  });

  it("veteran and hardcore each get their own two androids; rookie gets none", () => {
    const vet = applyDifficulty(vault, "veteran");
    const hc = applyDifficulty(vault, "hardcore");
    const rookie = applyDifficulty(vault, "rookie");
    expect(vet.units.filter(u => u.uid.startsWith("v26-"))).toHaveLength(2);
    expect(vet.units.some(u => u.uid.startsWith("h26-"))).toBe(false);
    expect(hc.units.filter(u => u.uid.startsWith("h26-"))).toHaveLength(2);
    expect(hc.units.some(u => u.uid.startsWith("v26-"))).toBe(false);
    expect(rookie.units.some(u => /^[vh]26-/.test(u.uid))).toBe(false);
    for (const u of [...vet.units, ...hc.units].filter(x => /^[vh]26-/.test(x.uid))) expect(u).toMatchObject({ defId: "celestial_android", faction: "celestials" });
  });
});
