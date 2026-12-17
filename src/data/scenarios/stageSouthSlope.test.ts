import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { ax } from "./mapBuilder";
import { SOUTH_SLOPE_COORDS, SOUTH_SLOPE_UIDS, STAGE_SOUTH_SLOPE_212 as sp } from "./stageSouthSlope212";
import { STAGE_SONGLINYU_212 } from "./stageSonglinyu212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 310 章（赶到松林峪）到 313 章（熊牙第一次强攻被打退）
const CHAPTER_END = 313;
const { LAOBAI, FANGCHANG, YESHI, KUANGFENG, LAJI, WENZI, SILVER, TIEYA, CORE, REAR, ASSAULT, ASSAULT_ALL, NORTH_CAMP } = SOUTH_SLOPE_UIDS;
const { HEIGHTS, NORTH, ROADHEAD, VOLLEY, MORTAR, ROCKETS } = SOUTH_SLOPE_COORDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(sp);
const mover = (s: GameState, uid: string) => s.units.find(u => u.uid === uid)!;
const quiet = (s: GameState): GameState => ({ ...s, pendingDialogues: [] });
const heading = (u: { aiOrder?: GameState["units"][number]["aiOrder"] }) => (u.aiOrder?.kind === "attack" ? key(u.aiOrder.target) : undefined);

describe("松林峪南坡阻击：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between Qingshi and the great victory at Songlinyu", () => {
    expectStageContracts(sp, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["laobai"] } });
    expect(sp.era).toBe("212");
    expect(sp.chapterRef).toMatch(/310~313/);
    expect(sp.mapArtOrder).toBe(STAGE_SONGLINYU_212.mapArtOrder);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-212-qingshi", "all-212-southslope");
    expect(line.indexOf("all-212-songlinyu")).toBeGreaterThan(line.indexOf("all-212-southslope"));
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(sp, CHAPTER_END);
    // 白银之剑、白银之爹用自己的立绘说原著里的话
    for (const [name, id] of Object.entries({ 白银之剑: "baiyinzhijian", 白银之爹: "baiyinzhidie" })) {
      const said = allLines(sp).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    // 铁牙、熊牙、图门、金牙、乌伦、戒烟、伯尼用自己的立绘说原著里的话
    const portraits = { 铁牙: "tieya", 熊牙: "xiongya", 图门: "tumen", "碎颅者·金牙": "jinya", 乌伦: "wulun", 戒烟: "jieyan", 伯尼: "boni" };
    for (const [name, id] of Object.entries(portraits)) {
      const said = allLines(sp).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
  });

  it("the same valley as the later great victory, but in April the trench is only half dug", () => {
    expect(tile(sp, HEIGHTS)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, structure: { kind: "trench", faction: "alliance" } });
    expect(tile(sp, HEIGHTS).label).toMatch(/南坡高地/);
    expect(tile(sp, NORTH)).toMatchObject({ terrain: "city", owner: "raiders", label: "北侧高地" });
    expect(tile(sp, ROADHEAD)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true });
    // 高地、松林和北坡的位置和松林峪大捷一样
    const later = STAGE_SONGLINYU_212.tiles;
    for (const c of [HEIGHTS, NORTH]) expect(tile({ tiles: later }, c).terrain).toBe("city");
    for (let row = 0; row <= 6; row++) for (let col = 0; col < 16; col++) {
      expect(tile(sp, ax(col, row)).terrain, `${col},${row}`).toBe(tile({ tiles: later }, ax(col, row)).terrain);
    }
    // 四月：战壕只有三格（五月是五格），后方也还没有炮兵阵地
    const trenches = (tiles: GameState["tiles"]) => tiles.filter(t => t.structure?.kind === "trench").length;
    expect(trenches(sp.tiles)).toBe(3);
    expect(trenches(later)).toBeGreaterThan(trenches(sp.tiles));
    for (const t of sp.tiles) expect(t.owner, key(t)).toBe(t.r >= 7 ? "alliance" : "raiders");
    // 前线没有避难所：不能征兵、不能复活，敌军也不会现造
    expect(sp.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(sp.unlockedUnitIds).toEqual([]);
    expect(sp.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of sp.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("the Burning Corps on the crest, Lajijun in the pines, Tieya's column strung out through the forest", () => {
    const ours = sp.units.filter(u => u.faction === "alliance");
    expect(ours).toHaveLength(10);
    expect(ours.filter(u => u.generalId).map(u => u.generalId).sort()).toEqual(["fangchang", "kuangfeng", "lajijun", "laobai", "wenzi", "yeshi"]);
    expect(sp.allowedGeneralIds).toEqual(["laobai", "fangchang", "yeshi", "kuangfeng", "lajijun", "wenzi"]);
    // 高地顶上开局就有人守
    expect(ours.some(u => key(u) === key(HEIGHTS))).toBe(true);
    // 垃圾君先钻进坡下的松林；夜十和狂风在一侧的公路废墟上；白银兵团撤在后面
    expect(tile(sp, mover(start(), LAJI)).terrain).toBe("forest");
    expect(mover(start(), LAJI).r).toBeLessThan(7);
    expect(tile(sp, mover(start(), YESHI)).terrain).toBe("ruins");
    expect(key(mover(start(), KUANGFENG))).toBe(key(ax(4, 8)));
    expect(mover(start(), SILVER).r).toBeGreaterThan(mover(start(), LAOBAI).r);
    const foes = sp.units.filter(u => u.faction === "raiders");
    expect(foes.map(u => u.uid)).toEqual([...CORE, ...REAR]);
    for (const u of allUnits(sp).filter(x => x.faction === "raiders")) {
      expect(u.defId, u.uid).toBe("raider_mob");
      // 没有载具，也没有将领：铁牙、熊牙只在剧情里，不当将领
      expect(u.generalId, u.uid).toBeUndefined();
    }
    for (const u of foes) expect(u.aiOrder, u.uid).toMatchObject({ kind: "attack", target: HEIGHTS });
    const extra = sp.difficultyUnits!;
    expect([extra.veteran?.length ?? 0, extra.veteranOnly!.length, extra.hardcore!.length]).toEqual([0, 4, 4]);
    // 老玩家和硬核：两翼各有一队绕过高地，直奔身后的山路口
    for (const list of [extra.veteranOnly!, extra.hardcore!]) {
      expect(list.filter(u => heading(u) === key(ROADHEAD)).map(u => u.q + Math.floor(u.r / 2))).toEqual([1, 14]);
    }
    const count = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(sp, d)).units.filter(u => u.faction !== "alliance").length;
    expect([count("rookie"), count("veteran"), count("hardcore")]).toEqual([7, 11, 11]);
    expect(sp.maxTurns).toBe(10);
  });
});

