import { describe, expect, it } from "vitest";
import { createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName } from "../../engine/sides";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { hexDistance } from "../../engine/hexMath";
import { ax } from "./mapBuilder";
import { STAGE_23_AKALE_214 as akale, STAGE_23_CROSSED as CROSSED, STAGE_23_GUNS as GUNS } from "./stage23Akale214";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit } from "./stageTestKit";

// 第 23 关只做第 867~869 章阿卡勒首次会战一张图，胜利对白交代到 912（阿卡勒失守、重力井、永夜港广播站、蛇州袭狼州）
const CHAPTER_END = 912;
const GUN_CP = ax(3, 2), BLOCKADE = ax(5, 4), VILLAGE = ax(4, 0);
const TORAN = ["u23-toran-1", "u23-toran-2"];
const BALDWIN = ["u23-37-tank-1", "u23-37-tank-2", "u23-37-beast", "u23-37-at"];
const WOLF = ["u23-wolf-1", "u23-wolf-2"];
const FOLLOW_UP = ["u23-36-wave-1", "u23-36-wave-2", "u23-36-wave-3", "u23-36-wave-beast"];
const burning = (s: GameState) => unit(s, "u23-laobai")!;

describe("stage 23: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules", () => {
    expectStageContracts(akale, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["bianyuan", "laobai"] } });
    expect(akale.era).toBe("214");
    expect(akale.chapterRef).toMatch(/866~912/);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(akale, CHAPTER_END);
  });

  it("forbids wrong-scene people and later units", () => {
    const ids = [...allUnits(akale).map(u => u.defId), ...akale.unlockedUnitIds, ...(akale.enemyProduction ?? []).flatMap(p => p.unitIds)];
    // 骷髅兵团的三号坦克和 FK-1 在里德布尔；铁弩 940、狼蛛 944、沙漠突袭者 885；仆从军、灰变种人佣兵、征服者炮塔是拉文卡与亚文特；215 终局装备
    for (const id of ["alliance_tank_3", "fk1_defender", "greyhound_recon", "spg_155", "iron_crossbow", "spider_drone", "desert_raiders",
      "servant_troops", "grey_mutant_merc", "conqueror_turret", "orbital_shock", "celestial_mech", "enlightenment_turret", "iron_heart_airship", "cloudwing_gunship"]) expect(ids, id).not.toContain(id);
    expect(akale.unlockedUnitIds).toEqual(["exo_infantry", "mortar_squad"]);
    expect(akale.hostileFactions).toEqual(["legion"]);
    expect(factionDisplayName(akale, "legion")).toBe("南方军团第36、37万人队");
    const onMap = new Set(allUnits(akale).map(u => u.generalId).filter(Boolean));
    // 落羽在天上（只喊话）、夜十是无人机侦察、塔兰在永夜港；骷髅兵团的鼹鼠和伊蕾娜在别的战线；巫驮、格里芬已死；海因斯 940 才出场
    for (const id of ["luoyu", "yeshi", "talan", "moles", "irena", "kuangfeng", "chuguang", "laxi", "abusaike", "wutuo", "griffin", "haines", "tier", "heya", "kewei", "salun", "mcclen"]) expect(onMap.has(id), id).toBe(false);
    for (const id of ["wutuo", "griffin", "haines", "moles", "irena", "tier"]) expect(allLines(akale).some(l => l.portraitId === id), id).toBe(false);
    // 火弩只在敌方开局，夺炮后交给婆罗第 11 万人队，玩家始终拿不到
    expect(allUnits(akale).filter(u => u.defId === "huonu_spg").every(u => u.faction === "legion")).toBe(true);
    expect(akale.events!.filter(e => e.defectUnitUids?.length).map(e => e.defectToFaction)).toEqual(["allies"]);
  });
});

