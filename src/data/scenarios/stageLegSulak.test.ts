import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { hexNeighbors } from "../../engine/hexMath";
import { STAGE_ORDER } from "../campaignCatalog";
import { CAMPAIGN_SCENARIOS } from "./index";
import { STAGE_LEG_SULAK_214 as st, LEG_SULAK_COORDS, LEG_SULAK_UIDS } from "./stageLegSulak214";
import { allLines, allUnits, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 851 章（炮击与突破）到 854 章（月族人抵抗军炮击第 172 千人队）
const CHAPTER_END = 854;
const { TANKS, INFANTRY, APC, GUNS, HORN, THE_172ND, DUMT, FRONT, ISCHER, REAR_111, SECOND, COAST_GUARD, FIRST, COUNTER, MOON_SCOUT } = LEG_SULAK_UIDS;
const { LINE, SULAK, COAST, TRENCH, STATION, LINE_111, STATION_AREA, TRENCH_AREA, NE_WOODS } = LEG_SULAK_COORDS;
const start = () => createInitialGameState(st);
const tile = (s: GameState, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const progress = (s: GameState, id: string) =>
  objectiveProgress(st.objectives.find(o => o.id === id)!, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
const PLAYER = [...TANKS, ...INFANTRY, APC, ...GUNS, HORN];

describe("军团线 苏拉克县突破 · 第17万人队：地图和原著约定", () => {
  it("南方军团视角：罗斯带第171千人队打头（锁定），奥莱特任选；不征兵、不复活；排在广田之后、阿卡勒之前", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["luosi"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.legion, "leg-06-guangtian-213", st.id);
    expectOrder(STAGE_ORDER.legion, st.id, "leg-214-akale");
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "214", hostileFactions: ["alliance"], maxTurns: 8 });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.allowedGeneralIds).toEqual(["aoleite", "luosi"]);
    expect(st.enemyProduction).toBeUndefined();
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.factionLabels?.legion).toMatch(/第17万人队/);
    // 和主线“里德布尔突击”同一张狮州雨季的画面
    expect(st.mapArtOrder).toBe(CAMPAIGN_SCENARIOS.find(s => s.id === "all-22-leedsbour-214")!.mapArtOrder);
  });

  it("奥莱特、罗斯、伊舍尔、杜姆特、麦克伦都用自己的立绘说原话", () => {
    const lines = allLines(st);
    for (const [name, id] of Object.entries({ 奥莱特: "aoleite", 罗斯: "luosi", 伊舍尔: "isher", 杜姆特: "dumute" })) {
      const said = lines.filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    const mcclen = lines.filter(l => l.portraitId === "mcclen");
    expect(mcclen.map(l => l.text)).toEqual(["我的想法和你差不多，这里的土著确实不怎么样，不过现在说赢还太早了点。", "联盟的使者就在天都，我不认为他们会装作没有看见。"]);
    expect(mcclen.every(l => l.speaker === "麦克伦")).toBe(true);
    // 麦克伦不带兵
    expect(allUnits(st).filter(u => u.generalId).map(u => [u.uid, u.generalId])).toEqual([["sul-tank-1", "luosi"]]);
  });

  it("补枪、枪毙被绑的人、揪人处决都不进关", () => {
    const words = [...allLines(st).map(l => l.text), st.briefing, st.subtitle, ...st.objectives.map(o => o.text)].join("\n");
    for (const w of [/补枪/, /枪毙/, /处决/, /毙了/, /天匪/, /天王军/, /绑/]) expect(words).not.toMatch(w);
  });

  it("地图：南边缘是车站，西边是海；西北段防线、苏拉克县城、海岸线是要拿下的城格", () => {
    const s = start();
    for (const [c, label] of [[LINE, "西北段防线第111千人队阵地"], [SULAK, "苏拉克县城"], [COAST, "狮州西北角海岸线"]] as const)
      expect(tile(s, c), label).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label });
    expect(tile(s, TRENCH)).toMatchObject({ terrain: "city", owner: "alliance", label: "婆罗国第一万人队的战壕阵地" });
    expect(tile(s, TRENCH).isKeyObjective).toBeFalsy();
    expect(tile(s, STATION)).toMatchObject({ terrain: "city", owner: "legion", label: "西帆港北边的车站" });
    expect(colRow(STATION)[1]).toBe(10);
    // 海岸线挨着海
    expect(hexNeighbors(COAST).some(c => s.tiles.find(t => key(t) === key(c))?.terrain === "river")).toBe(true);
    expect(s.tiles.filter(t => t.q + (t.r - (t.r & 1)) / 2 === 0).every(t => t.terrain === "river")).toBe(true);
    // 第 111 千人队的战壕
    for (const c of [[3, 8], [5, 8], [7, 8], [9, 8], [11, 8]]) expect(s.tiles.find(t => colRow(t)[0] === c[0] && t.r === c[1])!.structure).toMatchObject({ kind: "trench", faction: "alliance" });
  });

  it("开局：第171千人队的十辆坦克在田野边缘，号角号在头顶；苏拉克县城里没有守军", () => {
    const s = start();
    for (const id of TANKS) expect(unit(s, id), id).toMatchObject({ defId: "conqueror_10", faction: "legion" });
    expect(unit(s, HORN)).toMatchObject({ defId: "iron_heart_airship", faction: "legion" });
    for (const id of GUNS) expect(unit(s, id)!.defId).toBe("howitzer_100mm");
    for (const id of PLAYER) expect(colRow(unit(s, id)!)[1], id).toBeGreaterThanOrEqual(9);
    for (const id of [DUMT, ...FRONT, ISCHER, ...REAR_111, ...SECOND, COAST_GUARD, ...FIRST]) expect(unit(s, id)?.faction, id).toBe("alliance");
    for (const d of ["rookie", "veteran", "hardcore"] as const) {
      const sd = createInitialGameState(applyDifficulty(st, d));
      // 三档我方兵力一样，难度只加敌人；进县时没有遭到任何抵抗
      expect(sd.units.filter(u => u.faction === "legion").map(u => u.uid).sort(), d).toEqual([...PLAYER].sort());
      expect(sd.units.some(u => key(u) === key(SULAK)), d).toBe(false);
    }
  });
});

