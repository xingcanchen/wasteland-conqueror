import { describe, expect, it } from "vitest";
import { UNIT_DEFS } from "../roster";
import { createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName } from "../../engine/sides";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { ax } from "./mapBuilder";
import { STAGE_22_LEEDSBOUR_214 as rail, STAGE_22_RELIEF as RELIEF } from "./stage22Leedsbour214";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 第 22 关只做第 861 章林田缓坡一张图，胜利对白交代到 865（雄狮城陷落、骷髅全灭、伊舍尔重建第 3 万人队）
const CHAPTER_END = 865;

describe("stage 22: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules", () => {
    expectStageContracts(rail, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["moles", "irena"] } });
    expect(rail.era).toBe("214");
    expect(rail.chapterRef).toMatch(/803~865/);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(rail, CHAPTER_END);
  });

  it("forbids wrong-scene people and later units (brief §11)", () => {
    const ids = [...allUnits(rail).map(u => u.defId), ...rail.unlockedUnitIds, ...(rail.enemyProduction ?? []).flatMap(p => p.unitIds)];
    // 猛兽 869 才有名字、铁弩 940、沙漠突袭者 885、狼蛛 944；215 终局装备；飞艇在雄狮城那条轴线；云蜓无证
    for (const id of ["beast_ifv", "iron_crossbow", "desert_raiders", "spider_drone", "orbital_shock", "celestial_mech", "enlightenment_turret",
      "iron_heart_airship", "cloudwing_gunship", "alliance_tank_2", "alliance_tank_2b", "aa_quad_truck", "legion_quad_aa", "field_gun_155", "spg_155"]) expect(ids, id).not.toContain(id);
    // 火弩只在敌方，玩家不能造
    expect(allUnits(rail).filter(u => u.defId === "huonu_spg").every(u => u.faction === "legion")).toBe(true);
    expect(rail.unlockedUnitIds).toEqual(["exo_infantry", "mortar_squad"]);
    expect(rail.hostileFactions).toEqual(["legion"]);
    expect(factionDisplayName(rail, "legion")).toBe("南方军团第34万人队");
    const onMap = new Set(allUnits(rail).map(u => u.generalId).filter(Boolean));
    // 老白在别线伏击后撤走；方长不重复刷；夜十狂风是别线侦察；楚光在后方；拉西独立带猛犸军；阿布赛克在天都；巫驮 848 已死；格里芬 498 已死；海因斯 940 才出场；提尔在后方
    for (const id of ["laobai", "fangchang", "yeshi", "kuangfeng", "chuguang", "laxi", "abusaike", "wutuo", "griffin", "haines", "tier", "heya", "talan", "kewei", "salun", "mcclen"]) expect(onMap.has(id), id).toBe(false);
    for (const id of ["wutuo", "griffin", "haines", "laxi", "abusaike", "tier"]) expect(allLines(rail).some(l => l.portraitId === id), id).toBe(false);
    // 炮兵是撤走，不是投降或倒戈；整关没人倒戈
    expect(rail.events!.some(e => e.defectToFaction || e.defectGeneralId || e.surrenderUnitUids?.length || e.surrenderFactions?.length)).toBe(false);
    expect(UNIT_DEFS.alliance_tank_3.minEra).toBe("214");
  });
});

