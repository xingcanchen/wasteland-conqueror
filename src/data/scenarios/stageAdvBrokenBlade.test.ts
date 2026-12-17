import { describe, expect, it } from "vitest";
import { createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import type { AxialCoord, ScenarioDef } from "../../engine/types";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV_BROKENBLADE_213 as st, ADV_BROKENBLADE_COORDS, ADV_BROKENBLADE_UIDS } from "./stageAdvBrokenBlade213";
import { STAGE_LEG05_CAVE_213 } from "./stageLeg05Cave213";
import { allLines, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 733 章（兽王来到欧隆的洞窟）到 740 章（兽王对人皇说这片山脉便是联军的终点）
const CHAPTER_END = 740;
const { OULONG, GUNS, PURGE, CHILIARCH, SECOND, FIRST, CHILIADS, MODELIN, GARRISON, CLOUDWINGS, STORM, STORM_MAIN } = ADV_BROKENBLADE_UIDS;
const { BLACK_CLOUD, FUSHAN, MAIN_CAVE, WEST_CAVE, EAST_CAVE, FORGE, TUNNELS, DOWNHILL, HALFWAY, SLOPE } = ADV_BROKENBLADE_COORDS;
const start = (s: ScenarioDef = st) => createInitialGameState(s);
const tileAt = (s: { tiles: GameState["tiles"] }, c: AxialCoord) => s.tiles.find(t => key(t) === key(c))!;
const col = (c: AxialCoord) => c.q + (c.r - (c.r & 1)) / 2;
const hp = (s: GameState, uid: string) => unit(s, uid)?.hp ?? 0;
const inside = (zone: AxialCoord[], c: AxialCoord) => zone.some(x => key(x) === key(c));
const place = (s: GameState, uid: string, c: AxialCoord): GameState => ({ ...s, units: s.units.map(u => u.uid === uid ? { ...u, q: c.q, r: c.r } : u) });
const mutant = (s: GameState, i: number) => s.units.filter(u => u.faction === "mutants" && u.uid !== OULONG)[i];
const free = (s: GameState, zone: AxialCoord[]) => zone.find(c => !s.units.some(u => key(u) === key(c)))!;
const progress = (s: GameState, id: string) =>
  objectiveProgress(st.objectives.find(o => o.id === id)!, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);

describe("狂潮 · 兽王与欧隆 · 断刃山诱敌入洞：地图和原著约定", () => {
  it("岩斧氏族视角的逆转推演：排在伽恩夜袭钢铁之心号之后、血山之前，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["oulong"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-213-fushan", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-09-bloodpeak-213");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "mutants", era: "213", maxTurns: 12 });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.enemyProduction ?? []).toEqual([]);
    // 兽王是全息投影，只指挥不上阵；欧隆是唯一的将领
    expect(unit(start(), OULONG)).toMatchObject({ defId: "oulong_brute", generalId: "oulong", faction: "mutants" });
    expect(start().units.some(u => u.generalId === "shouwang")).toBe(false);
    // 岩斧氏族的人马不随难度变
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "mutants")).toHaveLength(15);
  });

  it("只打仗：没有骸骨、吃人和孵化室；白磷弹只有一句旁白；百夫长只由旁白转述", () => {
    for (const line of allLines(st)) {
      expect(line.text).not.toMatch(/骸骨|饱餐|吃人|孵化|烤肉/);
      expect(line.speaker).not.toMatch(/百夫长|副官|哥布林/);
    }
    const phosphorus = allLines(st).filter(l => l.text.includes("白磷"));
    expect(phosphorus).toHaveLength(1);
    expect(phosphorus[0].speaker).toBe("旁白");
    // “剁碎了他们”是第 735 章打企业佣兵时喊的，不挪到这一仗
    expect(allLines(st).some(l => l.text.includes("剁碎了他们"))).toBe(false);
    // 开场用原著里欧隆和兽王的对话，不用“饱餐一顿”那一句
    expect(st.introDialogues!.filter(l => l.speaker !== "旁白").map(l => [l.speaker, l.text])).toEqual([
      ["欧隆", "什么事儿？"], ["“兽王”", "给你带来了个好消息。"], ["欧隆", "那我可真是期待。"],
    ]);
    // 结局只用一句旁白交代原著
    expect(st.victoryDialogues!.at(-1)).toMatchObject({ speaker: "旁白", text: expect.stringMatching(/^原著里/) });
  });

  it("地图沿用军团线“断刃山洞”：地形、地名一格不动；北坡和三个洞口开局在第二千人队手里，坑道是岩斧氏族的", () => {
    expect(st.mapArtOrder).toBe(STAGE_LEG05_CAVE_213.mapArtOrder);
    for (const t of st.tiles) {
      const leg = tileAt(STAGE_LEG05_CAVE_213, t);
      expect([t.terrain, t.label], key(t)).toEqual([leg.terrain, leg.label]);
    }
    expect(tileAt(st, BLACK_CLOUD)).toMatchObject({ label: "黑云山阵地", owner: "legion", isKeyObjective: true });
    expect(tileAt(st, MAIN_CAVE)).toMatchObject({ label: "断刃山北坡洞口的阵地", owner: "legion", isKeyObjective: true });
    expect(tileAt(st, FUSHAN)).toMatchObject({ label: "府山前进营地", owner: "alliance" });
    expect(tileAt(st, FORGE)).toMatchObject({ label: "铸造室", owner: "mutants" });
    // 洞口的掩体开局不在岩斧氏族手里，丢了也不会当场判负
    for (const c of [WEST_CAVE, EAST_CAVE]) expect(tileAt(st, c)).toMatchObject({ terrain: "shelter", owner: "legion" });
    for (const t of st.tiles) if (t.terrain === "shelter") expect(t.owner, key(t)).not.toBe("mutants");
    // 开局岩斧氏族都在坑道里，第二千人队在洞口和坑道里，莫德林和两支百人队守着黑云山
    for (const u of start().units.filter(u => u.faction === "mutants")) expect(inside(TUNNELS, u), u.uid).toBe(true);
    expect(unit(start(), PURGE)).toMatchObject({ faction: "legion" });
    expect(inside(TUNNELS, unit(start(), PURGE)!)).toBe(true);
    expect(unit(start(), MODELIN)).toMatchObject({ generalId: "modelin", anchor: { q: BLACK_CLOUD.q, r: BLACK_CLOUD.r } });
    // 守山的两支百人队不算进“两个千人队”
    for (const id of [MODELIN, ...GARRISON]) expect(CHILIADS).not.toContain(id);
    for (const id of [...SECOND, ...FIRST]) expect(CHILIADS).toContain(id);
  });
});