describe("军团线 苏拉克县突破：剧情和战局同步", () => {
  it("第1回合902毫米重炮和100毫米炮轰了西北段防线：第111千人队死伤过半", () => {
    const s = start();
    expect(texts(s)).toMatch(/902毫米重炮/);
    const line = st.units.filter(u => u.faction === "alliance" && LINE_111.some(c => key(c) === key(u)));
    expect(line.length).toBeGreaterThanOrEqual(7);
    for (const u of line) expect(unit(s, u.uid)!.hp, u.uid).toBe(u.maxHp - 70);
  });

  it("第2回合号角号抹掉杜姆特和最前线的三支百人队，伊舍尔带剩下的人向东南撤；罗斯下令推进", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/展翅飞翔的巨鲸/);
    expect(texts(s2)).toMatch(/被从大地上抹去了/);
    expect(texts(s2)).toMatch(/向东南方向转移/);
    expect(texts(s2)).toMatch(/第一装甲百人队和第二步兵百人队向前推进/);
    for (const id of [DUMT, ...FRONT]) {
      expect(unit(s2, id), id).toBeUndefined();
      expect(s2.surrenderedUids, id).not.toContain(id);
    }
    for (const id of [ISCHER, ...REAR_111]) {
      expect(unit(s2, id), id).toBeUndefined();
      expect(s2.surrenderedUids, id).toContain(id);
    }
    // 防线上的阵地等着军团的坦克开进去
    expect(tile(s2, LINE).owner).toBe("alliance");
  });

  it("杜姆特先被打掉的话，不再播他被号角号抹去那句", () => {
    const s = advanceTurnAndIncome(without(start(), DUMT));
    expect(texts(s)).not.toMatch(/被从大地上抹去了/);
    expect(texts(s)).toMatch(/向东南方向转移/);
  });

  it("第3回合婆罗国从东边反扑；指挥部里麦克伦说现在说赢还太早", () => {
    const s3 = through(start(), 3);
    for (const id of COUNTER) expect(unit(s3, id), id).toMatchObject({ faction: "alliance" });
    for (const id of COUNTER) expect(colRow(unit(s3, id)!)[0], id).toBeGreaterThanOrEqual(14);
    expect(texts(s3)).toMatch(/现在说赢还太早了点/);
    expect(texts(s3)).toMatch(/拿着铁棍打仗的家伙/);
  });

  it("第4回合W-2扑向西帆港：号角号调头回防，车站一带挨炸", () => {
    const s3 = through(start(), 3);
    const before = new Map(s3.units.map(u => [u.uid, u.hp]));
    const atStation = s3.units.filter(u => u.faction === "legion" && STATION_AREA.some(c => key(c) === key(u)));
    expect(atStation.length).toBeGreaterThan(0);
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/车站和铁路/);
    expect(texts(s4)).toMatch(/物资无法按时抵达/);
    expect(unit(s4, HORN)).toBeUndefined();
    expect(s4.surrenderedUids).toContain(HORN);
    for (const u of atStation) expect(unit(s4, u.uid)!.hp, u.uid).toBe(before.get(u.uid)! - 50);
  });

  it("第5回合第一万人队丢下战壕撤走，第172千人队填进去；第二万人队挨炮", () => {
    const s4 = through(start(), 4);
    const second = [...SECOND, COAST_GUARD].map(id => unit(s4, id)!.hp);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/分割包围/);
    for (const id of FIRST) {
      expect(unit(s5, id), id).toBeUndefined();
      expect(s5.surrenderedUids, id).toContain(id);
    }
    for (const id of THE_172ND) expect(unit(s5, id), id).toMatchObject({ defId: "exo_infantry", faction: "legion" });
    expect(key(unit(s5, THE_172ND[0])!)).toBe(key(TRENCH));
    expect(tile(s5, TRENCH).owner).toBe("legion");
    [...SECOND, COAST_GUARD].forEach((id, i) => expect(unit(s5, id)!.hp, id).toBe(second[i] - 40));
  });

  it("第6回合月族人抵抗军十二轮炮击，第172千人队被压在战壕里；第7回合反制炮击扑空", () => {
    const s5 = through(start(), 5);
    const hp = THE_172ND.map(id => unit(s5, id)!.hp);
    for (const id of THE_172ND) expect(TRENCH_AREA.some(c => key(c) === key(unit(s5, id)!)), id).toBe(true);
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/十二轮/);
    THE_172ND.forEach((id, i) => expect(unit(s6, id)!.hp, id).toBe(hp[i] - 70));
    expect(unit(s6, MOON_SCOUT)).toMatchObject({ defId: "exo_infantry", faction: "alliance" });
    const scout = unit(s6, MOON_SCOUT)!.hp;
    expect(NE_WOODS.some(c => key(c) === key(unit(s6, MOON_SCOUT)!))).toBe(false);
    const s7 = through(s6, 7);
    expect(texts(s7)).toMatch(/停火转移了/);
    expect(s7.combatLog.some(l => /停火转移了.*命中 0 个目标/.test(l.text))).toBe(true);
    expect(unit(s7, MOON_SCOUT)!.hp).toBe(scout);
  });

  it("难度越高，开局、反扑和月族人抵抗军的人都越多", () => {
    const count = (d: "rookie" | "veteran" | "hardcore", turn: number) =>
      through(createInitialGameState(applyDifficulty(st, d)), turn).units.filter(u => u.faction === "alliance").length;
    for (const turn of [1, 3, 6]) {
      expect(count("veteran", turn), `${turn}`).toBeGreaterThan(count("rookie", turn));
      expect(count("hardcore", turn), `${turn}`).toBeGreaterThan(count("veteran", turn));
    }
    const spawned = (d: "rookie" | "veteran" | "hardcore", id: string) => applyDifficulty(st, d).events!.find(e => e.id === id)!.spawnUnits!.length;
    for (const id of ["evt-sul-counter", "evt-sul-moon"]) {
      expect(spawned("veteran", id)).toBeGreaterThan(spawned("rookie", id));
      expect(spawned("hardcore", id)).toBeGreaterThan(spawned("veteran", id));
    }
  });
});

