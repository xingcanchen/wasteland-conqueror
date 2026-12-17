import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_03_BROKENSWORD_211 } from "./stage03BrokenSword211";
import { STAGE_ADV_ZHONGZHOU_211 as st, ADV_ZZ_COORDS, ADV_ZZ_UIDS } from "./stageAdvZhongzhou211";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 199 章（A 组摸到基地坡下）到 202 章（3 号楼生态园里的掠夺者投降，天亮时三辆皮卡没敢上高地）
const CHAPTER_END = 202;
const { KA, MG, TRUCKS, BEARS, LAOBAI, A_GROUP, A_EXTRA, WAVE_ONE, WAVE_TWO, RELIEF } = ADV_ZZ_UIDS;
const { BUILDING_1, BUILDING_3, DEPOT, GATE, SALVO_2 } = ADV_ZZ_COORDS;
const start = () => createInitialGameState(st);
type S = ReturnType<typeof start>;
const tile = (s: S, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const lose = (s: S, c: { q: number; r: number }) => ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner: "alliance" as const } : t) });

describe("狂潮 先锋卡 · 雪夜死守实验基地：地图和原著约定", () => {
  it("蛇氏族视角的逆转推演：排在血手熊之后、黑蛇千人队之前；不征兵、不复活；三档我方兵力一样", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["ka"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-02-wetland-211", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-03-blacksnake-212");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "raiders", era: "211", hostileFactions: ["alliance"], maxTurns: 10 });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.unlockedUnitIds).toEqual([]);
    const raiders = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "raiders").length;
    expect(new Set((["rookie", "veteran", "hardcore"] as const).map(raiders))).toEqual(new Set([15]));
    // 卡守在 3 号楼，1 号楼三楼是机枪组；四辆卡车、两笼变异棕熊
    expect(unit(start(), KA)).toMatchObject({ ...BUILDING_3, faction: "raiders", morale: "high" });
    expect(unit(start(), MG)).toMatchObject({ ...BUILDING_1, faction: "raiders" });
    expect(TRUCKS.map(id => unit(start(), id)?.defId)).toEqual(["armed_pickup", "armed_pickup", "armed_pickup", "armed_pickup"]);
    expect(BEARS.every(id => unit(start(), id)?.faction === "raiders")).toBe(true);
    // 老白开局铐在 3 号楼里：内应，双方都碰不到；A 组死死钉在南坡林子里
    expect(unit(start(), LAOBAI)).toMatchObject({ faction: "alliance", generalId: "laobai", dormant: true });
    for (const id of A_GROUP) expect(unit(start(), id)?.anchor, id).toMatchObject({ radius: 1 });
    // 卡用自己的立绘说原著里的话
    for (const [name, id] of Object.entries({ 卡: "ka" })) {
      const said = st.introDialogues!.concat(st.events!.flatMap(e => e.dialogues)).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("地图沿用主线断剑行动：河、桥、山、林、路一格不动，中洲生态实验基地还在原处", () => {
    const mine = new Map(st.tiles.map(t => [key(t), t]));
    for (const t of STAGE_03_BROKENSWORD_211.tiles.filter(t => ["river", "bridge", "mountain", "forest", "road"].includes(t.terrain)))
      expect(mine.get(key(t))!.terrain, key(t)).toBe(t.terrain);
    for (const t of STAGE_03_BROKENSWORD_211.tiles.filter(t => ["中洲雪原桥", "南林便桥"].includes(t.label ?? "")))
      expect(mine.get(key(t))!.label).toBe(t.label);
    expect(STAGE_03_BROKENSWORD_211.tiles.find(t => key(t) === key(BUILDING_3))).toMatchObject({ terrain: "city", label: "中洲生态实验基地" });
    expect(mine.get(key(BUILDING_3))).toMatchObject({ terrain: "city", isKeyObjective: true, owner: "raiders" });
    expect(mine.get(key(BUILDING_1))).toMatchObject({ terrain: "city", isKeyObjective: true, structure: { kind: "bunker", faction: "raiders" } });
    expect(mine.get(key(GATE))).toMatchObject({ terrain: "road", structure: { kind: "trench", faction: "raiders" } });
    expect(st.mapArtOrder).toBe(STAGE_03_BROKENSWORD_211.mapArtOrder);
  });
});

