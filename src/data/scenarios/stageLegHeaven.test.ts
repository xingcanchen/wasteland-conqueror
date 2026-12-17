import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { CAMPAIGN_SCENARIOS } from "./index";
import { STAGE_LEG_HEAVEN_213 as st, LEG_HEAVEN_COORDS, LEG_HEAVEN_UIDS } from "./stageLegHeaven213";
import { allLines, allUnits, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 790 章（天堂之战：东方军团十个万人队总攻天国领域）
const CHAPTER_END = 790;
const { TANKS, CLONES, GUNS, PURGE, WALKERS, HOUNDS, SHROOM, GUARDS, EVOLVED, RISEN, CRAWLERS } = LEG_HEAVEN_UIDS;
const { WEST, CENTER, EAST, DEEP, BATTERY, NODES, BARRAGE } = LEG_HEAVEN_COORDS;
const start = () => createInitialGameState(st);
const tile = (s: GameState, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const progress = (s: GameState, id: string) =>
  objectiveProgress(st.objectives.find(o => o.id === id)!, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
const PLAYER = [...TANKS, ...CLONES, ...GUNS];
const hpOf = (s: GameState, uid: string) => unit(s, uid)?.hp ?? 0;

describe("军团线 天堂之战 · 东方军团十个万人队总攻：地图和原著约定", () => {
  it("东方军团视角：没有具名将领，不征兵、不复活；排在洞穴之后、广田之前", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.legion, "leg-05-cave-213", st.id);
    expectOrder(STAGE_ORDER.legion, st.id, "leg-06-guangtian-213");
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "213", hostileFactions: ["torch"], maxTurns: 10 });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.allowedGeneralIds).toEqual([]);
    expect(st.enemyProduction).toBeUndefined();
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.factionLabels?.legion).toMatch(/十支万人队/);
    // 和主线“死亡海岸”、军团线“广田”同一片海涯行省的画面
    const art = (id: string) => { const s = CAMPAIGN_SCENARIOS.find(x => x.id === id)!; return s.mapArtOrder ?? s.order; };
    expect(art(st.id)).toBe(art("all-21-deathcoast-213"));
    expect(art(st.id)).toBe(art("leg-06-guangtian-213"));
  });

  it("几乎全是旁白：利乌姆只在开场旁白里提一句，人皇只用自己的立绘吼原著里那一句；不用坦克上百夫长的喊话；尸块只有一句", () => {
    const lines = allLines(st);
    expect(lines.every(l => (l.speaker === "旁白" && !l.portraitId) || (l.speaker === "人皇" && l.portraitId === "renhuang"))).toBe(true);
    expect(lines.filter(l => l.speaker === "人皇").map(l => l.text)).toEqual(["死吧……都给我去死！"]);
    expect(allUnits(st).some(u => u.generalId)).toBe(false);
    const liumu = lines.filter(l => /利乌姆/.test(l.text));
    expect(liumu).toHaveLength(1);
    expect(st.introDialogues).toContain(liumu[0]);
    expect(lines.some(l => /人皇/.test(l.text))).toBe(true);
    const words = [...lines.map(l => l.text), st.briefing, st.subtitle, ...st.objectives.map(o => o.text)].join("\n");
    expect(words).not.toMatch(/百夫长/);
    expect(lines.filter(l => /尸块/.test(l.text))).toHaveLength(1);
  });

  it("地图：北边是军团拿下的泥地和曲射炮兵阵地，往南是天国领域；三处菌丝地是要拿下的城格", () => {
    const s = start();
    for (const [c, label] of [[WEST, "天国领域的菌丝地（西）"], [CENTER, "天国领域的菌丝地（中）"], [EAST, "天国领域的菌丝地（东）"]] as const)
      expect(tile(s, c), label).toMatchObject({ terrain: "city", owner: "torch", isKeyObjective: true, label });
    expect(NODES.map(key)).toEqual([WEST, CENTER, EAST].map(key));
    expect(tile(s, DEEP)).toMatchObject({ terrain: "city", owner: "torch", label: "再往里的一块菌丝地" });
    expect(tile(s, DEEP).isKeyObjective).toBeFalsy();
    expect(tile(s, BATTERY)).toMatchObject({ terrain: "city", owner: "legion", label: "东方军团的曲射炮兵阵地" });
    for (const t of s.tiles) expect(t.owner, `${colRow(t)}`).toBe(t.r <= 2 ? "legion" : "torch");
    // 菌丝地不给收入
    for (const c of [...NODES, DEEP, BATTERY]) expect(tile(s, c)).toMatchObject({ incomeCoins: 0, incomeAlloy: 0 });
  });

  it("开局：征服者坦克、克隆人、曲射炮都在北边三排；消杀小组还没上来；三档我方兵力一样", () => {
    const s = start();
    for (const id of TANKS) expect(unit(s, id), id).toMatchObject({ defId: "conqueror_5", faction: "legion" });
    for (const id of CLONES) expect(unit(s, id), id).toMatchObject({ defId: "legion_clone", faction: "legion" });
    for (const id of GUNS) expect(unit(s, id), id).toMatchObject({ defId: "howitzer_100mm", faction: "legion" });
    for (const id of PLAYER) expect(colRow(unit(s, id)!)[1], id).toBeLessThanOrEqual(2);
    expect(unit(s, PURGE)).toBeUndefined();
    for (const id of [...WALKERS, SHROOM, GUARDS[1]]) expect(st.units.find(u => u.uid === id)!.defId, id).toMatch(/zombie_mutant|stitched_behemoth/);
    for (const id of [...HOUNDS, GUARDS[0], GUARDS[2]]) expect(st.units.find(u => u.uid === id)!.defId, id).toBe("crawler_swarm");
    for (const d of ["rookie", "veteran", "hardcore"] as const) {
      const sd = createInitialGameState(applyDifficulty(st, d));
      expect(sd.units.filter(u => u.faction === "legion").map(u => u.uid).sort(), d).toEqual([...PLAYER].sort());
    }
  });
});

