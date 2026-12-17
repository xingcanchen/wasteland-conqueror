import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_23_AKALE_214 } from "./stage23Akale214";
import { STAGE_LEG_AKALE_214 as st, LEG_AKALE_COORDS, LEG_AKALE_UIDS } from "./stageLegAkale214";
import { allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 866 章（死亡兵团开赴阿卡勒）到 871 章（阿卡勒县大捷战报）；鲍德温这一仗在 868~869 章
const CHAPTER_END = 871;
const { BALDWIN, LIGHT, AT, SPG, APC, GLORY, GUNS, TORAN, TORAN_AA, THE_36TH, DEATH, VANGUARD, TIGERS, MIRED, LAOBAI, RAID, MAIN } = LEG_AKALE_UIDS;
const { GUN_CP, BLOCKADE, VILLAGE, LINE, EXITS, RIDGES, OLD_LINE } = LEG_AKALE_COORDS;
const start = () => createInitialGameState(st);
const tile = (s: GameState, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
/** 把部队挪到撤离点东边，再真实走上去 */
const walkOut = (s: GameState, uid: string, exit = EXITS[1]): GameState => {
  const beside = { q: exit.q + 1, r: exit.r };
  const cleared = { ...s, units: s.units.filter(u => u.uid === uid || (key(u) !== key(beside) && key(u) !== key(exit)))
    .map(u => u.uid === uid ? { ...u, ...beside, acted: false, hasMoved: false } : u) };
  return moveUnit(cleared, uid, exit);
};

describe("军团线 阿卡勒会战 · 鲍德温撤出：地图和原著约定", () => {
  it("南方军团视角：鲍德温坐指挥车、托兰带“火弩”炮群（都锁定），不征兵、不复活；排在日出湖西岸之后、拉文卡之前", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["baodewen", "tuolan"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.legion, "leg-214-sunrise", st.id);
    expectOrder(STAGE_ORDER.legion, st.id, "leg-07-ravinka-214");
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "214", hostileFactions: ["alliance"], mapArtOrder: 23, maxTurns: 10 });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.enemyProduction).toBeUndefined();
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.factionLabels?.legion).toMatch(/第37万人队/);
    expect(st.alliesLabel).toMatch(/第36万人队/);
    // 伊蕾娜、骷髅兵团不在这一仗；鲍德温用自己的立绘说原著里的话；托兰也用自己的立绘说话；伍尔夫、约卡勒没有立绘，只在旁白里
    expect(allUnits(st).some(x => x.generalId === "irena" || x.generalId === "moles")).toBe(false);
    for (const name of ["伍尔夫", "约卡勒", "陶特", "约翰"]) expect([...st.introDialogues!, ...st.victoryDialogues!, ...st.events!.flatMap(e => e.dialogues)].some(l => l.speaker === name), name).toBe(false);
    for (const [name, id] of Object.entries({ 托兰: "tuolan" })) {
      const said = [...st.introDialogues!, ...st.victoryDialogues!, ...st.events!.flatMap(e => e.dialogues)].filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    expect([...st.introDialogues!, ...st.victoryDialogues!, ...st.events!.flatMap(e => e.dialogues)].filter(l => l.speaker === "鲍德温").length, "鲍德温").toBeGreaterThan(0);
    expect([...st.introDialogues!, ...st.victoryDialogues!, ...st.events!.flatMap(e => e.dialogues)].filter(l => l.speaker === "鲍德温").every(l => l.portraitId === "baodewen"), "鲍德温").toBe(true);
  });

  it("沿用主线“阿卡勒大捷”的河湾：河道、浮桥和三个地名坐标对得上", () => {
    const main = new Map(STAGE_23_AKALE_214.tiles.map(t => [key(t), t]));
    for (const t of st.tiles) if (["river", "bridge"].includes(t.terrain) || ["river", "bridge"].includes(main.get(key(t))!.terrain))
      expect(t.terrain, key(t)).toBe(main.get(key(t))!.terrain);
    for (const c of [GUN_CP, BLOCKADE, VILLAGE]) expect(tile(start(), c).label, key(c)).toBe(main.get(key(c))!.label);
    expect(tile(start(), LINE)).toMatchObject({ terrain: "city", owner: "legion", isKeyObjective: true });
    for (const c of RIDGES) expect(tile(start(), c).structure, key(c)).toMatchObject({ kind: "trench", faction: "legion" });
    // 撤离点都在西边缘
    for (const c of EXITS) expect(c.q + (c.r - (c.r & 1)) / 2).toBe(0);
  });

  it("开局：第37万人队在西岸南部，托兰的炮群和第36万人队是友军，金加仑的前锋从南面开上来", () => {
    const s = start();
    expect(unit(s, BALDWIN)).toMatchObject({ defId: "hyena_apc", faction: "legion" });
    for (const id of [...LIGHT, ...AT, ...SPG, APC, ...GLORY]) expect(unit(s, id)?.faction, id).toBe("legion");
    for (const id of GUNS) expect(unit(s, id), id).toMatchObject({ defId: "huonu_spg", faction: "allies", anchor: { radius: 0 } });
    for (const id of [TORAN, TORAN_AA, ...THE_36TH]) expect(unit(s, id)?.faction, id).toBe("allies");
    for (const id of [...VANGUARD, ...DEATH]) expect(unit(s, id)?.faction, id).toBe("alliance");
    for (const id of VANGUARD) expect(unit(s, id)!.defId).toBe("chimera_ifv");
    // 三档我方兵力一样，难度只加敌人
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "legion")).toHaveLength(s.units.filter(u => u.faction === "legion").length);
  });
});

