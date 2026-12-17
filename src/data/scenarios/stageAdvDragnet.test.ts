import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { coordKey, hexDistance, hexNeighbors } from "../../engine/hexMath";
import type { AxialCoord } from "../../engine/types";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_ADV_DRAGNET_212 as st, ADV_DN_COORDS, ADV_DN_UIDS } from "./stageAdvDragnet212";
import { STAGE_WARRIOR_212 } from "./stageWarrior212";
import { allLines, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 314 章（金牙要派坦克，迪隆劝他先造防空卡车）到 318 章（电视台的弹药库和车库里的坦克被炸）
const CHAPTER_END = 318;
const {
  PATROLS, POSTS, FACTORY_UNITS, STATION_UNITS, TRUCKS, UREN, EXO, AA, NIGHT_LEADERS, JIEYAN, SECOND_WAVE, HUNTED, HUNT_COUNT,
  ARMED, RAIDS, NORTH, STRIKE, S_KUANGFENG, MORTAR,
} = ADV_DN_UIDS;
const { CRATE_A, RADIO, CRATE_B, PLAZA, HOSPITAL, FACTORY, DEPOT, BARRACKS, GARAGE, ALLEY, CRATES, TARGETS } = ADV_DN_COORDS;
type Diff = "rookie" | "veteran" | "hardcore";
const start = (d: Diff = "rookie") => createInitialGameState(d === "rookie" ? st : applyDifficulty(st, d));
const tileAt = (s: { tiles: GameState["tiles"] }, c: AxialCoord) => s.tiles.find(t => key(t) === key(c))!;
const col = (c: AxialCoord) => c.q + (c.r - (c.r & 1)) / 2;
const hp = (s: GameState, uid: string) => unit(s, uid)?.hp ?? 0;
const take = (s: GameState, c: AxialCoord, uid: string) => capture(s, col(c), c.r, unit(s, uid)!);
const hunt = st.objectives.find(o => o.id === "obj-dn-hunt")!;
/** 清空目标格，让一支我方部队从旁边走上去（不要求占领成功） */
function walkIn(s: GameState, c: AxialCoord, uid: string) {
  const tiles = new Map(s.tiles.map(t => [key(t), t]));
  const from = hexNeighbors(c).find(n => tiles.has(key(n)) && tiles.get(key(n))!.terrain !== "river" && !s.units.some(x => key(x) === key(n)))!;
  const units = s.units.filter(x => key(x) !== key(c)).map(x => x.uid === uid ? { ...x, ...from, acted: false, hasMoved: false } : x);
  return moveUnit({ ...s, units, pendingDialogues: [] }, uid, c);
}

describe("狂潮 · 迪隆和乌伦 · 西洲反空降搜捕：地图和原著约定", () => {
  it("牙氏族视角的逆转推演：排在强攻南坡之后、松林峪之前，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-212-southslope", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-05-songlin-212");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "raiders", era: "212", hostileFactions: ["alliance"], maxTurns: 12 });
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.unlockedUnitIds).toEqual([]);
    // 守军、营地的卡车、乌伦的小队、防空卡车不随难度变
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(through(start(d), 8).units.filter(u => u.faction === "raiders"))
        .toHaveLength(through(start(), 8).units.filter(u => u.faction === "raiders").length);
    // 三处至少保住两处、撑满回合
    expect(st.objectives.find(o => o.id === "obj-dn-targets")).toMatchObject({ type: "survive", minCount: 2, targetCoords: TARGETS });
    expect(st.objectives.find(o => o.id === "obj-dn-targets")?.untilEventIds).toBeUndefined();
    // 伞兵小组不要求全歼，消灭八支就算达成；领头的四个天亮前撤走，撤走的不算消灭，也就不在名单里
    expect(hunt).toMatchObject({ type: "eliminate", targetUnitUids: HUNTED, minCount: HUNT_COUNT });
    expect(HUNT_COUNT).toBe(8);
    expect(hunt.text).toMatch(/八支/);
    for (const id of NIGHT_LEADERS) expect(HUNTED).not.toContain(id);
    // 名单里的小组都是一定会落地的：不能写进会被剧情取消的增援（换装的那队、迫击炮不算）
    const cancellable = (st.events ?? []).filter(e => e.unlessEventIds?.length || e.trigger === "capture").flatMap(e => e.spawnUnits ?? []).map(u => u.uid);
    for (const id of HUNTED) expect(cancellable).not.toContain(id);
    for (const id of [ARMED, MORTAR]) expect(HUNTED).not.toContain(id);
    // 萌新局一定落地的小组也比八支多出一截，不是非得一个不漏
    const rookie = through(start(), 9).units.filter(u => HUNTED.includes(u.uid)).length;
    expect(rookie).toBeGreaterThanOrEqual(HUNT_COUNT + 4);
  });

  it("迪隆、乌伦、戒烟、强人所难、白给带狙用自己的立绘说原著里的话；其余没立绘的人只由旁白转述", () => {
    for (const line of allLines(st)) expect(["迷路萌新", "灰狗", "道具带师", "风吼"], line.text).not.toContain(line.speaker);
    for (const [name, id] of Object.entries({ 迪隆: "dilong", 乌伦: "wulun", 戒烟: "jieyan", 强人所难: "qiangrensuonan", 白给带狙: "baigeidaiju" })) {
      const said = allLines(st).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    // 乌伦的小队没了，他就不再开口
    for (const l of st.events!.find(e => e.id === "evt-dn-twins")!.dialogues.filter(x => x.speaker === "乌伦")) expect(l.ifAlive).toEqual([UREN]);
    for (const name of ["迪隆", "乌伦", "戒烟", "强人所难"]) expect(allLines(st).some(l => l.speaker === "旁白" && l.text.includes(name)), name).toBe(true);
  });

  it("地图沿用主线“勇士行动”：地形、地名一格不动，只多画电视台三处和一条小巷", () => {
    expect(st.mapArtOrder).toBe(STAGE_WARRIOR_212.mapArtOrder);
    const changed = new Set([DEPOT, BARRACKS, GARAGE, ALLEY].map(key));
    for (const t of st.tiles) {
      if (changed.has(key(t))) continue;
      const main = tileAt(STAGE_WARRIOR_212, t);
      expect([t.terrain, t.label], key(t)).toEqual([main.terrain, main.label]);
    }
    for (const c of TARGETS) expect(tileAt(st, c)).toMatchObject({ terrain: "city", isKeyObjective: true, owner: "raiders" });
    for (const c of [RADIO, ...CRATES]) expect(tileAt(st, c)).toMatchObject({ terrain: "city", owner: "alliance" });
    for (const c of [HOSPITAL, ALLEY]) expect(tileAt(st, c)).toMatchObject({ terrain: "city", owner: "raiders" });
    // 夜里落地的伞兵拴在落点附近：走不到三处目标上去
    const jumpers = [...st.units, ...(st.events ?? []).flatMap(e => [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()])]
      .filter(u => u.faction === "alliance" && u.defId === "glider_airborne" && u.anchor);
    expect(jumpers.length).toBeGreaterThanOrEqual(10);
    for (const j of jumpers) for (const c of TARGETS) expect(hexDistance(j.anchor!, c), `${j.uid} ${coordKey(c.q, c.r)}`).toBeGreaterThan(j.anchor!.radius);
  });
});

