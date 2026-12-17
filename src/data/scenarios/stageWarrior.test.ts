import { describe, expect, it } from "vitest";
import { createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_WARRIOR_212 as wr, WARRIOR_COORDS, WARRIOR_UIDS } from "./stageWarrior212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 314 章（换防、滑翔机也是可以的）到 316 章（炸掉改装工厂，牙氏族的不眠之夜）
const CHAPTER_END = 316;
const { LAOBAI, YESHI, FANGCHANG, KUANGFENG, JIEYAN, SECOND_WAVE, ARMED, PATROL, FACTORY_UNITS } = WARRIOR_UIDS;
const { CRATE_A, CRATE_B, PLAZA, RADIO, HOSPITAL, FACTORY, AIRSTRIKE } = WARRIOR_COORDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(wr);
const mover = (s: GameState, uid: string) => s.units.find(u => u.uid === uid)!;
const quiet = (s: GameState): GameState => ({ ...s, pendingDialogues: [] });
const col = (c: { q: number; r: number }) => c.q + Math.floor(c.r / 2);
const take = (s: GameState, c: { q: number; r: number }, uid: string) => capture(quiet(s), col(c), c.r, mover(s, uid));

describe("勇士行动：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits right after the south slope", () => {
    expectStageContracts(wr, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["laobai"] } });
    expect(wr.era).toBe("212");
    expect(wr.chapterRef).toMatch(/314~316/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-212-southslope", "all-212-warrior");
    // 中间还隔着一周后的夜袭电视台（317~318）
    expect(line.indexOf("all-212-songlinyu")).toBeGreaterThan(line.indexOf("all-212-warrior"));
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(wr, CHAPTER_END);
    // 迷路萌新、灰狗没有立绘，不开口；熊牙这一关只在旁白里
    for (const name of ["迷路萌新", "灰狗", "熊牙"]) {
      expect(allLines(wr).some(l => l.speaker === name), name).toBe(false);
    }
    // 戒烟、金牙、迪隆、乌伦用自己的立绘说原著里的话
    for (const [name, id] of Object.entries({ 戒烟: "jieyan", "碎颅者·金牙": "jinya", 迪隆: "dilong", 乌伦: "wulun" })) {
      const said = allLines(wr).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("deep in the enemy's city: nothing is ours, nothing pays, nobody can be recruited", () => {
    for (const t of wr.tiles) expect(t.owner, key(t)).toBe("raiders");
    expect(tile(wr, RADIO)).toMatchObject({ terrain: "city", isKeyObjective: true });
    expect(tile(wr, RADIO).label).toMatch(/公寓楼/);
    expect(tile(wr, HOSPITAL)).toMatchObject({ terrain: "city", isKeyObjective: true, label: "西洲市第四医院" });
    expect(tile(wr, FACTORY)).toMatchObject({ terrain: "city", structure: { kind: "bunker", faction: "raiders" } });
    expect(tile(wr, FACTORY).label).toMatch(/四新区小学/);
    for (const c of [CRATE_A, CRATE_B, PLAZA]) expect(tile(wr, c).terrain).toBe("city");
    // 最南一排是湖水倒灌的四新区
    expect(wr.tiles.filter(t => t.r === 10 && t.terrain === "river").length).toBeGreaterThanOrEqual(14);
    expect(wr.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(wr.unlockedUnitIds).toEqual([]);
    expect(wr.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of wr.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
    expect(wr.maxTurns).toBe(10);
  });

  it("the first wave lands scattered and hurt, with no exoskeletons; Lajijun stayed home", () => {
    const ours = wr.units.filter(u => u.faction === "alliance");
    expect(ours).toHaveLength(7);
    for (const u of ours) {
      // 外骨骼带不了：落地的都是空降兵，而且没有一队是满员的
      expect(u.defId, u.uid).toBe("glider_airborne");
      expect(u.hp, u.uid).toBeLessThan(u.maxHp);
    }
    expect(ours.filter(u => u.generalId).map(u => u.generalId).sort()).toEqual(["fangchang", "kuangfeng", "laobai", "yeshi"]);
    expect(wr.allowedGeneralIds).toEqual(["laobai", "yeshi", "fangchang", "kuangfeng"]);
    expect(allUnits(wr).some(u => u.generalId === "lajijun" || u.generalId === "wenzi")).toBe(false);
    // 夜十和老白落在一处，方长和狂风在另一处；戒烟离巡逻队最近
    expect(Math.abs(col(mover(start(), YESHI)) - col(mover(start(), LAOBAI)))).toBeLessThanOrEqual(2);
    expect(Math.abs(col(mover(start(), FANGCHANG)) - col(mover(start(), KUANGFENG)))).toBeLessThanOrEqual(2);
    expect(mover(start(), JIEYAN).hp).toBeLessThan(mover(start(), LAOBAI).hp);
    const foes = wr.units.filter(u => u.faction === "raiders");
    expect(foes).toHaveLength(9);
    for (const id of FACTORY_UNITS) expect(mover(start(), id).anchor, id).toMatchObject({ radius: 0 });
    const count = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(wr, d)).units.filter(u => u.faction !== "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThanOrEqual(count("veteran"));
  });
});

describe("勇士行动：剧情和战局同步", () => {
  it("turn 1: the landing, Laoliu's chute, the burst of Pu-9 fire and the green flare", () => {
    const s1 = start();
    for (const s of ["车库顶上", "安全着陆", "空投箱就在附近", "墙角老六的伞没有打开", "咱们加起来就四个弹夹", "是Pu-9的声音", "绿色信号弹"]) {
      expect(texts(s1), s).toContain(s);
    }
    // 迷路萌新那一梭子打在巡逻队身上
    expect(unit(s1, PATROL)!.hp).toBe(unit(s1, PATROL)!.maxHp - 30);
    expect(texts(createInitialGameState({ ...wr, units: wr.units.filter(u => u.uid !== YESHI) }))).not.toMatch(/安全着陆/);
  });

  it("turn 2: trucks from the camp; turn 3: the airfield; turn 4: the second wave; turn 5: the hunt", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/是戒烟他们！八成是撞上巡逻队了！/);
    expect(texts(s2)).toMatch(/卡车拉着一支扛着长枪短炮的百人队/);
    expect(unit(s2, "wo-truck-1")).toMatchObject({ defId: "armed_pickup", faction: "raiders" });
    expect(texts(through(without(start(), LAOBAI), 2))).not.toMatch(/是戒烟他们/);
    // 夜十报距离那句是说给老白听的：老白不在就不播，免得悬空
    expect(texts(s2)).toMatch(/距离我们大约四百到五百米/);
    expect(texts(through(without(start(), LAOBAI), 2))).not.toMatch(/距离我们大约四百到五百米/);
    expect(texts(through(s2, 3))).toMatch(/楚光翻看玩家列表/);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/还在线上的只剩14个/);
    expect(texts(s3)).toMatch(/半小时后开始第二轮空投/);
    for (const id of SECOND_WAVE) expect(unit(s3, id), id).toBeUndefined();
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/如果平安落地的话/);
    for (const id of SECOND_WAVE) expect(unit(s4, id), id).toMatchObject({ defId: "glider_airborne", faction: "alliance" });
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/整个西洲市都醒了/);
    expect(unit(s5, "wo-hunt-1")!.aiOrder).toMatchObject({ kind: "attack", target: HOSPITAL });
    expect(unit(s5, "wo-hunt-2")!.aiOrder).toMatchObject({ kind: "attack", target: RADIO });
    // 高难度：来的人更多
    const hunters = (d: "rookie" | "veteran" | "hardcore") =>
      through(createInitialGameState(applyDifficulty(wr, d)), 5).units.filter(u => u.uid.startsWith("wo-hunt-")).length;
    expect([hunters("rookie"), hunters("veteran"), hunters("hardcore")]).toEqual([2, 5, 5]);
    // 老玩家档第 2 回合多来一辆卡车；硬核少带一名将领、敌军更耐打，不再加
    const trucks = (d: "rookie" | "veteran" | "hardcore") =>
      through(createInitialGameState(applyDifficulty(wr, d)), 2).units.filter(u => /^wo-(truck|cent)-/.test(u.uid)).length;
    expect([trucks("rookie"), trucks("veteran"), trucks("hardcore")]).toEqual([3, 6, 5]);
  });

  it("each recovered crate arms another squad; the plaza crate holds the mortars", () => {
    const a = take(start(), CRATE_A, LAOBAI);
    expect(texts(a)).toMatch(/三十支LD-47、八千发弹药/);
    expect(texts(a)).toMatch(/距离我五百米之内的队员立刻向我靠拢/);
    // 三只箱子谁先开都行：台词不分先后
    for (const id of ["evt-wo-crate-a", "evt-wo-crate-b", "evt-wo-crate-c"]) {
      const text = wr.events!.find(e => e.id === id)!.dialogues!.map(l => l.text).join("");
      expect(text, id).not.toMatch(/又一只|第二只|最后一只/);
      expect(text, id).toMatch(/一队/);
    }
    expect(unit(a, ARMED[0])).toMatchObject({ defId: "graycoat_infantry", faction: "alliance" });
    const b = take(a, CRATE_B, FANGCHANG);
    expect(unit(b, ARMED[1])).toMatchObject({ defId: "graycoat_infantry", faction: "alliance" });
    const c = take(b, PLAZA, JIEYAN);
    expect(texts(c)).toMatch(/迫击炮/);
    expect(unit(c, ARMED[2])).toMatchObject({ defId: "mortar_squad", faction: "alliance" });
    expect(progress(c, "obj-wo-crates").done).toBe(true);
    expect(wr.objectives.find(o => o.id === "obj-wo-crates")!.optional).toBe(true);
  });

  it("no coordinates until both the radio and the hospital are ours; the bombs fall two turns after the report", () => {
    // 只有医院：照片拍了，发不出去
    const spotted = take(start(), HOSPITAL, JIEYAN);
    expect(texts(spotted)).toMatch(/四联装的防空机枪/);
    expect(texts(spotted)).toMatch(/VM是离线的/);
    // 医院谁走上去都行：这里不点名
    expect(texts(spotted)).not.toMatch(/戒烟/);
    const waiting = through(spotted, 3);
    expect(waiting.triggeredEvents).not.toContain("evt-wo-report");
    // 电台架好之后的下一个回合，信号接入
    const radio = take(waiting, RADIO, LAOBAI);
    expect(texts(radio)).toMatch(/电台已经架设完毕/);
    expect(texts(radio)).toMatch(/咱干他丫的/);
    expect(radio.triggeredEvents).not.toContain("evt-wo-report");
    const report = through(radio, 4);
    expect(report.triggeredEvents).toContain("evt-wo-report");
    expect(report.triggeredEvents).not.toContain("evt-wo-airstrike");
    expect(texts(report)).toMatch(/信号接入/);
    expect(texts(report)).toMatch(/坐标给我！/);
    expect(texts(report)).not.toMatch(/守电台的人把坐标报给了后方/);
    for (const id of FACTORY_UNITS) expect(unit(report, id), id).toBeDefined();
    expect(progress(report, "obj-wo-factory").done).toBe(false);
    // 下一个回合编队返航装弹，还得再守一个回合
    const inbound = through(report, 5);
    expect(inbound.triggeredEvents).toContain("evt-wo-inbound");
    expect(inbound.triggeredEvents).not.toContain("evt-wo-airstrike");
    expect(texts(inbound)).toMatch(/回机场挂航弹/);
    for (const id of FACTORY_UNITS) expect(unit(inbound, id), id).toBeDefined();
    // 再下一个回合：二十四枚航弹
    const boom = through(inbound, 6);
    expect(boom.triggeredEvents).toContain("evt-wo-airstrike");
    for (const s of ["二十四枚100公斤航弹", "下面太黑了我啥都看不见啊", "给老子砸！", "连围墙一起被火光吞没"]) expect(texts(boom), s).toContain(s);
    for (const id of FACTORY_UNITS) expect(unit(boom, id), id).toBeUndefined();
    expect(progress(boom, "obj-wo-factory").done).toBe(true);
    // 航弹只落在小学那一片
    expect(AIRSTRIKE.map(key)).toContain(key(FACTORY));
    for (const c of [RADIO, HOSPITAL, PLAZA]) expect(AIRSTRIKE.map(key)).not.toContain(key(c));
  });

  it("if the radio falls before the report, no coordinates go out until it is ours again", () => {
    const spotted = take(start(), HOSPITAL, JIEYAN);
    const radio = take(through(spotted, 3), RADIO, LAOBAI);
    const owner = (s: GameState, f: GameState["tiles"][number]["owner"]): GameState =>
      ({ ...s, tiles: s.tiles.map(t => (key(t) === key(RADIO) ? { ...t, owner: f } : t)) });
    const silent = through(owner(radio, "raiders"), 4);
    expect(silent.triggeredEvents).not.toContain("evt-wo-report");
    expect(texts(silent)).not.toMatch(/信号接入/);
    expect(through(owner(silent, wr.playerFaction), 5).triggeredEvents).toContain("evt-wo-report");
  });

  it("with Laobai down the report still goes out, by narration", () => {
    const spotted = take(start(), HOSPITAL, JIEYAN);
    const radio = take(spotted, RADIO, FANGCHANG);
    const report = through(without(radio, LAOBAI), 2);
    expect(report.triggeredEvents).toContain("evt-wo-report");
    expect(texts(report)).not.toMatch(/坐标给我！/);
    expect(texts(report)).toMatch(/守电台的人把坐标报给了后方/);
  });

  it("with Jieyan's squad gone, nobody puts words in his mouth afterwards", () => {
    const spotted = take(start(), HOSPITAL, FANGCHANG);
    const radio = take(spotted, RADIO, LAOBAI);
    const report = through(without(radio, JIEYAN), 2);
    expect(report.triggeredEvents).toContain("evt-wo-report");
    expect(texts(report)).toMatch(/医院里的人压低声音/);
    expect(texts(report)).not.toMatch(/是戒烟的声音/);
    expect(texts(through(radio, 2))).toMatch(/是戒烟的声音/);
    // 第 1、2 回合之后凡是提到戒烟的话，都要他那一队还在才播
    const later = [
      ...wr.events!.filter(e => !["evt-wo-landing", "evt-wo-trucks"].includes(e.id)).flatMap(e => e.dialogues ?? []),
      ...wr.victoryDialogues!,
    ];
    const named = later.filter(l => l.text.includes("戒烟") || l.speaker === "戒烟");
    expect(named.length).toBeGreaterThanOrEqual(4);
    for (const l of named) expect(l.ifAlive ?? [], l.text).toContain(JIEYAN);
    // 他不在时有替身：胜利对白一句，报坐标两句（发现工厂、四联装机枪）
    expect(later.filter(l => (l.ifDead ?? []).includes(JIEYAN))).toHaveLength(3);
    for (const l of later.filter(x => (x.ifDead ?? []).includes(JIEYAN))) expect(l.speaker).toBe("旁白");
  });

  it("killing the school's garrison by hand does not finish the job: the factory has to be bombed", () => {
    let s = start();
    for (const id of FACTORY_UNITS) s = without(s, id);
    expect(progress(s, "obj-wo-factory").done).toBe(false);
    expect(wr.objectives.filter(o => !o.optional).map(o => o.id)).toEqual(["obj-wo-radio", "obj-wo-hospital", "obj-wo-factory"]);
  });

  it("victory lines: the sleepless night, the forum, and 'something bigger once it's dark'", () => {
    const lines = wr.victoryDialogues!.map(l => l.text).join("\n");
    for (const s of ["牛逼！", "这群卑鄙无耻的地鼠", "八成是天上", "伞兵", "从老鼠洞里揪出来", "不到五十人", "十六只空投箱", "两周", "活靶子", "直接脑袋着地了", "为什么不带我", "你太胖了，爷的飞机坐不下！", "老子的降落伞是谁叠的", "下次自己叠", "再干一票大的"]) {
      expect(lines, s).toContain(s);
    }
    const intro = wr.introDialogues!.map(l => l.text).join("\n");
    for (const s of ["死亡兵团来换防", "更刺激的任务", "12mm重机枪", "活靶子", "H-1“蜻蜓”", "还在试验阶段", "二十公里外", "滑翔机也是可以的", "勇士", "Pu-9冲锋枪", "两小时", "二十五架飞机", "降落伞要是打不开咋整", "三天之后又是一条好汉", "现在，跳——！"]) {
      expect(intro, s).toContain(s);
    }
    expect(KUANGFENG).toBeTruthy();
  });
});
