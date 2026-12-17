import { describe, expect, it } from "vitest";
import { createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName, alliesName, playerCanRespawn } from "../../engine/sides";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { STAGE_ORDER } from "../campaignCatalog";
import { ax } from "./mapBuilder";
import { STAGE_YUMU_211 as yumu, STAGE_YUMU_FLANK as FLANK, STAGE_YUMU_SPEARHEAD as SPEARHEAD } from "./stageYumu211";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 149~155 章榆木区雪夜（128~148 写进开场，154~155 的善后写进胜利对白）
const CHAPTER_END = 155;
const COMMAND = ax(8, 1), HIGH = ax(8, 4), EAST = ax(12, 4), WEST = ax(4, 4);
const legion = (s: GameState) => s.units.filter(u => u.faction === "legion");
const tile = (c: { q: number; r: number }) => yumu.tiles.find(t => key(t) === key(c))!;
const chuguang = (s: GameState) => unit(s, "uy-chuguang")!;

describe("榆木区雪夜：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits right after Street 76 and before Garden Street", () => {
    expectStageContracts(yumu, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["chuguang"] } });
    expect(yumu.era).toBe("211");
    expect(yumu.chapterRef).toMatch(/149~155/);
    expect(yumu.title).toMatch(/血债血偿/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-211-street76", "all-211-yumu");
    expectOrder(line, "all-211-yumu", "all-211-gardenstreet");
    // 新关没有旧序号，地区画面借用同在清泉西北雪林的第 3 关
    expect(yumu.mapArtOrder).toBe(3);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(yumu, CHAPTER_END);
  });

  it("the second line is three strongpoints in villa ruins, the command post behind it; the first line is only two broken wings", () => {
    expect(tile(COMMAND)).toMatchObject({ terrain: "city", owner: "legion", isKeyObjective: true, label: "瓦努斯指挥所", cityLevel: 2 });
    expect(tile(HIGH)).toMatchObject({ terrain: "city", owner: "legion", isKeyObjective: true, cityLevel: 1 });
    expect(tile(EAST)).toMatchObject({ terrain: "city", owner: "legion", isKeyObjective: true, cityLevel: 1 });
    expect(tile(WEST)).toMatchObject({ terrain: "city", owner: "legion", cityLevel: 1 });
    expect(tile(WEST).isKeyObjective).toBeFalsy();
    // 阵地残骸里没有收入，只有指挥所有
    for (const c of [HIGH, EAST, WEST]) expect([tile(c).incomeCoins, tile(c).incomeAlloy]).toEqual([0, 0]);
    const trenches = yumu.tiles.filter(t => t.structure?.kind === "trench");
    expect(trenches.every(t => t.structure!.faction === "legion")).toBe(true);
    // 第二道防线连成一片（行 4）；第一道防线中段已被核弹和动力装甲凿穿，只剩两翼（行 7）
    const row = (t: { r: number }) => t.r;
    expect(trenches.filter(t => row(t) === 4)).toHaveLength(3);
    expect(trenches.filter(t => row(t) === 7)).toHaveLength(4);
    for (const t of trenches.filter(x => row(x) === 7)) {
      const col = t.q + (t.r - (t.r & 1)) / 2;
      expect(col < 7 || col > 9, `${col}`).toBe(true);
    }
    // 离家十公里的林地：没有避难所，也就不能复活
    expect(yumu.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(playerCanRespawn(yumu)).toBe(false);
    expect(yumu.startingResources.respawnPoints).toBe(0);
  });

  it("404 players come in from the east, Pioneer marines hold the burned centre; the legion is only clones and decurions", () => {
    const ours = allUnits(yumu).filter(u => u.faction === "alliance");
    expect(new Set(ours.map(u => u.defId))).toEqual(new Set(["graycoat_infantry", "scavenger_militia"]));
    // 404 的人都在东面（第 13 列以东）
    for (const u of ours) expect(u.q + (u.r - (u.r & 1)) / 2, u.uid).toBeGreaterThanOrEqual(13);
    const pioneers = allUnits(yumu).filter(u => u.faction === "allies");
    expect(pioneers.map(u => u.uid)).toEqual(SPEARHEAD);
    expect(new Set(pioneers.map(u => u.defId))).toEqual(new Set(["pioneer_power_armor", "pioneer_exo"]));
    expect(pioneers.find(u => u.uid === "uy-luyang")).toMatchObject({ generalId: "luyang", defId: "pioneer_power_armor" });
    // 动力装甲的矛头冲着高地去
    for (const u of pioneers.filter(x => x.defId === "pioneer_power_armor")) expect(u.aiOrder).toMatchObject({ kind: "attack", target: HIGH });
    expect(alliesName(yumu)).toBe("开拓者号陆战队");
    const enemy = allUnits(yumu).filter(u => u.faction !== "alliance" && u.faction !== "allies");
    expect(new Set(enemy.map(u => u.faction))).toEqual(new Set(["legion"]));
    expect(new Set(enemy.map(u => u.defId))).toEqual(new Set(["legion_clone", "legion_decurion"]));
    expect(factionDisplayName(yumu, "legion")).toBe("东方军团瓦努斯千人队");
    expect(yumu.hostileFactions).toEqual(["legion"]);
    // 资料片的 bug：开拓者号这边阵亡的居民不能复活；适度开放征兵：打下的阵地上能补两队民兵
    expect(yumu.unlockedUnitIds).toEqual(["scavenger_militia"]);
    expect(yumu.unlockedEliteIds).toEqual([]);
    expect(yumu.startingResources).toMatchObject({ coins: 100, alloy: 0 });
    // 千人队只从指挥所往前补克隆人，有上限
    expect(yumu.enemyProduction).toEqual([expect.objectContaining({ faction: "legion", unitIds: ["legion_clone"], fromTurn: 3, untilTurn: 9, maxProduced: 4 })]);
    // 垃圾君第 3 回合才背着锅炉冲进来，开局不在图上
    expect(yumu.units.some(u => u.generalId === "lajijun")).toBe(false);
    expect(yumu.allowedGeneralIds).toContain("lajijun");
    // 新关不发免费兵（垃圾君的免费入伍仍在推翻断剑之后）
    expect(FREE_RECRUITS_AFTER_STAGE["all-211-yumu"]).toBeUndefined();
  });
});

