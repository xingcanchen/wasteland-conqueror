import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { UNIT_DEFS } from "../roster";
import { ax } from "./mapBuilder";
import { G40_BLITZ_UIDS, STAGE_G40_BLITZ_212 as g4 } from "./stageG40Blitz212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 465 章（G40-1 号阵地被打穿）和 466 章（第 40 千人队举白旗）
const CHAPTER_END = 466;
const { MOLES, AIRSHIP, DANIEL, G40_1, G40_2, RIDGE_AA, HQ_CAMP, RALLY, CLOUDWING, WENZI, W2, LIONS } = G40_BLITZ_UIDS;
const BUNKER = ax(7, 7), OUTPOST = ax(7, 3);
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(g4);
const log = (s: GameState) => JSON.stringify(s.combatLog);

describe("G40 闪电突破：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between the Lost Valley and Hill 330", () => {
    expectStageContracts(g4, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["moles"] } });
    expect(g4.era).toBe("212");
    expect(g4.chapterRef).toMatch(/465~466/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-10-lostvalley-212", "all-212-g40blitz");
    expectOrder(line, "all-212-g40blitz", "all-11-g40line-212");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(g4, CHAPTER_END);
    // 达尼尔、彼得森、佩雷恩、索夫特、伊蕾娜都用自己的立绘说原著里的话
    for (const [name, id] of Object.entries({ 达尼尔: "daniel", 彼得森: "peterson", 佩雷恩: "pereen" })) {
      const said = allLines(g4).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    for (const [name, id] of Object.entries({ 索夫特: "soft", 伊蕾娜: "irena" })) {
      const said = allLines(g4).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("the trench line, the ridge with its passes, the outpost and the command post", () => {
    expect(tile(g4, BUNKER)).toMatchObject({ terrain: "city", owner: "legion", isKeyObjective: true, label: "G40-1号阵地防炮洞" });
    expect(tile(g4, OUTPOST)).toMatchObject({ terrain: "city", owner: "legion", isKeyObjective: true, label: "第40千人队前方哨所" });
    expect(tile(g4, ax(7, 0))).toMatchObject({ terrain: "city", owner: "legion", label: "第40千人队指挥所" });
    for (const c of [0, 1, 2, 4, 5, 6, 8, 9, 10]) expect(tile(g4, ax(c, 7)).structure, `${c},7`).toMatchObject({ kind: "trench", faction: "legion" });
    // 山脊只有三处能过：西垭口、公路、东垭口
    const open = [4, 5, 7, 9, 10];
    for (let c = 0; c < 16; c++) expect(tile(g4, ax(c, 4)).terrain === "mountain", `${c},4`).toBe(!open.includes(c));
    for (const t of g4.tiles) expect(t.owner, key(t)).toBe(t.r >= 8 ? "alliance" : "legion");
    // 深入敌后的装甲矛头：不能征兵，没有收入；第 40 千人队也不会现造
    expect(g4.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(g4.unlockedUnitIds).toEqual([]);
    expect(g4.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of g4.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("the Skull Corps brings tanks and armoured grenadiers; the 40th has no tank and almost no ammunition", () => {
    const ours = g4.units.filter(u => u.faction === "alliance");
    expect(ours.map(u => u.defId).sort()).toEqual(["alliance_tank_2", "alliance_tank_2", "alliance_tank_2b", "armed_pickup", "armed_pickup",
      "conqueror_10", "conqueror_5", "exo_infantry", "exo_infantry", "exo_infantry", "iron_heart_airship"]);
    // 钢铁之心号从麦克伦手里缴获后成了联盟的主力，楚光在舰桥上
    expect(ours.find(u => u.uid === AIRSHIP)!.generalId).toBe("chuguang");
    expect(ours.find(u => u.uid === MOLES)!.generalId).toBe("moles");
    expect(g4.allowedGeneralIds).toEqual(["moles", "wenzi", "chuguang"]);
    for (const u of ours) expect(u.r, u.uid).toBeGreaterThanOrEqual(9);
    const legion = allUnits(g4).filter(u => u.faction === "legion");
    for (const u of legion) expect(["legion_clone", "graycoat_infantry", "legion_quad_aa"], u.uid).toContain(u.defId);
    // 克隆人背包里凑不出二十发子弹
    for (const u of legion.filter(x => x.defId === "legion_clone")) expect(u.morale, u.uid).toBe("low");
    expect(legion.some(u => u.generalId)).toBe(false);
    for (const id of [...G40_1, ...RIDGE_AA]) expect(g4.units.find(u => u.uid === id)!.anchor?.radius, id).toBe(0);
    expect(g4.alliesLabel).toBe("雄狮王国友军");
    // 老玩家、硬核多出来的都是佩雷恩重新组织起来的步兵，守在战壕以北；两档敌军都是 28 队（制作人定的兵量）
    const extra = g4.difficultyUnits!;
    expect([extra.veteran!.length, extra.veteranOnly!.length, extra.hardcore!.length]).toEqual([0, 9, 9]);
    for (const u of [...extra.veteran!, ...extra.veteranOnly!, ...extra.hardcore!]) expect(u.r, u.uid).toBeLessThanOrEqual(6);
    const legionAt = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(g4, d)).units.filter(u => u.faction === "legion").length;
    expect([legionAt("rookie"), legionAt("veteran"), legionAt("hardcore")]).toEqual([15, 15 + 9, 15 + 9]);
    // 第 3 回合重新组织起来的人：老玩家、硬核都多两队，落点不和别的增援重叠；算上基础的两队，两档敌军各 15 + 9 + 2 + 2 = 28 队
    const w2 = g4.events!.find(e => e.id === "evt-g4-w2")!;
    expect(w2.difficultySpawns!.veteran!.map(u => u.uid)).toEqual(["g4-rv-1", "g4-rv-2"]);
    expect(w2.difficultySpawns!.hardcore).toEqual([]);
    expect(legionAt("veteran") + w2.spawnUnits!.filter(u => u.faction === "legion").length + 2).toBe(28);
  });
});

describe("G40 闪电突破：剧情和战局同步", () => {
  it("turn 1: the Iron Heart drops out of the clouds and halves Daniel's century", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/敌方飞艇/);
    expect(texts(s1)).toMatch(/十二枚155mm/);
    expect(texts(s1)).toMatch(/清理战壕和防炮洞/);
    for (const id of G40_1) expect(unit(s1, id)!.hp, id).toBe(UNIT_DEFS[unit(s1, id)!.defId].maxHp - 60);
    for (const id of [...G40_2, ...RIDGE_AA, ...HQ_CAMP]) expect(unit(s1, id)!.hp, id).toBe(unit(s1, id)!.maxHp);
    expect(unit(s1, CLOUDWING)).toBeUndefined();
  });

  it("turns 2~4: Cloudwings gut the ridge flak, the W-2s take off, Mosquito's A flight dives on the camp", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/云蜓/);
    expect(texts(s2)).toMatch(/遥控飞弹/);
    expect(unit(s2, CLOUDWING)).toMatchObject({ defId: "cloudwing_gunship", faction: "alliance" });
    for (const id of RIDGE_AA) expect(unit(s2, id)!.hp, id).toBe(UNIT_DEFS.legion_quad_aa.maxHp - 100);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/五十架W-2/);
    expect(texts(s3)).toMatch(/至少给我撑住半小时/);
    expect(W2.every(id => unit(s3, id)?.defId === "mosquito_bomber")).toBe(true);
    expect(unit(s3, WENZI)!.generalId).toBe("wenzi");
    expect(RALLY.every(id => unit(s3, id)?.faction === "legion")).toBe(true);
    expect(progress(s3, "obj-g4-post").done).toBe(false);
    const before = HQ_CAMP.map(id => unit(s3, id)!.hp);
    const s4 = through(s3, 4);
    expect(s4.triggeredEvents).toContain("evt-g4-raid");
    expect(texts(s4)).toMatch(/A编队的弟兄们跟我上/);
    expect(texts(s4)).toMatch(/蜂鸣器/);
    expect(texts(s4)).toMatch(/伤亡过半/);
    HQ_CAMP.forEach((id, i) => expect(unit(s4, id)!.hp, id).toBe(before[i] - 60));
    // 蚊子没活到那时候：俯冲照样发生，只是没有他那两句
    const s4b = through(without(s3, WENZI), 4);
    expect(texts(s4b)).not.toMatch(/蜂鸣器/);
    expect(texts(s4b)).toMatch(/伤亡过半/);
  });

  it("taking the dugout: both centurions give up, the prisoners are left to the Lion troops a kilometre behind", () => {
    const s1 = start();
    const s = capture(s1, 7, 7, unit(s1, "g4-gren-1")!);
    expect(s.triggeredEvents).toContain("evt-g4-breach");
    expect(texts(s)).toMatch(/我们投降/);
    expect(texts(s)).toMatch(/俩百夫长一正一副蹲一起了/);
    expect(texts(s)).toMatch(/这里留给友军，我们继续向前/);
    expect(texts(s)).toMatch(/用不了多久就能回家了/);
    expect(G40_1.some(id => unit(s, id))).toBe(false);
    expect(log(s)).toMatch(/支G40-1号阵地的守军放下武器/);
    expect(LIONS.map(id => unit(s, id)!)).toMatchObject([{ defId: "lion_regulars", faction: "allies" }, { defId: "lion_regulars", faction: "allies" }]);
    expect(G40_2.every(id => unit(s, id))).toBe(true);
    expect(progress(s, "obj-g4-trench").done).toBe(true);
    expect(s.outcome).toBe("ongoing");
    // 达尼尔已经死在战壕里：没有人出来投降
    const s1b = without(s1, DANIEL);
    const sb = capture(s1b, 7, 7, unit(s1b, "g4-gren-1")!);
    expect(texts(sb)).not.toMatch(/我们投降/);
    expect(texts(sb)).toMatch(/这里留给友军，我们继续向前/);
  });

  it("the outpost only counts after the air raid; then Perain raises the white flag", () => {
    const s2 = through(start(), 2);
    const early = capture(s2, 7, 3, unit(s2, "g4-gren-1")!);
    expect(early.triggeredEvents).not.toContain("evt-g4-flag");
    expect(early.outcome).toBe("ongoing");
    const s4 = through(start(), 4);
    const breached = capture(s4, 7, 7, unit(s4, "g4-gren-1")!);
    const won = capture({ ...breached, pendingDialogues: [] }, 7, 3, unit(breached, "g4-gren-2")!);
    expect(won.triggeredEvents).toContain("evt-g4-flag");
    expect(texts(won)).toMatch(/不到五公里/);
    expect(texts(won)).toMatch(/先救治伤员/);
    expect(won.units.some(u => u.faction === "legion")).toBe(false);
    expect(log(won)).toMatch(/支第40千人队的部队举了白旗/);
    expect(won.outcome).toBe("victory");
    // 白旗升起以后，后面的回合剧情不再播
    for (const id of ["evt-g4-cloudwing", "evt-g4-w2"]) expect(g4.events!.find(e => e.id === id)!.unlessEventIds).toEqual(["evt-g4-flag"]);
  });

  it("silencing the ridge flak is a side goal; running out the clock is a defeat", () => {
    const s3 = through(start(), 3);
    expect(progress(s3, "obj-g4-aa")).toMatchObject({ done: false, total: RIDGE_AA.length });
    expect(progress(without(s3, ...RIDGE_AA), "obj-g4-aa").done).toBe(true);
    expect(g4.maxTurns).toBe(6);
    let s = through(start(), g4.maxTurns);
    expect(s.outcome).toBe("ongoing");
    s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (g4.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/G40号防区/, /G53号防区/, /达尼尔/, /彼得森/, /二十发子弹/, /五枚铁拳/, /两百公里/, /泉水指挥官/, /骷髅兵团/]) expect(intro).toMatch(w);
    const victory = (g4.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/他们投降了/, /提前一个小时/, /燃烧兵团/, /今非昔比/, /向前推进一百公里/, /他们可以行动了/, /330高地/, /掐死在这条公路上/]) expect(victory).toMatch(w);
  });
});
