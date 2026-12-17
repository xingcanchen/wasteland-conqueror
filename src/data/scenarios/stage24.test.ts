import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS, CAMPAIGN_FACTION_LINES, THEATER_META } from "../campaignCatalog";
import { createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName } from "../../engine/sides";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { ax } from "./mapBuilder";
import { STAGE_24_MUTANTS as MUTANTS, STAGE_24_RAVINKA_214 as ravinka, STAGE_24_REGULARS as REGULARS, STAGE_24_SERVANTS as SERVANTS, STAGE_24_TURRETS as TURRETS } from "./stage24Ravinka214";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit } from "./stageTestKit";

// 第 24 关只做第 944 章拉文卡反斜面碉堡突破一张图，胜利对白交代到 947（企业两师阻援、自治委员会、十二月法案）
const CHAPTER_END = 947;
const PORT = ax(5, 1), HUB = ax(8, 2);
const tank = (s: GameState) => unit(s, "u24-moles")!;

describe("stage 24: map and canon contracts", () => {
  it("matches its blueprint, deployment and placement rules", () => {
    expectStageContracts(ravinka, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["moles"] } });
    expect(ravinka.era).toBe("214");
    expect(ravinka.chapterRef).toMatch(/913~947/);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(ravinka, CHAPTER_END);
  });

  it("forbids wrong-scene people, the wrong 'north wind' cast and later units (brief §11)", () => {
    const ids = [...allUnits(ravinka).map(u => u.defId), ...ravinka.unlockedUnitIds, ...(ravinka.enemyProduction ?? []).flatMap(p => p.unitIds)];
    // 狼蛛只用剧情炮击表现，不上图；215 终局装备；云蜓、飞艇、匕首在这一仗没有出动的证据
    for (const id of ["spider_drone", "orbital_shock", "celestial_mech", "enlightenment_turret", "iron_heart_airship", "cloudwing_gunship", "dagger_fighter",
      "legion_quad_aa", "mutant_gunner", "mutant_cyborg", "plague_champion"]) expect(ids, id).not.toContain(id);
    // 火弩只在南方军团手里，骷髅用的是自己的 155 自行火炮
    expect(allUnits(ravinka).filter(u => u.defId === "huonu_spg").every(u => u.faction === "legion")).toBe(true);
    expect(allUnits(ravinka).filter(u => u.defId === "spg_155").every(u => u.faction === "alliance")).toBe(true);
    expect(ravinka.unlockedUnitIds).toEqual(["exo_infantry", "mortar_squad"]);
    expect(ravinka.hostileFactions).toEqual(["legion", "mutants"]);
    expect(factionDisplayName(ravinka, "legion")).toBe("南方军团拉文卡守军");
    expect(factionDisplayName(ravinka, "mutants")).toBe("悲风氏族佣兵");
    expect(allUnits(ravinka).filter(u => u.faction === "mutants").every(u => u.defId === "grey_mutant_merc")).toBe(true);
    const onMap = new Set(allUnits(ravinka).map(u => u.generalId).filter(Boolean));
    // 泉水在十号定居点、战地佬在凯旋城、塔兰在永夜港；边缘划水在调转；海因斯没到工业区；格里芬已死
    for (const id of ["quanshui", "zhandilao", "talan", "bianyuan", "chuguang", "fangchang", "laobai", "shaji", "wenzi", "haines", "griffin", "tier", "laxi", "abusaike", "wutuo", "luoyu"]) expect(onMap.has(id), id).toBe(false);
    for (const id of ["haines", "griffin", "tier", "talan", "zhandilao", "quanshui"]) expect(allLines(ravinka).some(l => l.portraitId === id), id).toBe(false);
    // 不写成“北风行动”，也不出现沙鲁克、吉普森第60万人队
    for (const word of [/北风/, /沙鲁克/, /吉普森/, /第60万人队/]) expect(allLines(ravinka).map(l => l.text).join("") + ravinka.briefing).not.toMatch(word);
    // 北风是婆罗军打狼州的行动，和拉文卡无关：任何写到拉文卡的蓝图（主线总览、终局战区、军团支线）都不能把它叫北风
    for (const bp of CAMPAIGN_BLUEPRINTS) {
      const text = Object.values(bp).filter(v => typeof v === "string").join("");
      if (/拉文卡/.test(text)) expect(text, bp.id).not.toMatch(/北风/);
    }
    for (const t of [...CAMPAIGN_FACTION_LINES.map(l => l.summary), ...Object.values(THEATER_META).map(m => m.summary)]) if (/拉文卡/.test(t)) expect(t).not.toMatch(/北风/);
    // 卢比斯没有立绘，只在旁白里出现；不由玩家击杀
    expect(allLines(ravinka).some(l => l.speaker === "卢比斯")).toBe(false);
    expect(allLines(ravinka).some(l => /卢比斯/.test(l.text) && /自尽/.test(l.text))).toBe(true);
  });
});

