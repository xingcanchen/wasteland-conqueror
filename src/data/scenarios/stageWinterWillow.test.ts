import { describe, expect, it } from "vitest";
import { battleStars, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName, playerCanRespawn } from "../../engine/sides";
import { FREE_RECRUITS_AFTER_STAGE } from "../../engine/progression";
import { STAGE_ORDER } from "../campaignCatalog";
import { ax } from "./mapBuilder";
import { STAGE_03_BROKENSWORD_211 as brokenSword } from "./stage03BrokenSword211";
import { STAGE_WINTERWILLOW_211 as willow, STAGE_WINTERWILLOW_NORTH as NORTH, STAGE_WINTERWILLOW_RELIEF as RELIEF } from "./stageWinterWillow211";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 206 章冬柳营地（204~205 写进开场，207 的善后写进胜利对白）
const CHAPTER_END = 207;
const SQUARE = ax(8, 5), CABIN = ax(2, 5), SHED = ax(8, 0);
const raiders = (s: GameState) => s.units.filter(u => u.faction === "raiders");
const tile = (c: { q: number; r: number }) => willow.tiles.find(t => key(t) === key(c))!;
const ours = (s: GameState, uid: string) => unit(s, uid)!;

describe("冬柳营地：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits right after Broken Sword", () => {
    expectStageContracts(willow, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["fangchang"] } });
    expect(willow.era).toBe("211");
    expect(willow.chapterRef).toMatch(/204~207/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-03-brokensword-211", "all-211-winterwillow");
    expect(willow.mapArtOrder).toBe(3);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(willow, CHAPTER_END);
  });

  it("Broken Sword no longer squeezes in the Winter Willow raid: no raid event, no Winter Willow objective, chapters end at 203", () => {
    expect(brokenSword.chapterRef).toMatch(/184~203/);
    expect(brokenSword.events!.some(e => /willow/.test(e.id))).toBe(false);
    expect(brokenSword.objectives.some(o => /willow/.test(o.id))).toBe(false);
    expect(JSON.stringify(brokenSword)).not.toMatch(/冬柳/);
  });

  it("the village square is the raiders' prize; the ranger's cabin on the west slope is where the snipers start", () => {
    expect(tile(SQUARE)).toMatchObject({ terrain: "city", owner: "raiders", isKeyObjective: true, cityLevel: 2 });
    expect(tile(CABIN)).toMatchObject({ terrain: "city", owner: "alliance", label: "护林人小屋", cityLevel: 1 });
    expect(tile(CABIN).isKeyObjective).toBeFalsy();
    // 北面林道的伐木工棚是卡车停靠、往村里补人的地方，不是目标
    expect(tile(SHED)).toMatchObject({ terrain: "city", owner: "raiders", label: "北林道伐木工棚", cityLevel: 1 });
    expect(tile(SHED).isKeyObjective).toBeFalsy();
    expect(willow.units.some(u => key(u) === key(SHED))).toBe(false);
    // 林子里没有避难所：不能复活；适度开放征兵：护林人小屋能补两队民兵
    expect(willow.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(playerCanRespawn(willow)).toBe(false);
    expect(willow.unlockedUnitIds).toEqual(["scavenger_militia"]);
    expect(willow.startingResources).toMatchObject({ coins: 100, alloy: 0, respawnPoints: 0 });
  });

  it("four players start (two snipers on the west slope, two at the east gate); the raiders are Gangya's men", () => {
    const start = willow.units.filter(u => u.faction === "alliance");
    expect(start.map(u => u.generalId ?? u.uid)).toEqual(["yeshi", "kuangfeng", "fangchang", "ww-jieyan"]);
    const col = (u: { q: number; r: number }) => u.q + (u.r - (u.r & 1)) / 2;
    for (const u of start.filter(x => ["yeshi", "kuangfeng"].includes(x.generalId!))) expect(col(u)).toBeLessThanOrEqual(3);
    for (const u of start.filter(x => x.uid === "ww-fangchang" || x.uid === "ww-jieyan")) expect(col(u)).toBeGreaterThanOrEqual(12);
    expect(factionDisplayName(willow, "raiders")).toBe("嚼骨部落钢牙部");
    const enemy = allUnits(willow).filter(u => u.faction !== "alliance");
    expect(new Set(enemy.map(u => u.faction))).toEqual(new Set(["raiders"]));
    expect(new Set(enemy.map(u => u.defId))).toEqual(new Set(["raider_mob", "armed_pickup"]));
    // 只有掠夺者从卡车上往村里补人，有上限
    expect(willow.enemyProduction).toEqual([expect.objectContaining({ faction: "raiders", unitIds: ["raider_mob"], maxProduced: 2 })]);
    expect(FREE_RECRUITS_AFTER_STAGE["all-211-winterwillow"]).toBeUndefined();
  });
});