describe("军团线 苏拉克县突破：胜负", () => {
  const takeAll = (s: GameState) => {
    s = capture(s, ...colRow(LINE), unit(s, TANKS[0])!);
    expect(texts(s)).toMatch(/朝着北方三州的狗州突进/);
    s = capture(s, ...colRow(SULAK), unit(s, TANKS[1])!);
    expect(texts(s)).toMatch(/率先进入苏拉克县的，是由罗斯千夫长指挥的第171千人队/);
    s = capture(s, ...colRow(COAST), unit(s, INFANTRY[0])!);
    expect(texts(s)).toMatch(/临时港口/);
    return s;
  };

  it("三处都拿下了，也要等月族人抵抗军的炮击过后才算打完；之后就过关", () => {
    const early = takeAll(start());
    expect(early.outcome).toBe("ongoing");
    const s5 = through(early, 5);
    expect(s5.outcome).toBe("ongoing");
    const s6 = through(s5, 6);
    expect(s6.outcome).toBe("victory");
    expect(texts(s6)).toMatch(/十二轮/);
    expect(texts(s6)).toMatch(/西北角的海岸线/);
    expect(texts(s6)).toMatch(/南方军团不宣而战/);
  });

  it("炮击过后再拿下最后一处，当场过关", () => {
    let s = through(start(), 6);
    s = capture(s, ...colRow(LINE), unit(s, TANKS[0])!);
    s = capture(s, ...colRow(SULAK), unit(s, TANKS[1])!);
    expect(s.outcome).toBe("ongoing");
    s = capture(s, ...colRow(COAST), unit(s, INFANTRY[0])!);
    expect(s.outcome).toBe("victory");
  });

  it("第8回合打完还没拿下就超时；全军覆没判负", () => {
    const late = through(start(), 9);
    expect(late.outcome).toBe("defeat");
    expect(late.outcomeReason).toMatch(/8 回合/);
    expect(advanceTurnAndIncome(without(start(), ...PLAYER)).outcome).toBe("defeat");
  });

  it("次要目标：第172千人队挨过炮击守住战壕；打掉婆罗国的几次反扑", () => {
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-sul-172", "obj-sul-counter"]);
    const s5 = through(start(), 5);
    // 炮击之前不算
    expect(progress(s5, "obj-sul-172").done).toBe(false);
    const s6 = through(s5, 6);
    expect(progress(s6, "obj-sul-172").done).toBe(true);
    const lost = { ...s6, tiles: s6.tiles.map(t => key(t) === key(TRENCH) ? { ...t, owner: "alliance" as const } : t) };
    expect(progress(lost, "obj-sul-172").done).toBe(false);
    const s3 = through(start(), 3);
    expect(progress(s3, "obj-sul-counter").done).toBe(false);
    expect(progress(without(s3, ...COUNTER), "obj-sul-counter").done).toBe(true);
  });

  it("开场和胜利对白对上原著", () => {
    const intro = st.introDialogues!.map(l => l.text).join("\n");
    for (const w of [/雨季/, /索要军事通行权/, /切下狮州的西北角/, /第171机械化千人队/, /麦克伦/]) expect(intro).toMatch(w);
    const victory = st.victoryDialogues!.map(l => l.text).join("\n");
    for (const w of [/不到一天/, /遭遇了空袭/, /巩固阵地/, /幸存者日报/]) expect(victory).toMatch(w);
  });
});