describe("松林峪南坡阻击：剧情和战局同步", () => {
  it("turn 1: Yeshi's shot drops Tieya, then the whole crest opens fire", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/嗓门最大的/);
    expect(texts(s1)).toMatch(/大腿中弹/);
    expect(texts(s1)).toMatch(/开火！/);
    expect(texts(s1)).toMatch(/七十多支自动步枪与二十多挺轻机枪/);
    expect(texts(s1)).toMatch(/我们是金牙大人派来的援军/);
    // 铁牙站在齐射的范围里：一枪 50，再加齐射 30
    expect(VOLLEY.map(key)).toContain(key(mover(s1, TIEYA)));
    expect(unit(s1, TIEYA)!.hp).toBe(unit(s1, TIEYA)!.maxHp - 80);
    expect(unit(s1, CORE[1])!.hp).toBe(unit(s1, CORE[1])!.maxHp - 30);
    // 还在林子深处的没挨着；自己人（包括潜在林子里的垃圾君）一个没伤
    expect(unit(s1, CORE[3])!.hp).toBe(unit(s1, CORE[3])!.maxHp);
    for (const id of REAR) expect(unit(s1, id)!.hp, id).toBe(unit(s1, id)!.maxHp);
    for (const u of s1.units.filter(x => x.faction === "alliance")) expect(u.hp, u.uid).toBe(u.maxHp);
    // 夜十不在，就没有他那句话；枪照样响
    const noYeshi = createInitialGameState({ ...sp, units: sp.units.filter(u => u.uid !== YESHI) });
    expect(texts(noYeshi)).not.toMatch(/嗓门最大的/);
    expect(texts(noYeshi)).toMatch(/大腿中弹/);
  });

  it("turn 2: Lajijun tears into them; turn 3: the rear guard bolts into the pines; turn 4: the night", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/去死吧！辣鸡们！/);
    expect(texts(s2)).toMatch(/一个能打的都没有/);
    expect(texts(through(without(start(), LAJI), 2))).not.toMatch(/辣鸡们|死亡之爪/);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/掉头钻回了松林/);
    expect(texts(s3)).toMatch(/冲了！兄弟们！别让这帮鼠辈跑了！/);
    for (const id of REAR) expect(unit(s3, id), id).toBeUndefined();
    for (const id of CORE) expect(unit(s3, id), id).toBeDefined();
    // 逃散的不算：次要目标就此错过
    expect(progress(s3, "obj-sp-rear").done).toBe(false);
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/过去4个月就忘了/);
    expect(texts(s4)).toMatch(/只需十日/);
    expect(texts(s4)).toMatch(/卡在你们门牙上的鱼刺/);
    expect(texts(s4)).toMatch(/防炮洞挖到五六米深/);
    expect(s4.outcome).toBe("ongoing");
  });

  it("killing the rear guard before it bolts earns the side goal", () => {
    const s2 = through(start(), 2);
    const caught = without(s2, ...REAR);
    expect(progress(caught, "obj-sp-rear").done).toBe(true);
    expect(sp.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-sp-rear"]);
  });

  it("turn 5: the shelling, then one company comes up the slope in three echelons", () => {
    const s5 = through(start(), 5);
    expect(texts(s5)).toMatch(/阵地遭遇炮击/);
    expect(texts(s5)).toMatch(/立刻上线/);
    expect(texts(s5)).toMatch(/没有伤亡/);
    expect(texts(s5)).toMatch(/啧，穷鬼！/);
    expect(texts(s5)).toMatch(/对方八成是打算冲了/);
    expect(texts(s5)).toMatch(/左中右三个梯队/);
    // 防炮洞：炮击不伤人
    for (const u of s5.units.filter(x => x.faction === "alliance")) expect(u.hp, u.uid).toBe(u.maxHp);
    for (const id of ASSAULT) {
      expect(unit(s5, id), id).toMatchObject({ defId: "raider_mob", faction: "raiders", morale: "high", veterancy: 2 });
      expect(unit(s5, id)!.aiOrder, id).toMatchObject({ kind: "attack", target: HEIGHTS });
    }
    // 三个梯队一左一中一右
    expect(ASSAULT.map(id => unit(s5, id)!).map(u => u.q + Math.floor(u.r / 2))).toEqual([4, 8, 12]);
    // 北坡上的人守着不动
    for (const id of NORTH_CAMP) expect(unit(s5, id)!.anchor, id).toBeDefined();
    expect(key(unit(s5, NORTH_CAMP[0])!)).toBe(key(NORTH));
    const spawned = (d: "rookie" | "veteran" | "hardcore") => {
      const s = through(createInitialGameState(applyDifficulty(sp, d)), 5);
      return s.units.filter(u => u.faction === "raiders" && u.aiOrder && u.veterancy === 2 && u.uid.startsWith("sp-as")).length;
    };
    expect([spawned("rookie"), spawned("veteran"), spawned("hardcore")]).toEqual([3, 6, 7]);
  });

  it("turn 6: pinned at the foot of the slope; turn 7: Xiongya's mortars hit both sides; turn 8: the rockets", () => {
    const s6 = through(start(), 6);
    expect(texts(s6)).toMatch(/自由开火！重复一遍，自由开火！/);
    expect(texts(s6)).toMatch(/这帮蠢货是没吃饭吗/);
    expect(texts(s6)).toMatch(/挖了防炮洞/);
    // 把一个梯队摆到山脚，看迫击炮是不是连自己人一起炸
    const foot = ax(8, 6);
    const placed = { ...s6, units: s6.units.map(u => u.uid === ASSAULT[1] ? { ...u, ...foot } : u) };
    expect(MORTAR.map(key)).toContain(key(foot));
    const s7 = through(placed, 7);
    expect(texts(s7)).toMatch(/不到一半落在高地上/);
    expect(texts(s7)).toMatch(/留三支十人队就够了/);
    expect(unit(s7, ASSAULT[1])!.hp).toBe(unit(placed, ASSAULT[1])!.hp - 25);
    const crest = s7.units.find(u => u.faction === "alliance" && key(u) === key(HEIGHTS))!;
    expect(crest.hp).toBe(crest.maxHp - 25);
    // 躲在高地背后的不挨炸
    expect(unit(s7, SILVER)!.hp).toBe(unit(s7, SILVER)!.maxHp);
    const s8 = through(s7, 8);
    expect(texts(s8)).toMatch(/你特么能炸是吧/);
    expect(texts(s8)).toMatch(/一轮火箭齐射——给老子炸！/);
    expect(texts(s8)).toMatch(/五十枚130mm火箭弹/);
    expect(texts(s8)).toMatch(/刚才那是什么/);
    expect(texts(s8)).not.toMatch(/照着北坡的坐标/);
    // 北坡挨了火箭弹；南坡上的人不受影响
    for (const id of NORTH_CAMP) {
      const before = unit(s7, id)!;
      expect(ROCKETS.map(key), id).toContain(key(before));
      expect(unit(s8, id)?.hp ?? 0, id).toBe(Math.max(0, before.hp - 80));
    }
    expect(unit(s8, LAOBAI)!.hp).toBe(unit(s7, LAOBAI)!.hp);
    // 蚊子倒下了，火箭弹照样来，由旁白交代
    const noWenzi = through(without(s7, WENZI), 8);
    expect(texts(noWenzi)).toMatch(/照着北坡的坐标/);
    expect(texts(noWenzi)).not.toMatch(/给老子炸/);
    expect(texts(noWenzi)).toMatch(/五十枚130mm火箭弹/);
  });

  it("win: Tieya's column broken, and the assault company broken after the rockets; lose the crest and it is over", () => {
    // 铁牙的先头第一天就打垮了，也得等到第二天
    const s3 = through(start(), 3);
    const cleared = without(s3, ...CORE);
    expect(progress(cleared, "obj-sp-column").done).toBe(true);
    expect(progress(cleared, "obj-sp-assault").done).toBe(false);
    expect(advanceTurnAndIncome(quiet(cleared)).outcome).toBe("ongoing");
    // 冲坡的百人队在火箭弹之前就打光了：要到火箭弹落下才算数
    const s6 = through(cleared, 6);
    const early = without(s6, ...ASSAULT);
    expect(progress(early, "obj-sp-assault").done).toBe(false);
    const s7 = advanceTurnAndIncome(quiet(early));
    expect(s7.outcome).toBe("ongoing");
    const s8 = through(s7, 8);
    expect(progress(s8, "obj-sp-assault").done).toBe(true);
    const won = s8.outcome === "victory" ? s8 : advanceTurnAndIncome(quiet(s8));
    expect(won.outcome).toBe("victory");
    // 北坡上的人不用打：老白说的是守住阵地
    expect(won.units.some(u => NORTH_CAMP.includes(u.uid))).toBe(true);
    // 铁牙的先头没打垮，就算第二天顶住了也不算完
    const lingering = through(without(through(start(), 6), ...ASSAULT), 8);
    expect(progress(lingering, "obj-sp-assault").done).toBe(true);
    expect(progress(lingering, "obj-sp-column").done).toBe(false);
    expect(advanceTurnAndIncome(quiet(lingering)).outcome).toBe("ongoing");
    // 高地被人占了：当场判负
    const s5 = through(start(), 5);
    const lost = capture({ ...s5, units: s5.units.filter(u => u.faction !== "alliance" || key(u) !== key(HEIGHTS)) }, 8, 7, mover(s5, ASSAULT[1]));
    const after = lost.outcome === "defeat" ? lost : advanceTurnAndIncome(quiet(lost));
    expect(after.outcome).toBe("defeat");
  });

  it("the road head behind the crest must hold too; on veteran and hardcore the covering company has to be broken as well", () => {
    expect(sp.objectives.find(o => o.id === "obj-sp-heights")).toMatchObject({ type: "survive", wholeBattle: true, targetCoords: [HEIGHTS, ROADHEAD] });
    // 山路口被绕过去的人占了：当场判负
    const s2 = through(createInitialGameState(applyDifficulty(sp, "veteran")), 2);
    const flanker = s2.units.find(u => u.faction === "raiders" && heading(u) === key(ROADHEAD))!;
    expect(flanker).toBeDefined();
    const lost = capture(s2, 8, 10, flanker);
    expect((lost.outcome === "defeat" ? lost : advanceTurnAndIncome(quiet(lost))).outcome).toBe("defeat");
    // 萌新档：下山接应的那支百人队只守在北坡脚下，不用打
    expect(ASSAULT_ALL.slice(0, 3)).toEqual(ASSAULT);
    const rookie = through(without(through(start(), 3), ...CORE), 8);
    expect(rookie.units.filter(u => ASSAULT_ALL.includes(u.uid)).map(u => u.uid)).toEqual(ASSAULT);
    // 老玩家、硬核档：火箭弹落下时，接应的人下到松林中段守着，也算在要打垮的里面
    const cover = (d: "veteran" | "hardcore") => {
      const s8 = through(without(through(createInitialGameState(applyDifficulty(sp, d)), 3), ...CORE), 8);
      const units = s8.units.filter(u => u.uid.startsWith("sp-cover-"));
      for (const u of units) {
        expect(ASSAULT_ALL, u.uid).toContain(u.uid);
        expect(u.anchor, u.uid).toMatchObject({ radius: 1 });
        expect(u.r, u.uid).toBeLessThan(5);
      }
      // 只打垮冲坡的还不算完
      const partly = { ...s8, units: s8.units.filter(u => !ASSAULT_ALL.includes(u.uid) || u.uid.startsWith("sp-cover-")) };
      expect(progress(partly, "obj-sp-assault").done, d).toBe(false);
      expect(progress(without(s8, ...ASSAULT_ALL), "obj-sp-assault").done, d).toBe(true);
      return units.length;
    };
    expect([cover("veteran"), cover("hardcore")]).toEqual([2, 4]);
  });

  it("victory lines: the green flare, Lajijun let loose, and 'we fly there'", () => {
    const lines = sp.victoryDialogues!.map(l => l.text).join("\n");
    for (const s of ["绿色信号弹", "他们撤退了！怎么说，追吗？", "守住阵地！", "除了垃圾兄", "终于轮到老子上了", "后撤了五公里", "伤亡十七人", "至少48小时", "保守的话至少需要一千人", "牙氏族有坦克", "渗透到他们的后方", "当然是飞过去！"]) {
      expect(lines, s).toContain(s);
    }
    for (const s of ["更激进一点儿呢？", "五百人。", "这主意不错啊！", "付出近两成伤亡"]) expect(lines, s).toContain(s);
    // 老白点名“垃圾兄”的那句只在垃圾君还在场时播；垃圾君倒下了，换成不点名的一句
    expect(sp.victoryDialogues!.find(l => /除了垃圾兄/.test(l.text))!.ifAlive).toEqual([LAOBAI, LAJI]);
    const plain = sp.victoryDialogues!.find(l => l.text === "守住阵地！")!;
    expect(plain.ifAlive).toEqual([LAOBAI]);
    expect(plain.ifDead).toEqual([LAJI]);
    expect(sp.victoryDialogues!.find(l => /终于轮到老子上了/.test(l.text))!.ifAlive).toEqual([LAJI]);
    // 问“追吗”的那句不点老白的名：老白倒下时也接得上
    expect(sp.victoryDialogues!.find(l => /追吗/.test(l.text))!.text).not.toContain("老白");
    const intro = sp.introDialogues!.map(l => l.text).join("\n");
    for (const s of ["唯一一条路", "开膛者步枪", "混分", "只有10公里", "蜥蜴模样的异种玩家", "五百增援", "松林峪","随军记者", "子弹隔壁自己捡", "白银兵团", "挖坑我们是专业的", "100mm火炮", "防炮洞", "搞不好得有五六百左右", "我们就在这座山坡上迎击他们", "十支小队"]) {
      expect(intro, s).toContain(s);
    }
    expect(FANGCHANG).toBeTruthy();
  });
});
