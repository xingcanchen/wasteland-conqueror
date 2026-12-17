import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { hexNeighbors } from "../../engine/hexMath";
import type { AxialCoord } from "../../engine/types";
import { STAGE_ORDER } from "../campaignCatalog";
import { GENERAL_DEFS } from "../roster";
import { STAGE_ADV_HOGE_213 as st, HOGE_COORDS, HOGE_EXTRA_UIDS, HOGE_UIDS } from "./stageAdvHoge213";
import { INSTITUTE_UIDS, STAGE_INSTITUTE_213 } from "./stageInstitute213";
import { allLines, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 611 章（钢铁之心号八点开炮，联盟猛攻冠军研究所）到 612 章（温压弹轰进动力室，霍格战死）
const CHAPTER_END = 612;
const { HOG, STREET_GUARD, ENTRANCE_GUARD, LOYAL, DATA, MOLES, SHAJI, PICHENG, LAOMO, IRENA, FUGUI, JUNGLE, SKELETON } = HOGE_UIDS;
const { CORE, STORE, ENTRANCE, HALL, GATE, STREET, EXITS } = HOGE_COORDS;
type Diff = "rookie" | "veteran" | "hardcore";
const start = (d: Diff = "rookie") => createInitialGameState(d === "rookie" ? st : applyDifficulty(st, d));
const tileAt = (s: { tiles: GameState["tiles"] }, c: AxialCoord) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
/** 清空目标格，把一支部队摆到旁边的空格，再走进去 */
function walkIn(s: GameState, c: AxialCoord, uid: string) {
  const tiles = new Map(s.tiles.map(t => [key(t), t]));
  const cleared = s.units.filter(x => x.uid === uid || key(x) !== key(c));
  const from = hexNeighbors(c).find(n => tiles.has(key(n)) && !cleared.some(x => x.uid !== uid && key(x) === key(n)))!;
  const units = cleared.map(x => x.uid === uid ? { ...x, ...from, acted: false, hasMoved: false } : x);
  return moveUnit({ ...s, units, pendingDialogues: [] }, uid, c);
}
/** 只推回合、来犯的联盟部队每回合清掉，单看剧情时间点 */
const quiet = (s: GameState, turn: number) => {
  while (s.turn < turn && s.outcome === "ongoing") s = advanceTurnAndIncome({ ...s, units: s.units.filter(u => u.faction === "mutants") });
  return s;
};

describe("狂潮 · 奇部落霍格 · 死守冠军研究所：地图和原著约定", () => {
  it("奇部落视角的逆转推演：排在德禄之后、血山之前；霍格是将领（锁定），不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["huoge"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-213-gaen", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-09-bloodpeak-213");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "mutants", era: "213", hostileFactions: ["alliance"], maxTurns: 10 });
    expect(st.chapterRef).toMatch(/611~612/);
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.allowedGeneralIds).toEqual(["huoge"]);
    expect(st.enemyProduction ?? []).toHaveLength(0);
    // 三档我方兵力一样，难度只加联盟的人
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(start(d).units.filter(u => u.faction === "mutants")).toHaveLength(16);
  });

  it("霍格用自己的立绘说原话（他也是将领）；皮城伞兵也用自己的立绘说话；部众、伏地劳模不开口；“做成沙发”那句不引用", () => {
    const hogLines = allLines(st).filter(l => l.speaker === "霍格");
    expect(hogLines.map(l => l.text)).toEqual(["不准撤退！挡住他们！", "闭嘴！懦夫们！族长大人现在好好的，用不着你们关照！盯紧了你们的防区！", "准备战斗！！", "趴下！！"]);
    for (const l of hogLines) expect(l).toMatchObject({ portraitId: "huoge", ifAlive: [HOG] });
    expect(GENERAL_DEFS.huoge).toMatchObject({ name: "霍格", faction: "mutants", portraitId: "huoge" });
    for (const name of ["伏地劳模", "部众", "伽恩", "阿尔祖"]) expect(allLines(st).some(l => l.speaker === name), name).toBe(false);
    for (const [name, id] of Object.entries({ 皮城伞兵: "pichengsanbing" })) {
      const said = allLines(st).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    expect(allLines(st).some(l => l.speaker === "旁白" && l.text.includes("难道族长他已经"))).toBe(true);
    expect(allLines(st).some(l => l.text.includes("伏地劳模"))).toBe(true);
    for (const l of allLines(st)) expect(l.text).not.toMatch(/沙发|肉馅|吃他们的肉|喝干/);
  });

  it("地图沿用主线“冠军研究所攻坚”：地形、地名一格不动，只把消防通道标成动力室入口，再标出背后的撤离点", () => {
    const main = STAGE_INSTITUTE_213;
    expect(st.mapArtOrder).toBe(main.mapArtOrder);
    expect([CORE, STORE, ENTRANCE, HALL, GATE, STREET].map(key))
      .toEqual([INSTITUTE_UIDS.CORE, INSTITUTE_UIDS.STORE, INSTITUTE_UIDS.ESCAPE, INSTITUTE_UIDS.HALL, INSTITUTE_UIDS.GATE, INSTITUTE_UIDS.STREET].map(key));
    const changed = new Set([ENTRANCE, ...EXITS].map(key));
    for (const t of st.tiles) {
      const m = tileAt(main, t);
      expect(t.terrain, key(t)).toBe(m.terrain);
      if (!changed.has(key(t))) expect(t.label, key(t)).toBe(m.label);
      expect(t.structure?.kind, key(t)).toBe(m.structure?.kind);
    }
    expect(tileAt(st, ENTRANCE)).toMatchObject({ terrain: "city", owner: "mutants", isKeyObjective: true, label: "消防通道 · 动力室入口", structure: { kind: "trench", faction: "mutants" } });
    for (const c of EXITS) expect(tileAt(st, c).label).toMatch(/研究所背后的废墟/);
    // 北 13 号街以北是奇部落的，南边的街区已经被联盟拿下
    for (const t of st.tiles) expect(t.owner, key(t)).toBe(t.r <= 5 ? "mutants" : "alliance");
  });

  it("霍格开局站在正门；最忠诚的部众守在动力室；联盟的鼹鼠、午夜杀鸡、伊蕾娜各带一队", () => {
    expect(st.units.find(u => u.uid === HOG)).toMatchObject({ defId: "mutant_cyborg", faction: "mutants", veterancy: 3, morale: "high", ...GATE });
    expect(st.units.find(u => u.uid === HOG)?.generalId).toBe("huoge");
    expect(st.units.find(u => u.uid === LOYAL[0])).toMatchObject({ faction: "mutants", ...CORE });
    expect(st.units.find(u => u.uid === ENTRANCE_GUARD)).toMatchObject({ faction: "mutants", ...ENTRANCE });
    expect(st.units.find(u => u.uid === MOLES)).toMatchObject({ defId: "chimera_ifv", faction: "alliance", generalId: "moles" });
    const spawned = (st.events ?? []).flatMap(e => e.spawnUnits ?? []);
    expect(spawned.find(u => u.uid === SHAJI)).toMatchObject({ defId: "jungle_corps", generalId: "shaji" });
    for (const id of [PICHENG, LAOMO]) expect(spawned.find(u => u.uid === id)?.defId, id).toBe("k10_heavy_infantry");
    expect(spawned.find(u => u.uid === IRENA)).toMatchObject({ defId: "exo_infantry", generalId: "irena" });
    expect(spawned.find(u => u.uid === FUGUI)).toMatchObject({ defId: "exo_infantry", faction: "alliance" });
  });
});

