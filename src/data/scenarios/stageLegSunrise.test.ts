import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { hexNeighbors } from "../../engine/hexMath";
import { STAGE_ORDER } from "../campaignCatalog";
import { CAMPAIGN_SCENARIOS } from "./index";
import { STAGE_LEG_SUNRISE_214 as st, LEG_SUNRISE_COORDS, LEG_SUNRISE_UIDS } from "./stageLegSunrise214";
import { allLines, allUnits, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 857 章（第 30 万人队东进、第 301 千人队接敌）到 860 章（日出湖西岸）；857~858 只在开场交代结果
const CHAPTER_END = 860;
const { TANKS, IFVS, MECH, GUNS, HORN, REGULARS, CLONES, DECURIONS, FOURTH, THIRD, FIFTH, REFILL, FED, WAVE, METAL, REARGUARD } = LEG_SUNRISE_UIDS;
const { START, N_HILL, BUNKER, S_HILL, LAKESHORE, EXITS, FRONT_LINE, SECOND_LINE, TRENCHES, TUNNELS } = LEG_SUNRISE_COORDS;
const start = () => createInitialGameState(st);
const tile = (s: GameState, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const progress = (s: GameState, id: string) =>
  objectiveProgress(st.objectives.find(o => o.id === id)!, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
const PLAYER = [...TANKS, ...IFVS, ...MECH, ...GUNS, HORN];
const words = () => [...allLines(st).map(l => l.text), st.briefing, st.subtitle, st.title, ...st.objectives.map(o => o.text)].join("\n");

describe("军团线 里德布尔 · 日出湖西岸：地图和原著约定", () => {
  it("南方军团视角：号角号由艇长约翰带（锁定），瑞恩任选；不征兵、不复活；排在苏拉克县突破之后、阿卡勒会战之前", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["yuehan"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.legion, "leg-214-sulak", st.id);
    expectOrder(STAGE_ORDER.legion, st.id, "leg-214-akale");
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "214", hostileFactions: ["alliance"], maxTurns: 10 });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.allowedGeneralIds).toEqual(["ruien", "yuehan"]);
    expect(st.enemyProduction).toBeUndefined();
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.factionLabels?.legion).toMatch(/第30万人队/);
    expect(st.factionLabels?.alliance).toMatch(/第3、4、5万人队/);
    // 和主线“里德布尔突击”、苏拉克县突破同一张狮州雨季的画面
    expect(st.mapArtOrder).toBe(CAMPAIGN_SCENARIOS.find(s => s.id === "all-22-leedsbour-214")!.mapArtOrder);
    expect(st.mapArtOrder).toBe(CAMPAIGN_SCENARIOS.find(s => s.id === "leg-214-sulak")!.mapArtOrder);
  });

  it("瑞恩和号角号艇长用自己的立绘说原著里的话；梅塔尔、雷克顿没有立绘，只在旁白里；带将领牌的只有号角号", () => {
    const lines = allLines(st);
    expect(lines.every(l => ["旁白", "瑞恩", "号角号艇长"].includes(l.speaker))).toBe(true);
    expect(lines.filter(l => l.speaker === "号角号艇长").length).toBe(2);
    expect(lines.filter(l => l.speaker === "号角号艇长").every(l => l.portraitId === "yuehan")).toBe(true);
    expect(lines.filter(l => l.speaker === "瑞恩").length, "瑞恩").toBeGreaterThan(0);
    expect(lines.filter(l => l.speaker === "瑞恩").every(l => l.portraitId === "ruien"), "瑞恩").toBe(true);
    for (const name of ["约翰", "梅塔尔", "雷克顿", "费弗里特"]) expect(lines.some(l => l.speaker === name), name).toBe(false);
    expect(allUnits(st).filter(u => u.generalId).map(u => [u.uid, u.generalId])).toEqual([["sun-horn", "yuehan"]]);
    // 860 章里艇长还没有名字，不写“约翰”
    expect(words()).not.toMatch(/约翰/);
  });

  it("白磷弹、火雨、毒气、十三岁的机枪手、轰炸雄狮城都不进关；关卡停在日出湖西岸", () => {
    for (const w of [/白磷/, /火雨/, /毒气/, /燃烧/, /十三岁/, /孩子/, /火人/, /南城/]) expect(words()).not.toMatch(w);
    expect(st.tiles.some(t => /雄狮城/.test(t.label ?? ""))).toBe(false);
    // 857~858 的仗只用一句交代结果
    const intro = st.introDialogues!.map(l => l.text);
    expect(intro.filter(l => /雷克顿|第301/.test(l))).toHaveLength(1);
  });

  it("地图：西边是出发阵地，东边是日出湖；三支万人队的阵地、梅塔尔的防炮洞和湖滨是要拿下的城格", () => {
    const s = start();
    for (const [c, label] of [[N_HILL, "第4万人队丘陵阵地"], [BUNKER, "梅塔尔的防炮洞"], [S_HILL, "第5万人队丘陵阵地"], [LAKESHORE, "日出湖西岸湖滨"]] as const)
      expect(tile(s, c), label).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label });
    expect(tile(s, BUNKER).structure).toMatchObject({ kind: "bunker", faction: "alliance" });
    expect(tile(s, START)).toMatchObject({ terrain: "city", owner: "legion", label: "第30万人队出发阵地" });
    // 湖滨挨着湖，湖在东边
    expect(hexNeighbors(LAKESHORE).filter(c => tile(s, c)?.terrain === "river").length).toBeGreaterThanOrEqual(3);
    for (let row = 1; row <= 6; row++) for (const col of [13, 14, 15]) expect(s.tiles.find(t => colRow(t)[0] === col && t.r === row)!.terrain, `${col},${row}`).toBe("river");
    expect(colRow(LAKESHORE)[0]).toBeGreaterThan(colRow(BUNKER)[0]);
    for (const c of TRENCHES) expect(tile(s, c).structure, key(c)).toMatchObject({ kind: "trench", faction: "alliance" });
    for (const c of TUNNELS) expect(tile(s, c).label, key(c)).toBe("地道口");
    for (const c of EXITS) expect(colRow(c)[0]).toBe(0);
  });

  it("开局：第30万人队的坦克、机步千人队、火炮和号角号在西边；三档我方兵力一样", () => {
    const s = start();
    for (const id of TANKS) expect(unit(s, id), id).toMatchObject({ defId: "conqueror_10", faction: "legion" });
    for (const id of IFVS) expect(unit(s, id)!.defId).toBe("beast_ifv");
    for (const id of MECH) expect(unit(s, id)!.defId).toBe("exo_infantry");
    for (const id of GUNS) expect(unit(s, id)!.defId).toBe("howitzer_100mm");
    expect(unit(s, HORN)).toMatchObject({ defId: "iron_heart_airship", faction: "legion" });
    for (const id of PLAYER) expect(colRow(unit(s, id)!)[0], id).toBeLessThanOrEqual(2);
    for (const id of [...FOURTH, ...THIRD, ...FIFTH]) expect(unit(s, id)?.faction, id).toBe("alliance");
    // 克隆人千人队要等炮火过后才推上来；梅塔尔的直属千人队要等防炮洞失守才断后
    for (const id of [...CLONES, ...DECURIONS, METAL, ...REARGUARD]) expect(unit(s, id), id).toBeUndefined();
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "legion").map(u => u.uid).sort(), d).toEqual([...PLAYER].sort());
  });
});

