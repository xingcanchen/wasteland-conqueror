import { describe, expect, it } from "vitest";
import { createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_WANDERER_212 as lx, WANDERER_COORDS, WANDERER_UIDS } from "./stageWanderer212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 443 章（捅穿千人队的防线、撞上徘徊者）到 444 章（鼹鼠的最后一炮）
const CHAPTER_END = 444;
const { MOLES, IRENA, TDS, TANKS, B_GROUP, AT_SQUAD, WANDERER, HEAVIES } = WANDERER_UIDS;
const { BAIT, EXIT, PIT, DUNE, LINE } = WANDERER_COORDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(lx);
const mover = (s: GameState, uid: string) => s.units.find(u => u.uid === uid)!;
const quiet = (s: GameState): GameState => ({ ...s, pendingDialogues: [] });
const col = (c: { q: number; r: number }) => c.q + Math.floor(c.r / 2);
const take = (s: GameState, c: { q: number; r: number }, uid: string) => capture(quiet(s), col(c), c.r, mover(s, uid));

describe("徘徊者：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between the Harvest City and the Lost Valley", () => {
    expectStageContracts(lx, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["moles"] } });
    expect(lx.era).toBe("212");
    expect(lx.chapterRef).toMatch(/443~444/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-212-harvest", "all-212-wanderer");
    expectOrder(line, "all-212-wanderer", "all-10-lostvalley-212");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(lx, CHAPTER_END);
    // 星河不入梦和车组里的人没有立绘，不开口
    for (const name of ["星河不入梦", "驾驶员", "炮手", "斯坦的驾驶员"]) {
      expect(allLines(lx).some(l => l.speaker === name), name).toBe(false);
    }
    // 伊蕾娜有立绘：她在现场说的话都挂在她那一队身上
    const irena = allLines(lx).filter(l => l.portraitId === "irena");
    expect(irena.length).toBeGreaterThanOrEqual(7);
    for (const l of lx.events!.flatMap(e => e.dialogues).filter(l => l.portraitId === "irena")) expect(l.ifAlive, l.text).toContain(IRENA);
  });

  it("the Falcon Kingdom's gobi: a buried gun line, a stalled light tank, an exit to the southwest; nothing can be recruited", () => {
    for (const t of lx.tiles) expect(t.owner, key(t)).toBe("falcon");
    expect(tile(lx, BAIT)).toMatchObject({ terrain: "city", isKeyObjective: true });
    expect(tile(lx, BAIT).label).toMatch(/抛锚的征服者五号/);
    expect(tile(lx, EXIT)).toMatchObject({ terrain: "city", isKeyObjective: true });
    expect(tile(lx, EXIT).label).toMatch(/失落谷机场/);
    expect(tile(lx, PIT)).toMatchObject({ terrain: "city", structure: { kind: "trench", faction: "falcon" } });
    expect(LINE).toHaveLength(7);
    for (const [c, r] of LINE) expect(lx.tiles.find(t => col(t) === c && t.r === r)!.structure, `${c},${r}`).toMatchObject({ kind: "trench", faction: "falcon" });
    expect(lx.tiles.filter(t => t.terrain === "city")).toHaveLength(3);
    expect(lx.tiles.some(t => t.terrain === "shelter" || t.terrain === "river")).toBe(false);
    expect(lx.unlockedUnitIds).toEqual([]);
    expect(lx.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of lx.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
    expect(lx.maxTurns).toBe(12);
    // 和「失落谷」同一片沙漠：沿用它的画面
    expect(lx.mapArtOrder).toBe(10);
    expect(lx.hostileFactions).toEqual(["falcon", "legion"]);
  });

  it("the armoured spearhead: seven Type-2 tanks, five Type-2B tank destroyers (Moles rides one), two squads of infantry", () => {
    const ours = lx.units.filter(u => u.faction === "alliance");
    expect(ours).toHaveLength(16);
    expect(ours.filter(u => u.defId === "alliance_tank_2").map(u => u.uid).sort()).toEqual([...TANKS].sort());
    expect(TANKS).toHaveLength(9);
    expect(ours.filter(u => u.defId === "alliance_tank_2b").map(u => u.uid).sort()).toEqual([MOLES, ...TDS].sort());
    expect(ours.filter(u => u.defId === "exo_infantry")).toHaveLength(2);
    expect(ours.filter(u => u.generalId).map(u => [u.uid, u.generalId])).toEqual([[MOLES, "moles"]]);
    // 伊蕾娜在被迫下车的 B 组里，第 3 回合才到
    expect(lx.allowedGeneralIds).toEqual(["moles", "irena"]);
    expect(allUnits(lx).filter(u => u.generalId === "irena").map(u => u.uid)).toEqual([IRENA]);
    expect(IRENA).toBe(B_GROUP[0]);
    // 埋在沙里的重坦：不动；南侧三辆已经挨过头几轮齐射
    for (const id of HEAVIES) {
      expect(["conqueror_10", "conqueror_11"], id).toContain(mover(start(), id).defId);
      expect(mover(start(), id).anchor, id).toMatchObject({ radius: 0 });
    }
    expect(HEAVIES.filter(id => mover(start(), id).hp < mover(start(), id).maxHp)).toEqual(HEAVIES.slice(1));
    const count = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(lx, d)).units.filter(u => u.faction !== "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThanOrEqual(count("veteran"));
  });

  it("the Wanderer stands on its dune and cannot be touched until the story says so", () => {
    const w = mover(start(), WANDERER);
    expect(w).toMatchObject({ defId: "wanderer_tank", faction: "legion", generalId: "stan", dormant: true, q: DUNE.q, r: DUNE.r });
    // 整关只有一处能伤到它：轻坦到手之后的那一炮
    const hits = lx.events!.filter(e => e.bombard?.targetUnitUids?.includes(WANDERER) || e.defectUnitUids?.includes(WANDERER));
    expect(hits.map(e => e.id)).toEqual(["evt-lx-kill"]);
    expect(lx.objectives.find(o => o.id === "obj-lx-wanderer")).toMatchObject({ type: "eliminate", targetUnitUids: [WANDERER] });
    // 推到第 8 回合：它还立在那儿，一格没动，一滴血没掉
    const s8 = through(start(), 8);
    expect(unit(s8, WANDERER)).toMatchObject({ dormant: true, q: DUNE.q, r: DUNE.r, hp: w.hp });
    expect(progress(s8, "obj-lx-wanderer").done).toBe(false);
  });

  it("who guards the exit and the light tank is decided by where each wave appears", () => {
    // 敌军不听“进攻目标”，写了也白写：这一关的敌军一律不带
    for (const u of allUnits(lx).filter(u => u.faction !== "alliance")) expect(u.aiOrder, u.uid).toBeUndefined();
    // 两翼的轻坦（各档）都出在防线以东：离出口和轻坦比防线上的人远，只管冲我方队列
    const wave = (id: string) => { const e = lx.events!.find(x => x.id === id)!; return [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()]; };
    const wings = [...lx.units.filter(u => u.uid.startsWith("lx-light-")), ...Object.values(lx.difficultyUnits ?? {}).flat().filter(u => u.defId === "conqueror_5"), ...wave("evt-lx-wings")];
    expect(wings.length).toBeGreaterThanOrEqual(6);
    for (const u of wings) expect(col(u), u.uid).toBeGreaterThanOrEqual(10);
    // 追兵和第十一步兵队出在防线以西：一出场就是离那两处最近的人
    for (const u of [...wave("evt-lx-shots"), ...wave("evt-lx-capacitor")]) expect(col(u), u.uid).toBeLessThanOrEqual(7);
  });
});

