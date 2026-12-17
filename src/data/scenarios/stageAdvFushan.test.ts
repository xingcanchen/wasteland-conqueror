import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import type { AxialCoord, FactionId } from "../../engine/types";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV_FUSHAN_213 as st, ADV_FUSHAN_COORDS, ADV_FUSHAN_UIDS } from "./stageAdvFushan213";
import { STAGE_FUSHAN_213 } from "./stageFushan213";
import { allLines, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 728 章（格瑞看见军列、拉起千人下山）到 730 章（兽王得知府山一天就易手）
const CHAPTER_END = 730;
const { GERUI, CLAN, LAJIJUN, RAT, CREWS, BIANYUAN, WAVE_1, WAVE_2, WAVE_3, VET, HARD } = ADV_FUSHAN_UIDS;
const { GUN_1, GUN_2, BASE, REEDS, CAVE_W, CAVE_E, ROCK, NEST, PEAK, FORD, RIVER, FOOT } = ADV_FUSHAN_COORDS;
const start = () => createInitialGameState(st);
const tileAt = (s: { tiles: GameState["tiles"] }, c: AxialCoord) => s.tiles.find(t => key(t) === key(c))!;
const col = (c: AxialCoord) => c.q + (c.r - (c.r & 1)) / 2;
const hp = (s: GameState, uid: string) => unit(s, uid)?.hp ?? 0;
const place = (s: GameState, uid: string, c: AxialCoord): GameState => ({ ...s, units: s.units.map(u => u.uid === uid ? { ...u, q: c.q, r: c.r } : u) });
const owner = (s: GameState, c: AxialCoord, faction: FactionId): GameState => ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner: faction } : t) });
const progress = (s: GameState, id: string) => objectiveProgress(st.objectives.find(o => o.id === id)!, st, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
const inZone = (zone: AxialCoord[], c: AxialCoord) => zone.some(z => key(z) === key(c));
// 只留石角氏族：免得测剧情时被别的部队挡路
const clanOnly = (s: GameState) => ({ ...s, units: s.units.filter(u => u.faction === "mutants") });

describe("狂潮 · 格瑞 · 府山门户：地图和原著约定", () => {
  it("石角氏族视角的逆转推演：排在伽恩之后、血山之前，不征兵、不复活，格瑞是将领（锁定）", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["gerui"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-213-hoge", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-09-bloodpeak-213");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "mutants", era: "213", maxTurns: 12, hostileFactions: ["alliance"] });
    expect(st.chapterRef).toMatch(/728~730/);
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.allowedGeneralIds).toEqual(["gerui"]);
    expect(st.units.filter(u => u.faction === "mutants" && u.generalId).map(u => u.generalId)).toEqual(["gerui"]);
    // 山上的人不随难度变
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "mutants")).toHaveLength(CLAN.length);
    // 有大只佬、改了义体的和哥布林
    expect(new Set(st.units.filter(u => u.faction === "mutants").map(u => u.defId))).toEqual(new Set(["mutant_gunner", "mutant_cyborg", "mutant_goblin"]));
    expect(unit(start(), GERUI)).toMatchObject({ defId: "mutant_cyborg", q: PEAK.q, r: PEAK.r });
    expect(st.objectives.map(o => [o.id, o.type, !!o.optional])).toEqual([
      ["obj-afs-hold", "survive", false], ["obj-afs-gerui", "protect", false], ["obj-afs-gun", "capture", true], ["obj-afs-rat", "capture", true],
    ]);
    expect(st.objectives.find(o => o.id === "obj-afs-gun")).toMatchObject({ targetCoords: [GUN_1, GUN_2], minCount: 1 });
  });

  it("格瑞用自己的立绘说原著里的话，强人所难在这一关没有原话；兽王只在幕后；哥布林不讲来历，山洞里的事不写", () => {
    for (const line of allLines(st)) {
      expect(["比特", "杨凯", "兽王", "“兽王”"], line.text).not.toContain(line.speaker);
      expect(line.text).not.toMatch(/繁殖|孵化|生产|笼子|幸存者|老弱|屠戮|杀光|烧毁/);
    }
    expect(allLines(st).some(l => l.speaker === "格瑞" && l.portraitId === "gerui" && l.text === "火车！联盟的！")).toBe(true);
    // 格瑞那句只截短，不改字
    expect(allLines(st).some(l => l.speaker === "格瑞" && l.text === "里面装满了又狠又猛的大玩意儿，火炬让我们砸烂了它！……抢光了它！")).toBe(true);
    expect(allLines(st).some(l => l.speaker === "格瑞" && l.text === "散开！冲锋！")).toBe(true);
    expect(allLines(st).filter(l => l.speaker === "格瑞").every(l => l.portraitId === "gerui")).toBe(true);
    expect(allLines(st).some(l => l.speaker === "强人所难")).toBe(false);
    for (const u of [...st.units, ...st.events!.flatMap(e => e.spawnUnits ?? [])]) expect(u.generalId ?? "", u.uid).not.toBe("shouwang");
    // 结局只用一句旁白交代原著
    expect(st.victoryDialogues!.at(-1)).toMatchObject({ speaker: "旁白", text: expect.stringMatching(/^原著里/) });
  });

  it("地图沿用主线“十峰山之战 · 府山”：地名坐标一格不动，只多出两门炮、半山腰的岩石，洞口不再是避难所", () => {
    expect(st.mapArtOrder).toBe(STAGE_FUSHAN_213.mapArtOrder);
    const added = new Set([GUN_1, GUN_2, ROCK].map(key));
    const caves = new Set([CAVE_W, CAVE_E].map(key));
    for (const t of st.tiles) {
      const main = tileAt(STAGE_FUSHAN_213, t);
      if (added.has(key(t))) continue;
      if (caves.has(key(t))) {
        expect([main.terrain, t.terrain, t.label], key(t)).toEqual(["shelter", "city", main.label]);
        continue;
      }
      if (key(t) === key(NEST)) {
        expect(main.label).toBe("石角氏族巢穴（孵化室）");
        expect(t).toMatchObject({ terrain: main.terrain, label: "石角氏族的巢穴" });
        continue;
      }
      expect([t.terrain, t.label], key(t)).toEqual([main.terrain, main.label]);
    }
    // 玩家这边没有避难所：丢一个洞口不该直接判负
    expect(st.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(tileAt(st, GUN_1)).toMatchObject({ label: "一号902巨炮", owner: "alliance" });
    expect(tileAt(st, GUN_2)).toMatchObject({ label: "二号902巨炮", owner: "alliance" });
    expect(tileAt(st, BASE)).toMatchObject({ label: "卫府军事基地", owner: "alliance" });
    expect(tileAt(st, ROCK)).toMatchObject({ label: "半山腰的岩石", owner: "alliance" });
    for (const c of [NEST, PEAK]) expect(tileAt(st, c)).toMatchObject({ isKeyObjective: true, owner: "mutants" });
    expect(tileAt(st, REEDS).terrain).toBe("forest");
    // 炮弹只落在地上
    for (const c of [...FORD, ...RIVER, ...FOOT]) expect(["river", "mountain"], key(c)).not.toContain(tileAt(st, c).terrain);
    // 垃圾君趴在芦苇荡里，老鼠趴在岩石后面
    expect(unit(start(), LAJIJUN)).toMatchObject({ faction: "alliance", generalId: "lajijun", q: REEDS.q, r: REEDS.r });
    expect(unit(start(), RAT)).toMatchObject({ faction: "alliance", q: ROCK.q, r: ROCK.r });
  });
});