describe("stage 22: 861 story synchronization", () => {
  it("860~861: the skulls open with third tanks, chimeras, exos and an FK-1; the 34th holds the trench belt with guns behind", () => {
    const start = createInitialGameState(rail);
    expect(unit(start, "u22-moles")).toMatchObject({ defId: "alliance_tank_3", generalId: "moles" });
    expect(unit(start, "u22-irena")).toMatchObject({ defId: "exo_infantry", generalId: "irena" });
    const mine = start.units.filter(u => u.faction === "alliance").map(u => u.defId);
    expect(mine.filter(d => d === "alliance_tank_3")).toHaveLength(3);
    expect(mine).toContain("fk1_defender");
    expect(start.units.filter(u => u.defId === "huonu_spg").map(u => key(u)).sort()).toEqual([key(ax(4, 2)), key(ax(11, 2))].sort());
    for (const c of [[4, 5], [6, 5], [10, 5], [12, 5]]) expect(start.tiles.find(t => key(t) === key(ax(c[0], c[1])))!.structure).toMatchObject({ kind: "trench", faction: "legion" });
    // 补兵从北侧收拢点出，收拢点开局空着
    expect(start.units.some(u => key(u) === key(ax(8, 1)))).toBe(false);
  });

  it("861: on turn 2 a 200mm shell kills Moles's tank and Irena takes command; no line for a dead Moles", () => {
    const s = through(createInitialGameState(rail), 2);
    expect(s.triggeredEvents).toContain("evt-22-moles");
    expect(unit(s, "u22-moles")).toBeUndefined();
    expect(texts(s)).toMatch(/炮塔整个掀了起来/);
    expect(texts(s)).toMatch(/全团听我指挥/);
    const early = through(without(createInitialGameState(rail), "u22-moles"), 2);
    expect(texts(early)).not.toMatch(/炮塔整个掀了起来/);
  });

  it("861: Luoyu's Thunder flies in on turn 3 and leaves alive on turn 6 escorting the damaged wingman", () => {
    const s3 = through(createInitialGameState(rail), 3);
    expect(unit(s3, "u22-luoyu")).toMatchObject({ defId: "thunder_fighter", faction: "alliance", generalId: "luoyu" });
    const s6 = through(s3, 6);
    expect(unit(s6, "u22-luoyu")).toBeUndefined();
    expect(s6.triggeredEvents).toContain("evt-22-air-home");
    // 第 22 关通关后落羽入伍
    expect(FREE_RECRUITS_AFTER_STAGE["all-22-leedsbour-214"]).toEqual(["luoyu"]);
  });

  it("861: breaking the central trench sends the guns north (withdrawn, not killed) and brings Yokale's 11th to take over the search", () => {
    const s = capture(createInitialGameState(rail), 8, 5);
    expect(s.triggeredEvents).toEqual(expect.arrayContaining(["evt-22-guns-out", "evt-22-yokale"]));
    for (const uid of ["u22-huonu-w", "u22-huonu-e"]) expect(unit(s, uid), uid).toBeUndefined();
    for (const uid of ["u22-11th-1", "u22-11th-2", "u22-11th-3"]) expect(unit(s, uid)).toMatchObject({ faction: "allies", aiOrder: { kind: "attack" } });
    expect(texts(s)).toMatch(/约卡勒/);
  });

  it("861: the 34th's relief comes on turn 4; Wenzi's 39 planes strafe it on turn 8 with guns only", () => {
    const s4 = through(createInitialGameState(rail), 4);
    for (const uid of RELIEF) expect(unit(s4, uid), uid).toBeDefined();
    const s8 = through(s4, 8);
    expect(s8.triggeredEvents).toContain("evt-22-mosquito");
    for (const uid of RELIEF) expect(unit(s8, uid)!.hp, uid).toBeLessThan(unit(s8, uid)!.maxHp);
    expect(rail.events!.find(e => e.id === "evt-22-mosquito")!.bombard).toMatchObject({ targetFactions: ["legion"], targetUnitUids: RELIEF });
  });

  it("victory needs the two gun positions and the rally point, after the guns pulled out; the relief is optional", () => {
    const main = rail.objectives.find(o => o.id === "obj-22-rail")!;
    expect(main).toMatchObject({ type: "capture", targetCoords: [ax(4, 2), ax(11, 2), ax(8, 1)], afterEventIds: ["evt-22-guns-out"] });
    expect(rail.objectives.find(o => o.id === "obj-22-relief")).toMatchObject({ optional: true, type: "eliminate" });
    const start = createInitialGameState(rail);
    const held: GameState = { ...start, tiles: start.tiles.map(t => [key(ax(4, 2)), key(ax(11, 2)), key(ax(8, 1))].includes(key(t)) ? { ...t, owner: "alliance" as const } : t) };
    const done = (s: GameState, extra: string[] = []) => objectiveProgress(main, s.scenario, s.tiles, s.units, s.turn, [...s.triggeredEvents, ...extra]).done;
    expect(done(held)).toBe(false);
    expect(done(held, ["evt-22-guns-out"])).toBe(true);
    // 婆罗第 11 万人队占下的炮位同样算
    const allied = { ...held, tiles: held.tiles.map(t => key(t) === key(ax(11, 2)) ? { ...t, owner: "allies" as const } : t) };
    expect(done(allied, ["evt-22-guns-out"])).toBe(true);
    const victory = rail.victoryDialogues!.map(l => l.text).join("");
    for (const word of [/雄狮城/, /尤多诺/, /列车炮/, /昆西/, /白磷/, /第36万人队/, /伊舍尔/]) expect(victory).toMatch(word);
  });

  it("veteran and hardcore extras are in the enemy zone and differ between the two tiers", () => {
    const vet = applyDifficulty(rail, "veteran");
    const hc = applyDifficulty(rail, "hardcore");
    expect(vet.units.some(u => u.uid === "vo22-1")).toBe(true);
    expect(vet.units.some(u => u.uid === "h22-1")).toBe(false);
    expect(hc.units.some(u => u.uid === "h22-1")).toBe(true);
    expect(hc.units.some(u => u.uid === "vo22-1")).toBe(false);
  });
});