describe("军团线 天堂之战：剧情和战局同步", () => {
  it("第1回合曲射炮火落在前面两排菌变体头上，征服者矛头和克隆人冲锋", () => {
    const s = start();
    expect(texts(s)).toMatch(/一百二十辆“征服者”坦克/);
    expect(texts(s)).toMatch(/上万名克隆人步兵/);
    const front = st.units.filter(u => u.faction === "torch" && BARRAGE.some(c => key(c) === key(u)));
    expect(front.length).toBeGreaterThanOrEqual(7);
    for (const u of front) expect(hpOf(s, u.uid), u.uid).toBe(Math.max(0, u.hp - 40));
    for (const u of st.units.filter(v => v.faction === "legion")) expect(unit(s, u.uid)!.hp, u.uid).toBe(u.hp);
  });

  it("第2回合大蘑菇放孢子：行尸和尸狗从弹坑里爬起来，大蘑菇自己瘪了一圈", () => {
    const s1 = start();
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/孢子云雾/);
    expect(texts(s2)).toMatch(/活了过来/);
    expect(texts(s2)).toMatch(/瘪了一圈/);
    for (const id of RISEN) expect(unit(s2, id), id).toMatchObject({ faction: "torch" });
    expect(hpOf(s2, SHROOM)).toBe(Math.max(0, hpOf(s1, SHROOM) - 60));
    // 大蘑菇先被打掉的话，不再播它放孢子、瘪了一圈那两句
    const gone = advanceTurnAndIncome(without(s1, SHROOM));
    expect(texts(gone)).not.toMatch(/孢子云雾/);
    expect(texts(gone)).not.toMatch(/瘪了一圈/);
    expect(texts(gone)).toMatch(/活了过来/);
  });

  it("第3回合克隆人小队咬上去，大蘑菇奄奄一息；已经倒下的话就播它倒在地上那句", () => {
    const s2 = through(start(), 2);
    const s3 = through(s2, 3);
    expect(hpOf(s3, SHROOM)).toBe(Math.max(0, hpOf(s2, SHROOM) - 90));
    const dead = advanceTurnAndIncome(without(s2, SHROOM));
    expect(texts(dead)).toMatch(/倒在了地上/);
    expect(texts(dead)).not.toMatch(/裂口/);
    expect(texts(dead)).not.toMatch(/奄奄一息/);
  });

  it("第4回合爬行者冲上来，短兵相接", () => {
    const s3 = through(start(), 3);
    for (const id of CRAWLERS) expect(unit(s3, id), id).toBeUndefined();
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/坦克炮弹轰成了碎片/);
    expect(texts(s4)).toMatch(/没有人后退/);
    for (const id of CRAWLERS) expect(unit(s4, id), id).toMatchObject({ faction: "torch", defId: "crawler_swarm" });
  });

  it("第5回合背着培养罐的消杀小组跟上来；第6回合镜头拉远是十支万人队；第7回合人皇投射进化体", () => {
    const s5 = through(start(), 5);
    expect(texts(s5)).toMatch(/培养罐中都储存有一只“子实体”/);
    expect(unit(s5, PURGE)).toMatchObject({ faction: "legion", defId: "exo_infantry" });
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/整整十支万人队/);
    expect(unit(s6, EVOLVED)).toBeUndefined();
    const s7 = through(s6, 7);
    expect(texts(s7)).toMatch(/将意识投射到前线的进化体身上/);
    expect(unit(s7, EVOLVED)).toMatchObject({ faction: "torch", defId: "goliath_bioweapon" });
  });

  it("难度越高，开局、孢子回血和爬行者冲锋时的菌变体都越多", () => {
    const count = (d: "rookie" | "veteran" | "hardcore", turn: number) =>
      through(createInitialGameState(applyDifficulty(st, d)), turn).units.filter(u => u.faction === "torch").length;
    for (const turn of [1, 2, 4]) {
      expect(count("veteran", turn), `${turn}`).toBeGreaterThan(count("rookie", turn));
      expect(count("hardcore", turn), `${turn}`).toBeGreaterThan(count("veteran", turn));
    }
    const spawned = (d: "rookie" | "veteran" | "hardcore", id: string) => applyDifficulty(st, d).events!.find(e => e.id === id)!.spawnUnits!.length;
    for (const id of ["evt-hv-spores", "evt-hv-crawlers"]) {
      expect(spawned("veteran", id)).toBeGreaterThan(spawned("rookie", id));
      expect(spawned("hardcore", id)).toBeGreaterThan(spawned("veteran", id));
    }
  });
});

