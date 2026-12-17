import { describe, expect, it } from "vitest";
import { createInitialGameState, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import type { AxialCoord, FactionId } from "../../engine/types";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV_GAEN_213 as st, ADV_GAEN_COORDS, ADV_GAEN_UIDS } from "./stageAdvGaen213";
import { STAGE_16_IRONHEART_NIGHT_213 } from "./stage16IronHeartNight213";
import { ax } from "./mapBuilder";
import { allLines, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 606 章（戈摩献上“噩梦”）到 610 章（伽恩被楚光一锤砸死）
const CHAPTER_END = 610;
const { JIAEN, BATS, LUOYU, SORTIE_1, SORTIE_2, BURNING, CHUGUANG, COMMANDO } = ADV_GAEN_UIDS;
const { BRIDGE, POWER, RUNWAY, LIFT, SKY, BLAST } = ADV_GAEN_COORDS;
const start = () => createInitialGameState(st);
const tileAt = (s: { tiles: GameState["tiles"] }, c: AxialCoord) => s.tiles.find(t => key(t) === key(c))!;
const col = (c: AxialCoord) => c.q + (c.r - (c.r & 1)) / 2;
const hp = (s: GameState, uid: string) => unit(s, uid)?.hp ?? 0;
const inSky = (c: AxialCoord) => SKY.some(x => key(x) === key(c));
const place = (s: GameState, uid: string, c: AxialCoord): GameState => ({ ...s, units: s.units.map(u => u.uid === uid ? { ...u, q: c.q, r: c.r } : u) });
const owner = (s: GameState, c: AxialCoord, faction: FactionId): GameState => ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner: faction } : t) });
const bat = (s: GameState, i: number) => unit(s, BATS[i])!;

describe("狂潮 · 伽恩 · 夜袭钢铁之心号：地图和原著约定", () => {
  it("奇部落视角的逆转推演：排在德禄锦河反扑之后、血山之前，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["jiaen"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-08-delu-213", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-09-bloodpeak-213");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "mutants", era: "213", maxTurns: 10 });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.unlockedUnitIds).toEqual([]);
    // 伽恩带出来的蝠翼人不随难度变
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "mutants")).toHaveLength(BATS.length + 1);
    expect(st.objectives.find(o => o.id === "obj-a213-swarm")).toMatchObject({ type: "protect", optional: true, minCount: 7, targetUnitUids: BATS });
  });

  it("蝠翼人只叫蝠翼人，不讲来历；圣子只由旁白转述；戈摩有立绘，只说原著 606 章的话，说到戈摩不用他、她", () => {
    for (const line of allLines(st)) {
      expect(["圣子", "阿尔祖"], line.text).not.toContain(line.speaker);
      if (line.speaker === "戈摩") expect(line.text).toBe("钢铁之心号的火力很猛……但对来自近距离的威胁却无计可施。");
      expect(line.text).not.toMatch(/孩子|改造|新生儿|族人变/);
      if (line.text.includes("戈摩")) expect(line.text).not.toMatch(/[他她]/);
    }
    expect(allLines(st).some(l => l.speaker === "旁白" && l.text.includes("戈摩"))).toBe(true);
    expect(allLines(st).some(l => l.speaker === "旁白" && l.text.includes("圣子"))).toBe(true);
    // 结局只用一句旁白交代原著
    expect(st.victoryDialogues!.at(-1)).toMatchObject({ speaker: "旁白", text: expect.stringMatching(/^原著里/) });
  });

  it("地图沿用主线“钢铁之心号甲板夜战”：甲板、夜空、地名一格不动，只多出动力舱和 W-2 起降跑道", () => {
    expect(st.mapArtOrder).toBe(STAGE_16_IRONHEART_NIGHT_213.mapArtOrder);
    const changed = new Set([POWER, RUNWAY].map(key));
    for (const t of st.tiles) {
      const main = tileAt(STAGE_16_IRONHEART_NIGHT_213, t);
      if (changed.has(key(t))) continue;
      expect([t.terrain, t.label], key(t)).toEqual([main.terrain, main.label]);
    }
    expect(tileAt(st, BRIDGE)).toMatchObject({ terrain: "city", label: "舰桥入口", isKeyObjective: true, owner: "alliance" });
    expect(tileAt(st, POWER)).toMatchObject({ terrain: "city", label: "动力舱", isKeyObjective: true, owner: "alliance" });
    expect(tileAt(st, RUNWAY)).toMatchObject({ terrain: "city", label: "W-2起降跑道", owner: "alliance" });
    // 舰外夜空归蝠翼人，甲板归守军；开局蝠翼人都在舰尾外的夜空里，伽恩已经落上甲板
    for (const t of st.tiles) expect(t.owner, key(t)).toBe(t.terrain === "river" ? "mutants" : "alliance");
    for (const id of BATS) expect(inSky(unit(start(), id)!), id).toBe(true);
    expect(inSky(unit(start(), JIAEN)!)).toBe(false);
    // 蚊子的飞艇只炸舰尾外那片夜空
    for (const c of BLAST) expect(inSky(c) && c.r >= 7, key(c)).toBe(true);
  });
});