describe("军团线 阿卡勒会战：剧情和战局同步", () => {
  it("第1回合托兰的火弩齐射东岸；第2回合“鸽”式飞弹打中征服者五号和猛兽", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/六轮齐射/);
    expect(DEATH.some(id => unit(s1, id)!.hp < unit(s1, id)!.maxHp)).toBe(true);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/“鸽”式飞弹/);
    for (const id of [LIGHT[0], LIGHT[1]]) expect(unit(s2, id)!.hp, id).toBeLessThan(unit(s2, id)!.maxHp);
  });

  it("第3回合上百辆征服者十号冲进侧翼，轻装甲挨打；冲得最猛的两辆陷在原地不动", () => {
    const s3 = through(start(), 3);
    expect(texts(s3)).toMatch(/钢铁洪流/);
    for (const id of [...TIGERS, ...MIRED]) expect(unit(s3, id), id).toMatchObject({ defId: "conqueror_10", faction: "alliance" });
    for (const id of MIRED) expect(unit(s3, id)!.anchor?.radius, id).toBe(0);
    for (const id of [LIGHT[2], LIGHT[3], APC]) expect(unit(s3, id)!.hp, id).toBeLessThan(unit(s3, id)!.maxHp);
  });

  it("第4回合鲍德温令第一千人队顶上去；第5回合陷在泥里的坦克挨200毫米炮", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/打断他们的履带/);
    const before = MIRED.map(id => unit(s4, id)!.hp);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/陷进了泥地/);
    MIRED.forEach((id, i) => expect(unit(s5, id)!.hp, id).toBeLessThanOrEqual(before[i] - 130));
  });

  it("第6回合托兰投降、火弩被缴获调转炮口，第37万人队的炮兵阵地挨炸，鲍德温下令西撤；阻击任务就此守住", () => {
    const s5 = through(start(), 5);
    const spg = SPG.map(id => unit(s5, id)!.hp);
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/放弃吧，菲尔/);
    expect(texts(s6)).toMatch(/里德布尔县南部重新集结/);
    expect(unit(s6, TORAN)).toBeUndefined();
    expect(s6.surrenderedUids).toEqual(expect.arrayContaining([TORAN, TORAN_AA]));
    for (const id of GUNS) expect(unit(s6, id), id).toMatchObject({ faction: "alliance", anchor: { ...GUN_CP, radius: 0 } });
    expect(tile(s6, GUN_CP).owner).toBe("alliance");
    expect(unit(s6, LAOBAI)).toMatchObject({ generalId: "laobai", faction: "alliance" });
    for (const id of RAID) expect(unit(s6, id), id).toBeDefined();
    SPG.forEach((id, i) => expect(unit(s6, id)!.hp, id).toBeLessThanOrEqual(spg[i] - 110));
    expect(s6.heldObjectiveIds).toContain("obj-lak-hold");
  });

  it("第7回合白磷淋遍原阵地，撤晚了的挨烧；第8回合伍尔夫竖起白旗，第36万人队投降", () => {
    const s6 = through(start(), 6);
    // 一支光荣军还留在原阵地上
    const stay = GLORY[1];
    expect(OLD_LINE.some(c => key(c) === key(unit(s6, stay)!))).toBe(true);
    const hp = unit(s6, stay)!.hp;
    const s7 = through(s6, 7);
    expect(texts(s7)).toMatch(/白磷/);
    expect(unit(s7, stay)?.hp ?? 0).toBeLessThan(hp);
    const s8 = through(s7, 8);
    expect(texts(s8)).toMatch(/白旗/);
    for (const id of THE_36TH) expect(unit(s8, id), id).toBeUndefined();
    expect(tile(s8, VILLAGE).owner).toBe("alliance");
  });

  it("难度越高，第3回合冲进来的敌人越多", () => {
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 3).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });
});

