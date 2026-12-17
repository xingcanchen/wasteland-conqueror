import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { hexDistance } from "../../engine/hexMath";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_LEG_TIANDU_214 as st, LEG_TIANDU_COORDS, LEG_TIANDU_UIDS } from "./stageLegTiandu214";
import { allLines, allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 877 章（兵临天都）到 880 章（撤到阿卡勒县以西）
const CHAPTER_END = 880;
const { RYAN, TANKS, IFVS, GREYHOUND, EXO, GLORY, SPG, MAIN, PETRUK, THE_311, SEVENTIETH, GUNS_155, FLANKS, DEATH, BIANYUAN, SKULL_2B,
  NORTH_ARM, SOUTH_ARM, VILLAGE_FOES, MOLES, THE_307, PURSUIT } = LEG_TIANDU_UIDS;
const { HQ, VILLAGE, FRONT_70, WOODS_307, LUDER, EXITS, WRECKS, BLAST, FRONT_LINE } = LEG_TIANDU_COORDS;
const start = () => createInitialGameState(st);
const tile = (s: GameState, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const col = (c: { q: number; r: number }) => c.q + (c.r - (c.r & 1)) / 2;
/** 把部队挪到撤离点东边，再真实走上去 */
const walkOut = (s: GameState, uid: string, exit = EXITS[4]): GameState => {
  const beside = { q: exit.q + 1, r: exit.r };
  const cleared = { ...s, units: s.units.filter(u => u.uid === uid || (key(u) !== key(beside) && key(u) !== key(exit)))
    .map(u => u.uid === uid ? { ...u, ...beside, acted: false, hasMoved: false } : u) };
  return moveUnit(cleared, uid, exit);
};

describe("军团线 天都西郊 · 瑞恩突围：地图和原著约定", () => {
  it("南方军团视角：瑞恩坐指挥车撤退（锁定），不征兵、不复活；排在阿卡勒会战之后、拉文卡之前", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["ruien"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.legion, "leg-214-akale", st.id);
    expectOrder(STAGE_ORDER.legion, st.id, "leg-07-ravinka-214");
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "214", hostileFactions: ["alliance"], mapArtOrder: 23, maxTurns: 10 });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.enemyProduction).toBeUndefined();
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.factionLabels?.legion).toMatch(/瑞恩/);
    expect(st.alliesLabel).toMatch(/第311千人队/);
    // 副官、杨凯没有立绘，只在旁白里；说话的是瑞恩、约翰、皮克利、彼得鲁克、边缘划水和鼹鼠
    const speakers = new Set(allLines(st).map(l => l.speaker));
    for (const name of ["副官", "杨凯"]) expect(speakers.has(name), name).toBe(false);
    expect([...speakers].sort()).toEqual(["峡谷在逃鼹鼠", "旁白", "瑞恩", "约翰", "皮克利", "彼得鲁克", "边缘划水"].sort());
    for (const [name, id] of Object.entries({ 约翰: "yuehan", 皮克利: "pikeli", 彼得鲁克: "bideluke" })) expect(allLines(st).filter(l => l.speaker === name).every(l => l.portraitId === id), name).toBe(true);
    expect(allLines(st).filter(l => l.speaker === "瑞恩").length, "瑞恩").toBeGreaterThan(0);
    expect(allLines(st).filter(l => l.speaker === "瑞恩").every(l => l.portraitId === "ruien"), "瑞恩").toBe(true);
  });

  it("不写的暴行：不提燃烧弹、轰雄狮城和拿天宫瓦解抵抗意志；没有飞艇炮击，村子里没有平民兵牌", () => {
    const all = allLines(st).map(l => l.text).join("\n") + st.briefing + st.subtitle;
    for (const w of [/燃烧弹/, /白磷/, /雄狮城/, /抵抗意志/, /佯攻/, /轰击/]) expect(all).not.toMatch(w);
    // 飞艇开局即坠落：图上没有飞艇兵牌，坠落用打击近似
    expect(allUnits(st).some(x => x.defId === "iron_heart_airship")).toBe(false);
    // 平民不做兵牌：所有部队都是军团、第311千人队或联合部队
    for (const x of allUnits(st)) expect(["legion", "allies", "alliance"], x.uid).toContain(x.faction);
    for (const x of allUnits(st).filter(x => x.faction === "allies")) expect(THE_311).toContain(x.uid);
  });

  it("西退东：东边是天都西郊三个万人队的阵地，南边是永流河，撤离点都在西边缘的北岸", () => {
    const s = start();
    for (let c = 0; c < 16; c++) expect(["river", "bridge"], `(${c},8)`).toContain(s.tiles.find(t => col(t) === c && t.r === 8)!.terrain);
    expect(s.tiles.filter(t => t.terrain === "bridge")).toHaveLength(2);
    // 北边一线田野在联盟手里，北钳从这边压下来；西北角的撤离点除外
    for (let c = 1; c < 16; c++) expect(s.tiles.find(t => col(t) === c && t.r === 0)!.owner, `(${c},0)`).toBe("alliance");
    expect(tile(s, HQ)).toMatchObject({ terrain: "city", owner: "legion", isKeyObjective: true, label: "第30万人队指挥部" });
    expect(tile(s, FRONT_70)).toMatchObject({ owner: "alliance", label: "天都西郊 · 第70万人队阵地" });
    expect(tile(s, VILLAGE)).toMatchObject({ owner: "legion", label: "废弃的小村庄" });
    expect(tile(s, WOODS_307)).toMatchObject({ terrain: "forest", label: "第307千人队修整的树林" });
    expect(tile(s, LUDER)).toMatchObject({ terrain: "ruins", label: "路德尔镇废墟" });
    for (const c of WRECKS) expect(tile(s, c), key(c)).toMatchObject({ terrain: "ruins", label: "坠毁的飞艇" });
    for (const c of EXITS) {
      expect(col(c)).toBe(0);
      expect(c.r).toBeLessThan(8);
      expect(tile(s, c)).toMatchObject({ owner: "legion", isKeyObjective: true });
    }
  });

  it("开局：东线部队在指挥部到前沿一线，第311千人队是守村子的友军，第70万人队和155毫米炮在东边", () => {
    const s = start();
    expect(unit(s, RYAN)).toMatchObject({ defId: "hyena_apc", faction: "legion", ...HQ });
    for (const id of MAIN) expect(unit(s, id)?.faction, id).toBe("legion");
    for (const id of THE_311) {
      expect(unit(s, id), id).toMatchObject({ faction: "allies", anchor: { radius: 1 } });
      expect(hexDistance(unit(s, id)!, VILLAGE), id).toBeLessThanOrEqual(1);
    }
    for (const id of [...SEVENTIETH, ...GUNS_155]) expect(col(unit(s, id)!), id).toBeGreaterThanOrEqual(13);
    for (const id of GUNS_155) expect(unit(s, id)).toMatchObject({ defId: "field_gun_155", faction: "alliance", anchor: { radius: 0 } });
    // 三档我方兵力一样，难度只加敌人
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "legion")).toHaveLength(MAIN.length + 1);
  });
});