describe("狂潮 · 兽王与欧隆 · 断刃山诱敌入洞：剧情和战局同步", () => {
  it("第2回合利乌姆准许动用第一千人队，黑云山上的人涌下山", () => {
    const s1 = start();
    for (const id of FIRST) expect(unit(s1, id), id).toBeUndefined();
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/第一千人队/);
    for (const id of FIRST) expect(unit(s2, id)?.faction, id).toBe("legion");
  });

  it("第3回合坑道像迷宫：钻进坑道的军团挨打，岩斧氏族不挨；楚光请企业派云蜓到黑云山西侧待命", () => {
    const s2 = through(start(), 2);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/狗洞/);
    expect(texts(s3)).toMatch(/截断了后路/);
    expect(texts(s3)).toMatch(/云蜓攻击编队/);
    expect(hp(s3, PURGE)).toBe(hp(s2, PURGE) - 25);
    const goblin = mutant(s2, 0);
    expect(hp(s3, goblin.uid)).toBe(goblin.hp);
    // 还在洞口外的千夫长不挨
    expect(hp(s3, CHILIARCH)).toBe(hp(s2, CHILIARCH));
  });

  it("第4回合两个千人队往黑云山撤；哥布林把机枪和短炮扛出来往山下打", () => {
    const s3 = through(start(), 3);
    for (const id of GUNS) expect(unit(s3, id), id).toBeUndefined();
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/从洞口追了出来/);
    for (const id of GUNS) expect(unit(s4, id)?.faction, id).toBe("mutants");
    expect(unit(s4, "a213b-shortgun")?.defId).toBe("mutant_recoilless");
    for (const id of [...SECOND, ...FIRST]) expect(unit(s4, id)?.anchor, id).toMatchObject({ q: BLACK_CLOUD.q, r: BLACK_CLOUD.r, radius: 2 });
    // 守山的百人队照旧守着阵地
    expect(unit(s4, GARRISON[1])?.anchor).toMatchObject({ q: BLACK_CLOUD.q, r: BLACK_CLOUD.r, radius: 0 });
    // 往山下撤的人挨机枪和短炮
    expect(inside(DOWNHILL, unit(s3, CHILIARCH)!)).toBe(true);
    expect(hp(s4, CHILIARCH)).toBe(hp(s3, CHILIARCH) - 15);
  });

  it("第6回合六架云蜓杀出来，打掉半山腰的机枪阵地，两个千人队趁机撤下山；守山的百人队留着", () => {
    let s5 = through(start(), 5);
    const gunner = mutant(s5, 1);
    s5 = place(s5, gunner.uid, free(s5, HALFWAY));
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/是那家伙来了吗/);
    for (const id of CLOUDWINGS) expect(unit(s6, id)?.faction, id).toBe("enterprise");
    expect(hp(s6, gunner.uid)).toBe(gunner.hp - 30);
    for (const id of [...SECOND, ...FIRST]) {
      expect(unit(s6, id), id).toBeUndefined();
      expect(s6.surrenderedUids, id).toContain(id);
    }
    for (const id of [MODELIN, ...GARRISON]) expect(unit(s6, id)?.faction, id).toBe("legion");
    // 撤下山的就算跑了：全歼两个千人队的次要目标再也做不成
    expect(progress(s6, "obj-a213b-annihilate").done).toBe(false);
  });

  it("云蜓赶到之前把两个千人队全歼在山下：次要目标达成，兽王的算盘打成了", () => {
    let s = through(start(), 2);
    s = without(s, ...CHILIADS);
    expect(progress(s, "obj-a213b-annihilate").done).toBe(true);
    s = through(s, 6);
    for (const id of CHILIADS) expect(s.surrenderedUids, id).not.toContain(id);
    expect(unit(s, CLOUDWINGS[0])?.faction).toBe("enterprise");
    expect(progress(s, "obj-a213b-annihilate").done).toBe(true);
  });

  it("第7回合风暴兵团从府山开过来；第8回合白磷弹砸在追出山洞的绿皮头上，欧隆吼起来", () => {
    const s6 = through(start(), 6);
    for (const id of STORM) expect(unit(s6, id), id).toBeUndefined();
    const s7 = through(s6, 7);
    expect(texts(s7)).toMatch(/你们是哪支部队的/);
    expect(texts(s7)).toMatch(/风暴兵团！/);
    for (const id of STORM) expect(unit(s7, id)?.faction, id).toBe("alliance");
    let pre = s7;
    const gunner = mutant(pre, 2);
    pre = place(pre, gunner.uid, free(pre, SLOPE));
    const goblin = mutant(pre, 0);
    const s8 = through(pre, 8);
    expect(texts(s8)).toMatch(/白磷弹/);
    expect(texts(s8)).toMatch(/都给欧隆去死/);
    expect(hp(s8, gunner.uid)).toBe(gunner.hp - 25);
    // 还在坑道里的不挨
    expect(inside(SLOPE, goblin)).toBe(false);
    expect(hp(s8, goblin.uid)).toBe(goblin.hp);
  });

  it("第9回合云蜓打光弹药返航；第10回合风暴兵团的后一批人马开过来", () => {
    const s8 = through(start(), 8);
    for (const id of CLOUDWINGS) expect(unit(s8, id), id).toBeDefined();
    const s9 = through(s8, 9);
    expect(texts(s9)).toMatch(/军事基地/);
    for (const id of CLOUDWINGS) {
      expect(unit(s9, id), id).toBeUndefined();
      expect(s9.surrenderedUids).toContain(id);
    }
    const s10 = through(s9, 10);
    for (const id of STORM_MAIN) expect(unit(s10, id)?.faction, id).toBe("alliance");
  });

  it("布好防空：云蜓返航之前打下一队就算达成，返航以后也不翻旧账", () => {
    let s = through(start(), 6);
    expect(progress(s, "obj-a213b-aa").done).toBe(false);
    s = without(s, CLOUDWINGS[0]);
    expect(progress(s, "obj-a213b-aa").done).toBe(true);
    s = through(s, 9);
    expect(progress(s, "obj-a213b-aa").done).toBe(true);
    // 一队也没打下，返航之后就做不成了
    const missed = through(start(), 9);
    expect(progress(missed, "obj-a213b-aa").done).toBe(false);
  });

  it("老玩家和硬核：冲进山里的千人队和风暴兵团一档比一档多", () => {
    const at = (d: "rookie" | "veteran" | "hardcore", turn: number, faction: string) =>
      through(createInitialGameState(applyDifficulty(st, d)), turn).units.filter(u => u.faction === faction).length;
    expect(at("veteran", 2, "legion")).toBeGreaterThan(at("rookie", 2, "legion"));
    expect(at("hardcore", 2, "legion")).toBeGreaterThan(at("veteran", 2, "legion"));
    expect(at("veteran", 10, "alliance")).toBeGreaterThan(at("rookie", 10, "alliance"));
    expect(at("hardcore", 10, "alliance")).toBeGreaterThan(at("veteran", 10, "alliance"));
  });
});

