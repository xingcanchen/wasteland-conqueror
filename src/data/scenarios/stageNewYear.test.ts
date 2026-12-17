import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, battleStars, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { factionDisplayName, playerCanRespawn } from "../../engine/sides";
import { STAGE_ORDER } from "../campaignCatalog";
import { ax } from "./mapBuilder";
import {
  STAGE_NEWYEAR_211 as newyear, STAGE_NEWYEAR_BREACH as BREACH, STAGE_NEWYEAR_EAST as EAST, STAGE_NEWYEAR_FORTY as FORTY,
  STAGE_NEWYEAR_PODS as PODS, STAGE_NEWYEAR_SOUTH as SOUTH,
} from "./stageNewYear211";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 224~227 章除夕夜袭长久农庄（224 的夜袭前夜写进开场，227 的善后写进胜利对白）
const CHAPTER_END = 227;
const GATE = ax(8, 3), DORM = ax(8, 5), SAVE = ax(6, 7);
const raiders = (s: GameState) => s.units.filter(u => u.faction === "raiders");
const tile = (c: { q: number; r: number }) => newyear.tiles.find(t => key(t) === key(c))!;
const ownerAt = (s: GameState, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!.owner;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "raiders"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};

describe("除夕夜袭：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits right after the battery plant", () => {
    expectStageContracts(newyear, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["banshou"] } });
    expect(newyear.era).toBe("211");
    expect(newyear.chapterRef).toMatch(/224~227/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-211-battery", "all-211-newyear");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(newyear, CHAPTER_END);
  });

  it("the north gate, the dormitory behind it and the save point by the south gate are ours; the snowfield north of the wall is theirs", () => {
    expect(tile(GATE)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "北墙大门" });
    expect(tile(DORM)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "未完工的宿舍楼" });
    expect(tile(SAVE)).toMatchObject({ terrain: "city", owner: "alliance", isKeyObjective: true, label: "存档点" });
    for (const t of newyear.tiles) expect(t.owner, key(t)).toBe(t.r <= 2 ? "raiders" : "alliance");
    // 北墙、南墙是废墟格（当掩体用，地图上画成混凝土围墙），大门在正中
    for (let col = 3; col <= 13; col++) for (const row of [3, 8]) {
      const t = newyear.tiles.find(x => key(x) === key(ax(col, row)))!;
      expect(t.terrain, `${col},${row}`).toBe(col === 8 ? "city" : "ruins");
    }
    // 没有避难所：不能复活，也没处征兵（玩家从存档点的休眠舱上线，按剧情到场）
    expect(newyear.tiles.some(t => t.terrain === "shelter")).toBe(false);
    expect(playerCanRespawn(newyear)).toBe(false);
    expect(newyear.unlockedUnitIds).toEqual([]);
    expect(newyear.enemyProduction ?? []).toEqual([]);
  });

  it("the guards (Banshou, Lyu Bei, raw recruits) and Weiba, Sisi start inside the walls; Gray Wolf's ten veteran squads start in the snow north of the wall", () => {
    const ours = newyear.units.filter(u => u.faction === "alliance");
    expect(ours.filter(u => u.generalId).map(u => u.generalId)).toEqual(["banshou", "lvbei", "weiba", "sisi"]);
    for (const u of ours) expect(u.r, u.uid).toBeGreaterThanOrEqual(3);
    // 警卫多是刚检阅完的新兵
    expect(ours.filter(u => !u.generalId && u.defId === "town_guard").map(u => u.uid)).toEqual(["ny-guard-w", "ny-sentry", "ny-guard-c"]);
    const start = raiders(createInitialGameState(newyear));
    expect(start).toHaveLength(10);
    for (const u of start) {
      expect(u.r, u.uid).toBeLessThanOrEqual(2);
      // 跟着狮牙一路杀过来的老兵
      expect(u.veterancy, u.uid).toBe(2);
    }
    expect(factionDisplayName(newyear, "raiders")).toBe("嚼骨部落 · 灰狼部");
    const enemy = allUnits(newyear).filter(u => u.faction !== "alliance");
    expect(new Set(enemy.map(u => u.defId))).toEqual(new Set(["raider_mob"]));
    // 灰狼本人在一公里外拿望远镜看，不上场
    expect(allUnits(newyear).some(u => /wolf/.test(u.uid))).toBe(false);
  });
});