describe("冬柳营地：剧情和战局同步", () => {
  it("206: on turn 1 Yeshi's first shot kills the raider who threw the boy a knife; the decurion with the skull dodges the second", () => {
    const s = createInitialGameState(willow);
    expect(s.triggeredEvents).toContain("evt-ww-shot");
    expect(unit(s, "ww-executioner")).toBeUndefined();
    expect(unit(s, "ww-yu")).toBeDefined();
    expect(texts(s)).toMatch(/老子忍不了了/);
    expect(texts(s)).toMatch(/躲开了/);
  });

  it("206: on turn 2 a red flare brings two trucks and four squads from the north, who hold around the village", () => {
    const start = createInitialGameState(willow);
    expect(start.units.some(u => NORTH.includes(u.uid))).toBe(false);
    const s = through(start, 2);
    expect(s.triggeredEvents).toContain("evt-ww-flare");
    expect(texts(s)).toMatch(/红色信号弹/);
    for (const u of willow.events!.find(e => e.id === "evt-ww-flare")!.spawnUnits!) expect(u.anchor).toMatchObject({ ...SQUARE, radius: 3 });
    expect(willow.events!.find(e => e.id === "evt-ww-flare")!.spawnUnits!.filter(u => u.defId === "armed_pickup")).toHaveLength(2);
  });

  it("206~207: on turn 3 Wrench and Quanshui break out of the southern woods with the whistle", () => {
    const s = through(createInitialGameState(willow), 3);
    expect(s.triggeredEvents).toContain("evt-ww-relief");
    for (const uid of RELIEF) expect(unit(s, uid)?.faction, uid).toBe("alliance");
    expect(unit(s, "ww-banshou")?.generalId).toBe("banshou");
    expect(unit(s, "ww-quanshui")?.generalId).toBe("quanshui");
    expect(texts(s)).toMatch(/兄弟们，冲啊/);
  });

  it("taking the square before the relief arrives does not end it; once the relief is in, the raiders drop their wounded and flee north — a retreat, not a surrender", () => {
    const start = createInitialGameState(willow);
    const early = capture(start, 8, 5, ours(start, "ww-fangchang"));
    expect(early.triggeredEvents).not.toContain("evt-ww-rout");
    expect(early.outcome).toBe("ongoing");
    const relieved = through(start, 3);
    const s = capture(relieved, 8, 5, ours(relieved, "ww-fangchang"));
    expect(s.triggeredEvents).toContain("evt-ww-rout");
    expect(raiders(s)).toHaveLength(0);
    expect(texts(s)).toMatch(/夺路而逃/);
    expect(texts(s)).not.toMatch(/卡车顶上的机枪/);
    const log = s.combatLog.map(l => l.text).join("");
    expect(log).toMatch(/往北逃了/);
    expect(log).not.toMatch(/投降/);
    expect(s.outcome).toBe("victory");
    // 卡车和机枪跟着跑了，不算打掉：次要目标没完成，只有 2 星
    const truck = willow.objectives.find(o => o.id === "obj-ww-truck")!;
    expect(objectiveProgress(truck, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds).done).toBe(false);
    expect(battleStars(s)).toBe(2);
  });

  it("victory needs the square after the relief; the machine gun and a truck are optional", () => {
    const main = willow.objectives.find(o => o.id === "obj-ww-village")!;
    expect(main).toMatchObject({ type: "capture", targetCoords: [SQUARE], afterEventIds: ["evt-ww-relief"] });
    expect(willow.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-ww-lmg", "obj-ww-truck"]);
    const start = createInitialGameState(willow);
    const held: GameState = { ...start, tiles: start.tiles.map(t => key(t) === key(SQUARE) ? { ...t, owner: "alliance" as const } : t) };
    const done = (s: GameState, extra: string[] = []) => objectiveProgress(main, s.scenario, s.tiles, s.units, s.turn, [...s.triggeredEvents, ...extra]).done;
    expect(done(held)).toBe(false);
    expect(done(held, ["evt-ww-relief"])).toBe(true);
  });

  it("intro bridges 204~205 (the emptied base, the relocation meeting, the smoke); victory covers 207 and leads to the battery plant", () => {
    const intro = willow.introDialogues!.map(l => l.text).join("");
    for (const word of [/实验基地/, /嚼骨/, /长久农庄/, /冬柳营地/, /西侧高坡/, /羽和铁膝/]) expect(intro).toMatch(word);
    const victory = willow.victoryDialogues!.map(l => l.text).join("");
    for (const word of [/七具尸体/, /二十具/, /马占丘/, /嚼骨部落/, /十三个聚居地/, /超威电池厂/]) expect(victory).toMatch(word);
    // 戒烟在这一关没有原话，不开口
    expect(allLines(willow).some(l => l.speaker === "戒烟")).toBe(false);
  });
});

describe("冬柳营地：难度", () => {
  it("rookie adds nothing; veteran and hardcore each add raiders of their own in the village", () => {
    const extra = (d: "rookie" | "veteran" | "hardcore") => applyDifficulty(willow, d).units.filter(u => /^(vw|hw)-/.test(u.uid));
    expect(extra("rookie")).toHaveLength(0);
    expect(extra("veteran").map(u => u.uid)).toEqual(["vw-1", "vw-2"]);
    expect(extra("hardcore").map(u => u.uid)).toEqual(["hw-1", "hw-2", "hw-3"]);
    for (const d of ["veteran", "hardcore"] as const) for (const u of extra(d)) {
      expect(u.defId).toBe("raider_mob");
      expect(tile(u).owner, u.uid).toBe("raiders");
    }
  });
});