describe("狂潮 · 格瑞 · 府山门户：剧情和战局同步", () => {
  it("第2回合902炮弹落进卫河：河心两岸的石角氏族挨炸，山上的不挨；芦苇荡里的垃圾君也被卷了进去；死亡兵团跳出车厢", () => {
    let s = start();
    s = place(s, CLAN[1], FORD[FORD.length - 1]);
    const before = hp(s, CLAN[1]);
    const s2 = through(s, 2);
    expect(texts(s2)).toMatch(/平地响起的惊雷/);
    expect(texts(s2)).toMatch(/什么玩意儿/);
    expect(hp(s2, CLAN[1])).toBe(Math.max(before - 200, 0));
    expect(hp(s2, GERUI)).toBe(unit(s, GERUI)!.maxHp);
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(unit(through(createInitialGameState(applyDifficulty(st, d)), 2), LAJIJUN), d).toBeUndefined();
    for (const id of WAVE_1) expect(unit(s2, id)?.faction, id).toBe("alliance");
    expect(unit(s2, BIANYUAN)).toMatchObject({ generalId: "bianyuan", defId: "tamed_deathclaw" });
    expect(texts(s2)).toMatch(/跟老子上/);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/散开！冲锋！/);
  });

  it("骑死亡之爪的一队接一队冲下军列：第2、4、6回合", () => {
    const s3 = through(start(), 3);
    for (const id of [...WAVE_2, ...WAVE_3]) expect(unit(s3, id), id).toBeUndefined();
    const s4 = through(s3, 4);
    for (const id of WAVE_2) expect(unit(s4, id)?.defId, id).toBe("tamed_deathclaw");
    expect(texts(s4)).toMatch(/随我杀上山去/);
    const s6 = through(s4, 6);
    for (const id of WAVE_3) expect(unit(s6, id)?.defId, id).toBe("tamed_deathclaw");
    expect(texts(s6)).toMatch(/最后一队骑兵/);
  });

  it("第4回合二号炮打山脚，第6回合一号炮再砸卫河", () => {
    let s = start();
    const foot = FOOT.find(c => !inZone(RIVER, c) && !st.units.some(u => key(u) === key(c)))!;
    const river = RIVER.find(c => !inZone(FOOT, c) && !st.units.some(u => key(u) === key(c)))!;
    s = place(s, CLAN[2], foot);
    s = place(s, CLAN[3], river);
    s = through(s, 3);
    const [a, b] = [hp(s, CLAN[2]), hp(s, CLAN[3])];
    const s4 = through(s, 4);
    expect(texts(s4)).toMatch(/二号炮也开火了/);
    expect(hp(s4, CLAN[2])).toBeLessThan(a);
    expect(hp(s4, CLAN[3])).toBe(b);
    const s6 = through(s4, 6);
    expect(texts(s6)).toMatch(/一号炮装好了第二发/);
    expect(hp(s6, CLAN[3])).toBeLessThan(b);
  });

  it("揪出半山腰的老鼠：二号炮找不准山脚，之后不再落炮", () => {
    let s = start();
    s = capture(s, col(ROCK), ROCK.r, unit(s, CLAN[3])!);
    expect(texts(s)).toMatch(/肥老鼠被揪了出来/);
    expect(progress(s, "obj-afs-rat").done).toBe(true);
    const foot = FOOT.find(c => !inZone(RIVER, c) && !s.units.some(u => key(u) === key(c)))!;
    s = place(s, CLAN[2], foot);
    const before = hp(s, CLAN[2]);
    s = through(s, 12);
    expect(s.triggeredEvents).not.toContain("evt-afs-shell-2");
    expect(hp(s, CLAN[2])).toBe(before);
  });

  it("冲到铁路边砸掉一门炮就算次要目标达成；砸烂的炮归属锁死，那门炮不再开火", () => {
    let s = start();
    expect(progress(s, "obj-afs-gun")).toMatchObject({ done: false, current: 0, total: 1 });
    s = capture(s, col(GUN_1), GUN_1.r, unit(s, CLAN[0])!);
    expect(texts(s)).toMatch(/一号902巨炮砸了个稀烂/);
    expect(tileAt(s, GUN_1)).toMatchObject({ owner: "mutants", razed: true });
    expect(progress(s, "obj-afs-gun")).toMatchObject({ done: true, current: 1, total: 1 });
    s = through(s, 12);
    for (const id of ["evt-afs-shell-3", "evt-afs-shell-5"]) expect(s.triggeredEvents, id).not.toContain(id);
    // 二号炮照样打山脚
    expect(s.triggeredEvents).toContain("evt-afs-shell-2");
  });

  it("砸掉二号炮也能让山脚不再挨炮", () => {
    let s = start();
    s = capture(s, col(GUN_2), GUN_2.r, unit(s, CLAN[3])!);
    expect(texts(s)).toMatch(/二号902巨炮砸了个稀烂/);
    s = through(s, 12);
    for (const id of ["evt-afs-shell-2", "evt-afs-shell-4", "evt-afs-shell-6"]) expect(s.triggeredEvents, id).not.toContain(id);
    expect(s.triggeredEvents).toContain("evt-afs-shell-3");
  });

  it("难度越高，军列上冲下来的骑兵越多：老玩家第二队多一骑，硬核第一队再多一骑", () => {
    const at = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 6);
    const riders = (d: "rookie" | "veteran" | "hardcore") => at(d).units.filter(u => u.defId === "tamed_deathclaw");
    expect(riders("rookie")).toHaveLength(WAVE_1.length + WAVE_2.length + WAVE_3.length);
    expect(riders("veteran")).toHaveLength(riders("rookie").length + VET.length);
    expect(riders("hardcore")).toHaveLength(riders("veteran").length + HARD.length);
    for (const id of VET) expect(unit(through(createInitialGameState(applyDifficulty(st, "veteran")), 4), id), id).toBeDefined();
    for (const id of HARD) expect(unit(through(createInitialGameState(applyDifficulty(st, "hardcore")), 2), id), id).toBeDefined();
    for (const id of [...VET, ...HARD]) expect(unit(at("rookie"), id), id).toBeUndefined();
  });
});

