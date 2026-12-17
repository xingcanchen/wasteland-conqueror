import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { CAMPAIGN_SCENARIOS } from "./index";
import { STAGE_ADV_LUOSONG_213 as st, LUOSONG_COORDS, LUOSONG_UIDS } from "./stageAdvLuosong213";
import { allLines, allUnits, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 801 章（两军会师、钢铁之心号开炮）到 802 章（最后一只变种人冠军倒下，联盟的旗插上山顶）
const CHAPTER_END = 802;
const { BASKIN, IRON, JUDGES, EXOS, FOLLOWERS, APOSTLES, CHAMPIONS, MUTANTS, WEST_ARMOR, SHAJI, WEST_CORDON, CORDON, SCOUTS,
  ASSAULT, SECOND, THIRD, VET_START, HC_START, VET_ASSAULT, HC_ASSAULT, VET_SECOND, HC_SECOND } = LUOSONG_UIDS;
const { SUMMIT, ARTILLERY, GULLY, EXITS, SHELTERS, TRENCHES, BLAST, BARRAGE, FRONT } = LUOSONG_COORDS;
const start = () => createInitialGameState(st);
const hostile = (s: GameState) => s.units.filter(u => st.hostileFactions.includes(u.faction));
/** 把一支部队直接摆到某一格（测剧情打击用） */
const place = (s: GameState, uid: string, at: { q: number; r: number }): GameState =>
  ({ ...s, units: s.units.filter(u => u.uid === uid || key(u) !== key(at)).map(u => u.uid === uid ? { ...u, q: at.q, r: at.r } : u) });
/** 八支使徒部队各进一个防炮洞 */
const shelter = (s: GameState) => APOSTLES.reduce((cur, uid, i) => place(cur, uid, SHELTERS[i]), s);
/** 直接算作从出山的小路撤出去了 */
const escape = (s: GameState, ...uids: string[]): GameState =>
  ({ ...without(s, ...uids), surrenderedUids: [...(s.surrenderedUids ?? []), ...uids] });

describe("狂潮线 巴斯金与人皇 · 罗松山最后阵地：地图和原著约定", () => {
  it("铁锋骑士团视角的逆转推演：不征兵、不复活；巴斯金是将领（锁定），人皇不做将领，前线的变种人是友军", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["basijin"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-213-holylight", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-11-vault13-215");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "torch", era: "213", theaterId: "jinchuan_marsh",
      maxTurns: 15, hostileFactions: ["alliance"], alliesLabel: "罗松山前线的变种人" });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.unlockedEliteIds).toEqual([]);
    expect(st.allowedGeneralIds).toEqual(["basijin"]);
    expect(st.startingResources.respawnPoints).toBe(0);
    expect(st.enemyProduction ?? []).toEqual([]);
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    const units = allUnits(st);
    expect(units.filter(u => u.faction === "torch" && u.generalId).map(u => u.generalId)).toEqual(["basijin"]);
    expect(new Set(units.filter(u => u.faction === "torch").map(u => u.defId))).toEqual(new Set(["inquisitor_executioner", "torch_exo_raider"]));
    expect(new Set(units.filter(u => u.faction === "allies").map(u => u.defId)))
      .toEqual(new Set(["mutant_cyborg", "mutant_gunner", "mutant_recoilless", "mutant_goblin"]));
    // 敌方将领只有午夜杀鸡
    expect(units.filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId)).toEqual(["shaji"]);
    // 巴斯金、人皇用自己的立绘说原著里的话
    expect(allLines(st).filter(l => l.speaker === "巴斯金").every(l => l.portraitId === "basijin")).toBe(true);
    expect(allLines(st).filter(l => l.speaker === "人皇").every(l => l.portraitId === "renhuang")).toBe(true);
    expect(allLines(st).some(l => l.speaker === "人皇" && l.text === "从这儿逃走吧。")).toBe(true);
    expect(allLines(st).some(l => l.speaker === "巴斯金" && l.text === "准备战斗！！")).toBe(true);
    // 只打仗：非战斗研究人员不做兵牌、不写；链锯剖胸不照搬
    expect(st.tiles.some(t => /研究/.test(t.label ?? ""))).toBe(false);
    expect(allLines(st).some(l => /研究人员|胸膛|剖/.test(l.text))).toBe(false);
  });

  it("和主线死亡海岸、军团线天堂之战是同一片海涯行省，沿用那一关的地区画面", () => {
    const art = (id: string) => { const s = CAMPAIGN_SCENARIOS.find(x => x.id === id)!; return s.mapArtOrder ?? s.order; };
    expect(art(st.id)).toBe(art("all-21-deathcoast-213"));
    expect(art(st.id)).toBe(art("leg-213-heaven"));
  });

  it("地图：乱石山头上的防炮洞，半山腰变种人的战壕，西边山沟口外出山的小路，四面坡脚被联军封住", () => {
    const tiles = new Map(st.tiles.map(t => [key(t), t]));
    expect(tiles.get(key(SUMMIT))).toMatchObject({ owner: "torch", isKeyObjective: true, terrain: "city", label: "罗松山山顶阵地" });
    expect(tiles.get(key(ARTILLERY))).toMatchObject({ owner: "alliance", label: "风暴兵团炮兵阵地" });
    expect(tiles.get(key(GULLY))?.label).toBe("西边的山沟");
    expect(SHELTERS).toHaveLength(8);
    for (const c of SHELTERS) expect(tiles.get(key(c))).toMatchObject({ owner: "torch", label: "防炮洞", structure: { kind: "bunker", faction: "torch" } });
    for (const c of TRENCHES) expect(tiles.get(key(c))).toMatchObject({ owner: "torch", structure: { kind: "trench", faction: "allies" } });
    for (const c of EXITS) expect(tiles.get(key(c))).toMatchObject({ owner: "torch", isKeyObjective: true, terrain: "plains" });
    for (const c of EXITS) expect(tiles.get(key(c))?.label).toMatch(/出山的小路/);
    // 剧情打击都不落进防炮洞，也不落在崖壁上
    const shelterKeys = new Set(SHELTERS.map(key));
    for (const c of [...BLAST, ...BARRAGE, ...FRONT]) {
      expect(shelterKeys.has(key(c))).toBe(false);
      expect(tiles.get(key(c))?.terrain).not.toBe("mountain");
    }
    expect(BLAST.map(key)).toContain(key(SUMMIT));
    // 出山的小路在联军的包围圈外面：堵在山沟口的就是风暴兵团的装甲车
    const s = start();
    expect(unit(s, BASKIN)).toMatchObject({ q: SUMMIT.q, r: SUMMIT.r });
    for (const uid of WEST_ARMOR) expect(unit(s, uid)?.defId).toBe("chimera_ifv");
    for (const c of EXITS) expect(s.units.some(u => key(u) === key(c))).toBe(false);
  });
});