describe("狂潮 先锋卡：剧情和战局同步", () => {
  it("第1回合南坡开火、第一轮火箭砸在南沿阵地；第4回合东面吹哨、三楼机枪手被狙；第6回合后面的小队压上来", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/务全力守住阵地/);
    expect(texts(s1)).toMatch(/天亮之前赶到/);
    expect(unit(s1, "azz-gate")!.hp).toBe(unit(s1, "azz-gate")!.maxHp - 25);
    expect(unit(s1, MG)!.hp).toBe(unit(s1, MG)!.maxHp);
    const s3 = through(s1, 3);
    expect(texts(s3)).toMatch(/风平浪静/);
    for (const id of WAVE_ONE) expect(unit(s3, id), id).toBeUndefined();
    const s4 = through(s3, 4);
    for (const id of WAVE_ONE) expect(unit(s4, id)?.faction, id).toBe("alliance");
    expect(texts(s4)).toMatch(/哨声/);
    expect(unit(s4, MG)!.hp).toBe(unit(s3, MG)!.hp - 40);
    const s6 = through(s4, 6);
    for (const id of WAVE_TWO) expect(unit(s6, id)?.faction, id).toBe("alliance");
    expect(texts(s6)).toMatch(/肉肉快冲啊/);
  });

  it("第5回合第二轮火箭只砸楼前空地上的人；同一回合老白挣脱手铐，直奔3号楼", () => {
    const s4 = through(start(), 4);
    const s5 = through(s4, 5);
    const open = new Set(SALVO_2.map(key));
    for (const u of s4.units.filter(u => u.faction === "raiders")) {
      const after = unit(s5, u.uid)!;
      expect(after.hp, u.uid).toBe(open.has(key(u)) ? u.hp - 30 : u.hp);
    }
    // 卡在 3 号楼里，熊还关在空地上的笼子里
    expect(unit(s5, KA)!.hp).toBe(unit(s4, KA)!.hp);
    for (const id of BEARS) expect(unit(s5, id)!.hp, id).toBe(unit(s4, id)!.hp - 30);
    expect(unit(s4, LAOBAI)!.dormant).toBe(true);
    const laobai = unit(s5, LAOBAI)!;
    expect(laobai.dormant).toBeUndefined();
    expect(laobai.aiOrder).toEqual({ kind: "attack", target: BUILDING_3 });
    expect(texts(s5)).toMatch(/手铐/);
  });

  it("第7回合冲锋哨：南坡的佯攻组不再钉在林子里，冲向1号楼；难度越高来的人越多", () => {
    const s7 = through(start(), 7);
    for (const id of A_GROUP) {
      expect(unit(s7, id)?.anchor, id).toBeUndefined();
      expect(unit(s7, id)?.aiOrder, id).toEqual({ kind: "attack", target: BUILDING_1 });
    }
    expect(texts(s7)).toMatch(/冲锋哨/);
    const hc = through(createInitialGameState(applyDifficulty(st, "hardcore")), 7);
    for (const id of A_EXTRA) expect(unit(hc, id)?.aiOrder, id).toEqual({ kind: "attack", target: BUILDING_1 });
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 7).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("守住两栋楼到第10回合天亮、三辆皮卡开上来就赢；丢了任一栋楼或卡倒下判负；补给和卡车只是次要目标", () => {
    const won = through(start(), 10);
    expect(won.outcome).toBe("victory");
    for (const id of RELIEF) expect(unit(won, id)?.faction, id).toBe("raiders");
    expect(texts(won)).toMatch(/推演到此为止/);
    const s9 = through(start(), 9);
    expect(s9.outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(lose(s9, BUILDING_1)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(lose(s9, BUILDING_3)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), KA)).outcome).toBe("defeat");
    // 丢了 2 号楼的补给、丢了卡车，照样能撑到天亮
    let side = without(lose(start(), DEPOT), ...TRUCKS);
    side = through(side, 10);
    expect(side.outcome).toBe("victory");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-azz-depot", "obj-azz-trucks"]);
    expect(tile(start(), DEPOT).owner).toBe("raiders");
  });
});
