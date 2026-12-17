import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, getAvailablePlayerGenerals, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { UNIT_DEFS, UNIQUE_UNIT_IDS } from "../roster";
import { ax } from "./mapBuilder";
import { VAULT79_UIDS, STAGE_VAULT79_212 as v79 } from "./stageVault79212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 385~392 章（393 章前半“拿到血清、约在雾天交货”写进胜利对白）
const CHAPTER_END = 393;
const { SISI, WEIBA, ZHIMAHU, BIANYUAN, FIRST, HUNDRED, ARCHERS, AMBUSH, NEST_CLAWS } = VAULT79_UIDS;
const GATE = ax(1, 5), HALL = ax(4, 5), ADMIN = ax(8, 3), NEST = ax(12, 5), LAB = ax(15, 5);
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "mutants"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(v79);
const log = (s: GameState) => JSON.stringify(s.combatLog);

describe("79号避难所开荒：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between West Zhou and the Iron Heart", () => {
    expectStageContracts(v79, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["sisi"] } });
    expect(v79.era).toBe("212");
    expect(v79.chapterRef).toMatch(/385~392/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-07-westzhou-212", "all-212-vault79");
    expect(line.indexOf("all-08-ironheart-212")).toBeGreaterThan(line.indexOf("all-212-vault79"));
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(v79, CHAPTER_END);
  });

  it("an underground city: towers joined by skybridges over a drop nobody can cross", () => {
    expect(tile(v79, GATE)).toMatchObject({ terrain: "city", owner: "alliance", label: "79号避难所大门 · 缓冲室" });
    expect(tile(v79, HALL)).toMatchObject({ terrain: "city", owner: "mutants", label: "登记大厅" });
    expect(tile(v79, ADMIN)).toMatchObject({ terrain: "city", owner: "mutants", isKeyObjective: true, label: "行政楼 · 办公区" });
    expect(tile(v79, NEST)).toMatchObject({ terrain: "city", owner: "mutants", label: "死亡之爪的巢穴" });
    expect(tile(v79, LAB)).toMatchObject({ terrain: "city", owner: "mutants", isKeyObjective: true, label: "中央研究区 · 样品库" });
    // 四周和大楼之间都是过不去的空处；大楼之间只靠天桥相连
    for (const col of [2, 6, 10, 13]) for (let row = 0; row < 11; row++) expect(["mountain", "road"], `${col},${row}`).toContain(tile(v79, ax(col, row)).terrain);
    expect(v79.tiles.filter(t => t.terrain === "road")).toHaveLength(12);
    for (let col = 0; col < 16; col++) for (const row of [0, 10]) expect(tile(v79, ax(col, row)).terrain).toBe("mountain");
    // 不是我们的避难所：不能征兵，异种也不会现造
    expect(v79.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(v79.unlockedUnitIds).toEqual([]);
    expect(v79.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of v79.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("the White Bear Knights go in three strong; spiders, wild men and deathclaws each keep to their own tower", () => {
    const ours = v79.units.filter(u => u.faction === "alliance");
    expect(ours.map(u => u.uid)).toEqual([SISI, WEIBA, ZHIMAHU]);
    expect(ours.filter(u => u.generalId).map(u => u.generalId)).toEqual(["sisi", "weiba"]);
    const foes = v79.units.filter(u => u.faction === "mutants");
    const cols = (defId: string) => [...new Set(foes.filter(u => u.defId === defId).map(u => u.q + Math.floor(u.r / 2)))].sort((a, b) => a - b);
    for (const c of cols("wild_deathclaw").filter(c => c > 10)) expect([11, 12]).toContain(c);
    expect(foes.filter(u => u.defId === "wild_deathclaw" && NEST_CLAWS.includes(u.uid))).toHaveLength(NEST_CLAWS.length);
    for (const u of foes.filter(x => x.defId === "vault79_wildmen")) expect([7, 8, 9], u.uid).toContain(u.q + Math.floor(u.r / 2));
    // 三种新兵种只由剧本放置；永氏不在地下
    for (const id of ["vault79_tarantula", "vault79_wildmen"]) expect(UNIT_DEFS[id].canonScope, id).toMatch(/第\d+.*章/);
    expect(UNIQUE_UNIT_IDS.has("deathclaw_matriarch")).toBe(true);
    expect(allUnits(v79).some(u => u.defId === "deathclaw_matriarch")).toBe(false);
    // 永氏、吴涛没有立绘，不开口；芝麻糊这一关没有原话；肉肉用自己的立绘说话；敌方没有将领
    for (const name of ["永氏", "芝麻糊", "嗷嗷芝麻糊", "吴涛", "收音机", "坟头捉鬼"]) expect(allLines(v79).some(l => l.speaker === name)).toBe(false);
    expect(allLines(v79).filter(l => l.speaker === "肉肉").length, "肉肉").toBeGreaterThan(0);
    expect(allLines(v79).filter(l => l.speaker === "肉肉").every(l => l.portraitId === "rourou"), "肉肉").toBe(true);
    expect(allUnits(v79).some(u => u.faction === "mutants" && u.generalId)).toBe(false);
  });
});

describe("79号避难所开荒：剧情和战局同步", () => {
  it("turn 1: the route is in the VM and the tarantulas come down the corridor", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/我giao/);
    expect(texts(s1)).toMatch(/大型狼蛛/);
    expect(texts(s1)).toMatch(/斯居然怕蜘蛛/);
    expect(FIRST.some(id => unit(s1, id))).toBe(false);
  });

  it("the reception hall: three arrows, twenty-six ribs, and “mind if we call more people?”", () => {
    const s1 = start();
    const hall = capture(s1, 4, 5, unit(s1, WEIBA)!);
    expect(hall.triggeredEvents).toContain("evt-v79-hall");
    expect(texts(hall)).toMatch(/26根肋骨/);
    expect(texts(hall)).toMatch(/你介意我们多喊点人过来吗/);
    expect(texts(hall)).toMatch(/不介意/);
    expect(unit(hall, SISI)!.hp).toBe(UNIT_DEFS.exo_infantry.maxHp - 25);
    expect(unit(hall, WEIBA)!.hp).toBe(unit(s1, WEIBA)!.hp);
    expect(ARCHERS.every(id => unit(hall, id)?.defId === "vault79_wildmen")).toBe(true);
    // 斯斯不在了：没有她的话，野人照样冒出来
    const alone = capture(without(s1, SISI), 4, 5, unit(s1, WEIBA)!);
    expect(texts(alone)).not.toMatch(/26根肋骨/);
    expect(texts(alone)).toMatch(/当成猴子就好/);
    expect(ARCHERS.every(id => unit(alone, id))).toBe(true);
  });

  it("turns 2~5: the Legion fails against the big deathclaw, the Death Corps drops in twice, and Zhandilao becomes a decurion", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/大号垃圾君加油/);
    expect(texts(s2)).toMatch(/科尔威下令撤退/);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/富婆雷吼/);
    expect(texts(s3)).toMatch(/对面有我们的人/);
    expect(FIRST.map(id => unit(s3, id)?.defId)).toEqual(Array(4).fill("graycoat_infantry"));
    expect(unit(s3, BIANYUAN)!.generalId).toBe("bianyuan");
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/穿山甲/);
    expect(texts(s4)).toMatch(/十夫长/);
    expect(HUNDRED.some(id => unit(s4, id))).toBe(false);
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/你们到底来了多少人/);
    expect(texts(s5)).toMatch(/百来个吧/);
    expect(texts(s5)).toMatch(/链锯/);
    expect(HUNDRED.map(id => unit(s5, id)!.defId)).toEqual(["exo_infantry", "exo_infantry", ...Array(5).fill("graycoat_infantry")]);
    // 死亡兵团半数以上是觉醒者：两批援军都是二级老兵
    for (const id of [...FIRST, ...HUNDRED]) expect(v79.events!.flatMap(e => e.spawnUnits ?? []).find(u => u.uid === id)!.veterancy, id).toBe(2);
    // 行政楼南半边的野人和狼蛛只在老玩家档出现
    expect(v79.difficultyUnits?.veteranOnly?.map(u => u.uid)).toEqual(["v79-wm-3", "v79-wm-4", "v79-sp-8"]);
    expect(v79.units.some(u => ["v79-wm-3", "v79-wm-4", "v79-sp-8"].includes(u.uid))).toBe(false);
    // 增援都落在大门这一侧
    for (const id of [...FIRST, ...HUNDRED]) expect(unit(s5, id)!.q + Math.floor(unit(s5, id)!.r / 2), id).toBeLessThanOrEqual(3);
  });

  it("the admin tower: the ambush, then next turn Sisi reads the logs and is sealed in — she leaves the field alive", () => {
    const s5 = through(start(), 5);
    const admin = capture(s5, 8, 3, unit(s5, BIANYUAN)!);
    expect(admin.triggeredEvents).toContain("evt-v79-admin");
    expect(admin.triggeredEvents).not.toContain("evt-v79-sealed");
    expect(texts(admin)).toMatch(/力气还挺大/);
    expect(AMBUSH.every(id => unit(admin, id)?.defId === "vault79_wildmen")).toBe(true);
    expect(unit(admin, SISI)).toBeDefined();
    const sealed = advanceTurnAndIncome({ ...admin, pendingDialogues: [] });
    expect(sealed.triggeredEvents).toContain("evt-v79-sealed");
    expect(texts(sealed)).toMatch(/打算灭口么/);
    expect(texts(sealed)).toMatch(/好奇心害了你/);
    expect(texts(sealed)).toMatch(/永生而道德完美的君王/);
    expect(texts(sealed)).toMatch(/我要去他避难所里放火/);
    expect(texts(sealed)).toMatch(/其实根本不是人/);
    expect(unit(sealed, SISI)).toBeUndefined();
    expect(sealed.surrenderedUids).toContain(SISI);
    // 斯斯三天上不了线：不能转头又被委派到别的部队
    expect(sealed.withdrawnGeneralIds).toContain("sisi");
    expect(getAvailablePlayerGenerals(sealed)).not.toContain("sisi");
    expect(sealed.fallenRespawnPool.some(e => JSON.stringify(e).includes("sisi"))).toBe(false);
    expect(log(sealed)).toMatch(/斯斯被锁在行政楼的办公室里/);
    expect(log(sealed)).not.toMatch(/敌军撤离/);
    expect(sealed.outcome).toBe("ongoing");
    // 再下一回合：永氏假惺惺地道歉
    const mourn = advanceTurnAndIncome({ ...sealed, pendingDialogues: [] });
    expect(mourn.triggeredEvents).toContain("evt-v79-mourn");
    expect(texts(mourn)).toMatch(/我们会怀念斯斯的/);
    expect(texts(mourn)).toMatch(/只继承了部分权限/);
  });

  it("if Sisi already fell, the logs still reach the forum and nobody mourns on the radio", () => {
    const s5 = without(through(start(), 5), SISI);
    const sealed = advanceTurnAndIncome({ ...capture(s5, 8, 3, unit(s5, BIANYUAN)!), pendingDialogues: [] });
    expect(texts(sealed)).not.toMatch(/打算灭口么/);
    expect(texts(sealed)).toMatch(/当晚它被搬上了论坛/);
    expect(texts(sealed)).toMatch(/其实根本不是人/);
    const mourn = advanceTurnAndIncome({ ...sealed, pendingDialogues: [] });
    expect(texts(mourn)).not.toMatch(/怀念斯斯/);
    expect(texts(mourn)).toMatch(/早点离开这个是非之地/);
  });

  it("the nest and the lab: the fish-pond joke, then the Great Horned Deer God downstairs and twenty-six vials", () => {
    const s5 = through(start(), 5);
    const nestTaken = capture(s5, 12, 5, unit(s5, BIANYUAN)!);
    expect(texts(nestTaken)).toMatch(/鱼塘/);
    expect(texts(nestTaken)).toMatch(/死爪之母/);
    // 行政楼的事还没发生：先摸到研究区不算数
    const early = capture(s5, 15, 5, unit(s5, WEIBA)!);
    expect(early.triggeredEvents).not.toContain("evt-v79-lab");
    expect(early.outcome).toBe("ongoing");
    expect(progress(early, "obj-v79-lab").done).toBe(false);
    const sealed = advanceTurnAndIncome({ ...capture(s5, 8, 3, unit(s5, BIANYUAN)!), pendingDialogues: [] });
    const won = capture(sealed, 15, 5, unit(sealed, WEIBA)!);
    expect(won.triggeredEvents).toContain("evt-v79-lab");
    expect(texts(won)).toMatch(/垃圾君/);
    expect(texts(won)).toMatch(/大角鹿神/);
    expect(texts(won)).toMatch(/二十六支/);
    expect(won.outcome).toBe("victory");
    // 先占了研究区再拿行政楼：日志那一回合两段剧情接着播
    const both = advanceTurnAndIncome({ ...capture(early, 8, 3, unit(early, BIANYUAN)!), pendingDialogues: [] });
    expect(both.triggeredEvents).toEqual(expect.arrayContaining(["evt-v79-sealed", "evt-v79-lab"]));
    expect(both.outcome).toBe("victory");
  });

  it("clearing the nest is a side goal; losing everyone is a defeat, and so is running out of turns", () => {
    const s3 = through(start(), 3);
    expect(progress(s3, "obj-v79-nest")).toMatchObject({ done: false, total: NEST_CLAWS.length });
    expect(progress(without(s3, ...NEST_CLAWS), "obj-v79-nest").done).toBe(true);
    // 大门不是必守点：异种各守各的楼；丢光了人才算输
    expect(advanceTurnAndIncome(owning(s3, GATE, "mutants")).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome({ ...s3, units: s3.units.filter(u => u.faction !== "alliance") }).outcome).toBe("defeat");
    let s = through(start(), v79.maxTurns);
    expect(s.outcome).toBe("ongoing");
    s = advanceTurnAndIncome(s);
    expect(s.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (v79.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/钢铁之心/, /十七座聚居地/, /两层楼高的死亡之爪/, /麦克伦/, /收音机/, /永氏/, /追根溯源/, /逆转变异/, /所以他在说谎/, /开荒车队求组/]) expect(intro).toMatch(w);
    const victory = (v79.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/金牙/, /进不了避难所/, /已经成功拿到了血清/, /起雾/, /那就按你说的来好了/]) expect(victory).toMatch(w);
  });
});