describe("狂潮 · 格瑞 · 府山门户：胜负", () => {
  it("巢穴和最高峰守到第12回合结束就赢", () => {
    let s = start();
    while (s.outcome === "ongoing" && s.turn <= st.maxTurns) s = advanceTurnAndIncome(clanOnly(s));
    expect(s.outcome).toBe("victory");
    expect(s.turn).toBe(st.maxTurns + 1);
    expect(texts(s)).toMatch(/原著里/);
  });

  it("丢了巢穴或最高峰就输；丢一个洞口不输", () => {
    expect(advanceTurnAndIncome(owner(start(), NEST, "alliance")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(owner(start(), PEAK, "alliance")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(owner(owner(start(), CAVE_W, "alliance"), CAVE_E, "alliance")).outcome).toBe("ongoing");
  });

  it("格瑞倒下就输", () => {
    expect(advanceTurnAndIncome(without(start(), GERUI)).outcome).toBe("defeat");
  });

  it("炮组守着炮：开局两门炮上各有一队", () => {
    expect(unit(start(), CREWS[0])).toMatchObject({ q: GUN_1.q, r: GUN_1.r, faction: "alliance" });
    expect(unit(start(), CREWS[1])).toMatchObject({ q: GUN_2.q, r: GUN_2.r, faction: "alliance" });
  });
});
