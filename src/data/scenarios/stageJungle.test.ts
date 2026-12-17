import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { UNIT_DEFS } from "../roster";
import { ax } from "./mapBuilder";
import { JUNGLE_UIDS, STAGE_JUNGLE_212 as jg } from "./stageJungle212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 289 章（牛马小队探路遇猴群）到 291 章（丛林兵团与燃烧兵团的首战）
const CHAPTER_END = 291;
const { SHAJI, LAOBAI, LAJI, YESHI, JUNGLE_CORPS, SCARED, APES, FRENZY, SENTRY, KUNKE, BERSERK } = JUNGLE_UIDS;
const PLAZA = ax(1, 5), TOWER = ax(13, 2), CONTROL = ax(14, 4), CAGE = ax(14, 6);
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(jg);
const mover = (s: GameState, uid: string) => s.units.find(u => u.uid === uid)!;

describe("丛林激战：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between the Hive and the northern expedition", () => {
    expectStageContracts(jg, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["shaji", "laobai"] } });
    expect(jg.era).toBe("212");
    expect(jg.chapterRef).toMatch(/289~291/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-212-hive", "all-212-jungle");
    expectOrder(line, "all-212-fuelrod", "all-212-qingshi");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(jg, CHAPTER_END);
    // 西红柿炒蛋、昆可、孙泽文没有立绘，不开口；图斯用自己的立绘说原话；殷方、赫娅这一仗不在场
    for (const name of ["西红柿炒蛋", "昆可", "孙泽文", "殷方", "赫娅", "yinfang", "heya"]) {
      expect(allLines(jg).some(l => l.speaker === name), name).toBe(false);
    }
    for (const [name, id] of Object.entries({ 图斯: "tusi" })) {
      const said = allLines(jg).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    // 戒烟用自己的立绘说原著里的话
    expect(allLines(jg).filter(l => l.speaker === "戒烟").map(l => [l.portraitId, l.text])).toEqual([["jieyan", "我靠，连牢房都给改成格子间了。"]]);
  });

  it("ruined towers in the west, a forest grown into the city, the dome in the east", () => {
    expect(tile(jg, PLAZA)).toMatchObject({ terrain: "city", owner: "alliance", label: "坍塌的商业广场" });
    expect(tile(jg, ax(1, 2))).toMatchObject({ terrain: "city", owner: "alliance", label: "半坍塌的高楼" });
    expect(tile(jg, ax(12, 5))).toMatchObject({ terrain: "city", owner: "raiders", label: "生态园安检口" });
    expect(tile(jg, TOWER)).toMatchObject({ terrain: "city", owner: "raiders", label: "巨蛋边缘的塔台" });
    expect(tile(jg, CONTROL)).toMatchObject({ terrain: "city", owner: "raiders", isKeyObjective: true, label: "控制室" });
    expect(tile(jg, CAGE)).toMatchObject({ terrain: "city", owner: "raiders", isKeyObjective: true, label: "观赏区的笼子" });
    // 中间是长进城里的原始森林：第 3~11 列一半以上是树
    const middle = jg.tiles.filter(t => { const col = t.q + Math.floor(t.r / 2); return col >= 3 && col <= 11; });
    expect(middle.filter(t => t.terrain === "forest").length / middle.length).toBeGreaterThan(0.6);
    expect(middle.every(t => t.owner === "mutants" || t.q + Math.floor(t.r / 2) < 3 || t.q + Math.floor(t.r / 2) > 11)).toBe(true);
    // 离曙光城二十多公里：不能征兵、不能复活，猴群和掠夺者也不会现造
    expect(jg.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(jg.unlockedUnitIds).toEqual([]);
    expect(jg.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of jg.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("two ten-man corps against the ape packs and Tusi's gang", () => {
    const ours = jg.units.filter(u => u.faction === "alliance");
    expect(ours).toHaveLength(11);
    // 丛林兵团全员 KV-1
    for (const id of JUNGLE_CORPS) expect(ours.find(u => u.uid === id)!.defId, id).toBe("exo_infantry");
    expect(ours.filter(u => u.generalId).map(u => u.generalId).sort()).toEqual(["fangchang", "kuangfeng", "lajijun", "laobai", "shaji", "yeshi"]);
    expect(jg.allowedGeneralIds).toEqual(["shaji", "laobai", "fangchang", "kuangfeng", "lajijun", "yeshi"]);
    // 夜十留在楼顶
    expect(key(ours.find(u => u.uid === YESHI)!)).toBe(key(ax(1, 2)));
    const apes = jg.units.filter(u => u.faction === "mutants");
    expect(apes.map(u => u.uid)).toEqual(APES);
    for (const u of apes) expect(u.defId, u.uid).toBe("ironback_ape");
    expect(UNIT_DEFS.ironback_ape).toMatchObject({ category: "infantry", tier: 1, rangeMax: 2, minEra: "212" });
    const gang = jg.units.filter(u => u.faction === "raiders");
    expect(gang).toHaveLength(7);
    for (const u of gang) expect(u.defId, u.uid).toBe("raider_mob");
    expect(gang.find(u => u.uid === KUNKE)).toMatchObject({ ...CAGE, anchor: { radius: 0 } });
    // 图斯不上阵，没有将领
    expect(allUnits(jg).filter(u => u.faction !== "alliance").some(u => u.generalId)).toBe(false);
    const extra = jg.difficultyUnits!;
    expect([extra.veteran?.length ?? 0, extra.veteranOnly!.length, extra.hardcore!.length]).toEqual([0, 4, 2]);
    const foes = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(jg, d)).units.filter(u => u.faction !== "alliance").length;
    // 第 1 回合塔台上的斥候已经被夜十放倒
    expect([foes("rookie"), foes("veteran"), foes("hardcore")]).toEqual([15, 19, 17]);
    expect(jg.maxTurns).toBe(13);
  });
});

describe("丛林激战：剧情和战局同步", () => {
  it("turn 1: thirty-two mortar rounds into the trees, Yeshi drops the sentry on the tower", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/三十二发88mm迫击炮弹/);
    expect(texts(s1)).toMatch(/绝不能让他们抢走我们的宝贝/);
    expect(texts(s1)).toMatch(/心灵干涉场/);
    expect(texts(s1)).toMatch(/还真让方长老哥给猜对了/);
    expect(unit(s1, SENTRY)).toBeUndefined();
    // 落在炮弹散布里的猴群挨了炸，前排两群不在散布里
    expect(unit(s1, APES[2])!.hp).toBe(unit(s1, APES[2])!.maxHp - 30);
    expect(unit(s1, APES[7])!.hp).toBe(unit(s1, APES[7])!.maxHp - 30);
    expect(unit(s1, APES[0])!.hp).toBe(unit(s1, APES[0])!.maxHp);
    // 炮弹不伤自己人，也炸不到巨蛋里
    for (const u of s1.units.filter(x => x.faction !== "mutants")) expect(u.hp, u.uid).toBe(u.maxHp);
  });

  it("turn 2: Lajijun's roar scatters the nearest packs; turn 3: the field drives them back, red-eyed", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/杀戮时间到了/);
    expect(texts(s2)).toMatch(/隐藏技能/);
    expect(texts(s2)).toMatch(/十台KV-1一字排开/);
    for (const id of SCARED) expect(unit(s2, id), id).toBeUndefined();
    expect(unit(s2, APES[2])).toBeDefined();
    // 垃圾君不在了，就没有那一声长啸的台词；猴群照样被炮火和机枪打散
    const noLaji = through(without(start(), LAJI), 2);
    expect(texts(noLaji)).not.toMatch(/杀戮时间到了/);
    expect(texts(noLaji)).toMatch(/十台KV-1一字排开/);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/一双双眼睛染上血红/);
    expect(texts(s3)).toMatch(/比想象中的还要顽强/);
    expect(texts(s3)).toMatch(/让蚊子上吧/);
    for (const id of FRENZY) {
      expect(unit(s3, id), id).toMatchObject({ defId: "ironback_ape", faction: "mutants", morale: "high", veterancy: 2 });
      expect(unit(s3, id)!.aiOrder, id).toMatchObject({ kind: "attack", target: PLAZA });
    }
    // 红了眼的猴群还没上图时，不算已经杀干净
    expect(progress(through(start(), 2), "obj-jg-frenzy").done).toBe(false);
    expect(progress(s3, "obj-jg-frenzy").done).toBe(false);
    expect(progress(without(s3, ...FRENZY), "obj-jg-frenzy").done).toBe(true);
    const waves = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(jg, d)), 3).units
      .filter(u => u.faction === "mutants" && u.aiOrder?.kind === "attack").length;
    expect([waves("rookie"), waves("veteran"), waves("hardcore")]).toEqual([3, 5, 4]);
  });

  it("turn 4: Wenzi strafes and drops two napalm tubes thirty metres south; turn 5: the field is turned on people", () => {
    const s3 = through(start(), 3);
    const before = unit(s3, FRENZY[1])!.hp;
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/你们的蚊子爷爷来了/);
    expect(texts(s4)).toMatch(/往南偏了三十米/);
    expect(texts(s4)).toMatch(/我还没降落过这玩意儿/);
    // 红烟标出来的那片林子：南边的一群挨了炸，北边的没事；自己人一个没伤
    expect(unit(s4, FRENZY[1])!.hp).toBe(Math.max(0, before - 80) || unit(s4, FRENZY[1])!.hp);
    expect(unit(s4, FRENZY[1])!.hp).toBeLessThan(before);
    expect(unit(s4, FRENZY[0])!.hp).toBe(unit(s3, FRENZY[0])!.hp);
    for (const u of s4.units.filter(x => x.faction === "alliance")) expect(u.hp, u.uid).toBe(u.maxHp);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/你自己也是人/);
    expect(texts(s5)).toMatch(/脑子里有人在唱歌/);
    expect(texts(s5)).toMatch(/我怎么没感觉到/);
    expect(texts(s5)).toMatch(/只能针对特定的物种/);
    expect(texts(s5)).toMatch(/让那该死的声音停下/);
    // 力量系的丛林兵团最先恍惚；垃圾君、老白他们不掉血
    for (const id of JUNGLE_CORPS) expect(unit(s5, id)!.hp, id).toBe(unit(s5, id)!.maxHp - 20);
    for (const id of [LAJI, LAOBAI, YESHI]) expect(unit(s5, id)!.hp, id).toBe(unit(s5, id)!.maxHp);
    for (const id of BERSERK) {
      expect(unit(s5, id), id).toMatchObject({ defId: "raider_mob", faction: "raiders", morale: "high" });
      expect(unit(s5, id)!.aiOrder, id).toMatchObject({ kind: "attack", target: PLAZA });
    }
    expect(s5.outcome).toBe("ongoing");
  });

  it("opening the cage and taking the control room wins; the gang drops its guns and the apes scatter", () => {
    const s5 = through(start(), 5);
    const caged = capture({ ...s5, units: s5.units.filter(u => u.uid !== KUNKE) }, 14, 6, mover(s5, LAOBAI));
    expect(texts(caged)).toMatch(/连牢房都给改成格子间了/);
    expect(texts(caged)).toMatch(/让他们停下/);
    expect(progress(caged, "obj-jg-cage").done).toBe(true);
    expect(advanceTurnAndIncome({ ...caged, pendingDialogues: [] }).outcome).toBe("ongoing");
    const taken = capture(caged, 14, 4, mover(caged, LAJI));
    expect(texts(taken)).toMatch(/BOSS已经被老子控制住了/);
    expect(texts(taken)).toMatch(/老子把他头拧下来/);
    expect(texts(taken)).not.toMatch(/图斯被按在了地上/);
    expect(taken.units.filter(u => u.faction !== "alliance")).toHaveLength(0);
    expect(progress(taken, "obj-jg-control").done).toBe(true);
    // 被干涉场赶回来的猴群是逃散的，不算杀干净
    expect(progress(taken, "obj-jg-frenzy").done).toBe(false);
    const won = taken.outcome === "victory" ? taken : advanceTurnAndIncome({ ...taken, pendingDialogues: [] });
    expect(won.outcome).toBe("victory");
    // 只拿下控制室不算完：笼子还没打开
    const controlOnly = capture(s5, 14, 4, mover(s5, SHAJI));
    expect(texts(controlOnly)).toMatch(/BOSS已经被老子控制住了/);
    expect(advanceTurnAndIncome({ ...controlOnly, pendingDialogues: [] }).outcome).toBe("ongoing");
    // 垃圾君倒下了，由旁白交代图斯被按住
    const noLaji = capture(without(s5, LAJI), 14, 4, mover(s5, SHAJI));
    expect(texts(noLaji)).toMatch(/图斯被按在了地上/);
    expect(texts(noLaji)).not.toMatch(/BOSS已经被老子控制住了/);
    // 广播里说话的是垃圾君：他不在，就不能有“广播里响起”这句悬着
    expect(texts(taken)).toMatch(/广播里响起/);
    expect(texts(noLaji)).not.toMatch(/广播里响起/);
    expect(texts(noLaji)).toMatch(/脑子里的歌声停了/);
    // 控制室提前拿下：干涉场停了，之后不会再有猴群冲回来、燃烧弹和红了眼的掠夺者
    const s2 = through(start(), 2);
    const early = through(capture(s2, 14, 4, mover(s2, SHAJI)), 5);
    for (const id of [...FRENZY, ...BERSERK]) expect(unit(early, id), id).toBeUndefined();
    expect(early.units.filter(u => u.faction !== "alliance")).toHaveLength(0);
    expect(texts(early)).not.toMatch(/一双双眼睛染上血红|蚊子爷爷|你自己也是人/);
    expect(early.outcome).toBe("ongoing");
    expect(jg.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-jg-frenzy", "obj-jg-tower"]);
    expect(progress(capture(s5, 13, 2, mover(s5, YESHI)), "obj-jg-tower").done).toBe(true);
  });

  it("intro and victory follow the book", () => {
    const intro = (jg.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/新联盟成立/, /兵团系统/, /401号避难所/, /第三生态保护园/, /画着火炬的铁牌/, /四面八方都是/, /应该把垃圾君喊上的/, /今天就先撤退吧/, /铁背猿/, /丛林兵团申请出战/, /稳！就你们了/, /两支十人队/, /燃料总不可能是那些猴子们自己做的/]) expect(intro).toMatch(w);
    const victory = (jg.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/老子活着回来了/, /版本答案原来是开飞机/, /约莫五十名掠夺者/, /大脑菇/, /他们还有这技术/, /117名奴隶/, /避难所的居民/, /看紧那些掠夺者俘虏/, /已经在您的控制之下/, /火炬铁牌/]) expect(victory).toMatch(w);
  });
});