describe("stage 23: 867~869 story synchronization", () => {
  it("867: the death corps ambush on the east bank, the 36th's first thousand already across, Toran's guns on the west bank", () => {
    const start = createInitialGameState(akale);
    expect(unit(start, "u23-bianyuan")).toMatchObject({ faction: "alliance", generalId: "bianyuan" });
    expect(start.units.filter(u => u.faction === "alliance" && u.defId === "field_gun_155")).toHaveLength(2);
    const col = (uid: string) => { const x = unit(start, uid)!; return x.q + (x.r - (x.r & 1)) / 2; };
    for (const uid of CROSSED) expect(col(uid), uid).toBeGreaterThanOrEqual(8);
    for (const c of [[11, 5], [13, 5]]) expect(start.tiles.find(t => key(t) === key(ax(c[0], c[1])))!.structure).toMatchObject({ kind: "trench", faction: "alliance" });
    for (const uid of GUNS) expect(unit(start, uid)).toMatchObject({ defId: "huonu_spg", faction: "legion" });
    // 托兰的警卫就守在指挥点里，指挥点不是补兵点
    expect(start.units.find(u => key(u) === key(GUN_CP))).toMatchObject({ uid: TORAN[0], anchor: { radius: 0 } });
    // 燃烧已经摸到炮场边上，婆罗第 11 万人队跟着
    expect(burning(start)).toMatchObject({ defId: "power_armor", generalId: "laobai" });
    expect(Math.min(...GUNS.map(g => Math.abs(unit(start, g)!.r - burning(start).r)))).toBeLessThanOrEqual(1);
    expect(start.units.filter(u => u.faction === "allies" && u.aiOrder?.kind === "follow")).toHaveLength(2);
  });

  it("868: on turn 2 the guns fire six rounds into the east-bank woods (only our side is hit)", () => {
    const s = through(createInitialGameState(akale), 2);
    expect(s.triggeredEvents).toContain("evt-23-barrage");
    expect(unit(s, "u23-bianyuan")!.hp).toBeLessThan(unit(s, "u23-bianyuan")!.maxHp);
    expect(texts(s)).toMatch(/五十二门火弩/);
    expect(akale.events!.find(e => e.id === "evt-23-barrage")!.bombard!.targetFactions).toEqual(["alliance", "allies"]);
  });

  it("868: on turn 3 Luoyu's rockets hit the crossing IFV column; the follow-up wave arrives on turn 4", () => {
    const s3 = through(createInitialGameState(akale), 3);
    expect(s3.triggeredEvents).toContain("evt-23-luoyu");
    expect(unit(s3, CROSSED[2])!.hp).toBeLessThan(unit(s3, CROSSED[2])!.maxHp);
    expect(texts(s3)).toMatch(/诱饵/);
    const s4 = through(s3, 4);
    for (const uid of FOLLOW_UP) expect(unit(s4, uid), uid).toBeDefined();
  });

  it("869: taking the gun command point makes Toran surrender, hands the guns to the 11th, shells the 37th and brings the local armor", () => {
    const start = createInitialGameState(akale);
    const s = capture(start, 3, 2, burning(start));
    expect(s.triggeredEvents).toEqual(expect.arrayContaining(["evt-23-guns", "evt-23-counterfire", "evt-23-armor"]));
    for (const uid of TORAN) expect(unit(s, uid), uid).toBeUndefined();
    for (const uid of GUNS) expect(unit(s, uid), uid).toMatchObject({ faction: "allies" });
    // 倒戈后的火弩仍守在炮场，不被友军 AI 开走
    for (const uid of GUNS) {
      const g = unit(s, uid)!;
      expect(g.anchor, uid).toMatchObject({ ...ax(3, 2) });
      expect(hexDistance(g, g.anchor!), uid).toBeLessThanOrEqual(g.anchor!.radius);
    }
    for (const uid of BALDWIN) expect(unit(s, uid)!.hp, uid).toBeLessThan(unit(s, uid)!.maxHp);
    for (const uid of ["u23-jgl-1", "u23-jgl-2", "u23-tiger-1", "u23-tiger-2"]) expect(unit(s, uid), uid).toMatchObject({ faction: "allies" });
    expect(texts(s)).toMatch(/托兰举起双手/);
    expect(s.triggeredEvents).not.toContain("evt-23-blockade");
  });

  it("869: the blockade only breaks after the guns; then Baldwin pulls the 37th out (withdrawn, not killed)", () => {
    const early = capture(createInitialGameState(akale), 5, 4);
    expect(early.triggeredEvents).not.toContain("evt-23-blockade");
    for (const uid of BALDWIN) expect(unit(early, uid), uid).toBeDefined();
    const start = createInitialGameState(akale);
    const guns = capture(start, 3, 2, burning(start));
    const s = capture(guns, 5, 4, unit(guns, "u23-fangchang")!);
    expect(s.triggeredEvents).toContain("evt-23-blockade");
    for (const uid of BALDWIN) expect(unit(s, uid), uid).toBeUndefined();
    expect(texts(s)).toMatch(/鲍德温/);
  });

  it("869: storming the command village after the blockade makes Wolf and the crossed 36th surrender and ends their reinforcements", () => {
    const start = createInitialGameState(akale);
    const guns = capture(through(start, 4), 3, 2, burning(start));
    const blockade = capture(guns, 5, 4, unit(guns, "u23-fangchang")!);
    const s = capture(blockade, 4, 0, unit(blockade, "u23-laobai")!);
    expect(s.triggeredEvents).toContain("evt-23-wolf");
    for (const uid of [...WOLF, ...CROSSED, ...FOLLOW_UP]) expect(unit(s, uid), uid).toBeUndefined();
    expect(texts(s)).toMatch(/白旗/);
    expect(akale.events!.find(e => e.id === "evt-23-wolf")!.endProductionFactions).toEqual(["legion"]);
  });

  it("victory needs the command point, the blockade and the village in story order; the crossed thousand is optional", () => {
    const main = akale.objectives.find(o => o.id === "obj-23-akale")!;
    expect(main).toMatchObject({ type: "capture", targetCoords: [GUN_CP, BLOCKADE, VILLAGE], afterEventIds: ["evt-23-guns", "evt-23-blockade", "evt-23-wolf"] });
    expect(akale.objectives.find(o => o.id === "obj-23-crossed")).toMatchObject({ optional: true, type: "eliminate", targetUnitUids: CROSSED });
    const start = createInitialGameState(akale);
    const held: GameState = { ...start, tiles: start.tiles.map(t => [key(GUN_CP), key(BLOCKADE), key(VILLAGE)].includes(key(t)) ? { ...t, owner: "alliance" as const } : t) };
    const done = (s: GameState, extra: string[] = []) => objectiveProgress(main, s.scenario, s.tiles, s.units, s.turn, [...s.triggeredEvents, ...extra]).done;
    expect(done(held)).toBe(false);
    expect(done(held, ["evt-23-guns", "evt-23-blockade", "evt-23-wolf"])).toBe(true);
    const victory = akale.victoryDialogues!.map(l => l.text).join("");
    for (const word of [/六千多人/, /死剂/, /边缘划水战死/, /重力井/, /永夜港广播站/, /蛇州/]) expect(victory).toMatch(word);
    // 塔兰在胜利对白里出场，通关后入伍
    expect(akale.victoryDialogues!.some(l => l.portraitId === "talan")).toBe(true);
    expect(FREE_RECRUITS_AFTER_STAGE["all-23-boarcounter-214"]).toEqual(["talan"]);
  });

  it("veteran and hardcore extras are in the enemy zone and differ between the two tiers", () => {
    const vet = applyDifficulty(akale, "veteran");
    const hc = applyDifficulty(akale, "hardcore");
    expect(vet.units.some(u => u.uid === "vo23-1")).toBe(true);
    expect(vet.units.some(u => u.uid.startsWith("h23-"))).toBe(false);
    expect(hc.units.filter(u => u.uid.startsWith("h23-"))).toHaveLength(3);
    expect(hc.units.some(u => u.uid === "vo23-1")).toBe(false);
  });
});