describe("军团线 日出湖西岸：剧情和战局同步", () => {
  it("第1回合号角号的弹雨洗了丘陵前沿的战壕", () => {
    const s = start();
    expect(texts(s)).toMatch(/曳光/);
    const front = st.units.filter(u => u.faction === "alliance" && FRONT_LINE.some(c => key(c) === key(u)));
    expect(front.length).toBeGreaterThanOrEqual(4);
    for (const u of front) expect(unit(s, u.uid)!.hp, u.uid).toBe(u.maxHp - 50);
  });

  it("第2回合阵地上又填上来人；艇长报告弹药、运输船十艘只到四艘；瑞恩令号角号再覆盖一轮", () => {
    const s1 = start();
    const before = new Map(s1.units.map(u => [u.uid, u.hp]));
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/杀不完的蝗虫/);
    expect(texts(s2)).toMatch(/弹药已经消耗了三分之一/);
    expect(texts(s2)).toMatch(/十艘只到了四艘/);
    expect(texts(s2)).toMatch(/再覆盖一轮，接下来由步兵进攻/);
    // 刚填进战壕的人前脚进来，后脚就挨了这一轮炮
    for (const id of REFILL) expect(unit(s2, id), id).toMatchObject({ faction: "alliance", hp: unit(s2, id)!.maxHp - 40 });
    for (const u of s1.units.filter(x => x.faction === "alliance" && SECOND_LINE.some(c => key(c) === key(x))))
      expect(unit(s2, u.uid)?.hp ?? 0, u.uid).toBe(Math.max(0, before.get(u.uid)! - 40));
  });

  it("号角号先被打下来的话，不再播艇长报告弹药那句", () => {
    const s = advanceTurnAndIncome(without(start(), HORN));
    expect(texts(s)).not.toMatch(/弹药已经消耗了三分之一/);
    expect(texts(s)).toMatch(/十艘只到了四艘/);
  });

  it("第3回合梅塔尔一小时往前线填了三支千人队，从地道口钻出来", () => {
    const s3 = through(start(), 3);
    expect(texts(s3)).toMatch(/填进去了三支千人队/);
    for (const id of FED) {
      expect(unit(s3, id), id).toMatchObject({ defId: "graycoat_infantry", faction: "alliance" });
      expect(TUNNELS.some(c => key(c) === key(unit(s3, id)!)), id).toBe(true);
    }
  });

  it("第4回合克隆人千人队上刺刀冲锋：四支克隆人和两组威兰特人十夫长归玩家指挥", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/开膛者步枪/);
    expect(texts(s4)).toMatch(/在十夫长的带领下冲向了烟雾弥漫的战场/);
    for (const id of CLONES) expect(unit(s4, id), id).toMatchObject({ defId: "legion_clone", faction: "legion" });
    for (const id of DECURIONS) expect(unit(s4, id), id).toMatchObject({ defId: "legion_decurion", faction: "legion" });
  });

  it("第5回合冲到200米挨了机枪：克隆人和十夫长都掉血；守军一批接一批填上来", () => {
    const s4 = through(start(), 4);
    const hp = [...CLONES, ...DECURIONS].map(id => unit(s4, id)!.hp);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/给我打/);
    expect(texts(s5)).toMatch(/乃至万人/);
    [...CLONES, ...DECURIONS].forEach((id, i) => expect(unit(s5, id)!.hp, id).toBe(hp[i] - 35));
    for (const id of WAVE) expect(unit(s5, id)?.faction, id).toBe("alliance");
  });

  it("难度越高，开局、地道里填上来的和第5回合填上来的敌人都越多", () => {
    const count = (d: "rookie" | "veteran" | "hardcore", turn: number) =>
      through(createInitialGameState(applyDifficulty(st, d)), turn).units.filter(u => u.faction === "alliance").length;
    for (const turn of [1, 3, 5]) {
      expect(count("veteran", turn), `${turn}`).toBeGreaterThan(count("rookie", turn));
      expect(count("hardcore", turn), `${turn}`).toBeGreaterThan(count("veteran", turn));
    }
    const spawned = (d: "rookie" | "veteran" | "hardcore", id: string) => applyDifficulty(st, d).events!.find(e => e.id === id)!.spawnUnits!.length;
    expect(spawned("hardcore", "evt-sun-fed")).toBeGreaterThan(spawned("veteran", "evt-sun-fed"));
    expect(spawned("veteran", "evt-sun-200m")).toBeGreaterThan(spawned("rookie", "evt-sun-200m"));
    expect(spawned("hardcore", "evt-sun-200m")).toBeGreaterThan(spawned("veteran", "evt-sun-200m"));
  });

  it("拿下北丘陵，第4万人队伤亡过半往后方撤；拿下南丘陵，第5万人队也撤", () => {
    let s = capture(start(), ...colRow(N_HILL), unit(start(), TANKS[0])!);
    expect(texts(s)).toMatch(/第4万人队伤亡过半/);
    for (const id of FOURTH) {
      expect(unit(s, id), id).toBeUndefined();
      expect(s.surrenderedUids, id).toContain(id);
    }
    for (const id of FIFTH) expect(unit(s, id), id).toBeDefined();
    s = capture(s, ...colRow(S_HILL), unit(s, TANKS[2])!);
    expect(texts(s)).toMatch(/第5万人队也伤亡过半/);
    for (const id of FIFTH) expect(s.surrenderedUids, id).toContain(id);
    // 第3万人队不撤
    for (const id of THIRD) expect(unit(s, id), id).toBeDefined();
  });

  it("拿下梅塔尔的防炮洞：防炮洞被拆，梅塔尔亲率直属千人队挡在湖边断后", () => {
    const s = capture(start(), ...colRow(BUNKER), unit(start(), TANKS[1])!);
    expect(tile(s, BUNKER).structure).toBeUndefined();
    expect(texts(s)).toMatch(/亲率直属千人队断后/);
    for (const id of [METAL, ...REARGUARD]) expect(unit(s, id), id).toMatchObject({ faction: "alliance", veterancy: 2 });
    for (const id of [METAL, ...REARGUARD]) expect(unit(s, id)!.anchor?.radius, id).toBe(1);
    expect(Math.abs(colRow(unit(s, METAL)!)[0] - colRow(LAKESHORE)[0])).toBeLessThanOrEqual(1);
  });
});