describe("stage 24: 944 story synchronization", () => {
  it("944: Moles on a third tank, Irena with the infantry, the expedition force under our command; three turrets in the bunkers", () => {
    const start = createInitialGameState(ravinka);
    expect(tank(start)).toMatchObject({ defId: "alliance_tank_3", generalId: "moles", faction: "alliance" });
    expect(unit(start, "u24-irena")).toMatchObject({ defId: "exo_infantry", generalId: "irena", faction: "alliance" });
    for (const uid of ["u24-exp-1", "u24-exp-2"]) expect(unit(start, uid)).toMatchObject({ faction: "alliance" });
    expect(unit(start, "u24-spg")).toMatchObject({ defId: "spg_155", faction: "alliance" });
    for (const uid of TURRETS) {
      const t = unit(start, uid)!;
      expect(t).toMatchObject({ defId: "conqueror_turret", faction: "legion" });
      expect(start.tiles.find(x => key(x) === key(t))!.structure).toMatchObject({ kind: "bunker", faction: "legion" });
    }
    for (const c of [[6, 6], [9, 6], [12, 6]]) expect(start.tiles.find(t => key(t) === key(ax(c[0], c[1])))!.structure).toMatchObject({ kind: "trench", faction: "legion" });
    // 港口和枢纽有人守，不是敌人的补兵点；重船厂和加工中心才是
    for (const c of [PORT, HUB]) expect(start.units.find(u => key(u) === key(c))?.anchor?.radius, key(c)).toBe(0);
    for (const c of [ax(7, 1), ax(11, 2)]) expect(start.units.some(u => key(u) === key(c)), key(c)).toBe(false);
  });

  it("944: on turn 2 Wenzi's planes strafe the trenches without clearing them", () => {
    const s = through(createInitialGameState(ravinka), 2);
    expect(s.triggeredEvents).toContain("evt-24-strafe");
    expect(texts(s)).toMatch(/机炮/);
    const e = ravinka.events!.find(x => x.id === "evt-24-strafe")!;
    expect(e.bombard).toMatchObject({ targetFactions: ["legion"] });
    expect(e.bombard!.damage).toBeLessThan(60);
  });

  it("944: each sand-dune outpost lets the spiders blow its own bunker's turret; the bunker itself stays", () => {
    [[5, 7, 0], [8, 7, 1], [11, 7, 2]].forEach(([col, row, i]) => {
      const start = createInitialGameState(ravinka);
      const s = capture(start, col, row, tank(start));
      expect(unit(s, TURRETS[i]), TURRETS[i]).toBeUndefined();
      for (const other of TURRETS.filter((_, j) => j !== i)) expect(unit(s, other), other).toBeDefined();
      expect(texts(s)).toMatch(/狼蛛|炸开|炮塔/);
      expect(s.tiles.find(t => key(t) === key(ax(col, row - 2)))!.structure?.kind).toBe("bunker");
    });
    expect(allUnits(ravinka).some(u => u.defId === "spider_drone")).toBe(false);
  });

  it("944: blowing the central bunker opens the breach — the tanks charge and the enterprise 100th comes round the flank", () => {
    const start = createInitialGameState(ravinka);
    const s = capture(start, 8, 7, tank(start));
    expect(s.triggeredEvents).toEqual(expect.arrayContaining(["evt-24-spider-c", "evt-24-breach"]));
    for (const uid of ["u24-ent-1", "u24-ent-2", "u24-ent-3"]) expect(unit(s, uid), uid).toMatchObject({ faction: "allies", defId: "enterprise_mercenary", aiOrder: { kind: "attack" } });
    expect(texts(s)).toMatch(/企业第100山地师/);
    // 两侧碉堡可以绕过去，不挡突破
    expect(s.triggeredEvents).not.toContain("evt-24-spider-w");
  });

  it("944: glory-army clones and servant reserves come in waves from the north, never at our feet", () => {
    const s = through(createInitialGameState(ravinka), 9);
    for (const id of ["evt-24-glory-1", "evt-24-servant-wave", "evt-24-glory-2"]) expect(s.triggeredEvents).toContain(id);
    for (const e of ravinka.events!.filter(x => x.trigger === "turn" && x.spawnUnits)) for (const u of e.spawnUnits!) {
      expect(u.faction).toBe("legion");
      expect(u.r, u.uid).toBeLessThanOrEqual(2);
    }
  });

  it("944: once the servants have surrendered at the port, the scheduled servant reserves no longer come", () => {
    const start = createInitialGameState(ravinka);
    const breach = capture(through(start, 3), 8, 7, tank(start));
    const port = capture(breach, 5, 1, unit(breach, "u24-moles")!);
    expect(port.triggeredEvents).toContain("evt-24-port");
    const s7 = through(port, 7);
    expect(s7.triggeredEvents).not.toContain("evt-24-servant-wave");
    for (const uid of SERVANTS) expect(unit(s7, uid), uid).toBeUndefined();
  });

  it("944: the port falls first and the servants lay down arms; then the hub — regulars surrender, Lubis orders his guard to stand down and shoots himself; the grey mutants refuse", () => {
    const start = createInitialGameState(ravinka);
    // 没打开缺口之前，港口和枢纽丢了也不触发投降
    const early = capture(through(start, 9), 5, 1, tank(start));
    expect(early.triggeredEvents).not.toContain("evt-24-port");
    const breach = capture(through(start, 9), 8, 7, tank(start));
    const port = capture(breach, 5, 1, unit(breach, "u24-moles")!);
    expect(port.triggeredEvents).toContain("evt-24-port");
    for (const uid of SERVANTS) expect(unit(port, uid), uid).toBeUndefined();
    expect(unit(port, "u24-112")).toBeDefined();
    expect(texts(port)).toMatch(/仆从军先扔下了枪/);
    const hub = capture(port, 8, 2, unit(port, "u24-irena")!);
    expect(hub.triggeredEvents).toContain("evt-24-hub");
    for (const uid of REGULARS) expect(unit(hub, uid), uid).toBeUndefined();
    for (const uid of MUTANTS) expect(unit(hub, uid), uid).toMatchObject({ faction: "mutants" });
    expect(texts(hub)).toMatch(/自尽/);
    expect(ravinka.events!.find(e => e.id === "evt-24-hub")!.endProductionFactions).toEqual(["legion"]);
    // 投降名单里没有灰变种人，也没有被狼蛛炸掉的炮塔
    for (const e of ravinka.events!) for (const uid of e.surrenderUnitUids ?? []) expect([...MUTANTS, ...TURRETS]).not.toContain(uid);
  });

  it("victory needs the port and the hub after the breach, in story order; the grey mutants are optional", () => {
    const main = ravinka.objectives.find(o => o.id === "obj-24-ravinka")!;
    expect(main).toMatchObject({ type: "capture", targetCoords: [PORT, HUB], afterEventIds: ["evt-24-breach", "evt-24-port", "evt-24-hub"] });
    expect(ravinka.objectives.find(o => o.id === "obj-24-wind")).toMatchObject({ optional: true, type: "eliminate", targetUnitUids: MUTANTS });
    const start = createInitialGameState(ravinka);
    const held: GameState = { ...start, tiles: start.tiles.map(t => [key(PORT), key(HUB)].includes(key(t)) ? { ...t, owner: "alliance" as const } : t) };
    const done = (s: GameState, extra: string[] = []) => objectiveProgress(main, s.scenario, s.tiles, s.units, s.turn, [...s.triggeredEvents, ...extra]).done;
    expect(done(held)).toBe(false);
    expect(done(held, ["evt-24-breach", "evt-24-port", "evt-24-hub"])).toBe(true);
    const victory = ravinka.victoryDialogues!.map(l => l.text).join("");
    for (const word of [/悲风氏族/, /二十公里/, /企业第100、101师/, /自治委员会/, /十二月/]) expect(victory).toMatch(word);
    // 这一关没有新将领入伍
    expect(FREE_RECRUITS_AFTER_STAGE["all-24-northwind-214"]).toBeUndefined();
  });

  it("veteran and hardcore extras are in the enemy zone and differ between the two tiers", () => {
    const vet = applyDifficulty(ravinka, "veteran");
    const hc = applyDifficulty(ravinka, "hardcore");
    expect(vet.units.some(u => u.uid === "vo24-1")).toBe(true);
    expect(vet.units.some(u => u.uid.startsWith("h24-"))).toBe(false);
    expect(hc.units.some(u => u.uid === "h24-1")).toBe(true);
    expect(hc.units.some(u => u.uid === "vo24-1")).toBe(false);
  });
});
