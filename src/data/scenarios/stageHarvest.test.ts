import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { UNIT_DEFS } from "../roster";
import { ax } from "./mapBuilder";
import { HARVEST_UIDS, STAGE_HARVEST_212 as hv } from "./stageHarvest212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 439 章（河堤血战）和 442 章（反击）
const CHAPTER_END = 442;
const { WEST_WALL, NORTH_WALL, WEST_ASSAULT, NORTH_ASSAULT, TRENCH, SHELLED, GUNS, WAVE2, WAVE3, WAVE4, ATTACKERS, YADE, TANKS, AIRSHIP, REARGUARD, SORTIE } = HARVEST_UIDS;
const WEST_GATE = ax(8, 6), NORTH_GATE = ax(11, 2), FALCON_WEST = ax(3, 6);
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "falcon"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(hv);
const col = (u: { q: number; r: number }) => u.q + Math.floor(u.r / 2);
const log = (s: GameState) => JSON.stringify(s.combatLog);
const next = (s: GameState) => advanceTurnAndIncome({ ...s, pendingDialogues: [] });

describe("丰饶之都：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between Base 530 and the Lost Valley", () => {
    expectStageContracts(hv, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expect(hv.era).toBe("212");
    expect(hv.chapterRef).toMatch(/439~442/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-09-530base-212", "all-212-harvest");
    // 中间隔着骷髅兵团撞上徘徊者那一仗（443~444）
    expect(line.indexOf("all-10-lostvalley-212")).toBe(line.indexOf("all-212-harvest") + 2);
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(hv, CHAPTER_END);
    // 我最黑、威廉王子、温特亲王、阿坎特用自己的立绘说话
    for (const [name, id] of Object.entries({ 温特亲王: "wente", 阿坎特: "akante" })) {
      const said = allLines(hv).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    for (const name of ["温特", "威廉", "格里芬"]) expect(allLines(hv).some(l => l.speaker === name)).toBe(false);
    for (const [name, id] of Object.entries({ 威廉王子: "weilian" })) {
      const said = allLines(hv).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    for (const [name, id] of Object.entries({ 我最黑: "wozuihei" })) {
      const said = allLines(hv).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("the dike is a wall of metal: only the two gates and their gun pits can be stood on", () => {
    expect(tile(hv, WEST_GATE)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "河堤西门" });
    expect(tile(hv, NORTH_GATE)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "河堤北闸" });
    expect(tile(hv, FALCON_WEST)).toMatchObject({ terrain: "city", owner: "falcon", isKeyObjective: true, label: "猎鹰西线工事" });
    const open = [[8, 5], [8, 6], [8, 7], [10, 2], [11, 2], [12, 2]].map(([c, r]) => key(ax(c, r)));
    for (let row = 2; row < 11; row++) if (!open.includes(key(ax(8, row)))) expect(tile(hv, ax(8, row)).terrain, `8,${row}`).toBe("mountain");
    for (let c = 8; c < 16; c++) if (!open.includes(key(ax(c, 2)))) expect(tile(hv, ax(c, 2)).terrain, `${c},2`).toBe("mountain");
    for (const k of open) expect(hv.tiles.find(t => key(t) === k)!.structure?.faction).toBe("alliance");
    for (const t of hv.tiles) expect(t.owner, key(t)).toBe(col(t) >= 8 && t.r >= 2 ? "alliance" : "falcon");
    // 雄狮王国的要塞：联盟不能征兵，没有收入；猎鹰人也不会现造
    expect(hv.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(hv.unlockedUnitIds).toEqual([]);
    expect(hv.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of hv.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("the Scarab legion holds the dike; the Falcons bring infantry and guns but not one tank", () => {
    const ours = hv.units.filter(u => u.faction === "alliance");
    expect(ours.filter(u => u.defId === "lion_regulars")).toHaveLength(12);
    // 老玩家、硬核：断后的人更多，只在反击阶段出现，也都是步兵
    const shell = hv.events!.find(e => e.id === "evt-hv-shell")!;
    expect(shell.difficultySpawns!.veteran!.map(u => u.uid)).toEqual(["hv-rg-v1", "hv-rg-v2"]);
    expect(shell.difficultySpawns!.hardcore!.map(u => u.uid)).toEqual(["hv-rg-h1"]);
    for (const u of [...shell.difficultySpawns!.veteran!, ...shell.difficultySpawns!.hardcore!]) expect(u.defId, u.uid).toBe("falcon_infantry");
    expect(ours.filter(u => u.defId !== "lion_regulars").map(u => u.defId).sort()).toEqual(["howitzer_100mm", "mortar_squad", "mortar_squad"]);
    expect(ours.some(u => u.generalId)).toBe(false);
    for (const id of [...WEST_WALL, ...NORTH_WALL]) expect(ours.some(u => u.uid === id), id).toBe(true);
    for (const u of ours) expect(col(u), u.uid).toBeGreaterThanOrEqual(8);
    // 第 442 章：“从昨天开始我们一辆坦克都没看到”
    for (const u of allUnits(hv).filter(x => x.faction === "falcon")) expect(["falcon_infantry", "howitzer_100mm"], u.uid).toContain(u.defId);
    expect(allUnits(hv).some(u => u.faction !== "alliance" && u.faction !== "allies" && u.generalId)).toBe(false);
    // 西线战壕里的人不出来
    for (const id of [...TRENCH, ...GUNS]) expect(hv.units.find(u => u.uid === id)!.anchor?.radius, id).toBe(0);
    // 亚德的坦克由友军带，不归玩家选将
    expect(hv.allowedGeneralIds).toEqual(["chuguang"]);
    expect(hv.alliesLabel).toBe("蜜獾复国军");
  });
});

describe("丰饶之都：剧情和战局同步", () => {
  it("turns 1~2: the Eagles strafe the gun pits and the next thousand men are fed in", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/不惜一切代价守住/);
    expect(texts(s1)).toMatch(/鹰式/);
    for (const id of [...WEST_WALL, ...NORTH_WALL]) expect(unit(s1, id)!.hp, id).toBe(UNIT_DEFS.lion_regulars.maxHp - 15);
    expect(unit(s1, "hv-lion-guard")!.hp).toBe(UNIT_DEFS.lion_regulars.maxHp);
    const s2 = through(s1, 2);
    expect(s2.triggeredEvents).toContain("evt-hv-strafe");
    expect(texts(s2)).toMatch(/阿坎特/);
    expect(WAVE2.every(id => unit(s2, id)?.defId === "falcon_infantry")).toBe(true);
  });

  it("turns 3~6: Fanman's fighters come out of the sun, the prince will bleed them on the dike, Yade's tanks arrive", () => {
    const s3 = through(start(), 3);
    expect(texts(s3)).toMatch(/二十五架/);
    expect(texts(s3)).toMatch(/每人一架，给我狠狠的打/);
    expect(texts(s3)).toMatch(/老子叫反馒/);
    expect(texts(s3)).toMatch(/联盟的援军/);
    expect(WAVE3.every(id => unit(s3, id))).toBe(true);
    // 联盟的战机到了以后，河堤不再挨扫射
    expect(hv.events!.filter(e => e.bombard?.targetFactions?.includes("alliance")).map(e => e.id)).toEqual(["evt-hv-assault", "evt-hv-strafe"]);
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/减员两成/);
    expect(texts(s4)).toMatch(/在河堤上把血流干/);
    expect(WAVE4.every(id => unit(s4, id)?.veterancy === 2)).toBe(true);
    expect(TANKS.some(id => unit(s4, id))).toBe(false);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/五十辆征服者十号/);
    expect(texts(s5)).toMatch(/蜜獾王室的纹章/);
    expect(TANKS.map(id => unit(s5, id)!.defId)).toEqual(Array(5).fill("conqueror_10"));
    expect(TANKS.every(id => unit(s5, id)!.faction === "allies")).toBe(true);
    expect(unit(s5, YADE)!.generalId).toBe("yade");
    // 从西北杀到：落在河堤外、两路进攻之间
    for (const id of TANKS) { expect(col(unit(s5, id)!), id).toBeLessThan(8); expect(unit(s5, id)!.r, id).toBeLessThan(2); }
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/几乎全军覆没/);
  });

  it("turn 7: the Falcons pull back off the dike; the trench line stays; Yade is let in through the gate", () => {
    const s6 = through(start(), 6);
    expect(progress(s6, "obj-hv-dike").done).toBe(false);
    const s7 = through(s6, 7);
    expect(s7.triggeredEvents).toContain("evt-hv-retreat");
    expect(texts(s7)).toMatch(/下令撤退/);
    expect(texts(s7)).toMatch(/大鱼已经咬钩/);
    expect(texts(s7)).toMatch(/你居然来了/);
    expect(texts(s7)).toMatch(/同一条战线上的盟友/);
    expect(ATTACKERS.some(id => unit(s7, id))).toBe(false);
    expect([...TRENCH, ...GUNS].every(id => unit(s7, id))).toBe(true);
    expect(log(s7)).toMatch(/支猎鹰部队丢下河堤撤走/);
    expect(progress(s7, "obj-hv-dike").done).toBe(true);
    expect(s7.outcome).toBe("ongoing");
    // 这一回合还没开炮
    expect(s7.triggeredEvents).not.toContain("evt-hv-shell");
    expect(unit(s7, AIRSHIP)).toBeUndefined();
    // 亚德没活到进城：没有那段握手
    const s7b = through(without(s6, YADE), 7);
    expect(texts(s7b)).toMatch(/下令撤退/);
    expect(texts(s7b)).not.toMatch(/你居然来了/);
  });

  it("turns 8~9: the 400mm gun erases the 7th Thousand, the Iron Heart joins, the flak wall, the sortie", () => {
    const s7 = through(start(), 7);
    const s8 = next(s7);
    expect(s8.triggeredEvents).toContain("evt-hv-shell");
    expect(s8.triggeredEvents).not.toContain("evt-hv-flak");
    expect(texts(s8)).toMatch(/百米宽的深坑/);
    expect(texts(s8)).toMatch(/不比战术核弹小/);
    expect(texts(s8)).toMatch(/飞艇才是这场战争的主角/);
    expect(SHELLED.some(id => unit(s8, id))).toBe(false);
    expect(TRENCH.filter(id => !SHELLED.includes(id)).every(id => unit(s8, id))).toBe(true);
    expect(unit(s8, AIRSHIP)).toMatchObject({ defId: "iron_heart_airship", faction: "alliance", generalId: "chuguang" });
    expect(REARGUARD.every(id => unit(s8, id)?.faction === "falcon")).toBe(true);
    const before = unit(s8, TRENCH[0])!.hp;
    const s9 = next(s8);
    expect(s9.triggeredEvents).toContain("evt-hv-flak");
    expect(texts(s9)).toMatch(/三十架/);
    expect(texts(s9)).toMatch(/开火。/);
    expect(texts(s9)).toMatch(/已经全部歼灭/);
    expect(texts(s9)).toMatch(/从河堤西门杀了出去/);
    expect(SORTIE.every(id => unit(s9, id)?.veterancy === 2)).toBe(true);
    expect(unit(s9, TRENCH[0])!.hp).toBeLessThan(before);
    // 飞艇没了：防空炮那几句不播，守军照样杀出去
    const s9b = next(without(s8, AIRSHIP));
    expect(texts(s9b)).not.toMatch(/进入射界范围/);
    expect(texts(s9b)).toMatch(/从河堤西门杀了出去/);
    expect(SORTIE.every(id => unit(s9b, id))).toBe(true);
  });

  it("taking the Falcon works only counts after the gun has spoken; then the rearguard lays down its arms", () => {
    const s3 = through(start(), 3);
    const early = capture(s3, 3, 6, unit(s3, "hv-lion-guard")!);
    expect(early.triggeredEvents).not.toContain("evt-hv-collapse");
    expect(early.outcome).toBe("ongoing");
    const s9 = next(next(through(start(), 7)));
    const won = capture(s9, 3, 6, unit(s9, SORTIE[0])!);
    expect(won.triggeredEvents).toContain("evt-hv-collapse");
    expect(texts(won)).toMatch(/远比被炸死的多/);
    expect(texts(won)).toMatch(/太快了/);
    expect(won.units.some(u => u.faction === "falcon")).toBe(false);
    expect(log(won)).toMatch(/支断后的猎鹰部队放下武器投降/);
    expect(won.outcome).toBe("victory");
  });

  it("losing either gate before the retreat is a defeat; afterwards it no longer is; the north vanguard is a side goal", () => {
    const s3 = through(start(), 3);
    expect(advanceTurnAndIncome(owning(s3, WEST_GATE, "falcon")).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(owning(s3, NORTH_GATE, "falcon")).outcome).toBe("defeat");
    // 猎鹰人撤退之后算已经守住：反击途中河堤再丢也不判负，目标保持完成
    const after = through(start(), 8);
    expect(after.triggeredEvents).toContain("evt-hv-retreat");
    for (const gate of [WEST_GATE, NORTH_GATE]) {
      const lost = owning(after, gate, "falcon");
      expect(progress(lost, "obj-hv-dike").done).toBe(true);
      expect(advanceTurnAndIncome(lost).outcome).toBe("ongoing");
    }
    expect(progress(s3, "obj-hv-north")).toMatchObject({ done: false, total: NORTH_ASSAULT.length });
    expect(progress(without(s3, ...NORTH_ASSAULT), "obj-hv-north").done).toBe(true);
    // 撤走的不算打垮
    const s7 = through(start(), 7);
    if (NORTH_ASSAULT.some(id => s7.surrenderedUids?.includes(id))) expect(progress(s7, "obj-hv-north").done).toBe(false);
    let s = through(start(), hv.maxTurns);
    expect(s.outcome).toBe("ongoing");
    s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
    expect(WEST_ASSAULT).toHaveLength(6);
  });

  it("intro and victory follow the book", () => {
    const intro = (hv.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/530号营地/, /第2万人队/, /粮仓/, /最后一道关卡/, /温特亲王/, /圣甲虫万人队/, /臼炮/, /金属铸的大坝/]) expect(intro).toMatch(w);
    const victory = (hv.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/三支万人队和两支炮兵中队/, /弃子/, /深入敌后/, /格里芬的坦克呢/, /总不至于，所有的坦克都在530号营地吧/, /四号绿洲以东/, /失落谷的机场/]) expect(victory).toMatch(w);
  });
});
