import { describe, expect, it } from "vitest";
import { createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { hexDistance } from "../../engine/hexMath";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_SWITCHBLADE_212 as sb, SWITCHBLADE_COORDS, SWITCHBLADE_UIDS } from "./stageSwitchblade212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 317 章（北坡的炸药、靶场上的弹簧刀）到 318 章（电视台的弹药库、炸掉征服者十号）
const CHAPTER_END = 318;
const { LAOBAI, FANGCHANG, YESHI, KUANGFENG, SENTRIES, DEPOT_GUARDS, TANK, WRECKS, DRAWN_OFF, RUSH, ALL_RUSH } = SWITCHBLADE_UIDS;
const { WEST, MAIN, GATEHOUSE, GARAGE, BLAST } = SWITCHBLADE_COORDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(sb);
const mover = (s: GameState, uid: string) => s.units.find(u => u.uid === uid)!;
const quiet = (s: GameState): GameState => ({ ...s, pendingDialogues: [] });
const col = (c: { q: number; r: number }) => c.q + Math.floor(c.r / 2);
// 占点：先把守在那一格的敌人拿掉（等于打掉了），再走上去
const take = (s: GameState, c: { q: number; r: number }, uid: string) => {
  const cleared = { ...s, units: s.units.filter(u => u.faction === "alliance" || key(u) !== key(c)) };
  return capture(quiet(cleared), col(c), c.r, mover(cleared, uid));
};

describe("电视台的弹药库：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between the airdrop night and Songlinyu", () => {
    expectStageContracts(sb, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["laobai"] } });
    expect(sb.era).toBe("212");
    expect(sb.chapterRef).toMatch(/317~318/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-212-warrior", "all-212-switchblade");
    expectOrder(line, "all-212-switchblade", "all-212-songlinyu");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(sb, CHAPTER_END);
    // 白给带狙、风吼没有立绘，不开口；强人所难用自己的立绘报告；金牙、迪隆这一关没有原话，只在旁白里
    for (const name of ["白给带狙", "风吼", "金牙", "碎颅者·金牙", "迪隆"]) {
      expect(allLines(sb).some(l => l.speaker === name), name).toBe(false);
    }
    // 乌伦用自己的立绘说原著里的话
    expect(allLines(sb).filter(l => l.speaker === "强人所难").length, "强人所难").toBeGreaterThan(0);
    expect(allLines(sb).filter(l => l.speaker === "强人所难").every(l => l.portraitId === "qiangrensuonan"), "强人所难").toBe(true);
    expect(allLines(sb).filter(l => l.speaker === "乌伦").map(l => [l.portraitId, l.text])).toEqual([["wulun", "……是双胞胎吗？"]]);
  });

  it("a camp deep in the enemy's city: three buildings and a garage, nothing pays, nobody can be recruited", () => {
    for (const t of sb.tiles) expect(t.owner, key(t)).toBe("raiders");
    expect(tile(sb, WEST)).toMatchObject({ terrain: "city", isKeyObjective: true });
    expect(tile(sb, WEST).label).toMatch(/西侧楼.*弹药库/);
    expect(tile(sb, GARAGE)).toMatchObject({ terrain: "city", isKeyObjective: true });
    expect(tile(sb, GARAGE).label).toMatch(/地下车库/);
    expect(tile(sb, MAIN)).toMatchObject({ terrain: "city", structure: { kind: "bunker", faction: "raiders" } });
    expect(tile(sb, GATEHOUSE).label).toMatch(/门卫室/);
    expect(sb.tiles.filter(t => t.terrain === "city")).toHaveLength(5);
    expect(sb.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(sb.unlockedUnitIds).toEqual([]);
    expect(sb.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of sb.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
    expect(sb.maxTurns).toBe(12);
  });

  it("a week of recovered crates: rifles and a mortar, still no exoskeletons; the tank sits deep in the garage", () => {
    const ours = sb.units.filter(u => u.faction === "alliance");
    expect(ours).toHaveLength(7);
    expect(ours.filter(u => u.defId === "graycoat_infantry")).toHaveLength(6);
    expect(ours.filter(u => u.defId === "mortar_squad")).toHaveLength(1);
    expect(ours.some(u => u.defId === "exo_infantry")).toBe(false);
    expect(ours.filter(u => u.generalId).map(u => u.generalId).sort()).toEqual(["fangchang", "kuangfeng", "laobai", "yeshi"]);
    expect(sb.allowedGeneralIds).toEqual(["laobai", "yeshi", "fangchang", "kuangfeng"]);
    expect(allUnits(sb).some(u => u.generalId === "lajijun" || u.generalId === "wenzi" || u.generalId === "bianyuan")).toBe(false);
    // 检修中的坦克和两辆防空卡车：停着不动，离车库入口够远，不是要打的目标
    const s = start();
    expect(mover(s, TANK)).toMatchObject({ defId: "conqueror_10", faction: "raiders" });
    expect(mover(s, TANK).hp).toBeLessThan(mover(s, TANK).maxHp);
    expect(WRECKS.filter(id => mover(s, id).defId === "armed_pickup")).toHaveLength(2);
    for (const id of WRECKS) {
      expect(mover(s, id).anchor, id).toMatchObject({ radius: 0 });
      expect(hexDistance(mover(s, id), GARAGE), id).toBeGreaterThanOrEqual(3);
      expect(hexDistance(mover(s, id), WEST), id).toBeGreaterThanOrEqual(3);
    }
    for (const o of sb.objectives) for (const id of WRECKS) expect(o.targetUnitUids ?? [], o.id).not.toContain(id);
    const count = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(sb, d)).units.filter(u => u.faction !== "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThanOrEqual(count("veteran"));
  });
});

