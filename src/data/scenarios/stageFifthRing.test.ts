import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { UNIT_DEFS } from "../roster";
import { ax } from "./mapBuilder";
import { FIFTH_RING_UIDS, STAGE_FIFTH_RING_212 as wr } from "./stageFifthRing212";
import { allLines, allUnits, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 257 章（红河镇商队出发、牛马小队遇袭归来）到 259 章（狙击、狂化、身份不明）
const CHAPTER_END = 259;
const { WEIBA, SISI, YAYA, KAIYA, YESHI, MG, UCHOU, TOWER_SQUAD, BETTE, RESCUE } = FIFTH_RING_UIDS;
const COMPLEX = ax(4, 5), ALLEY = ax(12, 5), TOWER = ax(8, 9);
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "raiders"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(wr);

describe("五环线遭遇战：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between Spring Thunder and the Red River expedition", () => {
    expectStageContracts(wr, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["weiba", "sisi"] } });
    expect(wr.era).toBe("212");
    expect(wr.chapterRef).toMatch(/257~259/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-04-springthunder-212", "all-212-fifthring");
    expectOrder(line, "all-212-fifthring", "all-05-redriver-212");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(wr, CHAPTER_END);
    // 乌仇、鸦鸦、芝麻糊用自己的立绘说原著里的话；藤藤、肉肉这一关没有原话；钱莱、凯亚也用自己的立绘说话；沙齿、余熊也用自己的立绘说话；王忠、徐顺没有立绘，不开口；夏盐不上图，在胜利对白里用自己的立绘说话
    expect(allLines(wr).filter(l => l.speaker === "夏盐").every(l => l.portraitId === "xiayan")).toBe(true);
    expect(wr.victoryDialogues!.some(l => l.speaker === "夏盐" && l.text === "搞定了。")).toBe(true);
    for (const [name, id] of Object.entries({ 乌仇: "wuchou", 鸦鸦: "yaya", 芝麻糊: "zhimahu" })) {
      const said = allLines(wr).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    for (const name of ["藤藤", "嗷嗷芝麻糊", "肉肉", "王忠", "徐顺"]) {
      expect(allLines(wr).some(l => l.speaker === name), name).toBe(false);
    }
    for (const [name, id] of Object.entries({ 钱莱: "qianlai", 凯亚: "kaiya", 沙齿: "shachi", 余熊: "yuxiong" })) {
      const said = allLines(wr).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("the street, the shopping complex, the alley with the goods and the office tower", () => {
    expect(tile(wr, COMPLEX)).toMatchObject({ terrain: "city", owner: "raiders", isKeyObjective: true, label: "1101号街商业综合体" });
    expect(tile(wr, ALLEY)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "商队躲进的小巷" });
    expect(tile(wr, TOWER)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "百层写字楼" });
    for (let c = 0; c < 16; c++) if (c !== 4 && c !== 12) expect(tile(wr, ax(c, 5)).terrain, `${c},5`).toBe("road");
    // 一场遭遇战：谁也没有后方，不能征兵、不能复活，佣兵也不会现造
    expect(wr.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(wr.unlockedUnitIds).toEqual([]);
    expect(wr.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of wr.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("five players, a bear and three locals against Wuchou's twenty mercenaries", () => {
    const ours = wr.units.filter(u => u.faction === "alliance");
    expect(ours.map(u => u.defId).sort()).toEqual(["graycoat_infantry", "graycoat_infantry", "graycoat_infantry", "scavenger_militia", "town_guard", "town_guard"]);
    expect(ours.find(u => u.uid === WEIBA)!.generalId).toBe("weiba");
    expect(ours.find(u => u.uid === SISI)!.generalId).toBe("sisi");
    // 鸦鸦是感知系觉醒者，不是将领
    expect(ours.find(u => u.uid === YAYA)).toMatchObject({ veterancy: 2 });
    expect(ours.find(u => u.uid === YAYA)!.generalId).toBeUndefined();
    expect(wr.allowedGeneralIds).toEqual(["weiba", "sisi", "yeshi", "laobai", "fangchang"]);
    for (const u of ours) expect(u.q + Math.floor(u.r / 2), u.uid).toBeGreaterThanOrEqual(10);
    const mercs = wr.units.filter(u => u.faction === "raiders");
    expect(mercs).toHaveLength(7);
    for (const u of mercs) expect(u, u.uid).toMatchObject({ defId: "raider_mob", veterancy: 2 });
    expect(mercs.some(u => u.generalId)).toBe(false);
    expect(wr.units.find(u => u.uid === MG)!.anchor?.radius).toBe(0);
    // 乌仇是狂化之后才上图的
    expect(wr.units.some(u => u.uid === UCHOU)).toBe(false);
    expect(UNIT_DEFS.berserk_mercenary).toMatchObject({ category: "infantry", minEra: "212" });
    const extra = wr.difficultyUnits!;
    expect([extra.veteran?.length ?? 0, extra.veteranOnly!.length, extra.hardcore!.length]).toEqual([0, 3, 2]);
    for (const u of [...extra.veteranOnly!, ...extra.hardcore!]) expect(u.q + Math.floor(u.r / 2), u.uid).toBeLessThan(10);
    const mercsAt = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(wr, d)).units.filter(u => u.faction === "raiders").length;
    // 硬核少带一名将领、佣兵血更厚，所以人数反而比老玩家少一支
    expect([mercsAt("rookie"), mercsAt("veteran"), mercsAt("hardcore")]).toEqual([7, 10, 9]);
    expect(wr.maxTurns).toBe(12);
    // 第 3 回合围楼的佣兵：老玩家、硬核各多一支，互不叠加
    const squad = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(wr, d)), 3).units
      .filter(u => u.faction === "raiders" && u.aiOrder?.kind === "attack").length;
    expect([squad("rookie"), squad("veteran"), squad("hardcore")]).toEqual([2, 3, 3]);
  });
});

describe("五环线遭遇战：剧情和战局同步", () => {
  it("turn 1: the machine gun pins Kaiya in the street, Yeshi silences it and climbs the office tower", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/价值十几万筹码的货/);
    expect(texts(s1)).toMatch(/我特么被架住了/);
    expect(texts(s1)).toMatch(/我们得在此之前打出去/);
    expect(texts(s1)).toMatch(/小心正西方向的大楼/);
    expect(texts(s1)).toMatch(/两个。/);
    expect(unit(s1, KAIYA)!.hp).toBeLessThan(unit(s1, KAIYA)!.maxHp * 0.7);
    expect(unit(s1, MG)!.hp).toBe(unit(s1, MG)!.maxHp - 70);
    expect(unit(s1, YESHI)).toMatchObject({ faction: "alliance", generalId: "yeshi", ...TOWER });
    expect(unit(s1, UCHOU)).toBeUndefined();
  });

  it("turns 2~4: the armoured stranger asks the way, five mercenaries go for the sniper, Xia Yan's shot from the bank", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/怎么去北郊/);
    expect(texts(s2)).toMatch(/它好像不是人/);
    expect(texts(s2)).toMatch(/给我打/);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/火箭弹/);
    expect(texts(s3)).toMatch(/再信蚊子老娘是狗/);
    expect(TOWER_SQUAD.every(id => unit(s3, id)?.faction === "raiders")).toBe(true);
    for (const id of TOWER_SQUAD) expect(unit(s3, id)!.aiOrder, id).toMatchObject({ kind: "attack", target: TOWER });
    const before = unit(s3, TOWER_SQUAD[0])?.hp;
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/LD-47j/);
    expect(texts(s4)).toMatch(/湛蓝色的动力装甲/);
    const after = unit(s4, TOWER_SQUAD[0]);
    expect(after!.hp).toBe(before! - 60);
    // 援军没到之前，守着小巷也不算赢
    expect(progress(s4, "obj-wr-alley")).toMatchObject({ done: false, waiting: true });
    expect(s4.outcome).toBe("ongoing");
  });

  it("turn 5: the Bette Street guards hit the rear, Laobai and Fangchang clear the stairwell, Wuchou goes berserk", () => {
    const s5 = through(start(), 5);
    expect(s5.triggeredEvents).toEqual(expect.arrayContaining(["evt-wr-rear", "evt-wr-stairs", "evt-wr-berserk"]));
    expect(texts(s5)).toMatch(/别让这些土匪们跑了/);
    expect(texts(s5)).toMatch(/他们喊的是人联语/);
    expect(texts(s5)).toMatch(/老子要把你们的脑袋给剁下来/);
    expect(BETTE.every(id => unit(s5, id)?.defId === "town_guard" && unit(s5, id)?.faction === "alliance")).toBe(true);
    expect(unit(s5, RESCUE[0])!.generalId).toBe("laobai");
    expect(unit(s5, RESCUE[1])!.generalId).toBe("fangchang");
    expect(unit(s5, UCHOU)).toMatchObject({ defId: "berserk_mercenary", faction: "raiders", morale: "high" });
    expect(unit(s5, UCHOU)!.aiOrder).toMatchObject({ kind: "attack", target: ALLEY });
    // 小巷守到援军合围就记下了；乌仇还站着，仗没打完
    expect(s5.outcome).toBe("ongoing");
    expect(s5.heldObjectiveIds).toContain("obj-wr-alley");
    expect(progress(s5, "obj-wr-alley").done).toBe(true);
    expect(progress(s5, "obj-wr-boss").done).toBe(false);
    // 写字楼守到老白、方长上楼也记下了
    expect(s5.heldObjectiveIds).toContain("obj-wr-tower");
  });

  it("felling Wuchou wins; losing the alley before the guards arrive is a defeat; the tower and the complex are side goals", () => {
    const s3 = through(start(), 3);
    expect(advanceTurnAndIncome(owning(s3, ALLEY, "raiders")).outcome).toBe("defeat");
    // 乌仇还没上图，不算已经放倒
    expect(progress(s3, "obj-wr-boss").done).toBe(false);
    const s5 = through(start(), 5);
    expect(s5.outcome).toBe("ongoing");
    const won = advanceTurnAndIncome({ ...without(s5, UCHOU), pendingDialogues: [] });
    expect(won.outcome).toBe("victory");
    expect(wr.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-wr-tower", "obj-wr-complex"]);
    expect(progress(owning(s5, COMPLEX, "alliance"), "obj-wr-complex").done).toBe(true);
    // 援军合围以后再丢小巷不判负
    expect(advanceTurnAndIncome(owning(s5, ALLEY, "raiders")).outcome).not.toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (wr.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/红河镇/, /四环线边缘/, /问题不大/, /五千筹码/, /蓝外套/, /老子这次亲自带队/, /白熊肉肉/, /三百公斤板甲/, /那四个觉醒者不在队伍里面/, /一定得从这儿过去吗/]) expect(intro).toMatch(w);
    const victory = (wr.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/啊呀呀/, /刺刀/, /差一点就回去OB了/, /下次别冲这么快了/, /不像是掠夺者/, /花园街地铁站入口/, /还没存档/, /就这。/, /搞定了/, /她们并不弱/, /更像是一次试探/, /打听北郊/]) expect(victory).toMatch(w);
    expect(allUnits(wr).filter(u => u.generalId).map(u => u.generalId).sort()).toEqual(["fangchang", "laobai", "sisi", "weiba", "yeshi"]);
  });
});