describe("狂潮线 巴斯金与人皇 · 罗松山最后阵地：按回合的剧情", () => {
  it("开局：两军会师，炮兵阵地准备完毕；使徒和变种人在山上，联军封住了坡脚", () => {
    const s = start();
    expect(s.units.filter(u => u.faction === "torch").map(u => u.uid).sort()).toEqual([...APOSTLES].sort());
    for (const uid of MUTANTS) expect(unit(s, uid)?.faction, uid).toBe("allies");
    for (const uid of [...WEST_CORDON, ...CORDON, ...SCOUTS]) expect(unit(s, uid)?.faction, uid).toBe("alliance");
    expect(texts(s)).toMatch(/鸡兄/);
    expect(texts(s)).toMatch(/炮兵阵地已经准备完毕/);
    for (const uid of [...ASSAULT, ...SECOND, ...THIRD]) expect(unit(s, uid), uid).toBeUndefined();
    // 开局什么都不做也不会输
    expect(advanceTurnAndIncome(s).outcome).toBe("ongoing");
  });

  it("第2回合：钢铁之心号破云而来，提醒进防炮洞；第3回合主炮落在山头，防炮洞里的人不挨", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/钢铁之心号的舰艏劈开了云层/);
    expect(texts(s2)).toMatch(/防炮洞/);
    for (const uid of APOSTLES) expect(unit(s2, uid)!.hp, uid).toBe(unit(start(), uid)!.hp);
    // 巴斯金留在山顶、一支外骨骼留在山顶附近；一支裁判庭进了防炮洞
    const before = place(s2, JUDGES[2], SHELTERS[4]);
    const s3 = advanceTurnAndIncome(before);
    expect(texts(s3)).toMatch(/准备战斗！！/);
    expect(unit(s3, BASKIN)!.hp).toBe(unit(before, BASKIN)!.hp - 200);
    expect(unit(s3, EXOS[0]), "外骨骼挨不住主炮").toBeUndefined();
    expect(unit(s3, JUDGES[2])!.hp).toBe(unit(before, JUDGES[2])!.hp);
    expect(s3.outcome).toBe("ongoing");
    // 联军自己不挨
    expect(st.events!.find(e => e.id === "evt-ls-maingun")!.bombard!.targetFactions).toEqual(["torch", "allies"]);
  });

  it("第4回合火箭弹覆盖整座山，第5回合 W-2 扫变种人的战壕；防炮洞里的人都不挨，联军不挨", () => {
    const s3 = through(shelter(through(start(), 2)), 3);
    const outside = BARRAGE.find(c => !s3.units.some(u => key(u) === key(c)))!;
    const before4 = place(s3, IRON[0], outside);
    const s4 = advanceTurnAndIncome(before4);
    expect(texts(s4)).toMatch(/火箭弹在空中连成了一片/);
    expect(unit(s4, IRON[0])!.hp).toBe(unit(before4, IRON[0])!.hp - 40);
    for (const uid of APOSTLES.filter(x => x !== IRON[0])) expect(unit(s4, uid)!.hp, uid).toBe(unit(before4, uid)!.hp);
    for (const x of hostile(s4)) expect(x.hp, x.uid).toBe(unit(before4, x.uid)!.hp);
    // 半山腰战壕里的变种人挨了火箭
    const gunner = unit(before4, "ls-mut-nw")!;
    expect(unit(s4, gunner.uid)!.hp).toBe(gunner.hp - 40);
    const frontSpot = FRONT.find(c => !s4.units.some(u => key(u) === key(c)))!;
    const before5 = place(s4, JUDGES[0], frontSpot);
    const s5 = advanceTurnAndIncome(before5);
    expect(texts(s5)).toMatch(/W-2对地攻击机/);
    expect(unit(s5, JUDGES[0])!.hp).toBe(unit(before5, JUDGES[0])!.hp - 40);
    expect(unit(s5, BASKIN)!.hp).toBe(unit(before5, BASKIN)!.hp);
  });

  it("第6回合：炮火停了，午夜杀鸡带着K-10“铁壁”从四面八方杀上山；第7回合杀到兴头上", () => {
    const s5 = through(shelter(through(start(), 2)), 5);
    for (const uid of ASSAULT) expect(unit(s5, uid), uid).toBeUndefined();
    const s6 = through(s5, 6);
    for (const uid of ASSAULT) expect(unit(s6, uid)?.faction, uid).toBe("alliance");
    expect(unit(s6, SHAJI)?.generalId).toBe("shaji");
    expect(texts(s6)).toMatch(/从四面八方围向罗松山/);
    expect(texts(advanceTurnAndIncome(s6))).toMatch(/疯狂！！彻底疯狂！！/);
    const quiet = texts(advanceTurnAndIncome(without(s6, SHAJI)));
    expect(quiet).not.toMatch(/疯狂/);
    expect(quiet).toMatch(/拎电锯的那个家伙倒下了/);
  });

  it("第9回合：瓦努斯在舰桥上说太阳落山前就能宣布胜利，后面的人压上来；第12回合最后一波", () => {
    const s9 = through(shelter(through(start(), 2)), 9);
    for (const uid of SECOND) expect(unit(s9, uid)?.faction, uid).toBe("alliance");
    expect(texts(s9)).toMatch(/胜利的宣言/);
    for (const uid of THIRD) expect(unit(s9, uid), uid).toBeUndefined();
    const s12 = through(s9, 12);
    for (const uid of THIRD) expect(unit(s12, uid)?.faction, uid).toBe("alliance");
    expect(texts(s12)).toMatch(/变种人冠军还拎着战斧/);
    expect(texts(s12)).toMatch(/赶在黄昏前收尾/);
    expect(texts(advanceTurnAndIncome(without(through(s9, 11), ...CHAMPIONS)))).toMatch(/最后一只变种人冠军也倒下了/);
  });
});

