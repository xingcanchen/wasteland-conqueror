import { describe, expect, it } from "vitest";
import { createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName } from "../../engine/sides";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { ax } from "./mapBuilder";
import { STAGE_25_AVENT_215 as avent, STAGE_25_COUNTERS as COUNTERS, STAGE_25_FRONT as FRONT, STAGE_25_INNER_GUARD as INNER_GUARD } from "./stage25Avent215";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 第 25 关只做第 964~966 章亚文特南入口一张图，胜利对白交代到 986（太空队接近坟场，不抢第 26 关）
const CHAPTER_END = 986;
const GATE = ax(8, 4), RALLY = ax(8, 2), INNER = ax(8, 1);
const tank = (s: GameState) => unit(s, "u25-moles")!;
const legion = (s: GameState) => s.units.filter(u => u.faction === "legion");

describe("stage 25: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules (the main map is February 215)", () => {
    expectStageContracts(avent, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["bianyuan", "moles"] } });
    expect(avent.era).toBe("215");
    expect(avent.chapterRef).toMatch(/948~986/);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(avent, CHAPTER_END);
  });

  it("forbids wrong-scene people and gear: no Tier on the map, no Haines, no tanks left in the south (brief §11)", () => {
    const ids = [...allUnits(avent).map(u => u.defId), ...avent.unlockedUnitIds, ...(avent.enemyProduction ?? []).flatMap(p => p.unitIds)];
    // 215 终局装备、铁弩亲卫、飞艇和空军都在场外；南方的坦克已经耗尽；狼蛛不是掘壕机械；火弩没证据在南门
    for (const id of ["orbital_shock", "celestial_mech", "enlightenment_turret", "iron_crossbow", "iron_heart_airship", "thunder_fighter", "dagger_fighter",
      "cloudwing_gunship", "spider_drone", "conqueror_5", "conqueror_10", "conqueror_turret", "huonu_spg", "plague_champion", "nightmare_armor", "servant_troops"]) expect(ids, id).not.toContain(id);
    expect(avent.unlockedUnitIds).toEqual(["exo_infantry", "mortar_squad"]);
    expect(avent.hostileFactions).toEqual(["legion"]);
    expect(factionDisplayName(avent, "legion")).toBe("南方军团第200万人队");
    const onMap = new Set(allUnits(avent).map(u => u.generalId).filter(Boolean));
    // 提尔在塔里失控、老白在塔里杀他、落羽在天上；海因斯没证据在亚文特；拉西、伊舍尔 959 前已死；楚光、战地佬、泉水不在南门
    for (const id of ["tier", "laobai", "luoyu", "haines", "laxi", "wutuo", "griffin", "chuguang", "zhandilao", "quanshui", "talan", "fangchang", "abusaike", "heya"]) expect(onMap.has(id), id).toBe(false);
    // 提尔的常服立绘不能拿来当失控体；死人不说话
    for (const id of ["tier", "haines", "laxi", "wutuo", "griffin", "luoyu"]) expect(allLines(avent).some(l => l.portraitId === id), id).toBe(false);
    for (const name of ["提尔", "马丁", "奥古斯", "鲍德温", "昆西", "杰弗里"]) expect(allLines(avent).some(l => l.speaker === name), name).toBe(false);
    // 停在太空队接近坟场，不提前写第 26 关的战斗
    expect(avent.victoryDialogues!.at(-1)!.text).toMatch(/太空坟场/);
    expect(allLines(avent).map(l => l.text).join("")).not.toMatch(/13号.*(攻下|打下|胜利)/);
  });
});