describe("榆木区雪夜：剧情和战局同步", () => {
  it("153: on turn 1 the Pioneer drone drops two HE bombs on the pits in front of the 404 column", () => {
    const s = createInitialGameState(yumu);
    expect(s.triggeredEvents).toContain("evt-yumu-drone");
    for (const uid of ["uy-east-pit-1", "uy-east-pit-2"]) {
      const pit = unit(s, uid);
      if (pit) expect(pit.hp, uid).toBeLessThan(pit.maxHp);
    }
    // 只砸军团的散兵坑，不伤自己人
    for (const u of s.units.filter(x => x.faction !== "legion")) expect(u.hp, u.uid).toBe(yumu.units.find(x => x.uid === u.uid)!.hp);
    expect(texts(s)).toMatch(/两枚高爆弹/);
    expect(texts(s)).toMatch(/吹哨，冲锋/);
  });

  it("153: on turn 2 the clones close in on the spearhead from both sides", () => {
    const start = createInitialGameState(yumu);
    expect(start.units.some(u => FLANK.includes(u.uid))).toBe(false);
    const s = through(start, 2);
    expect(s.triggeredEvents).toContain("evt-yumu-pocket");
    expect(s.units.filter(u => FLANK.includes(u.uid)).length).toBeGreaterThan(0);
    expect(texts(s)).toMatch(/包抄/);
  });

  it("152~153: on turn 3 Lajijun charges in from the east with the boiler on his back", () => {
    const s = through(createInitialGameState(yumu), 3);
    expect(s.triggeredEvents).toContain("evt-yumu-lajijun");
    expect(unit(s, "uy-lajijun")).toMatchObject({ generalId: "lajijun", faction: "alliance" });
    expect(texts(s)).toMatch(/老子重新回到战场了/);
  });

  it("153: 404 takes the east strongpoint; Luyang sends the armour forward — or the narrator says so if he has fallen", () => {
    const start = createInitialGameState(yumu);
    const s = capture(start, 12, 4, chuguang(start));
    expect(s.triggeredEvents).toContain("evt-yumu-east");
    expect(texts(s)).toMatch(/背后交给他们/);
    const noLuyang = capture({ ...start, units: start.units.filter(u => u.uid !== "uy-luyang") }, 12, 4, chuguang(start));
    expect(texts(noLuyang)).not.toMatch(/背后交给他们/);
    expect(texts(noLuyang)).toMatch(/往高地压了上去/);
  });

  it("153: once the high ground falls the field is split in two and the legion stops sending clones forward", () => {
    const start = createInitialGameState(yumu);
    const s = capture(start, 8, 4, chuguang(start));
    expect(s.triggeredEvents).toContain("evt-yumu-high");
    expect(texts(s)).toMatch(/劈成两半/);
    expect(yumu.events!.find(e => e.id === "evt-yumu-high")).toMatchObject({ endProductionFactions: ["legion"] });
  });

  it("155: Vanus waits in his command post with half a glass of wine and surrenders — the whole thousand-man unit lays down arms", () => {
    const start = createInitialGameState(yumu);
    let s = capture(start, 12, 4, chuguang(start));
    s = capture(s, 8, 4, chuguang(s));
    s = capture(s, 8, 1, chuguang(s));
    expect(s.triggeredEvents).toContain("evt-yumu-vanus");
    expect(texts(s)).toMatch(/要不要一起喝一杯/);
    expect(legion(s)).toHaveLength(0);
    expect(s.outcome).toBe("victory");
  });

  it("after the surrender the scheduled flank no longer comes", () => {
    const start = createInitialGameState(yumu);
    let s = capture(start, 12, 4, chuguang(start));
    s = capture(s, 8, 4, chuguang(s));
    s = capture(s, 8, 1, chuguang(s));
    expect(yumu.events!.find(e => e.id === "evt-yumu-pocket")!.unlessEventIds).toEqual(["evt-yumu-vanus"]);
    expect(s.units.some(u => FLANK.includes(u.uid))).toBe(false);
  });

  it("victory needs the east strongpoint, the high ground and the command post; breaking the pocket is optional", () => {
    const main = yumu.objectives.find(o => o.id === "obj-yumu-line")!;
    expect(main).toMatchObject({ type: "capture", targetCoords: [EAST, HIGH, COMMAND] });
    expect(main.optional).toBeFalsy();
    expect(yumu.objectives.find(o => o.id === "obj-yumu-pocket")).toMatchObject({ type: "eliminate", targetUnitUids: FLANK, optional: true });
    const start = createInitialGameState(yumu);
    const held = (cs: { q: number; r: number }[]): GameState => ({ ...start, tiles: start.tiles.map(t => cs.some(c => key(c) === key(t)) ? { ...t, owner: "alliance" as const } : t) });
    const done = (s: GameState) => objectiveProgress(main, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents).done;
    expect(done(held([EAST, HIGH]))).toBe(false);
    expect(done(held([EAST, HIGH, COMMAND]))).toBe(true);
  });

  it("intro bridges 128~149 (the Pioneer, the alliance, the noon shelling, the nuke); victory covers 154~155 (117 dead, Lide's partnership, Vanus captured, Boulder City mediates)", () => {
    const intro = yumu.introDialogues!.map(l => l.text).join("");
    for (const word of [/开拓者号/, /结了盟/, /炮弹/, /两千名.*克隆人/, /战术核弹/, /动力装甲/, /发光条/, /从东面突击第二道防线/]) expect(intro).toMatch(word);
    const victory = yumu.victoryDialogues!.map(l => l.text).join("");
    for (const word of [/一百一十七/, /两千多名克隆人/, /李德/, /永久战略合作伙伴/, /瓦努斯/, /五辆轻型卡车/, /巨石城/]) expect(victory).toMatch(word);
    // 李德用自己的立绘说原著里的话
    for (const [name, id] of Object.entries({ 李德: "lide" })) {
      const said = allLines(yumu).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });
});

describe("榆木区雪夜：难度", () => {
  it("rookie adds nothing; veteran and hardcore each add a decurion and two clones of their own — all in legion ground", () => {
    const extra = (d: "rookie" | "veteran" | "hardcore") => applyDifficulty(yumu, d).units.filter(u => /^(vy|hy)-/.test(u.uid));
    expect(extra("rookie")).toHaveLength(0);
    expect(extra("veteran").map(u => u.defId).sort()).toEqual(["legion_clone", "legion_clone", "legion_decurion"]);
    expect(extra("veteran").every(u => u.uid.startsWith("vy-"))).toBe(true);
    expect(extra("hardcore").every(u => u.uid.startsWith("hy-"))).toBe(true);
    expect(extra("hardcore").map(u => u.defId).sort()).toEqual(["legion_clone", "legion_clone", "legion_decurion"]);
    for (const d of ["veteran", "hardcore"] as const) for (const u of extra(d)) expect(tile(u).owner, u.uid).toBe("legion");
  });
});