describe("狂潮 · 伽恩 · 夜袭钢铁之心号：剧情和战局同步", () => {
  it("第1回合近炸榴弹扫过夜空：天上的蝠翼人都挨炸，伽恩不挨", () => {
    const s = start();
    expect(texts(s)).toMatch(/一万零七十八/);
    for (const id of BATS) expect(hp(s, id), id).toBe(150 - 45);
    expect(hp(s, JIAEN)).toBe(370);
  });

  it("第2回合第二轮炮火：已经扑上甲板的蝠翼人舰炮打不着；落羽的 W-2 咬上来", () => {
    let s = place(start(), BATS[0], ax(11, 8));
    s = through(s, 2);
    expect(hp(s, BATS[0])).toBe(105);
    expect(hp(s, BATS[1])).toBe(75);
    expect(texts(s)).toMatch(/嗷嗷嗷/);
    expect(unit(s, LUOYU)).toMatchObject({ faction: "alliance", generalId: "luoyu" });
  });

  it("第3回合蚊子的氢气飞艇在舰尾外炸开：还飘在那片夜空里的蝠翼人被吞掉，甲板上和北边夜空里的不挨", () => {
    let s = start();
    s = place(s, BATS[0], ax(11, 8));
    const north = SKY.find(c => c.r === 3)!;
    s = place(s, BATS[1], north);
    s = through(s, 3);
    expect(texts(s)).toMatch(/蚊子爷爷/);
    expect(hp(s, BATS[0])).toBe(105);
    expect(hp(s, BATS[1])).toBe(75);
    expect(unit(s, BATS[2])).toBeUndefined();
  });

  it("第4回合燃烧兵团坐蝰蛇落到甲板北侧，跑道上又滑出一队 W-2；第6回合楚光从升降梯走上来，一枪打中伽恩", () => {
    const s3 = through(start(), 3);
    for (const id of [...BURNING, ...SORTIE_1]) expect(unit(s3, id), id).toBeUndefined();
    const s4 = through(s3, 4);
    for (const id of [...BURNING, ...SORTIE_1]) expect(unit(s4, id)?.faction, id).toBe("alliance");
    expect(texts(s4)).toMatch(/长着翅膀的畜生/);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/戈摩！是你对不对/);
    const s6 = through(s5, 6);
    expect(unit(s6, CHUGUANG)).toMatchObject({ faction: "alliance", generalId: "chuguang", anchor: { q: LIFT.q, r: LIFT.r } });
    expect(hp(s6, JIAEN)).toBe(hp(s5, JIAEN) - 40);
    expect(texts(s6)).toMatch(/联盟的首领/);
    const s7 = through(s6, 7);
    for (const id of SORTIE_2) expect(unit(s7, id)?.faction, id).toBe("alliance");
    const s9 = through(s7, 9);
    for (const id of COMMANDO) expect(unit(s9, id)?.faction, id).toBe("enterprise");
  });

  it("先端掉 W-2 的起降跑道：之后的 W-2 落不下来，第4、第7回合不再出击", () => {
    let s = start();
    s = capture(s, col(RUNWAY), RUNWAY.r, bat(s, 0));
    expect(texts(s)).toMatch(/跑道落进了奇部落手里/);
    s = through(s, 7);
    for (const id of [...SORTIE_1, ...SORTIE_2]) expect(unit(s, id), id).toBeUndefined();
    // 燃烧兵团照样会来
    for (const id of BURNING) expect(unit(s, id), id).toBeDefined();
  });

  it("老玩家和硬核：甲板上的守军一档比一档多", () => {
    const at4 = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 4);
    const count = (d: "rookie" | "veteran" | "hardcore") => at4(d).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });
});