describe("狂潮 · 迪隆和乌伦 · 西洲反空降搜捕：剧情和战局同步", () => {
  it("第1回合伞兵散着落地；第2回合营地的卡车开出来、两个伞兵躲进第四医院；第3回合第二轮空投", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/信号弹/);
    for (const id of NIGHT_LEADERS) expect(unit(s1, id)?.faction, id).toBe("alliance");
    for (const id of [...TRUCKS, JIEYAN]) expect(unit(s1, id), id).toBeUndefined();
    const s2 = through(s1, 2);
    for (const id of TRUCKS) expect(unit(s2, id)?.faction, id).toBe("raiders");
    expect(unit(s2, JIEYAN)).toMatchObject({ faction: "alliance", ...HOSPITAL });
    expect(tileAt(s2, HOSPITAL).owner).toBe("alliance");
    expect(texts(s2)).toMatch(/第二轮空投/);
    const s3 = through(s2, 3);
    for (const id of SECOND_WAVE) expect(unit(s3, id)?.faction, id).toBe("alliance");
    expect(unit(s3, ARMED)?.faction).toBe("alliance");
  });

  it("第4回合电台架起来报出坐标，第5回合航弹炸平工厂：工厂丢了，走回去也占不回来", () => {
    expect(through(start(), 3).triggeredEvents).not.toContain("evt-dn-radio");
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/坐标给我/);
    expect(tileAt(s4, FACTORY).razed).toBeUndefined();
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/给老子砸/);
    expect(tileAt(s5, FACTORY)).toMatchObject({ owner: "alliance", razed: true });
    for (const id of [...FACTORY_UNITS, PATROLS[1]]) expect(hp(s5, id), id).toBeLessThan(hp(s4, id));
    for (const id of STATION_UNITS) expect(hp(s5, id), id).toBe(hp(s4, id));
    const back = walkIn(s5, FACTORY, FACTORY_UNITS[1]);
    expect(unit(back, FACTORY_UNITS[1])).toMatchObject(FACTORY);
    expect(tileAt(back, FACTORY).owner).toBe("alliance");
    // 丢一处还守着两处，接着打
    expect(back.outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(back).outcome).toBe("ongoing");
  });

  it("抢先端掉公寓楼顶的电台：坐标报不出去，第5回合工厂安然无恙", () => {
    const s = take(start(), RADIO, POSTS[0]);
    expect(s.triggeredEvents).toContain("evt-dn-radio-found");
    const s5 = through(s, 5);
    for (const id of ["evt-dn-radio", "evt-dn-bombs"]) expect(s5.triggeredEvents).not.toContain(id);
    expect(texts(s5)).toMatch(/没能报出去/);
    expect(tileAt(s5, FACTORY)).toMatchObject({ owner: "raiders" });
    expect(tileAt(s5, FACTORY).razed).toBeUndefined();
  });

  it("或者赶在第4回合之前搜出躲进第四医院的人：同样没人报坐标", () => {
    const s2 = through(start(), 2);
    expect(st.objectives.find(o => o.id === "obj-dn-hospital")).toMatchObject({ optional: true, targetCoords: [HOSPITAL] });
    const s = take(s2, HOSPITAL, PATROLS[2]);
    expect(s.triggeredEvents).toContain("evt-dn-hospital-found");
    const s5 = through(s, 5);
    for (const id of ["evt-dn-radio", "evt-dn-bombs"]) expect(s5.triggeredEvents).not.toContain(id);
    expect(s5.triggeredEvents).toContain("evt-dn-quiet");
    expect(tileAt(s5, FACTORY).razed).toBeUndefined();
  });

  it("坐标已经报出去了再端电台、再搜医院：航弹照样落下来", () => {
    const late = take(take(through(start(), 4), RADIO, POSTS[0]), HOSPITAL, PATROLS[2]);
    expect(late.triggeredEvents).toEqual(expect.arrayContaining(["evt-dn-radio-found", "evt-dn-hospital-found"]));
    expect(tileAt(through(late, 5), FACTORY).razed).toBe(true);
  });

  it("第5回合天亮：领头的四个伞兵撤走，乌伦的外骨骼小队出门", () => {
    const s4 = through(start(), 4);
    for (const id of [UREN, EXO]) expect(unit(s4, id), id).toBeUndefined();
    const s5 = through(s4, 5);
    for (const id of NIGHT_LEADERS) expect(unit(s5, id), id).toBeUndefined();
    for (const id of NIGHT_LEADERS) expect(s5.surrenderedUids, id).toContain(id);
    expect(texts(s5)).toMatch(/蓝地鼠/);
    for (const id of [UREN, EXO]) expect(unit(s5, id)).toMatchObject({ faction: "raiders", defId: "torch_exo_raider" });
  });

  it("空投箱先被搜走：换不上LD-47、火箭筒轰不了哨所、迫击炮搬不出来", () => {
    let s = start();
    s = take(s, CRATE_A, PATROLS[2]);
    s = take(s, CRATE_B, POSTS[1]);
    s = take(s, PLAZA, PATROLS[0]);
    for (const id of ["evt-dn-crate-a", "evt-dn-crate-b", "evt-dn-crate-c"]) expect(s.triggeredEvents).toContain(id);
    const s9 = through(s, 9);
    expect(s9.triggeredEvents).not.toContain("evt-dn-rpg");
    for (const id of [ARMED, MORTAR]) expect(s9.units.some(u => u.uid === id), id).toBe(false);
    // 箱子没被搜走：第9回合一发RPG轰在城北的哨所上，商业广场搬出一门迫击炮
    const s8 = through(start(), 8);
    const n9 = through(s8, 9);
    expect(hp(n9, POSTS[0])).toBeLessThan(hp(s8, POSTS[0]));
    expect(unit(n9, MORTAR)?.faction).toBe("alliance");
  });

  it("第6、7回合伞兵接着冒出来，乌伦见着了“双胞胎”；第8回合两辆防空卡车开进车库", () => {
    const s5 = through(start(), 5);
    for (const id of RAIDS) expect(unit(s5, id), id).toBeUndefined();
    const s6 = through(s5, 6);
    expect(unit(s6, RAIDS[0])?.faction).toBe("alliance");
    expect(unit(s6, RAIDS[1])).toBeUndefined();
    const s7 = through(s6, 7);
    expect(unit(s7, RAIDS[1])?.faction).toBe("alliance");
    expect(texts(s7)).toMatch(/双胞胎/);
    // 乌伦已经倒下，就没有这一段
    expect(texts(through(without(s6, UREN), 7))).not.toMatch(/双胞胎/);
    const s8 = through(s7, 8);
    for (const id of AA) expect(unit(s8, id)).toMatchObject({ faction: "raiders", defId: "aa_quad_truck" });
  });

  it("第9回合老白一行摸到电视台，小巷归了伞兵；第10回合无人机上线，第11回合炸掉车库，谁也占不回来", () => {
    const s9 = through(start(), 9);
    expect(unit(s9, NORTH)?.faction).toBe("alliance");
    for (const id of STRIKE) expect(unit(s9, id)?.faction, id).toBe("alliance");
    // 狂风坐在小巷深处遥控，不挪窝；小巷口归了伞兵，但没人堵着
    expect(unit(s9, S_KUANGFENG)?.anchor).toMatchObject({ radius: 0 });
    expect(hexDistance(unit(s9, S_KUANGFENG)!, ALLEY)).toBe(1);
    expect(tileAt(s9, ALLEY).owner).toBe("alliance");
    expect(s9.units.some(u => key(u) === key(ALLEY))).toBe(false);
    const s10 = through(s9, 10);
    expect(texts(s10)).toMatch(/连上了/);
    const s11 = advanceTurnAndIncome(s10);
    expect(s11.triggeredEvents).toContain("evt-dn-drone");
    expect(tileAt(s11, GARAGE)).toMatchObject({ owner: "alliance", razed: true });
    for (const id of AA) expect(hp(s11, id), id).toBeLessThan(hp(s10, id));
  });

  it("赶在无人机起飞之前冲进小巷：无人机没人接手，车库保住", () => {
    const s9 = through(start(), 9);
    const s = take(s9, ALLEY, POSTS[2]);
    expect(s.triggeredEvents).toContain("evt-dn-alley");
    const s11 = through(s, 11);
    for (const id of ["evt-dn-handoff", "evt-dn-drone"]) expect(s11.triggeredEvents).not.toContain(id);
    expect(texts(through(s, 10))).toMatch(/栽进了废墟/);
    expect(tileAt(s11, GARAGE)).toMatchObject({ owner: "raiders" });
    // 无人机已经上线后再冲进小巷，也来得及
    const late = take(through(start(), 10), ALLEY, POSTS[2]);
    const l11 = through(late, 11);
    expect(l11.triggeredEvents).not.toContain("evt-dn-drone");
    expect(l11.triggeredEvents).toContain("evt-dn-nodrone");
    expect(tileAt(l11, GARAGE).razed).toBeUndefined();
  });

  it("老玩家和硬核：落地的、之后冒出来的、摸进电视台的伞兵一档比一档多，多出来的也算进要消灭的名单", () => {
    const at9 = (d: Diff) => through(start(d), 9).units.filter(u => u.faction === "alliance");
    expect(at9("veteran").length).toBeGreaterThan(at9("rookie").length);
    expect(at9("hardcore").length).toBeGreaterThan(at9("veteran").length);
    const hunted = (d: Diff) => at9(d).filter(u => HUNTED.includes(u.uid)).length;
    expect(hunted("veteran")).toBeGreaterThan(hunted("rookie"));
    expect(hunted("hardcore")).toBeGreaterThan(hunted("veteran"));
    // 要消灭的支数不随难度变
    for (const d of ["veteran", "hardcore"] as const)
      expect(applyDifficulty(st, d).objectives.find(o => o.id === "obj-dn-hunt")?.minCount).toBe(HUNT_COUNT);
  });
});