describe("军团线 天都西郊：剧情和战局同步", () => {
  it("第1回合五艘飞艇被拽落，坠在前沿阵地上：前沿部队挨炸，指挥部周围的部队没事；约翰坐逃生舱走了", () => {
    const s = start();
    expect(texts(s)).toMatch(/重力井/);
    expect(texts(s)).toMatch(/你们在干什么/);
    expect(texts(s)).toMatch(/逃生舱/);
    const hit = MAIN.filter(id => BLAST.some(c => key(c) === key(unit(s, id)!)));
    expect(hit.length).toBeGreaterThanOrEqual(5);
    for (const id of hit) expect(unit(s, id)!.hp, id).toBe(unit(s, id)!.maxHp - 45);
    for (const id of [RYAN, SPG, IFVS[1], GLORY[2]]) expect(unit(s, id)!.hp, id).toBe(unit(s, id)!.maxHp);
  });

  it("第2回合155毫米炮开火、皮克利冲锋，两翼、死亡兵团和骷髅兵团一并压上", () => {
    const s1 = start();
    const front = MAIN.filter(id => FRONT_LINE.some(c => key(c) === key(unit(s1, id)!)));
    expect(front.length).toBeGreaterThan(0);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/复仇的时候到了/);
    expect(texts(s2)).toMatch(/结束这场战斗/);
    for (const id of [...FLANKS, ...DEATH, SKULL_2B]) expect(unit(s2, id)?.faction, id).toBe("alliance");
    expect(unit(s2, BIANYUAN)).toMatchObject({ generalId: "bianyuan" });
    expect(unit(s2, SKULL_2B)!.defId).toBe("alliance_tank_2b");
    for (const id of front) expect(unit(s2, id)?.hp ?? 0, id).toBeLessThan(unit(s1, id)!.hp);
  });

  it("第3回合六十兆焦的炮弹打中征服者十号，前线被赶到永流河边，两路钳子从北边和南岸压过来", () => {
    const s2 = through(start(), 2);
    const hp = unit(s2, TANKS[0])!.hp;
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/六十兆焦/);
    expect(texts(s3)).toMatch(/永流河的边上/);
    expect(texts(s3)).toMatch(/钳形包围/);
    expect(unit(s3, TANKS[0])!.hp).toBe(hp - 100);
    for (const id of NORTH_ARM) expect(unit(s3, id)!.r, id).toBeLessThanOrEqual(1);
    for (const id of SOUTH_ARM) expect(unit(s3, id)!.r, id).toBeGreaterThanOrEqual(9);
    // 两路钳子都在西半边，堵的是撤退路
    for (const id of [...NORTH_ARM, ...SOUTH_ARM]) expect(col(unit(s3, id)!), id).toBeLessThanOrEqual(6);
  });

  it("第4回合瑞恩下令撤退，坚守指挥部就此完成；第311千人队被困在村子里，一栋瓦片房被压垮", () => {
    const s3 = through(start(), 3);
    expect(s3.heldObjectiveIds ?? []).not.toContain("obj-tdu-hold");
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/“撤退”这个词/);
    expect(texts(s4)).toMatch(/必须想办法从这里突围/);
    expect(s4.heldObjectiveIds).toContain("obj-tdu-hold");
    expect(unit(s4, THE_311[2])).toBeUndefined();
    expect(s4.surrenderedUids).not.toContain(THE_311[2]);
    for (const id of VILLAGE_FOES) expect(unit(s4, id)?.faction, id).toBe("alliance");
    expect(s4.outcome).toBe("ongoing");
  });

  it("第5回合鼹鼠的坦克碾进村子，彼得鲁克投降（不判负）；副官报告第307千人队在树林里修整", () => {
    const s5 = through(start(), 5);
    expect(texts(s5)).toMatch(/我投降/);
    expect(texts(s5)).toMatch(/放下武器投降/);
    expect(texts(s5)).toMatch(/第307千人队有消息了/);
    for (const id of [PETRUK, THE_311[1]]) {
      expect(unit(s5, id), id).toBeUndefined();
      expect(s5.surrenderedUids, id).toContain(id);
    }
    expect(tile(s5, VILLAGE).owner).toBe("alliance");
    expect(unit(s5, MOLES)).toMatchObject({ generalId: "moles", defId: "alliance_tank_3", faction: "alliance" });
    for (const id of THE_307) expect(unit(s5, id)?.faction, id).toBe("legion");
    expect(key(unit(s5, THE_307[0])!)).toBe(key(WOODS_307));
    expect(s5.outcome).toBe("ongoing");
  });

  it("彼得鲁克已经阵亡时不播他投降的台词，剩下的人照样投降", () => {
    const s4 = through(start(), 4);
    const s5 = through(without(s4, PETRUK), 5);
    expect(texts(s5)).not.toMatch(/我投降/);
    expect(s5.surrenderedUids).toContain(THE_311[1]);
  });

  it("第6回合天亮，联合部队还在追", () => {
    const s6 = through(start(), 6);
    expect(texts(s6)).toMatch(/黎明的日出/);
    for (const id of PURSUIT) expect(unit(s6, id)?.faction, id).toBe("alliance");
  });

  it("难度越高，两路钳子越多，堵在西撤路上的人也越多", () => {
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 4).units
      .filter(u => u.faction === "alliance" && col(u) <= 6 && u.defId !== "mosquito_bomber" && !VILLAGE_FOES.includes(u.uid)).length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });
});