describe("狂潮线 巴斯金与人皇 · 罗松山最后阵地：胜负", () => {
  it("突围：巴斯金走到出山的小路就撤出战场；带出三支使徒部队就赢，两支不够", () => {
    const s = place(through(start(), 2), BASKIN, { q: EXITS[2].q + 1, r: EXITS[2].r });
    const moved = moveUnit(s, BASKIN, EXITS[2]);
    expect(unit(moved, BASKIN)).toBeUndefined();
    expect(moved.surrenderedUids).toContain(BASKIN);
    expect(advanceTurnAndIncome(escape(moved, ...FOLLOWERS.slice(0, 2))).outcome).toBe("ongoing");
    const won = advanceTurnAndIncome(escape(moved, ...FOLLOWERS.slice(0, 3)));
    expect(won.outcome).toBe("victory");
    expect(won.pendingDialogues.map(l => l.text).join("\n")).toMatch(/离开了罗松山/);
    // 三支跟出去了，巴斯金还在山上也不算
    expect(advanceTurnAndIncome(escape(start(), ...FOLLOWERS.slice(0, 3))).outcome).toBe("ongoing");
  });

  it("撑到黄昏：第15回合打完，巴斯金和还活着的使徒借着夜色下山，就赢", () => {
    const s15 = through(shelter(through(start(), 2)), 15);
    expect(s15.outcome).toBe("ongoing");
    const dusk = advanceTurnAndIncome(s15);
    expect(dusk.outcome).toBe("victory");
    expect(texts(dusk)).toMatch(/借着夜色摸下了山/);
    for (const uid of APOSTLES) expect(unit(dusk, uid), uid).toBeUndefined();
    expect(dusk.surrenderedUids).toEqual(expect.arrayContaining(APOSTLES));
    // 只剩三支跟着也算；次要目标“一支都不丢下”这时没做到
    const thin = advanceTurnAndIncome(without(s15, ...FOLLOWERS.slice(3)));
    expect(thin.outcome).toBe("victory");
  });

  it("巴斯金阵亡判负；七支使徒部队丢了四支不判负、丢五支判负；次要目标丢了不判负", () => {
    const s = through(shelter(through(start(), 2)), 3);
    expect(advanceTurnAndIncome(without(s, BASKIN)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(s, ...FOLLOWERS.slice(0, 4))).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(without(s, ...FOLLOWERS.slice(0, 5))).outcome).toBe("defeat");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-ls-all", "obj-ls-armor"]);
    expect(st.objectives.find(o => o.id === "obj-ls-armor")!.targetUnitUids).toEqual(WEST_ARMOR);
    // 七支使徒部队：铁锋骑士团两支、裁判庭三支、外骨骼两支
    expect(FOLLOWERS).toEqual([...IRON, ...JUDGES, ...EXOS]);
  });

  it("难度越高，包围圈越厚、杀上山的人越多", () => {
    const count = (d: "rookie" | "veteran" | "hardcore") => hostile(through(shelter(through(createInitialGameState(applyDifficulty(st, d)), 2)), 9)).length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
    expect(VET_START.length + VET_ASSAULT.length + VET_SECOND.length).toBeGreaterThan(0);
    expect(HC_START.length + HC_ASSAULT.length + HC_SECOND.length).toBeGreaterThan(0);
  });
});