describe("stage 25: 964~966 story synchronization", () => {
  it("964: the five-day siege trench is already dug; the death corps sits in it, the skulls behind; the 200th holds trenches and bunkers", () => {
    const start = createInitialGameState(avent);
    for (const c of [[4, 7], [7, 7], [10, 7], [13, 7]]) expect(start.tiles.find(t => key(t) === key(ax(c[0], c[1])))!.structure).toMatchObject({ kind: "trench", faction: "alliance" });
    for (const c of [[5, 5], [8, 5], [11, 5]]) expect(start.tiles.find(t => key(t) === key(ax(c[0], c[1])))!.structure).toMatchObject({ kind: "trench", faction: "legion" });
    for (const c of [[5, 3], [10, 3]]) expect(start.tiles.find(t => key(t) === key(ax(c[0], c[1])))!.structure).toMatchObject({ kind: "bunker", faction: "legion" });
    expect(unit(start, "u25-bianyuan")).toMatchObject({ generalId: "bianyuan", faction: "alliance" });
    expect(start.tiles.find(t => key(t) === key(unit(start, "u25-bianyuan")!))!.structure?.kind).toBe("trench");
    expect(tank(start)).toMatchObject({ defId: "alliance_tank_3", generalId: "moles" });
    expect(unit(start, "u25-irena")).toMatchObject({ generalId: "irena" });
    // 南门、集合点、内城通路口都有人守，敌人只从两片内城区调预备队
    for (const c of [GATE, RALLY, INNER]) expect(start.units.find(u => key(u) === key(c))?.anchor?.radius, key(c)).toBe(0);
  });

  it("964: on turn 2 the barrage lifts and bulldozers push sandbags forward (only the 200th is hit)", () => {
    const s = through(createInitialGameState(avent), 2);
    expect(s.triggeredEvents).toContain("evt-25-dozers");
    expect(texts(s)).toMatch(/推土机托着沙袋/);
    expect(unit(s, "u25-trench-c")!.hp).toBeLessThan(unit(s, "u25-trench-c")!.maxHp);
    expect(avent.events!.find(e => e.id === "evt-25-dozers")!.bombard!.targetFactions).toEqual(["legion"]);
  });

  it("964: breaking the south gate makes the front three thousand lay down arms; Quincy is taken and meets Irena again — but not if he already fell", () => {
    const start = createInitialGameState(avent);
    const s = capture(start, 8, 4, tank(start));
    expect(s.triggeredEvents).toContain("evt-25-gate");
    for (const uid of FRONT) expect(unit(s, uid), uid).toBeUndefined();
    expect(texts(s)).toMatch(/昆西也被俘了/);
    expect(texts(s)).toMatch(/上回放了你/);
    for (const uid of INNER_GUARD) expect(unit(s, uid), uid).toBeDefined();
    const fallen = without(createInitialGameState(avent), "u25-quincy");
    const t = capture(fallen, 8, 4, tank(fallen));
    expect(texts(t)).not.toMatch(/昆西/);
  });

  it("965: the 200th counterattacks twice from inside the city", () => {
    const s4 = through(createInitialGameState(avent), 4);
    for (const uid of COUNTERS.slice(0, 4)) expect(unit(s4, uid), uid).toBeDefined();
    const s6 = through(s4, 6);
    for (const uid of COUNTERS) expect(unit(s6, uid), uid).toBeDefined();
    for (const e of avent.events!.filter(x => x.trigger === "turn" && x.spawnUnits)) for (const u of e.spawnUnits!) expect(u.r, u.uid).toBeLessThanOrEqual(1);
  });

  it("965: taking the rally point after the gate ends the counterattack; then Tier loses control and the tentacles hit everyone nearby", () => {
    const start = createInitialGameState(avent);
    const early = capture(start, 8, 2, tank(start));
    expect(early.triggeredEvents).not.toContain("evt-25-rally");
    const gate = capture(start, 8, 4, tank(start));
    // 让一队我方步兵站到触须扫到的格子上
    const near: GameState = { ...gate, units: gate.units.map(u => u.uid === "u25-irena" ? { ...u, ...ax(7, 2) } : u).filter(u => key(u) !== key(ax(7, 2)) || u.uid === "u25-irena") };
    const s = capture(near, 8, 2, unit(near, "u25-moles")!);
    expect(s.triggeredEvents).toEqual(expect.arrayContaining(["evt-25-rally", "evt-25-gaia"]));
    expect(texts(s)).toMatch(/弃舱坠落/);
    expect(texts(s)).toMatch(/马丁/);
    const gaia = avent.events!.find(e => e.id === "evt-25-gaia")!;
    expect(gaia.bombard!.targetFactions).toBeUndefined();
    expect(unit(s, "u25-irena")!.hp).toBeLessThan(unit(s, "u25-irena")!.maxHp);
    expect(unit(s, "u25-reserve-1")!.hp).toBeLessThan(unit(s, "u25-reserve-1")!.maxHp);
    // 提尔不上图
    expect(s.units.some(u => u.generalId === "tier")).toBe(false);
  });

  it("966: reaching the inner road after the monster appears makes Baldwin cease fire — the whole 200th surrenders, production stops, the battle is won", () => {
    const start = createInitialGameState(avent);
    const gate = capture(through(start, 6), 8, 4, tank(start));
    const rally = capture(gate, 8, 2, unit(gate, "u25-moles")!);
    const s = capture(rally, 8, 1, unit(rally, "u25-moles")!);
    expect(s.triggeredEvents).toContain("evt-25-ceasefire");
    expect(legion(s)).toHaveLength(0);
    expect(texts(s)).toMatch(/鲍德温主动停火/);
    expect(avent.events!.find(e => e.id === "evt-25-ceasefire")).toMatchObject({ surrenderFactions: ["legion"], endProductionFactions: ["legion"] });
    expect(s.outcome).toBe("victory");
  });

  it("victory needs the gate, the rally point and the inner road in story order; nobody has to be killed", () => {
    const main = avent.objectives.find(o => o.id === "obj-25-avent")!;
    expect(main).toMatchObject({ type: "capture", targetCoords: [GATE, RALLY, INNER], afterEventIds: ["evt-25-gate", "evt-25-rally", "evt-25-ceasefire"] });
    expect(avent.objectives.some(o => o.type === "eliminate")).toBe(false);
    const start = createInitialGameState(avent);
    const held: GameState = { ...start, tiles: start.tiles.map(t => [key(GATE), key(RALLY), key(INNER)].includes(key(t)) ? { ...t, owner: "alliance" as const } : t) };
    const done = (s: GameState, extra: string[] = []) => objectiveProgress(main, s.scenario, s.tiles, s.units, s.turn, [...s.triggeredEvents, ...extra]).done;
    expect(done(held)).toBe(false);
    expect(done(held, ["evt-25-gate", "evt-25-rally", "evt-25-ceasefire"])).toBe(true);
    const victory = avent.victoryDialogues!.map(l => l.text).join("");
    for (const word of [/落羽/, /鱼叉/, /第68层/, /老白杀了提尔/, /杰弗里/, /科研船/, /天人/, /盖亚之种/, /近轨平台/]) expect(victory).toMatch(word);
    expect(FREE_RECRUITS_AFTER_STAGE["all-25-avent-214"]).toBeUndefined();
  });

  it("veteran extras are in the enemy zone and only on veteran", () => {
    const vet = applyDifficulty(avent, "veteran");
    const hc = applyDifficulty(avent, "hardcore");
    expect(vet.units.filter(u => u.uid.startsWith("vo25-"))).toHaveLength(2);
    expect(hc.units.some(u => u.uid.startsWith("vo25-"))).toBe(false);
  });
});