describe("军团线 天都西郊：胜负", () => {
  it("撤退命令下达之前，走到西边也撤不出去", () => {
    const early = walkOut(through(start(), 3), RYAN);
    expect(unit(early, RYAN)).toBeDefined();
    expect(early.outcome).toBe("ongoing");
  });

  it("撤退命令下达后，瑞恩的指挥车和至少三支部队撤到西边才过关", () => {
    let s = through(start(), 4);
    s = walkOut(s, RYAN, EXITS[0]);
    expect(unit(s, RYAN)).toBeUndefined();
    expect(s.surrenderedUids).toContain(RYAN);
    expect(s.outcome).toBe("ongoing");
    s = walkOut(s, IFVS[0], EXITS[2]);
    s = walkOut(s, GREYHOUND, EXITS[3]);
    expect(s.outcome).toBe("ongoing");
    s = walkOut(s, GLORY[2], EXITS[6]);
    expect(s.outcome).toBe("victory");
    expect(texts(s)).toMatch(/三千余人撤了回来/);
    expect(texts(s)).toMatch(/我们没有输/);
  });

  it("部队先撤出去、瑞恩后到也算；第307千人队接出去是次要目标", () => {
    let s = through(start(), 5);
    const obj = st.objectives.find(o => o.id === "obj-tdu-307")!;
    expect(objectiveProgress(obj, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids).done).toBe(false);
    for (const id of [...THE_307, EXO[2], SPG, TANKS[2]]) s = walkOut(s, id, EXITS[1]);
    expect(objectiveProgress(obj, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids).done).toBe(true);
    expect(s.outcome).toBe("ongoing");
    s = walkOut(s, RYAN);
    expect(s.outcome).toBe("victory");
  });

  it("瑞恩阵亡判负；撤退命令之前丢了指挥部判负，之后不判；折损多到凑不够三支判负", () => {
    expect(advanceTurnAndIncome(without(start(), RYAN)).outcome).toBe("defeat");
    const lose = (s: GameState) => ({ ...s, tiles: s.tiles.map(t => key(t) === key(HQ) ? { ...t, owner: "alliance" as const } : t) });
    expect(advanceTurnAndIncome(lose(through(start(), 2))).outcome).toBe("defeat");
    const s4 = through(start(), 4);
    expect(advanceTurnAndIncome(lose(s4)).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(without(s4, ...MAIN.slice(0, MAIN.length - 3))).outcome).toBe("ongoing");
    const short = advanceTurnAndIncome(without(s4, ...MAIN.slice(0, MAIN.length - 2)));
    expect(short.outcome).toBe("defeat");
    expect(short.outcomeReason).toMatch(/凑不够/);
  });

  it("第10回合打完还没撤出去就超时；主要目标和次要目标对上原著", () => {
    expect(through(start(), 11).outcome).toBe("defeat");
    expect(st.objectives.filter(o => !o.optional).map(o => o.id)).toEqual(["obj-tdu-hold", "obj-tdu-alive", "obj-tdu-ryan", "obj-tdu-main"]);
    expect(st.objectives.find(o => o.id === "obj-tdu-main")).toMatchObject({ minCount: 3, targetUnitUids: MAIN });
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-tdu-307"]);
    // 第311千人队投降是剧情：不在任何撤离和保护名单里
    for (const o of st.objectives) for (const id of THE_311) expect(o.targetUnitUids ?? [], o.id).not.toContain(id);
  });

  it("开场和胜利对白对上原著", () => {
    const intro = st.introDialogues!.map(l => l.text).join("\n");
    for (const w of [/雨季/, /阿卡勒县/, /二十公里/, /第70万人队/, /都城便会易主/]) expect(intro).toMatch(w);
    const victory = st.victoryDialogues!.map(l => l.text).join("\n");
    for (const w of [/二十四小时/, /阿卡勒县的西边/, /三千余人/, /斗败了的公鸡/, /我们没有输/]) expect(victory).toMatch(w);
  });
});