describe("军团线 天堂之战：胜负", () => {
  const takeAll = (s: GameState) => {
    s = capture(s, ...colRow(WEST), unit(s, TANKS[0])!);
    s = capture(s, ...colRow(CENTER), unit(s, TANKS[1])!);
    return capture(s, ...colRow(EAST), unit(s, TANKS[2])!);
  };

  it("三处菌丝地都拿下了，也要等消杀小组上来才算清除；之后就过关", () => {
    const early = takeAll(start());
    expect(early.outcome).toBe("ongoing");
    const s4 = through(early, 4);
    expect(s4.outcome).toBe("ongoing");
    const s5 = through(s4, 5);
    expect(s5.outcome).toBe("victory");
    expect(texts(s5)).toMatch(/培养罐/);
  });

  it("消杀小组上来以后再拿下最后一处，当场过关", () => {
    let s = through(start(), 5);
    s = capture(s, ...colRow(WEST), unit(s, TANKS[0])!);
    s = capture(s, ...colRow(CENTER), unit(s, TANKS[1])!);
    expect(s.outcome).toBe("ongoing");
    s = capture(s, ...colRow(EAST), unit(s, TANKS[2])!);
    expect(s.outcome).toBe("victory");
  });

  it("消杀小组上场前不算丢；上场后倒下判负；第10回合打完还没拿下就超时", () => {
    expect(through(start(), 4).outcome).toBe("ongoing");
    const lost = advanceTurnAndIncome(without(through(start(), 5), PURGE));
    expect(lost.outcome).toBe("defeat");
    expect(lost.outcomeReason).toMatch(/必须保住的部队/);
    const late = through(start(), 11);
    expect(late.outcome).toBe("defeat");
    expect(late.outcomeReason).toMatch(/10 回合/);
    expect(advanceTurnAndIncome(without(start(), ...PLAYER)).outcome).toBe("defeat");
  });

  it("次要目标：放倒大蘑菇；再往里多抢一块地盘", () => {
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-hv-shroom", "obj-hv-more"]);
    expect(progress(start(), "obj-hv-shroom").done).toBe(false);
    expect(progress(without(start(), SHROOM), "obj-hv-shroom").done).toBe(true);
    expect(progress(start(), "obj-hv-more").done).toBe(false);
    const deep = capture(start(), ...colRow(DEEP), unit(start(), CLONES[0])!);
    expect(progress(deep, "obj-hv-more").done).toBe(true);
  });

  it("开场和胜利对白对上原著", () => {
    const intro = st.introDialogues!.map(l => l.text).join("\n");
    for (const w of [/海涯行省/, /便携式消杀设备/, /利乌姆万夫长/, /筹码/]) expect(intro).toMatch(w);
    const victory = st.victoryDialogues!.map(l => l.text).join("\n");
    for (const w of [/疲于奔命/, /人皇/, /都给我去死/, /会师/]) expect(victory).toMatch(w);
  });
});