describe("狂潮 · 奇部落霍格：剧情和战局同步", () => {
  it("第1回合八点开炮，街上的掩体挨炸，霍格在正门喊不准撤退；第2回合炸掉电梯；第3回合丛林兵团压上来", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/前进！！！/);
    expect(texts(s1)).toMatch(/不准撤退！挡住他们！/);
    for (const id of STREET_GUARD) expect(unit(s1, id)!.hp, id).toBeLessThan(unit(s1, id)!.maxHp);
    expect(unit(s1, HOG)!.hp).toBe(unit(s1, HOG)!.maxHp);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/电梯和货梯/);
    for (const id of JUNGLE) expect(unit(s2, id), id).toBeUndefined();
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/彻底疯狂/);
    for (const id of JUNGLE) expect(unit(s3, id)?.faction, id).toBe("alliance");
  });

  it("第4回合部众窃窃私语，霍格喝止（霍格不在了就只剩旁白）；第5回合骷髅兵团到场", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/难道族长他已经/);
    expect(texts(s4)).toMatch(/族长大人现在好好的/);
    const lost = through(without(start(), HOG), 4);
    expect(texts(lost)).toMatch(/难道族长他已经/);
    expect(texts(lost)).not.toMatch(/族长大人现在好好的/);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/坚持到中午/);
    for (const id of SKELETON) expect(unit(s5, id)?.faction, id).toBe("alliance");
  });

  it("第6回合丛林兵团卡在消防通道里；老玩家、硬核这时从两翼多来几队", () => {
    const s6 = quiet(start(), 6);
    expect(texts(s6)).toMatch(/伏地劳模让我不要告诉别人/);
    for (const id of [...HOGE_EXTRA_UIDS.VETERAN, ...HOGE_EXTRA_UIDS.HARDCORE]) expect(unit(s6, id), id).toBeUndefined();
    const vet = quiet(start("veteran"), 6);
    for (const id of HOGE_EXTRA_UIDS.VETERAN) expect(unit(vet, id)?.faction, id).toBe("alliance");
    const hard = quiet(start("hardcore"), 6);
    for (const id of [...HOGE_EXTRA_UIDS.VETERAN, ...HOGE_EXTRA_UIDS.HARDCORE]) expect(unit(hard, id)?.faction, id).toBe("alliance");
    const count = (d: Diff) => through(start(d), 6).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("第7回合消防通道那头一声爆响，霍格喊准备战斗；第9回合温压弹没摸到门口，只在消防通道里炸开", () => {
    const s7 = through(start(), 7);
    expect(texts(s7)).toMatch(/震耳欲聋的爆响/);
    expect(texts(s7)).toMatch(/准备战斗/);
    const s8 = through(s7, 8);
    const s9 = through(s8, 9);
    expect(texts(s9)).toMatch(/温压弹/);
    expect(texts(s9)).toMatch(/没能摸到动力室的门口/);
    // 守在消防通道里的挨炸；动力室里、正门的人不挨
    expect(unit(s9, ENTRANCE_GUARD)!.hp).toBe(unit(s8, ENTRANCE_GUARD)!.hp - 50);
    for (const id of [HOG, LOYAL[0]]) expect(unit(s9, id)!.hp, id).toBe(unit(s8, id)!.hp);
  });

  it("消防通道撑满十个回合还在手里就过关；人类走进消防通道当场判负；全军覆没判负", () => {
    const won = through(start(), 11);
    expect(won.outcome).toBe("victory");
    expect(texts(won)).toMatch(/推演到此为止/);
    // 消防通道里的人挡住了路：先清掉，再让联盟的人走进去
    const s = through(start(), 2);
    const lost = walkIn(s, ENTRANCE, "hg-escort-1");
    expect(tileAt(lost, ENTRANCE).owner).toBe("alliance");
    expect(lost.outcome).toBe("defeat");
    expect(lost.outcomeReason).toMatch(/失守/);
    const wiped = advanceTurnAndIncome(without(start(), ...start().units.filter(u => u.faction === "mutants").map(u => u.uid)));
    expect(wiped.outcome).toBe("defeat");
  });

  it("次要目标：研究资料从背后的废墟运出去就离场；霍格阵亡不判负，只是拿不到这颗星", () => {
    expect(st.objectives.filter(o => o.optional).map(o => o.id).sort()).toEqual(["obj-hg-data", "obj-hg-hog"]);
    let s = start();
    s = walkIn(s, EXITS[0], DATA[0]);
    expect(unit(s, DATA[0])).toBeUndefined();
    expect(s.outcome).toBe("ongoing");
    expect(progress(s, "obj-hg-data").done).toBe(false);
    s = walkIn(s, EXITS[1], DATA[1]);
    expect(progress(s, "obj-hg-data").done).toBe(true);
    // 别的部队走到撤离点不会离场
    const stay = walkIn(start(), EXITS[0], LOYAL[1]);
    expect(unit(stay, LOYAL[1])).toBeDefined();
    const noHog = advanceTurnAndIncome(without(start(), HOG));
    expect(noHog.outcome).toBe("ongoing");
    expect(progress(noHog, "obj-hg-hog").done).toBe(false);
    expect(through(without(start(), HOG), 11).outcome).toBe("victory");
  });
});