describe("狂潮 · 兽王与欧隆 · 断刃山诱敌入洞：胜负", () => {
  it("北坡洞口拿回来是退路，光有退路还不算赢；再杀上黑云山就赢", () => {
    let s = start();
    s = capture(s, col(MAIN_CAVE), MAIN_CAVE.r, mutant(s, 0));
    expect(texts(s)).toMatch(/退路有了/);
    expect(s.outcome).toBe("ongoing");
    s = capture(s, col(BLACK_CLOUD), BLACK_CLOUD.r, mutant(s, 1));
    expect(s.outcome).toBe("victory");
  });

  it("只占下黑云山、北坡洞口丢在别人手里，不算赢", () => {
    let s = start();
    s = capture(s, col(BLACK_CLOUD), BLACK_CLOUD.r, mutant(s, 1));
    expect(s.outcome).toBe("ongoing");
    expect(tileAt(s, MAIN_CAVE).owner).toBe("legion");
  });

  it("欧隆倒下就输", () => {
    const s = through(without(start(), OULONG), 2);
    expect(s.outcome).toBe("defeat");
  });

  it("第12回合打完还没杀上黑云山就输", () => {
    const s12 = through(start(), 12);
    expect(s12.outcome).toBe("ongoing");
    expect(through(s12, 13).outcome).toBe("defeat");
  });
});