describe("军团线 阿卡勒会战：胜负", () => {
  it("撤退命令下达之前，走到西边也撤不出去", () => {
    const early = walkOut(start(), BALDWIN);
    expect(unit(early, BALDWIN)).toBeDefined();
    expect(early.outcome).toBe("ongoing");
  });

  it("撤退命令下达后，鲍德温和至少五支部队撤到西边才过关", () => {
    let s = through(start(), 6);
    s = walkOut(s, BALDWIN, EXITS[0]);
    expect(unit(s, BALDWIN)).toBeUndefined();
    expect(s.surrenderedUids).toContain(BALDWIN);
    expect(s.outcome).toBe("ongoing");
    for (const id of MAIN.slice(0, 4)) s = walkOut(s, id, EXITS[2]);
    expect(s.outcome).toBe("ongoing");
    s = walkOut(s, MAIN[4], EXITS[3]);
    expect(s.outcome).toBe("victory");
    expect(texts(s)).toMatch(/聪明的决定/);
    expect(texts(s)).toMatch(/拖累了第37万人队/);
  });

  it("光荣军也能跟着撤，算进撤出的部队里", () => {
    let s = through(start(), 6);
    for (const id of [BALDWIN, ...GLORY, ...AT]) s = walkOut(s, id);
    expect(s.outcome).toBe("victory");
  });

  it("鲍德温阵亡判负；撤退命令之前丢了阻击阵地判负，之后不判；部队折损多到凑不够五支判负", () => {
    expect(advanceTurnAndIncome(without(start(), BALDWIN)).outcome).toBe("defeat");
    const s5 = through(start(), 5);
    const lose = (s: GameState) => ({ ...s, tiles: s.tiles.map(t => key(t) === key(LINE) ? { ...t, owner: "alliance" as const } : t) });
    expect(advanceTurnAndIncome(lose(through(start(), 4))).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(lose(through(s5, 6))).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(without(through(s5, 6), ...MAIN.slice(0, 7))).outcome).toBe("ongoing");
    const short = advanceTurnAndIncome(without(through(s5, 6), ...MAIN.slice(0, 8)));
    expect(short.outcome).toBe("defeat");
    expect(short.outcomeReason).toMatch(/凑不够/);
  });

  it("第10回合打完还没撤出去就超时；次要目标是原著里军团做到的两件事", () => {
    expect(through(start(), 11).outcome).toBe("defeat");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-lak-chimera", "obj-lak-mired"]);
    expect(st.objectives.find(o => o.id === "obj-lak-main")).toMatchObject({ minCount: 5 });
  });

  it("开场和胜利对白对上原著", () => {
    const intro = st.introDialogues!.map(l => l.text).join("\n");
    for (const w of [/雨季/, /探路/, /金加仑港的第一机步师/, /捡两枚勋章/]) expect(intro).toMatch(w);
    const victory = st.victoryDialogues!.map(l => l.text).join("\n");
    for (const w of [/十数公里宽的战线/, /那个蠢货在干什么/, /伍尔夫和七名千夫长被俘/, /向狮州撤离/]) expect(victory).toMatch(w);
  });
});