describe("军团线 日出湖西岸：胜负", () => {
  const takeAll = (s: GameState) => {
    s = capture(s, ...colRow(N_HILL), unit(s, TANKS[0])!);
    s = capture(s, ...colRow(S_HILL), unit(s, TANKS[2])!);
    s = capture(s, ...colRow(BUNKER), unit(s, TANKS[1])!);
    s = without(s, METAL);
    return capture(s, ...colRow(LAKESHORE), unit(s, MECH[0])!);
  };

  it("三处阵地和湖滨都拿下、梅塔尔也打垮了，还要等第5回合冲到200米之后才算打完", () => {
    const early = takeAll(start());
    expect(early.outcome).toBe("ongoing");
    expect(progress(early, "obj-sun-metal").done).toBe(true);
    expect(progress(early, "obj-sun-hills")).toMatchObject({ done: false, waiting: true });
    expect(through(early, 4).outcome).toBe("ongoing");
    const s5 = through(early, 5);
    expect(s5.outcome).toBe("victory");
    expect(texts(s5)).toMatch(/推进了足足十公里/);
    expect(texts(s5)).toMatch(/成建制歼灭/);
    expect(texts(s5)).toMatch(/仅300人/);
    expect(texts(s5)).toMatch(/老狮子的脖子/);
  });

  it("第5回合之后拿下最后一处当场过关；丢了坦克的话不播“仅300人”", () => {
    const s = takeAll(without(through(start(), 5), TANKS[2]));
    expect(s.outcome).toBe("victory");
    expect(texts(s)).toMatch(/找回了丢掉的面子/);
    expect(texts(s)).not.toMatch(/仅300人/);
  });

  it("梅塔尔的直属千人队还在，阵地都拿下了也不算赢", () => {
    let s = through(start(), 5);
    s = capture(s, ...colRow(N_HILL), unit(s, TANKS[0])!);
    s = capture(s, ...colRow(S_HILL), unit(s, TANKS[2])!);
    s = capture(s, ...colRow(BUNKER), unit(s, TANKS[1])!);
    s = capture(s, ...colRow(LAKESHORE), unit(s, MECH[0])!);
    expect(unit(s, METAL)).toBeDefined();
    expect(s.outcome).toBe("ongoing");
    expect(progress(s, "obj-sun-hills").done).toBe(true);
    expect(progress(s, "obj-sun-metal").done).toBe(false);
  });

  it("第10回合打完还没拿下就超时；全军覆没判负", () => {
    const late = through(start(), 11);
    expect(late.outcome).toBe("defeat");
    expect(late.outcomeReason).toMatch(/10 回合/);
    expect(advanceTurnAndIncome(without(start(), ...PLAYER)).outcome).toBe("defeat");
  });

  it("次要目标：坦克和机步千人队一支都不丢；艇长报告之后让号角号撤回后方省弹药", () => {
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-sun-losses", "obj-sun-ammo"]);
    expect(st.objectives.find(o => o.id === "obj-sun-losses")!.targetUnitUids).toEqual(REGULARS);
    expect(progress(start(), "obj-sun-losses").done).toBe(true);
    expect(progress(without(start(), IFVS[0]), "obj-sun-losses").done).toBe(false);
    // 艇长报告之前，开到西边缘也不离场
    const exit = EXITS[5];
    const early = moveUnit(start(), HORN, exit);
    expect(unit(early, HORN)).toMatchObject({ q: exit.q, r: exit.r });
    expect(progress(early, "obj-sun-ammo").done).toBe(false);
    const s2 = moveUnit(through(start(), 2), HORN, exit);
    expect(unit(s2, HORN)).toBeUndefined();
    expect(s2.surrenderedUids).toContain(HORN);
    expect(progress(s2, "obj-sun-ammo").done).toBe(true);
    expect(s2.outcome).toBe("ongoing");
  });

  it("开场和胜利对白对上原著", () => {
    const intro = st.introDialogues!.map(l => l.text).join("\n");
    for (const w of [/雨季/, /五支万人队/, /雷克顿阵亡/, /老子要宰了他们/, /为数不多的丘陵/, /鼠洞/, /三分之二的坦克/]) expect(intro).toMatch(w);
    const victory = st.victoryDialogues!.map(l => l.text).join("\n");
    for (const w of [/短短一上午/, /三支婆罗国万人队/, /机步千人队突击时不幸中枪遇难/, /痛失一支装甲千人队/, /里德布尔县西部彻底沦陷/]) expect(victory).toMatch(w);
  });
});