describe("除夕夜袭：剧情和战局同步", () => {
  it("turn 1: the sentries on the tower are hit; turn 2: an RPG hits the gate and Banshou orders everyone back", () => {
    const s1 = createInitialGameState(newyear);
    expect(s1.triggeredEvents).toContain("evt-ny-wall");
    expect(unit(s1, "ny-sentry")!.hp).toBe(newyear.units.find(u => u.uid === "ny-sentry")!.hp - 40);
    expect(ownerAt(s1, GATE)).toBe("alliance");
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/把这帮畜生放进来打/);
    expect(ownerAt(s2, GATE)).toBe("alliance");
  });

  it("turn 3: the gate is blown open and falls to the raiders, who pour in; Wang Tuo circles to the south gate", () => {
    const s = through(createInitialGameState(newyear), 3);
    expect(ownerAt(s, GATE)).toBe("raiders");
    // 只丢大门，门里的工地和宿舍楼还在
    expect(ownerAt(s, DORM)).toBe("alliance");
    expect(ownerAt(s, ax(8, 4))).toBe("alliance");
    for (const uid of BREACH) expect(unit(s, uid)?.faction, uid).toBe("raiders");
    const wangtuo = unit(s, "ny-wangtuo")!;
    expect(wangtuo.faction).toBe("raiders");
    // 埋伏在南墙外的公路边，不进农庄
    expect(wangtuo.r).toBeGreaterThanOrEqual(9);
    expect(wangtuo.anchor).toMatchObject({ ...ax(11, 10), radius: 1 });
    expect(texts(s)).toMatch(/一群弱鸡/);
  });

  it("turn 4: a grenade up the dormitory stairs, Weiba charges in; turn 5: the pods at the save point open", () => {
    const s4 = through(createInitialGameState(newyear), 4);
    expect(texts(s4)).toMatch(/啊哒哒/);
    for (const uid of PODS) expect(unit(s4, uid), uid).toBeUndefined();
    const s5 = through(s4, 5);
    for (const uid of PODS) {
      const p = unit(s5, uid)!;
      expect(p.faction, uid).toBe("alliance");
      // 都在存档点旁边
      expect(Math.max(Math.abs(p.q - SAVE.q), Math.abs(p.r - SAVE.r), Math.abs(p.q + p.r - SAVE.q - SAVE.r)), uid).toBeLessThanOrEqual(1);
    }
    expect(unit(s5, "ny-quanshui")!.generalId).toBe("quanshui");
    expect(texts(s5)).toMatch(/策划是没有家人吗/);
  });

  it("turn 6: Gray Wolf throws in his last four squads; turn 7: the autocannon truck on the east slope tears them apart", () => {
    const s6 = through(createInitialGameState(newyear), 6);
    for (const uid of FORTY) {
      expect(unit(s6, uid)?.faction, uid).toBe("raiders");
      expect(unit(s6, uid)!.r, uid).toBeLessThanOrEqual(1);
    }
    expect(texts(s6)).toMatch(/信号弹/);
    const s7 = advanceTurnAndIncome(s6);
    expect(s7.triggeredEvents).toContain("evt-ny-aa");
    for (const uid of FORTY) expect(unit(s7, uid)!.hp, uid).toBe(unit(s6, uid)!.hp - 55);
    // 机炮只打掠夺者
    const aa = newyear.events!.find(e => e.id === "evt-ny-aa")!.bombard!;
    expect(aa.targetFactions).toEqual(["raiders"]);
    for (const uid of EAST) expect(unit(s7, uid)?.faction, uid).toBe("alliance");
    expect(unit(s7, "ny-wenzi")!.generalId).toBe("wenzi");
    expect(texts(s7)).toMatch(/破坏平衡性/);
  });

  it("turn 7: Chu Guang's truck comes up the south road; the rocket man falls and Wang Tuo surrenders on the spot", () => {
    const s = through(createInitialGameState(newyear), 7);
    for (const uid of SOUTH) expect(unit(s, uid)?.faction, uid).toBe("alliance");
    expect(unit(s, "ny-wt-rpg")).toBeUndefined();
    expect(unit(s, "ny-wangtuo")).toBeUndefined();
    expect(s.surrenderedUids).toContain("ny-wangtuo");
    expect(texts(s)).toMatch(/怎么就投了/);
    // 王陀已经被打掉：换一句，不再演投降
    const early = through(without(through(createInitialGameState(newyear), 3), "ny-wangtuo"), 7);
    expect(texts(early)).not.toMatch(/怎么就投了/);
    expect(texts(early)).toMatch(/收拾干净了/);
  });

  it("retaking the north gate after the truck arrives makes Gray Wolf and all his men surrender: victory", () => {
    const s7 = through(createInitialGameState(newyear), 7);
    expect(s7.outcome).toBe("ongoing");
    expect(progress(s7, "obj-ny-save")).toMatchObject({ done: false, waiting: true });
    const won = capture(s7, 8, 3);
    expect(won.triggeredEvents).toContain("evt-ny-wolf");
    expect(raiders(won)).toHaveLength(0);
    expect(won.combatLog.map(l => l.text).join("")).toMatch(/扔下武器投降/);
    expect(won.outcome).toBe("victory");
    expect(texts(won)).toMatch(/带他去见管理者大人/);
  });

  it("retaking the gate early is not enough on its own: Gray Wolf gives up once the truck has arrived", () => {
    const s5 = capture(through(createInitialGameState(newyear), 5), 8, 3);
    expect(s5.triggeredEvents).not.toContain("evt-ny-wolf");
    expect(s5.outcome).toBe("ongoing");
    expect(progress(s5, "obj-ny-gate")).toMatchObject({ done: false, waiting: true });
    const s7 = through(s5, 7);
    expect(s7.triggeredEvents).toContain("evt-ny-wolf");
    expect(s7.outcome).toBe("victory");
  });

  it("losing the save point loses at once; losing the dormitory does not; not retaking the gate in time loses", () => {
    const s = through(createInitialGameState(newyear), 4);
    const lost = advanceTurnAndIncome(owning(s, SAVE, "raiders"));
    expect(lost.outcome).toBe("defeat");
    expect(lost.outcomeReason).toMatch(/失守/);
    expect(advanceTurnAndIncome(owning(s, DORM, "raiders")).outcome).toBe("ongoing");
    const late = through(createInitialGameState(newyear), 13);
    expect(late.outcome).toBe("defeat");
    expect(late.outcomeReason).toMatch(/超时/);
  });

  it("optional: the dormitory still held and the last four squads cut down; surrendering does not count, and stars need a quick win", () => {
    expect(newyear.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-ny-dorm", "obj-ny-forty"]);
    const won = capture(through(createInitialGameState(newyear), 7), 8, 3);
    expect(progress(won, "obj-ny-dorm").done).toBe(true);
    // 机炮没打死的人跟着灰狼投降了，不算打垮
    expect(progress(won, "obj-ny-forty").done).toBe(false);
    expect(battleStars(won)).toBe(2);
    const s7 = through(createInitialGameState(newyear), 7);
    const allDown = capture(without(s7, ...FORTY), 8, 3);
    expect(progress(allDown, "obj-ny-forty").done).toBe(true);
    expect(battleStars(allDown)).toBe(3);
    // 宿舍楼丢了没夺回：2 星
    const dormLost = capture(owning(without(s7, ...FORTY), DORM, "raiders"), 8, 3);
    expect(dormLost.outcome).toBe("victory");
    expect(battleStars(dormLost)).toBe(2);
  });

  it("intro covers 224 (Gray Wolf's plan, Jixiang's whistle, the announcement); victory covers 226~227", () => {
    const intro = newyear.introDialogues!.map(l => l.text).join("");
    for (const word of [/灰狼/, /一百五十人/, /吉祥/, /哨子/, /敌袭/, /存档点被摧毁/, /击退入侵者/]) expect(intro).toMatch(word);
    const victory = newyear.victoryDialogues!.map(l => l.text).join("");
    for (const word of [/远溪镇/, /狮牙/, /黑蛇/, /坦克/, /阵亡二十五人/, /命只有一条/, /哨子/, /三枪/]) expect(victory).toMatch(word);
    const won = capture(through(createInitialGameState(newyear), 7), 8, 3);
    expect(texts(won)).toMatch(/抱头蹲着的王陀/);
    // 灰狼、王陀、吉祥、莱文没有立绘，只由旁白转述
    for (const name of ["灰狼", "王陀", "吉祥", "莱文", "嗷嗷芝麻糊"]) expect(allLines(newyear).some(l => l.speaker === name)).toBe(false);
  });
});

describe("除夕夜袭：难度", () => {
  it("rookie adds nothing; veteran and hardcore each add raiders in the snow north of the wall", () => {
    const extra = (d: "rookie" | "veteran" | "hardcore") => applyDifficulty(newyear, d).units.filter(u => /^ny-(vb|hb)-/.test(u.uid));
    expect(extra("rookie")).toHaveLength(0);
    expect(extra("veteran").map(u => u.uid)).toEqual(["ny-vb-1", "ny-vb-2", "ny-vb-3", "ny-vb-4"]);
    expect(extra("hardcore").map(u => u.uid)).toEqual(["ny-hb-1", "ny-hb-2", "ny-hb-3", "ny-hb-4", "ny-hb-5", "ny-hb-6"]);
    for (const d of ["veteran", "hardcore"] as const) for (const u of extra(d)) {
      expect(u).toMatchObject({ defId: "raider_mob", veterancy: 2 });
      expect(u.r, u.uid).toBeLessThanOrEqual(2);
    }
  });
});