describe("徘徊者：剧情和战局同步", () => {
  it("turn 2: light tanks on the wings; turn 3: the dismounted form Group B, Irena among them", () => {
    const s2 = through(start(), 2);
    for (const s of ["打不穿二号坦克的正面", "别管我们——", "你们继续前进！"]) expect(texts(s2), s).toContain(s);
    expect(unit(s2, "lx-light-3")).toBeDefined();
    expect(unit(s2, "lx-light-4")).toBeDefined();
    const s3 = through(quiet(s2), 3);
    for (const s of ["还活着的只剩七十九个", "所有失去机动能力的单位编成B组", "哪怕只能拖延他们一分钟，甚至是一秒！", "我们论坛上见！", "永不撤退！！"]) {
      expect(texts(s3), s).toContain(s);
    }
    for (const id of B_GROUP) {
      expect(unit(s3, id), id).toMatchObject({ faction: "alliance", defId: "exo_infantry" });
      expect(unit(s3, id)!.hp, id).toBeLessThan(unit(s3, id)!.maxHp);
    }
    expect(unit(s3, IRENA)!.generalId).toBe("irena");
  });

  it("turns 4 to 6: the Wanderer's gun picks off the four tank destroyers one after another, then holes Moles' hull", () => {
    const s3 = through(start(), 3);
    for (const id of TDS) expect(unit(s3, id), id).toBeDefined();
    const s4 = through(quiet(s3), 4);
    for (const s of ["我看不见它的热源", "前方2.5公里目标！坦歼车组开火！", "连一丝火花和划痕都没有", "卧槽……", "草……是徘徊者！", "2号B型坦克编为C组，随我向西北方向前进！", "我们在机场东侧汇合！"]) {
      expect(texts(s4), s).toContain(s);
    }
    expect(TDS.filter(id => unit(s4, id))).toEqual(TDS.slice(1));
    const s5 = through(quiet(s4), 5);
    expect(texts(s5)).toMatch(/迈斯纳效应装甲/);
    expect(TDS.filter(id => unit(s5, id))).toEqual(TDS.slice(3));
    expect(unit(s5, "lx-chase-1")).toMatchObject({ defId: "conqueror_10" });
    expect(unit(s5, "lx-chase-2")).toBeDefined();
    const s6 = through(quiet(s5), 6);
    expect(TDS.filter(id => unit(s6, id))).toEqual([]);
    for (const s of ["是不是锁血了", "【连接断开】", "这台“打火机”没有炸", "可电容器坏了"]) expect(texts(s6), s).toContain(s);
    // 鼹鼠的车被打穿首下：掉半管血，但还在
    expect(unit(s6, MOLES)!.hp).toBe(unit(s5, MOLES)!.hp - 125);
    expect(unit(s6, MOLES)!.hp).toBeGreaterThan(0);
    // 二号坦克一辆不少：徘徊者的炮只点坦歼
    for (const id of TANKS) expect(unit(s6, id)!.hp, id).toBe(unit(s3, id)!.hp);
  });

  it("turn 7: the capacitor is back; with the stalled light tank in hand the Wanderer dies and the column is through", () => {
    const s7 = through(start(), 7);
    for (const s of ["鼹鼠居然连了回来", "反正也就一次机会", "……卧槽？你还活着？", "欧皇一回不是很正常？", "那……现在咋整？", "我们现在还有一次机会，而且只有一次",
      "你们现在的位置，西北侧方向有一辆抛锚的轻坦", "然后呢？", "想办法发动它！", "我靠……我没开过坦克啊。", "不要紧！你们听我指挥就好……", "九个猎鹰王国的轻步兵"]) {
      expect(texts(s7), s).toContain(s);
    }
    expect(unit(s7, "lx-squad11")).toMatchObject({ defId: "falcon_infantry" });
    const out = take(s7, EXIT, TANKS[0]);
    expect(progress(out, "obj-lx-exit").done).toBe(true);
    expect(out.outcome).toBe("ongoing");
    const kill = take(out, BAIT, TANKS[1]);
    expect(kill.triggeredEvents).toContain("evt-lx-kill");
    for (const s of ["伊蕾娜和富贵钻进了那辆征服者五号", "像牙签刮在黑板上", "几只垂死挣扎的虫子罢了", "左转了六十度", "打中了没？", "中了！", "有用吗？", "有……个锤子用啊！",
      "只能信他一回了……总之，死之前再来一发？", "老子跟你拼了！", "徘徊者一炮把轻坦轰成了火球", "鼹鼠的食指松开了开关", "敲在年糕上的棒槌"]) {
      expect(texts(kill), s).toContain(s);
    }
    expect(unit(kill, WANDERER)).toBeUndefined();
    expect(progress(kill, "obj-lx-wanderer").done).toBe(true);
    expect(kill.outcome).toBe("victory");
    for (const s of ["那辆轻坦里的伊蕾娜和富贵", "只要在它开火的一瞬间开火", "准确的说，是赌对了……", "拿下“徘徊者”坦克首杀", "你们别赌了", "有道理啊"]) {
      expect(texts(kill), s).toContain(s);
    }
  });

  it("taking the light tank early does nothing until the capacitor is mended; then it fires at once", () => {
    const early = take(start(), BAIT, TANKS[1]);
    expect(early.triggeredEvents).not.toContain("evt-lx-kill");
    expect(unit(early, WANDERER)).toBeDefined();
    const s6 = through(early, 6);
    expect(s6.triggeredEvents).not.toContain("evt-lx-kill");
    expect(unit(s6, WANDERER)).toMatchObject({ dormant: true });
    const s7 = through(s6, 7);
    expect(s7.triggeredEvents).toEqual(expect.arrayContaining(["evt-lx-capacitor", "evt-lx-kill"]));
    expect(s7.triggeredEvents.indexOf("evt-lx-kill")).toBeGreaterThan(s7.triggeredEvents.indexOf("evt-lx-capacitor"));
    expect(unit(s7, WANDERER)).toBeUndefined();
    // 出口还没到手：徘徊者没了也不算赢
    expect(s7.outcome).toBe("ongoing");
    expect(take(s7, EXIT, TANKS[0]).outcome).toBe("victory");
    // 徘徊者没了之后轻坦被夺回去也不要紧：只看出口在不在手里
    const lost = { ...s7, tiles: s7.tiles.map(t => key(t) === key(BAIT) ? { ...t, owner: "falcon" as const } : t) };
    expect(take(lost, EXIT, TANKS[0]).outcome).toBe("victory");
  });

  it("the suppressed foxholes are optional and give Group B its anti-tank weapons", () => {
    const pit = take({ ...start(), units: start().units.filter(u => u.faction === "alliance" || key(u) !== key(PIT)) }, PIT, TANKS[4]);
    expect(texts(pit)).toMatch(/刨出反坦克武器和10毫米重机枪/);
    expect(unit(pit, AT_SQUAD)).toMatchObject({ faction: "alliance" });
    expect(progress(pit, "obj-lx-pit").done).toBe(true);
    expect(lx.objectives.filter(o => !o.optional).map(o => o.id)).toEqual(["obj-lx-exit", "obj-lx-wanderer"]);
  });

  it("Moles' own lines only play while his vehicle is alive; the story still runs without him", () => {
    const gone = without(start(), MOLES);
    const s3 = through(gone, 3);
    expect(texts(s3)).not.toMatch(/我们论坛上见！/);
    expect(texts(s3)).toMatch(/自发编成B组/);
    const s4 = through(quiet(s3), 4);
    expect(texts(s4)).not.toMatch(/草……是徘徊者|坦歼车组开火/);
    expect(texts(s4)).toMatch(/是徘徊者。剩下的人不用谁下令/);
    expect(unit(s4, TDS[0])).toBeUndefined();
    const s6 = through(quiet(s4), 6);
    expect(texts(s6)).not.toMatch(/连接断开/);
    expect(texts(s6)).toMatch(/首下被打穿，却没有炸/);
    const s7 = through(quiet(s6), 7);
    expect(texts(s7)).not.toMatch(/鼹鼠居然连了回来|反正也就一次机会|你还活着|然后呢|想办法发动它|听我指挥/);
    expect(texts(s7)).toMatch(/有人把电容器上断了的线头接了回去/);
    const kill = take(take(s7, EXIT, TANKS[0]), BAIT, TANKS[1]);
    expect(texts(kill)).not.toMatch(/鼹鼠的食指|只能信他一回/);
    expect(texts(kill)).toMatch(/有人松开了开关/);
    expect(texts(kill)).not.toMatch(/准确的说，是赌对了/);
    expect(texts(kill)).toMatch(/这是鼹鼠留在频道里的推测/);
    expect(kill.outcome).toBe("victory");
    // 每个事件都至少有一句不挑人的话或替身旁白（战报拿第一句当标题）
    for (const e of lx.events!) {
      expect(e.dialogues.some(l => !l.ifAlive), e.id).toBe(true);
    }
  });

  it("Irena's lines only play while her squad is alive; Fugui starts the light tank either way", () => {
    const s7 = through(without(through(start(), 6), IRENA), 7);
    expect(texts(s7)).not.toMatch(/你还活着|然后呢|我没开过坦克|听我指挥/);
    // 鼹鼠的命令照样下
    for (const s of ["我们现在还有一次机会，而且只有一次", "西北侧方向有一辆抛锚的轻坦", "想办法发动它！"]) expect(texts(s7), s).toContain(s);
    const kill = take(take(s7, EXIT, TANKS[0]), BAIT, TANKS[1]);
    expect(texts(kill)).not.toMatch(/伊蕾娜和富贵钻进了|打中了没|有用吗？|锤子用|只能信他一回/);
    for (const s of ["富贵带着装甲掷弹兵钻进了那辆征服者五号", "老子跟你拼了！", "鼹鼠的食指松开了开关", "那辆轻坦里的富贵他们"]) expect(texts(kill), s).toContain(s);
    expect(kill.outcome).toBe("victory");
  });

  it("intro and victory lines: the canon quotes are kept word for word", () => {
    const intro = lx.introDialogues!.map(l => l.text).join("\n");
    for (const s of ["行动代号“落霞”", "这155的威力简直太牛逼了！", "那个力量系的赶紧装弹！", "草，老子有ID！", "不要恋战，继续前进！"]) {
      expect(intro, s).toContain(s);
    }
    const lines = lx.victoryDialogues!.map(l => l.text).join("\n");
    for (const s of ["成了……？", "兄弟，怎么办到的？", "只要在它的护甲重新生效前命中它", "当然……这只是我的推测。", "……但你猜对了。",
      "你们别赌了，鼹鼠这么久没下来，我估计八成已经搞定了，这时候开盘不是送钱吗。", "你咋知道他不是因为丢人了不好意思上论坛？", "我靠！有道理啊！"]) {
      expect(lines, s).toContain(s);
    }
    // 斯坦只说原著里那一句
    expect(allLines(lx).filter(l => l.speaker !== "旁白" && l.portraitId === "stan").map(l => l.text)).toEqual(["……几只垂死挣扎的虫子罢了。"]);
    expect(allUnits(lx).filter(u => u.defId === "wanderer_tank")).toHaveLength(1);
  });
});