describe("狂潮 · 伽恩 · 夜袭钢铁之心号：胜负", () => {
  it("占下舰桥入口，连续两个回合开始时都还在手里才算赢", () => {
    let s = start();
    s = capture(s, col(BRIDGE), BRIDGE.r, bat(s, 0));
    expect(texts(s)).toMatch(/扑进了舰桥入口/);
    expect(s.outcome).toBe("ongoing");
    s = through(s, 2);
    expect(texts(s)).toMatch(/舰桥入口守住了一个回合/);
    expect(s.outcome).toBe("ongoing");
    s = through(s, 3);
    expect(s.outcome).toBe("victory");
    expect(tileAt(s, POWER).owner).toBe("mutants");
  });

  it("占下动力舱守满两个回合也算赢", () => {
    let s = start();
    s = capture(s, col(POWER), POWER.r, bat(s, 3));
    expect(texts(s)).toMatch(/钻进了动力舱/);
    s = through(s, 2);
    expect(texts(s)).toMatch(/动力舱守住了一个回合/);
    expect(s.outcome).toBe("ongoing");
    s = through(s, 3);
    expect(s.outcome).toBe("victory");
    expect(tileAt(s, BRIDGE).owner).toBe("mutants");
  });

  it("占下以后下一个回合开始时已经丢了，就不算守住，回合推下去也赢不了", () => {
    let s = start();
    s = capture(s, col(BRIDGE), BRIDGE.r, bat(s, 0));
    s = owner(s, BRIDGE, "alliance");
    s = through(s, 2);
    expect(texts(s)).not.toMatch(/守住了一个回合/);
    s = through(s, 5);
    expect(s.outcome).toBe("ongoing");
    expect(s.triggeredEvents).not.toContain("evt-a213-bridge-1h");
  });

  it("舰桥入口和动力舱两处都拿下，当场就赢", () => {
    let s = start();
    s = capture(s, col(BRIDGE), BRIDGE.r, bat(s, 0));
    expect(s.outcome).toBe("ongoing");
    s = capture(s, col(POWER), POWER.r, bat(s, 3));
    expect(s.outcome).toBe("victory");
  });

  it("第9回合占下、守满两个回合，第10回合打完时还算赢；第10回合才占下就来不及了", () => {
    let s = through(start(), 9);
    s = capture(s, col(BRIDGE), BRIDGE.r, bat(s, 0));
    s = through(s, 10);
    expect(s.outcome).toBe("ongoing");
    s = through(s, 11);
    expect(s.outcome).toBe("victory");
    let late = through(start(), 10);
    late = capture(late, col(BRIDGE), BRIDGE.r, bat(late, 0));
    late = through(late, 11);
    expect(late.outcome).toBe("defeat");
  });

  it("伽恩倒下就输", () => {
    const s = through(without(start(), JIAEN), 2);
    expect(s.outcome).toBe("defeat");
  });
});