describe("电视台的弹药库：剧情和战局同步", () => {
  it("turn 1: the diversion up north, the drone handed over, Yeshi's two silenced shots", () => {
    const s1 = start();
    for (const s of ["一发RPG轰在路障上", "替南边牵制增援", "绿色信号弹", "这里是蚊子，收到请回答", "我们已经抵达目标位置", "控制权移交完毕", "……连上了。", "装了消音器的半自动响了两声"]) {
      expect(texts(s1), s).toContain(s);
    }
    for (const id of SENTRIES) expect(unit(s1, id), id).toBeUndefined();
    expect(texts(s1)).toMatch(/夜十趴在楼顶/);
    // 夜十没来：哨兵照样倒，但不点他的名；狂风没来：没人说“连上了”
    const noYeshi = createInitialGameState({ ...sb, units: sb.units.filter(u => u.uid !== YESHI) });
    expect(texts(noYeshi)).not.toMatch(/夜十趴在楼顶/);
    expect(texts(noYeshi)).toMatch(/楼顶上，装了消音器的半自动响了两声/);
    for (const id of SENTRIES) expect(unit(noYeshi, id), id).toBeUndefined();
    expect(texts(createInitialGameState({ ...sb, units: sb.units.filter(u => u.uid !== KUANGFENG) }))).not.toMatch(/连上了/);
  });

  it("turn 2: part of the camp is drawn north; turn 4: the relieved patrol returns; turn 7: the sweep", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/往北增援/);
    for (const id of DRAWN_OFF) expect(unit(s2, id), id).toBeUndefined();
    const s4 = through(s2, 4);
    expect(texts(s4)).toMatch(/换班的巡逻队/);
    expect(unit(s4, "sb-relief-1")!.aiOrder).toMatchObject({ kind: "attack", target: WEST });
    expect(unit(s4, "sb-relief-2")!.aiOrder).toMatchObject({ kind: "attack", target: GARAGE });
    const s7 = through(s4, 7);
    expect(texts(s7)).toMatch(/千夫长被惊动了/);
    expect(unit(s7, "sb-sweep-1")).toBeDefined();
    const extra = (d: "rookie" | "veteran" | "hardcore") =>
      through(createInitialGameState(applyDifficulty(sb, d)), 7).units.filter(u => /^sb-(relief|sweep)-/.test(u.uid)).length;
    // 硬核少带一名将领、敌军更耐打：换班回来的不再多加（制作人定，按默认胜率约六成设计）
    expect([extra("rookie"), extra("veteran"), extra("hardcore")]).toEqual([4, 8, 6]);
  });

  it("the gatehouse key is optional and takes care of the guard at the depot door", () => {
    const k = take(start(), GATEHOUSE, LAOBAI);
    expect(texts(k)).toMatch(/抽屉里就是弹药库唯一的一把钥匙/);
    expect(unit(k, DEPOT_GUARDS[0])).toBeUndefined();
    expect(unit(k, DEPOT_GUARDS[1])).toBeDefined();
    expect(progress(k, "obj-sb-key").done).toBe(true);
    expect(sb.objectives.find(o => o.id === "obj-sb-key")!.optional).toBe(true);
    expect(sb.objectives.filter(o => !o.optional).map(o => o.id)).toEqual(["obj-sb-depot", "obj-sb-garage", "obj-sb-blast"]);
  });

  it("charges first, then the drone: the tank dies the moment both are in hand, the depot goes up next turn", () => {
    const planted = take(start(), WEST, LAOBAI);
    for (const s of ["上千支开膛者步枪", "日子过的还挺滋润", "这儿连100mm炮弹都有", "要是能偷出去就好了", "你当这游戏还有储物空间呢", "延时引信设好了"]) {
      expect(texts(planted), s).toContain(s);
    }
    expect(planted.triggeredEvents).toContain("evt-sb-plant");
    expect(planted.triggeredEvents).not.toContain("evt-sb-drone");
    for (const id of WRECKS) expect(unit(planted, id), id).toBeDefined();
    // 光有炸药：再过几个回合也不炸
    expect(through(planted, 3).triggeredEvents).not.toContain("evt-sb-blast");
    const drone = take(planted, GARAGE, FANGCHANG);
    expect(drone.triggeredEvents).toContain("evt-sb-drone");
    expect(drone.triggeredEvents).not.toContain("evt-sb-clear");
    for (const s of ["狂风闭上眼", "钻到坦克的底盘下方", "威力堪比两枚155mm", "两辆防空卡车一并成了碎渣", "一群人奔向弹药库"]) {
      expect(texts(drone), s).toContain(s);
    }
    for (const id of WRECKS) expect(unit(drone, id), id).toBeUndefined();
    for (const id of RUSH) expect(unit(drone, id)!.aiOrder, id).toMatchObject({ kind: "attack", target: WEST });
    expect(drone.triggeredEvents).not.toContain("evt-sb-blast");
    expect(progress(drone, "obj-sb-blast").done).toBe(false);
    const boom = through(drone, 2);
    expect(boom.triggeredEvents).toContain("evt-sb-blast");
    for (const s of ["没等他们跑到门卫室", "上一波的数倍", "如同鞭炮一样炸响"]) expect(texts(boom), s).toContain(s);
    for (const id of ALL_RUSH) expect(unit(boom, id), id).toBeUndefined();
    expect(progress(boom, "obj-sb-blast").done).toBe(true);
    expect(boom.outcome).toBe("victory");
    // 西侧楼一圈都在爆炸范围里，车库和门卫室不在
    expect(BLAST.map(key)).toContain(key(WEST));
    for (const c of [GARAGE, GATEHOUSE, MAIN]) expect(BLAST.map(key)).not.toContain(key(c));
    // 我方站在西侧楼里的人不挨炸（原著里他们已经撤出来了）
    expect(unit(boom, LAOBAI)!.hp).toBe(unit(drone, LAOBAI)!.hp);
  });

  it("garage first: the drone circles until the charges are set, then dives at once", () => {
    const clear = take(start(), GARAGE, FANGCHANG);
    expect(clear.triggeredEvents).toContain("evt-sb-clear");
    expect(clear.triggeredEvents).not.toContain("evt-sb-drone");
    expect(texts(clear)).toMatch(/弹簧刀还在头顶盘旋/);
    // 弹药库是延时炸、下一回合才殉爆：不说“两处一起动手”
    expect(texts(clear)).toMatch(/先炸车库会惊动全营/);
    expect(allLines(sb).some(l => l.text.includes("一起动手"))).toBe(false);
    for (const id of WRECKS) expect(unit(clear, id), id).toBeDefined();
    const both = take(clear, WEST, LAOBAI);
    expect(both.triggeredEvents).toEqual(expect.arrayContaining(["evt-sb-plant", "evt-sb-drone"]));
    for (const id of WRECKS) expect(unit(both, id), id).toBeUndefined();
    expect(through(both, 2).triggeredEvents).toContain("evt-sb-blast");
  });

  it("higher difficulties send more men running for the depot", () => {
    const rushers = (d: "rookie" | "veteran" | "hardcore") => {
      const s = createInitialGameState(applyDifficulty(sb, d));
      const drone = take(take(s, WEST, LAOBAI), GARAGE, LAOBAI);
      return drone.units.filter(u => u.uid.startsWith("sb-rush-")).length;
    };
    expect([rushers("rookie"), rushers("veteran"), rushers("hardcore")]).toEqual([2, 3, 3]);
  });

  it("lines that answer someone only play when that someone is there", () => {
    // 老白那句“别想了”是回方长的
    const noFang = take(without(start(), FANGCHANG), WEST, LAOBAI);
    expect(texts(noFang)).toMatch(/日子过的还挺滋润/);
    expect(texts(noFang)).not.toMatch(/储物空间/);
    // 狂风不在：弹簧刀照样俯冲，但不点他的名
    const noKuang = take(take(without(start(), KUANGFENG), WEST, LAOBAI), GARAGE, FANGCHANG);
    expect(texts(noKuang)).not.toMatch(/狂风闭上眼/);
    expect(texts(noKuang)).toMatch(/天上的弹簧刀压低高度/);
    for (const id of WRECKS) expect(unit(noKuang, id), id).toBeUndefined();
  });

  it("intro and victory lines: the canon quotes are kept word for word", () => {
    const intro = sb.introDialogues!.map(l => l.text).join("\n");
    for (const s of ["埋炸药啊！", "咱给他们没收了！", "十二发", "破甲弹的金属射流根本破不了第二层", "‘弹簧刀’自杀式无人机", "十五公斤", "哪怕是10架无人机去换他们一辆坦克", "也绝对是我们更赚！", "至少十一个伞兵", "三天前被他杀掉的人，今天他又见着了", "实验型弹簧刀", "并给残骸拍照", "弹药库在西侧楼地下", "强人所难", "坦克还停在地下车库的东北角，位置没有变！", "谢了兄弟。", "准备行动！"]) {
      expect(intro, s).toContain(s);
    }
    const lines = sb.victoryDialogues!.map(l => l.text).join("\n");
    for (const s of ["把枪眼塞进了嘴里", "这威力也忒猛了！", "两对负重轮从车体上脱落", "五支千人队", "削成人棍喂螃蟹", "说明他们急了啊！", "八人一队，四人一组", "两个好消息！", "毁伤效果是足够的！", "这是两个消息？", "算一个。", "保守估计，那里有五千人！", "很像是第21万人队的作战风格……指挥官八成是迪隆。", "我们会在松林峪阻击牙氏族的装甲部队。", "那里就是他们的坟墓！"]) {
      expect(lines, s).toContain(s);
    }
    // 老白那句“化整为零”原著是转述，不让他直接开口
    expect(sb.victoryDialogues!.find(l => l.text.includes("化整为零"))!.speaker).toBe("旁白");
  });
});