describe("狂潮 · 迪隆和乌伦 · 西洲反空降搜捕：胜负", () => {
  // 端掉电台、第9回合把最先找到的八支伞兵小组打掉
  const radioDown = () => through(take(start(), RADIO, POSTS[0]), 9);
  const huntDown = (s: GameState, n: number) => without(s, ...HUNTED.filter(id => unit(s, id)).slice(0, n));

  it("端掉电台、消灭八支伞兵：车库丢了也还守着两处，撑过第12回合就赢；打够了也要撑满回合", () => {
    const s9 = radioDown();
    const s = huntDown(s9, HUNT_COUNT);
    expect(objectiveProgress(hunt, st, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids))
      .toMatchObject({ done: true, current: HUNT_COUNT, total: HUNT_COUNT });
    expect(advanceTurnAndIncome(s).outcome).toBe("ongoing");
    const s12 = through(s, 12);
    expect(s12.outcome).toBe("ongoing");
    expect(tileAt(s12, GARAGE).razed).toBe(true);
    expect(advanceTurnAndIncome(s12).outcome).toBe("victory");
  });

  it("只消灭了七支，撑过第12回合也判负", () => {
    const s = huntDown(radioDown(), HUNT_COUNT - 1);
    expect(objectiveProgress(hunt, st, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids))
      .toMatchObject({ done: false, current: HUNT_COUNT - 1 });
    const end = through(s, 13);
    expect(end.outcome).toBe("defeat");
    expect(end.outcomeReason).toMatch(/超时/);
  });

  it("工厂挨了航弹、车库挨了无人机，只剩弹药库：当场判负", () => {
    const s11 = through(huntDown(through(start(), 9), HUNT_COUNT), 11);
    expect(s11.outcome).toBe("defeat");
    expect(s11.outcomeReason).toMatch(/失守/);
  });

  it("工厂挨了航弹，伞兵再占下弹药库：当场判负", () => {
    const s5 = through(start(), 5);
    const lost = { ...s5, tiles: s5.tiles.map(t => key(t) === key(DEPOT) ? { ...t, owner: "alliance" as const } : t) };
    expect(advanceTurnAndIncome(lost).outcome).toBe("defeat");
  });
});
