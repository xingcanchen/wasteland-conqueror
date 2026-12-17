import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import {
  advanceTurnAndIncome, battleStars, fastClearTurn, objectiveProgress, createInitialGameState, evaluateOutcome, getAvailablePlayerGenerals, moveUnit,
  respawnFallenUnit,
} from "./gameState";
import { applyDifficulty } from "./difficulty";
import { playerCanRespawn } from "./sides";
import { objectiveTag } from "../components/objectiveTag";
import { ALLY_GENERAL_IDS, DEFAULT_HQ_PROGRESSION, getEliteHpMultiplier, getGeneralRankHpBonus } from "./progression";
import type { ScenarioDef, ScenarioEventRule, ScenarioObjective, UnitInstance } from "./types";

const coord = { q: 1, r: 0 };
const unit = (uid: string, faction: UnitInstance["faction"] = "raiders"): UnitInstance => ({
  uid, faction, ...coord, defId: "scavenger_militia", hp: 50, maxHp: 50,
  morale: "normal", veterancy: 0, acted: true, hasMoved: true,
});
function scenario(objectives: ScenarioObjective[] = [], events: ScenarioEventRule[] = []): ScenarioDef {
  return {
    ...CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!, maxTurns: 3, objectives, events,
    tiles: [
      { q: 0, r: 0, terrain: "shelter", owner: "alliance", label: "测试基地" },
      { ...coord, terrain: "city", owner: "raiders", isKeyObjective: true },
      { q: 2, r: 0, terrain: "shelter", owner: "raiders" },
    ],
    units: [{ ...unit("player", "alliance"), q: 0, acted: false, hasMoved: false }, unit("enemy")],
  };
}
const capture: ScenarioObjective = { id: "capture", text: "占领", type: "capture", targetCoords: [coord] };
function outcome(sc: ScenarioDef, turn = 1, units = sc.units, tiles = sc.tiles, triggered: string[] = [], held: string[] = []) {
  return evaluateOutcome(sc, tiles, units, turn, [], 0, triggered, [], held);
}
const controlled = (sc: ScenarioDef) => sc.tiles.map((t) => ({ ...t, owner: sc.playerFaction }));

describe("scenario objectives", () => {
  it("keeps stages 1–3 ongoing at start and wins when their capture objectives are held", () => {
    // 只含夺控类主目标的关卡：全图归我方即胜利（第 1~3 关都属于这一类）
    const captureOnly = CAMPAIGN_SCENARIOS.filter((sc) =>
      sc.objectives.every((o) => o.optional || o.type === "capture")
    );
    expect(captureOnly.map((sc) => sc.id)).toEqual(
      expect.arrayContaining(["all-01-wetland-211", "all-02-bette-211", "all-03-brokensword-211"])
    );
    for (const sc of captureOnly) {
      expect(outcome(sc).outcome, sc.id).toBe("ongoing");
      // 带前置剧情的主要目标：全图在手也要等剧情事件发生才算赢（次要目标带前置不拦胜利）
      const required = sc.objectives.filter((o) => !o.optional);
      const gates = required.flatMap((o) => o.afterEventIds ?? []);
      if (gates.length) {
        expect(outcome(sc, 1, sc.units, controlled(sc)).outcome, sc.id).toBe("ongoing");
        const waiting = required.filter((o) => o.afterEventIds?.length)
          .map((o) => objectiveProgress(o, sc, controlled(sc), sc.units, 1, []));
        expect(waiting.every((p) => p.waiting && !p.done), sc.id).toBe(true);
      }
      expect(outcome(sc, 1, sc.units, controlled(sc), gates).outcome, sc.id).toBe("victory");
    }
    const sc = CAMPAIGN_SCENARIOS.find((x) => x.id === "all-03-brokensword-211")!;
    expect(advanceTurnAndIncome(createInitialGameState(sc)).outcome).toBe("ongoing");
  });

  it("protects only initially player-owned shelters, ahead of victory, with their label", () => {
    const sc = scenario([capture]);
    expect(outcome(sc).outcome).toBe("ongoing");
    const tiles = controlled(sc).map((t) => t.q === 0 ? { ...t, owner: "raiders" as const } : t);
    expect(outcome(sc, 1, sc.units, tiles)).toEqual({
      outcome: "defeat", outcomeReason: "核心基地 测试基地 已被敌军攻陷！",
    });
    sc.tiles[0].label = undefined;
    expect(outcome(sc, 1, sc.units, tiles).outcomeReason).toContain("避难所");
  });

  it("counts a wipe-out as defeat when no own shelter is left to respawn at, even with points and a full pool", () => {
    // 复活只能在自己的避难所上线；没有避难所的关（第 27 关）复活点照常累积，也不能拖着不判负
    const pool = [{ uid: "player", defId: "scavenger_militia", veterancy: 0 as const, respawnCostPoints: 1, respawnCostCoins: 0 }];
    const enemyOnly = [unit("enemy")];
    const sc = scenario([capture]);
    expect(evaluateOutcome(sc, sc.tiles, enemyOnly, 2, pool, 3).outcome).toBe("ongoing");
    // 敌方的避难所打下来也能用来复活，所以“没有避难所”要连敌方的一起去掉
    const noShelter = { ...sc, tiles: sc.tiles.map((t) => t.terrain === "shelter" ? { ...t, terrain: "city" as const } : t) };
    expect(evaluateOutcome(noShelter, noShelter.tiles, enemyOnly, 2, pool, 3)).toMatchObject({ outcome: "defeat" });
    expect(evaluateOutcome(noShelter, noShelter.tiles, [...enemyOnly, { ...unit("p2", "alliance"), q: 0 }], 2, pool, 3).outcome).toBe("ongoing");
    // 没有避难所：界面不显示复活点，回合战报也不写“+1 复活点”
    expect(playerCanRespawn(sc)).toBe(true);
    expect(playerCanRespawn(noShelter)).toBe(false);
    for (const s of [sc, noShelter]) {
      let st = createInitialGameState(s);
      for (let i = 0; i < 3; i++) st = advanceTurnAndIncome(st);
      expect(st.combatLog.some((l) => l.text.includes("复活点")), s === sc ? "有避难所" : "没有避难所").toBe(s === sc);
    }
  });

  it("only 404's players respawn: a side-line player (the Legion) cannot, even on a shelter it holds", () => {
    const sc = scenario([capture]);
    const legion: ScenarioDef = {
      ...sc, playerFaction: "legion", hostileFactions: ["raiders"],
      tiles: sc.tiles.map((t) => t.q === 0 ? { ...t, owner: "legion" as const } : t),
      units: [{ ...unit("player", "legion"), q: 0, acted: false, hasMoved: false }, unit("enemy")],
    };
    expect(playerCanRespawn(legion)).toBe(false);
    const pool = [{ uid: "fallen", defId: "scavenger_militia", veterancy: 0 as const, respawnCostPoints: 1, respawnCostCoins: 0 }];
    const start = createInitialGameState(legion);
    const empty = { ...start, units: start.units.filter((u) => u.uid !== "player"), fallenRespawnPool: pool,
      resources: { ...start.resources, coins: 999, respawnPoints: 9 } };
    expect(respawnFallenUnit(empty, "fallen", { q: 0, r: 0 })).toBe(empty);
    expect(evaluateOutcome(legion, legion.tiles, [unit("enemy")], 2, pool, 9).outcome).toBe("defeat");
  });

  it("uses explicit coordinates instead of key flags; retains legacy behavior only without objectives", () => {
    const sc = scenario([{ ...capture, targetCoords: [{ q: 2, r: 0 }] }]);
    const tiles = sc.tiles.map((t) => t.q === 1 ? { ...t, owner: sc.playerFaction } : t);
    expect(outcome(sc, 1, sc.units, tiles).outcome).toBe("ongoing");
    expect(outcome({ ...sc, objectives: [] }, 1, sc.units, tiles).outcome).toBe("victory");
  });

  it("ignores optional goals; with only optional goals it falls back to key objective tiles", () => {
    const optional = { ...capture, id: "optional", optional: true, targetCoords: [{ q: 2, r: 0 }] };
    const sc = scenario([capture, optional]);
    const tiles = sc.tiles.map((t) => t.q === 1 ? { ...t, owner: sc.playerFaction } : t);
    expect(outcome(sc, 1, sc.units, tiles).outcome).toBe("victory");
    // 只有次要目标时，退回“全部关键格归我方”规则：此处唯一关键格 (1,0) 已归我方
    expect(outcome({ ...sc, objectives: [optional] }, 1, sc.units, tiles).outcome).toBe("victory");
    expect(outcome({ ...sc, objectives: [optional] }).outcome).toBe("ongoing");
  });

  it("waits through the full last survival turn, requires mixed goals, and fails when a held point is lost", () => {
    const survive: ScenarioObjective = { id: "survive", text: "坚守", type: "survive", targetCoords: [{ q: 0, r: 0 }] };
    const sc = scenario([survive, capture]);
    expect(outcome(sc, 3, sc.units, controlled(sc)).outcome).toBe("ongoing");
    expect(outcome(sc, 4, sc.units, controlled(sc)).outcome).toBe("victory");
    expect(outcome(sc, 4).outcome).toBe("defeat");
    const onlySurvive = scenario([{ ...survive, targetCoords: undefined }]);
    expect(outcome(onlySurvive, 4).outcome).toBe("victory");
    const citySurvive = scenario([{ ...survive, targetCoords: [coord] }]);
    expect(outcome(citySurvive).outcome).toBe("defeat");
    expect(outcome(scenario([capture]), 4).outcome).toBe("defeat");
  });

  it("requires all elimination targets including pending event reinforcements", () => {
    const sc = scenario([{ id: "kill", text: "歼灭", type: "eliminate", targetUnitUids: ["enemy", "reinforcement"] }], [
      { id: "spawn", trigger: "turn", turn: 2, dialogues: [], spawnUnits: [{ ...unit("reinforcement"), q: 2 }] },
    ]);
    const alive = sc.units.filter((u) => u.faction === sc.playerFaction);
    expect(outcome(sc, 1, alive).outcome).toBe("ongoing");
    const next = advanceTurnAndIncome({ ...createInitialGameState(sc), units: alive });
    expect(next.outcome).toBe("ongoing");
    expect(next.units.some((u) => u.uid === "reinforcement")).toBe(true);
    const afterKill = advanceTurnAndIncome({ ...next, units: alive });
    expect(afterKill.outcome).toBe("victory");
    expect(outcome(sc, 2, alive, sc.tiles, ["spawn"]).outcome).toBe("victory");
    expect(outcome(sc, 2, [...alive, { ...unit("enemy"), faction: "alliance" }], sc.tiles, ["spawn"]).outcome).toBe("ongoing");
    sc.objectives[0].targetUnitUids = ["unknown"];
    expect(outcome(sc, 2, alive).outcome).toBe("ongoing");
  });

  it("counts an elimination with minCount as done once that many targets are gone", () => {
    // 满城乱窜的伞兵小组：打掉至少这么多支就算达成，剩下的跑了不追究
    const kill: ScenarioObjective = { id: "kill", text: "至少打掉两支", type: "eliminate", targetUnitUids: ["enemy", "b", "c"], minCount: 2 };
    const sc = scenario([kill]);
    sc.units = [...sc.units, { ...unit("b"), q: 2 }, { ...unit("c"), q: 0, r: 1 }];
    const player = sc.units.filter((u) => u.faction === sc.playerFaction);
    const left = (...uids: string[]) => [...player, ...sc.units.filter((u) => uids.includes(u.uid))];
    expect(objectiveProgress(kill, sc, sc.tiles, sc.units, 1, [])).toMatchObject({ done: false, current: 0, total: 2 });
    expect(objectiveProgress(kill, sc, sc.tiles, left("b", "c"), 1, [])).toMatchObject({ done: false, current: 1, total: 2 });
    expect(outcome(sc, 1, left("b", "c")).outcome).toBe("ongoing");
    expect(objectiveProgress(kill, sc, sc.tiles, left("c"), 1, [])).toMatchObject({ done: true, current: 2, total: 2 });
    expect(outcome(sc, 1, left("c")).outcome).toBe("victory");
    // 比名单还多的 minCount 按全部消灭算
    const all = { ...kill, minCount: 9 };
    expect(objectiveProgress(all, sc, sc.tiles, left("c"), 1, [])).toMatchObject({ done: false, total: 3 });
    expect(objectiveProgress(all, sc, sc.tiles, player, 1, [])).toMatchObject({ done: true, total: 3 });
  });

  it("counts a capture with minCount as done once that many of its sites are held", () => {
    // 军列上两门炮至少砸掉一门：占下其中一处就算达成；不写 minCount 的照旧要全部占下
    const two = { q: 2, r: 0 };
    const guns: ScenarioObjective = { id: "guns", text: "两门炮至少砸掉一门", type: "capture", targetCoords: [coord, two], minCount: 1 };
    const sc = scenario([guns]);
    const take = (...cs: { q: number; r: number }[]) => sc.tiles.map((t) => cs.some((c) => c.q === t.q && c.r === t.r) ? { ...t, owner: sc.playerFaction } : t);
    expect(objectiveProgress(guns, sc, sc.tiles, sc.units, 1, [])).toMatchObject({ done: false, current: 0, total: 1 });
    expect(objectiveProgress(guns, sc, take(two), sc.units, 1, [])).toMatchObject({ done: true, current: 1, total: 1 });
    expect(outcome(sc, 1, sc.units, take(two)).outcome).toBe("victory");
    expect(objectiveProgress(guns, sc, take(coord, two), sc.units, 1, [])).toMatchObject({ done: true, current: 1, total: 1 });
    const all = { ...guns, minCount: undefined };
    expect(objectiveProgress(all, sc, take(two), sc.units, 1, [])).toMatchObject({ done: false, current: 1, total: 2 });
    expect(objectiveProgress({ ...guns, minCount: 9 }, sc, take(two), sc.units, 1, [])).toMatchObject({ done: false, total: 2 });
  });

  it("does not count enemies that surrendered or fled in a story event as eliminated", () => {
    const kill: ScenarioObjective = { id: "kill", text: "在卡车逃走之前，留下一辆", type: "eliminate", targetUnitUids: ["enemy"], optional: true };
    const win: ScenarioObjective = { id: "win", text: "夺回广场", type: "capture", targetCoords: [coord] };
    const flee = scenario([win, kill], [
      { id: "flee", trigger: "turn", turn: 2, dialogues: [{ speaker: "旁白", text: "掠夺者开着卡车跑了。" }], surrenderFactions: ["raiders"] },
    ]);
    const start = createInitialGameState(flee);
    const fled = advanceTurnAndIncome(start);
    expect(fled.units.some((u) => u.uid === "enemy")).toBe(false);
    expect(fled.surrenderedUids).toContain("enemy");
    expect(objectiveProgress(kill, flee, fled.tiles, fled.units, fled.turn, fled.triggeredEvents, fled.surrenderedUids).done).toBe(false);
    // 打掉了才算：同样跑掉之前就被消灭的，照常完成
    const killed = { ...start, units: start.units.filter((u) => u.uid !== "enemy") };
    expect(objectiveProgress(kill, flee, killed.tiles, killed.units, killed.turn, killed.triggeredEvents, killed.surrenderedUids).done).toBe(true);
    // 结算星级时同样不算：主目标完成、敌人跑了，次要目标没做到只给 2 星
    const won = { ...fled, tiles: controlled(flee) };
    expect(battleStars(won)).toBe(2);
    expect(battleStars({ ...killed, tiles: controlled(flee) })).toBe(3);
    // 撤离战场（withdraw）也一样
    const withdraw = scenario([win, kill], [
      { id: "leave", trigger: "turn", turn: 2, dialogues: [{ speaker: "旁白", text: "敌人撤走了。" }], withdrawUnitUids: ["enemy"] },
    ]);
    const left = advanceTurnAndIncome(createInitialGameState(withdraw));
    expect(objectiveProgress(kill, withdraw, left.tiles, left.units, left.turn, left.triggeredEvents, left.surrenderedUids).done).toBe(false);
    // 必须歼灭的目标跑了，就不能靠它取胜
    const mustKill = scenario([{ ...kill, optional: false }], flee.events);
    const after = advanceTurnAndIncome(createInitialGameState(mustKill));
    expect(after.outcome).toBe("ongoing");
  });

  it("awards three stars for survive stages and requires optional objectives", () => {
    const survive: ScenarioObjective = { id: "survive", text: "坚守", type: "survive" };
    const optional: ScenarioObjective = { ...capture, id: "opt", optional: true };
    const hold = scenario([survive]);
    expect(battleStars({ ...createInitialGameState(hold), turn: 4 })).toBe(3);
    const timed = scenario([capture]);
    expect(battleStars({ ...createInitialGameState(timed), turn: 2 })).toBe(3);
    expect(battleStars({ ...createInitialGameState(timed), turn: 3 })).toBe(2);
    const withOptional = scenario([survive, optional]);
    const st = { ...createInitialGameState(withOptional), turn: 4 };
    expect(battleStars(st)).toBe(2);
    expect(battleStars({ ...st, tiles: controlled(withOptional) })).toBe(3);
  });

  it("the three-star deadline never falls before the story lets the battle be won", () => {
    // 上限 3 回合，65% 是第 2 回合；主要目标要等第 3 回合（经由前置链）的剧情，第 3 回合赢也给三星
    const gated = scenario([{ ...capture, afterEventIds: ["late"] }], [
      { id: "early", trigger: "turn", turn: 1, dialogues: [] },
      { id: "late", trigger: "turn", turn: 3, afterEventIds: ["early"], dialogues: [] },
    ]);
    expect(fastClearTurn(gated)).toBe(3);
    expect(battleStars({ ...createInitialGameState(gated), turn: 3 })).toBe(3);
    // 要歼灭的敌人第 3 回合才随剧情上场，同理
    const spawned = scenario([{ id: "kill", text: "歼灭", type: "eliminate", targetUnitUids: ["boss"] }], [
      { id: "boss-in", trigger: "turn", turn: 3, dialogues: [], spawnUnits: [{ ...unit("boss"), q: 2 }] },
    ]);
    expect(fastClearTurn(spawned)).toBe(3);
    // 南坡阻击：主要目标等第 8 回合的火箭弹，上限 10 回合；第 8 回合打完全部目标要能拿三星
    const slope = CAMPAIGN_SCENARIOS.find(s => s.id === "all-212-southslope")!;
    expect(fastClearTurn(slope)).toBeGreaterThanOrEqual(8);
    // 每一关剧情允许赢的最早回合都在回合上限之内，三星拿得到
    for (const s of CAMPAIGN_SCENARIOS) expect(fastClearTurn(s), s.id).toBeLessThanOrEqual(s.maxTurns);
  });

  it("applies HQ upgrades to event reinforcements and reserves their generals", () => {
    const general = Object.values(GENERAL_DEFS).find((g) => g.faction === "alliance" && !ALLY_GENERAL_IDS.has(g.id))!;
    const elite = Object.values(UNIT_DEFS).find((d) => d.isElite)!;
    const reinforcement: UnitInstance = { ...unit("hero", "alliance"), generalId: general.id, defId: elite.id,
      hp: elite.maxHp, maxHp: elite.maxHp, q: 2 };
    const sc = { ...scenario([capture], [{ id: "arrive", trigger: "turn", turn: 2, dialogues: [], spawnUnits: [reinforcement] }]),
      allowedGeneralIds: [general.id] };
    const hq = { ...DEFAULT_HQ_PROGRESSION, generalRanks: { [general.id]: 5 as const }, eliteLevels: { [elite.id]: 5 } };
    const start = createInitialGameState(sc, hq);
    expect(getAvailablePlayerGenerals(start)).not.toContain(general.id);
    const next = advanceTurnAndIncome(start);
    const hero = next.units.find((u) => u.uid === "hero")!;
    expect(hero.generalRank).toBe(5);
    expect(hero.eliteLevel).toBe(5);
    expect(hero.maxHp).toBe(Math.round(elite.maxHp * getEliteHpMultiplier(5)) + getGeneralRankHpBonus(5));
  });

  it("queues victory dialogues once, only at the moment of victory", () => {
    const line = { speaker: "旁白", text: "胜利对白" };
    const sc = { ...scenario([capture]), victoryDialogues: [line] };
    sc.units = [sc.units[0]];
    const start = createInitialGameState(sc);
    expect(start.pendingDialogues).not.toContain(line);
    const won = moveUnit(start, "player", coord);
    expect(won.outcome).toBe("victory");
    expect(won.pendingDialogues.filter((d) => d === line)).toHaveLength(1);
    // 已经胜利后的结算不再重复追加
    const again = advanceTurnAndIncome({ ...won, outcome: "victory" });
    expect(again.pendingDialogues.filter((d) => d === line).length).toBeLessThanOrEqual(1);
  });
});

describe("scenario events", () => {
  it("bombards coordinates once, filters factions, removes kills, and has no combat rewards", () => {
    const sc = scenario([capture], [{ id: "bomb", trigger: "turn", turn: 2, dialogues: [],
      bombard: { coords: [coord, coord], damage: 30, targetFactions: ["raiders"] } }]);
    sc.units.push({ ...unit("friend", "alliance") }, { ...unit("doomed"), hp: 10 });
    const initial = createInitialGameState(sc);
    const next = advanceTurnAndIncome(initial);
    expect(next.units.find((u) => u.uid === "enemy")?.hp).toBe(20);
    expect(next.units.find((u) => u.uid === "friend")?.hp).toBe(50);
    expect(next.units.some((u) => u.uid === "doomed")).toBe(false);
    expect(next.units.find((u) => u.uid === "player")?.hp).toBe(50);
    expect(next.fallenRespawnPool).toEqual([]);
    expect(next.earnedMerit).toBe(0);
    expect(initial.units.find((u) => u.uid === "enemy")?.hp).toBe(50);
    const repeated = advanceTurnAndIncome({ ...next, turn: 1 });
    expect(repeated.units.find((u) => u.uid === "enemy")?.hp).toBe(20);
    sc.events![0].bombard!.targetFactions = undefined;
    sc.events![0].bombard!.damage = 100;
    const unfiltered = advanceTurnAndIncome(createInitialGameState(sc));
    expect(unfiltered.units.map((u) => u.uid)).toEqual(["player"]);
    // 我方被剧本打击击毁的单位与战斗阵亡一样进入复活池
    expect(unfiltered.fallenRespawnPool.map((f) => f.uid)).toEqual(["friend"]);
  });

  it("bombards named units wherever they have moved", () => {
    const sc = scenario([capture], [{ id: "named", trigger: "turn", turn: 2, dialogues: [],
      bombard: { coords: [], damage: 100, targetFactions: ["raiders"], targetUnitUids: ["enemy"] } }]);
    const moved = createInitialGameState(sc);
    const next = advanceTurnAndIncome({ ...moved, units: moved.units.map((u) => u.uid === "enemy" ? { ...u, q: 3, r: 2 } : u) });
    expect(next.units.some((u) => u.uid === "enemy")).toBe(false);
    expect(next.units.some((u) => u.uid === "player")).toBe(true);
  });

  it("applies capture bombardment before evaluating victory or defeat", () => {
    const sc = scenario([capture], [{ id: "capture-bomb", trigger: "capture", coord, dialogues: [],
      bombard: { coords: [coord], damage: 100 } }]);
    sc.units = [sc.units[0]];
    const next = moveUnit(createInitialGameState(sc), "player", coord);
    expect(next.triggeredEvents).toContain("capture-bomb");
    // 占领者被炸毁并进入复活池（仍可复活，不算全军覆没）；该格已归我方，夺控目标达成
    expect(next.units.some((u) => u.uid === "player")).toBe(false);
    expect(next.fallenRespawnPool.map((f) => f.uid)).toEqual(["player"]);
    expect(next.outcome).toBe("victory");
  });

  it("combines UID and general defections and resets only affected units", () => {
    const sc = scenario([capture], [{ id: "defect", trigger: "turn", turn: 2, dialogues: [],
      defectGeneralId: "test-general", defectUnitUids: ["enemy"], defectToFaction: "alliance" }]);
    sc.units.push({ ...unit("general"), generalId: "test-general" }, unit("untouched"));
    const next = advanceTurnAndIncome(createInitialGameState(sc));
    for (const uid of ["enemy", "general"]) {
      expect(next.units.find((u) => u.uid === uid)).toMatchObject({ faction: "alliance", acted: false, hasMoved: false });
    }
    expect(next.units.find((u) => u.uid === "untouched")?.faction).toBe("raiders");
    expect(sc.units.find((u) => u.uid === "enemy")?.faction).toBe("raiders");
  });

  it("skips a scheduled reinforcement once a cancelling event has happened", () => {
    const wave = { ...unit("wave"), q: 2, acted: false, hasMoved: false };
    const sc = scenario([capture], [
      { id: "give-up", trigger: "capture", coord, dialogues: [], surrenderUnitUids: ["enemy"] },
      { id: "wave", trigger: "turn", turn: 2, dialogues: [{ speaker: "旁白", text: "增援到了" }], spawnUnits: [wave], unlessEventIds: ["give-up"] },
    ]);
    sc.objectives = [{ id: "hold", text: "坚守", type: "survive", targetCoords: [{ q: 0, r: 0 }] }];
    sc.maxTurns = 5;
    sc.units = [sc.units[0], { ...unit("enemy"), q: 2 }];
    const ontime = advanceTurnAndIncome(createInitialGameState(sc));
    expect(ontime.triggeredEvents).toContain("wave");
    expect(ontime.units.some((u) => u.uid === "wave")).toBe(true);
    const early = advanceTurnAndIncome(moveUnit(createInitialGameState(sc), "player", coord));
    expect(early.triggeredEvents).toContain("give-up");
    expect(early.triggeredEvents).not.toContain("wave");
    expect(early.units.some((u) => u.uid === "wave")).toBe(false);
  });

  it("a hold-until-story objective wins once its story events happen, without waiting for the turn limit, and still loses at once if the ground falls", () => {
    const hold: ScenarioObjective = { id: "hold", text: "守住宿舍楼", type: "survive", targetCoords: [coord], untilEventIds: ["relief"] };
    const sc = scenario([hold]);
    sc.maxTurns = 10;
    const ours = sc.tiles.map((t) => (t.q === coord.q && t.r === coord.r ? { ...t, owner: sc.playerFaction } : t));
    // 剧情还没到：守着也不算赢，也不提前判超时
    expect(outcome(sc, 2, sc.units, ours).outcome).toBe("ongoing");
    expect(objectiveProgress(hold, sc, ours, sc.units, 2, [])).toMatchObject({ done: false, waiting: true, current: 1, total: 1 });
    // 剧情一到就赢，不用撑满 10 回合
    expect(outcome(sc, 3, sc.units, ours, ["relief"]).outcome).toBe("victory");
    // 剧情发生之前失守立刻判负
    expect(outcome(sc, 2, sc.units, sc.tiles).outcome).toBe("defeat");
    // 剧情发生那一刻还守着、已经记下的：反攻阶段再丢点不判负，目标也不会退回未完成
    expect(outcome(sc, 4, sc.units, sc.tiles, ["relief"], ["hold"]).outcome).toBe("victory");
    expect(objectiveProgress(hold, sc, sc.tiles, sc.units, 4, ["relief"], [], ["hold"])).toMatchObject({ done: true, current: 1, total: 1 });
    const twoGoals = { ...scenario([hold, capture]), maxTurns: 10 };
    expect(outcome(twoGoals, 4, twoGoals.units, twoGoals.tiles, ["relief"], ["hold"]).outcome).toBe("ongoing");
    // 没记下（剧情发生时已经丢了）的照样判负
    expect(outcome(sc, 4, sc.units, sc.tiles, ["relief"]).outcome).toBe("defeat");
    // 真打一遍：剧情事件触发时据点在手就记下，之后被夺走也不判负；触发时不在手就不记
    const story: ScenarioEventRule = { id: "relief", trigger: "turn", turn: 2, dialogues: [{ speaker: "旁白", text: "援军到了" }] };
    const live = { ...scenario([hold, capture], [story]), maxTurns: 10 };
    const heldStart = { ...createInitialGameState(live), tiles: ours.map((t) => (t.q === coord.q && t.r === coord.r ? { ...t, isKeyObjective: false } : t)) };
    const afterStory = advanceTurnAndIncome(heldStart);
    expect(afterStory.triggeredEvents).toContain("relief");
    expect(afterStory.heldObjectiveIds).toEqual(["hold"]);
    const optionalHold = { ...scenario([{ ...hold, optional: true }, capture], [story]), maxTurns: 10 };
    const lostBefore = advanceTurnAndIncome(createInitialGameState(optionalHold));
    expect(lostBefore.triggeredEvents).toContain("relief");
    expect(lostBefore.heldObjectiveIds ?? []).toEqual([]);
    // 全程坚守：不用撑满回合，但任何时候丢了都判负
    const whole: ScenarioObjective = { id: "whole", text: "别让它们冲进图书馆", type: "survive", targetCoords: [coord], wholeBattle: true };
    const lib = { ...scenario([whole, { ...capture, targetCoords: [{ q: 2, r: 0 }] }]), maxTurns: 10 };
    const libOurs = lib.tiles.map((t) => (t.q === coord.q && t.r === coord.r ? { ...t, owner: lib.playerFaction } : t));
    expect(outcome(lib, 3, lib.units, libOurs).outcome).toBe("ongoing");
    expect(outcome(lib, 3, lib.units, lib.tiles).outcome).toBe("defeat");
    expect(outcome(lib, 3, lib.units, controlled(lib)).outcome).toBe("victory");
    expect(objectiveTag(whole, 10)).toBe("主要 · 坚守");
    // 目标栏不写“坚守至第10回合”
    expect(objectiveTag(hold, sc.maxTurns)).toBe("主要 · 坚守");
    expect(objectiveTag({ ...hold, untilEventIds: undefined }, sc.maxTurns)).toBe("主要 · 坚守至第10回合");
  });

  it("a hold objective with minCount only needs that many of its sites (two gun positions, keep at least one)", () => {
    const a = { q: 1, r: 0 }, b = { q: 2, r: 0 };
    const guns: ScenarioObjective = { id: "guns", text: "至少守住一处炮兵阵地", type: "survive", targetCoords: [a, b], minCount: 1, untilEventIds: ["relief"] };
    const sc = { ...scenario([guns]), maxTurns: 10 };
    sc.tiles = [sc.tiles[0], { ...a, terrain: "city", owner: "alliance", isKeyObjective: true }, { ...b, terrain: "city", owner: "alliance", isKeyObjective: true }];
    const lose = (...cs: { q: number; r: number }[]) => sc.tiles.map((t) => (cs.some((c) => c.q === t.q && c.r === t.r) ? { ...t, owner: "raiders" as const } : t));
    // 丢一处不判负，剧情到了照样赢
    expect(outcome(sc, 3, sc.units, lose(a)).outcome).toBe("ongoing");
    expect(outcome(sc, 3, sc.units, lose(b), ["relief"]).outcome).toBe("victory");
    expect(objectiveProgress(guns, sc, lose(a), sc.units, 3, ["relief"])).toMatchObject({ done: true, current: 1, total: 1 });
    // 两处都丢了才判负
    expect(outcome(sc, 3, sc.units, lose(a, b)).outcome).toBe("defeat");
    // 不写 minCount 的照旧：丢一处就判负
    const strict = { ...sc, objectives: [{ ...guns, minCount: undefined }] };
    expect(outcome(strict, 3, strict.units, lose(a)).outcome).toBe("defeat");
    // 真打一遍：剧情发生那一刻只剩一处也记为守住
    const live = { ...sc, objectives: [guns], events: [{ id: "relief", trigger: "turn" as const, turn: 2, dialogues: [{ speaker: "旁白", text: "援军到了" }] }] };
    const after = advanceTurnAndIncome({ ...createInitialGameState(live), tiles: lose(a) });
    expect(after.heldObjectiveIds).toEqual(["guns"]);
    expect(after.outcome).toBe("victory");
  });

  it("a protect objective with minCount is a casualty cap: lose more than allowed and it is a defeat", () => {
    const own = (uid: string) => ({ ...unit(uid, "alliance"), q: 0 });
    const squads = ["p1", "p2", "p3", "p4"];
    const cap: ScenarioObjective = { id: "cap", text: "四支部队至少保住三支", type: "protect", targetUnitUids: squads, minCount: 3 };
    const sc = scenario([capture, cap]);
    sc.units = [...squads.map(own), unit("enemy")];
    const alive = (...dead: string[]) => sc.units.filter((u) => !dead.includes(u.uid));
    expect(outcome(sc, 1, alive()).outcome).toBe("ongoing");
    // 丢一支还够数，照样能赢
    expect(outcome(sc, 1, alive("p1")).outcome).toBe("ongoing");
    expect(objectiveProgress(cap, sc, sc.tiles, alive("p1"), 1)).toMatchObject({ done: true, current: 3, total: 4 });
    expect(outcome(sc, 1, alive("p1"), controlled(sc)).outcome).toBe("victory");
    // 丢两支凑不够三支：当场判负，拿下了目标也一样
    const lost = outcome(sc, 1, alive("p1", "p2"), controlled(sc));
    expect(lost.outcome).toBe("defeat");
    expect(lost.outcomeReason).toMatch(/凑不够/);
    // 剧情增援也算在里面：还没开来时不算阵亡，开来之后没了才算
    const late: ScenarioObjective = { ...cap, targetUnitUids: [...squads, "late"], minCount: 4 };
    const withLate = { ...sc, objectives: [capture, late], events: [{ id: "arrive", trigger: "turn" as const, turn: 5, dialogues: [], spawnUnits: [own("late")] }] };
    expect(outcome(withLate, 1, alive("p1")).outcome).toBe("ongoing");
    expect(outcome(withLate, 6, alive("p1"), withLate.tiles, ["arrive"]).outcome).toBe("defeat");
    // 同一支部队另有“不能倒下”的保护：它一倒就判负，按那条报原因
    const chief: ScenarioObjective = { id: "chief", text: "主将不能倒下", type: "protect", targetUnitUids: ["p1"] };
    const both = { ...sc, objectives: [capture, cap, chief] };
    expect(outcome(both, 1, alive("p1")).outcomeReason).toBe("必须保住的部队阵亡了！");
    expect(outcome(both, 1, alive("p2")).outcome).toBe("ongoing");
    // 不写 minCount 的照旧：丢一支就判负
    const strict = { ...sc, objectives: [capture, { ...cap, minCount: undefined }] };
    expect(outcome(strict, 1, alive("p4")).outcome).toBe("defeat");
  });

  it("a hold objective that only has a story prerequisite still has to last the full turn limit", () => {
    const hold: ScenarioObjective = { id: "hold", text: "撑到第10回合结束", type: "survive", targetCoords: [coord], afterEventIds: ["boarded"] };
    const sc = scenario([hold]);
    sc.maxTurns = 10;
    const ours = sc.tiles.map((t) => (t.q === coord.q && t.r === coord.r ? { ...t, owner: sc.playerFaction } : t));
    // 前置剧情发生了也不提前赢
    expect(outcome(sc, 9, sc.units, ours, ["boarded"]).outcome).toBe("ongoing");
    expect(objectiveProgress(hold, sc, ours, sc.units, 9, ["boarded"])).toMatchObject({ done: false, current: 8, total: 10 });
    expect(outcome(sc, 11, sc.units, ours, ["boarded"]).outcome).toBe("victory");
    expect(objectiveTag(hold, sc.maxTurns)).toBe("主要 · 坚守至第10回合");
    // 奇点城之夜：伽恩第 9 回合登舰，不许在那一回合就结算胜利
    const night = CAMPAIGN_SCENARIOS.find((x) => x.id === "all-16-singularity-213")!;
    for (const d of ["rookie", "veteran", "hardcore"] as const) {
      let s = createInitialGameState(applyDifficulty(night, d));
      while (s.turn < night.maxTurns && s.outcome === "ongoing") {
        s = advanceTurnAndIncome(s);
        expect(s.outcome, `${d} turn ${s.turn}`).not.toBe("victory");
      }
    }
  });

  it("a story event can hand a stronghold to the enemy (a gate blown open), leaving the units there in place", () => {
    const sc = scenario([capture], [{ id: "gate-blown", trigger: "turn", turn: 2, dialogues: [{ speaker: "旁白", text: "大门被炸开了" }],
      seizeTiles: { coords: [{ q: 0, r: 0 }, coord], faction: "raiders" } }]);
    sc.tiles = sc.tiles.map((t) => ({ ...t, owner: "alliance" as const }));
    sc.tiles[0] = { ...sc.tiles[0], terrain: "city" };
    sc.maxTurns = 5;
    const start = createInitialGameState(sc);
    expect(start.tiles.find((t) => t.q === 1 && t.r === 0)?.owner).toBe("alliance");
    const s = advanceTurnAndIncome(start);
    expect(s.triggeredEvents).toContain("gate-blown");
    expect(s.tiles.find((t) => t.q === 0 && t.r === 0)?.owner).toBe("raiders");
    expect(s.tiles.find((t) => t.q === 1 && t.r === 0)?.owner).toBe("raiders");
    // 只改点名的格子，不扩张领地
    expect(s.tiles.find((t) => t.q === 2 && t.r === 0)?.owner).toBe("alliance");
    expect(s.units.find((u) => u.uid === "player")).toBeDefined();
  });

  it("a stronghold razed by a story event stays lost: walking back in does not take it back", () => {
    const base: ScenarioObjective = { id: "base", text: "守住基地", type: "survive", targetCoords: [{ q: 0, r: 0 }] };
    const sc = scenario([base], [{ id: "bombed", trigger: "turn", turn: 2, dialogues: [{ speaker: "旁白", text: "工厂被炸平了" }],
      seizeTiles: { coords: [coord], faction: "raiders", raze: true } }]);
    sc.tiles = sc.tiles.map((t) => ({ ...t, owner: "alliance" as const }));
    sc.units = sc.units.filter((u) => u.uid !== "enemy");
    sc.maxTurns = 5;
    let s = advanceTurnAndIncome(createInitialGameState(sc));
    expect(s.tiles.find((t) => t.q === 1 && t.r === 0)).toMatchObject({ owner: "raiders", razed: true });
    // 地图上标出“已炸平”
    expect(s.tiles.find((t) => t.q === 1 && t.r === 0)?.label).toMatch(/^已炸平/);
    s = moveUnit(s, "player", coord);
    expect(s.units.find((u) => u.uid === "player")).toMatchObject(coord);
    expect(s.tiles.find((t) => t.q === 1 && t.r === 0)?.owner).toBe("raiders");
    // 没写 raze 的照旧能占回来
    expect(s.tiles.find((t) => t.q === 2 && t.r === 0)?.razed).toBeUndefined();
  });

  it("a turn event with prerequisites fires at the first turn start after they happen (the next beat follows a capture)", () => {
    const say = (text: string) => [{ speaker: "旁白", text }];
    // 主目标是守住基地，占下街口不会直接赢
    const base: ScenarioObjective = { id: "base", text: "守住基地", type: "survive", targetCoords: [{ q: 0, r: 0 }] };
    const sc = scenario([base], [
      { id: "queen", trigger: "capture", coord, dialogues: say("女皇现身") },
      { id: "crash", trigger: "turn", afterEventIds: ["queen"], dialogues: say("蚊子撞进钟楼") },
      // 写了 turn 的：前置早发生了也要等到第 turn 回合
      { id: "late", trigger: "turn", turn: 4, afterEventIds: ["queen"], dialogues: say("天亮了") },
    ]);
    sc.maxTurns = 8;
    sc.units = [sc.units[0], { ...unit("enemy"), q: 3 }];
    let s = advanceTurnAndIncome(createInitialGameState(sc));
    // 前置没发生，回合事件不触发
    expect(s.triggeredEvents).not.toContain("crash");
    s = { ...s, units: s.units.map((u) => (u.uid === "player" ? { ...u, acted: false, hasMoved: false } : u)) };
    s = moveUnit(s, "player", coord);
    expect(s.triggeredEvents).toContain("queen");
    // 占领当回合不接着播，下一回合开始时触发
    expect(s.triggeredEvents).not.toContain("crash");
    s = advanceTurnAndIncome(s);
    expect(s.turn).toBe(3);
    expect(s.triggeredEvents).toContain("crash");
    expect(s.triggeredEvents).not.toContain("late");
    s = advanceTurnAndIncome(s);
    expect(s.triggeredEvents).toContain("late");
  });

  it("supports UID-only capture defections without resetting unrelated actions", () => {
    const sc = scenario([capture], [{ id: "uid-only", trigger: "capture", coord, dialogues: [],
      defectUnitUids: ["surrender"], defectToFaction: "alliance" }]);
    sc.units = [sc.units[0], { ...unit("surrender"), q: 2 }, { ...unit("unrelated"), q: 3 }];
    const initial = createInitialGameState(sc);
    initial.units = initial.units.map((u) => u.uid === "player" ? u : { ...u, acted: true, hasMoved: true });
    const next = moveUnit(initial, "player", coord);
    expect(next.units.find((u) => u.uid === "surrender")).toMatchObject({ faction: "alliance", acted: false, hasMoved: false });
    expect(next.units.find((u) => u.uid === "unrelated")).toMatchObject({ faction: "raiders", acted: true, hasMoved: true });
    expect(next.units.find((u) => u.uid === "player")?.hasMoved).toBe(true);
  });
});

describe("campaign objective and event references", () => {
  it("never makes a required kill target surrender or flee in a story event (it could no longer be completed)", () => {
    for (const sc of CAMPAIGN_SCENARIOS) {
      const placed = [...sc.units, ...(sc.events ?? []).flatMap((e) => e.spawnUnits ?? [])];
      const leaves = (uid: string) => (sc.events ?? []).some((e) => e.surrenderUnitUids?.includes(uid) || e.withdrawUnitUids?.includes(uid) ||
        e.surrenderFactions?.includes(placed.find((u) => u.uid === uid)?.faction as never));
      for (const o of sc.objectives.filter((x) => x.type === "eliminate" && !x.optional)) {
        for (const uid of o.targetUnitUids ?? []) expect(leaves(uid), `${sc.id} ${o.id} ${uid}`).toBe(false);
      }
    }
  });

  it("resolves UID references across initial units and event spawns, and coordinates on the map", () => {
    for (const sc of CAMPAIGN_SCENARIOS) {
      const placed = [...sc.units, ...(sc.events ?? []).flatMap((e) => e.spawnUnits ?? [])];
      const uids = new Set(placed.map((u) => u.uid));
      expect(uids.size, sc.id).toBe(placed.length);
      const onMap = (c: { q: number; r: number }) => sc.tiles.some((t) => t.q === c.q && t.r === c.r);
      const groups = (g?: ScenarioDef["difficultyUnits"]) => [...(g?.veteran ?? []), ...(g?.veteranOnly ?? []), ...(g?.hardcore ?? [])];
      const extraUids = new Set([...groups(sc.difficultyUnits), ...(sc.events ?? []).flatMap((e) => groups(e.difficultySpawns))].map((u) => u.uid));
      for (const o of sc.objectives) {
        if (o.type === "capture") expect(o.targetCoords?.length, o.id).toBeGreaterThan(0);
        if (o.type === "eliminate") expect(o.targetUnitUids?.length, o.id).toBeGreaterThan(0);
        for (const c of o.targetCoords ?? []) expect(onMap(c), o.id).toBe(true);
        // 歼灭名单可连同老玩家/硬核多出的部队一起列（本局不存在的不计），但每个名字都要在某一档里真有，萌新局也不能一个都没有
        for (const uid of o.targetUnitUids ?? []) expect(uids.has(uid) || extraUids.has(uid), `${o.id} ${uid}`).toBe(true);
        if (o.type === "eliminate") expect(o.targetUnitUids!.some((uid) => uids.has(uid)), o.id).toBe(true);
      }
      for (const e of sc.events ?? []) {
        for (const c of e.bombard?.coords ?? []) expect(onMap(c), e.id).toBe(true);
        if (e.bombard) expect(e.bombard.damage, e.id).toBeGreaterThanOrEqual(0);
        for (const uid of e.defectUnitUids ?? []) expect(uids.has(uid), e.id).toBe(true);
        if (e.defectUnitUids?.length) expect(e.defectToFaction, e.id).toBeDefined();
      }
    }
  });
});

describe("event reinforcements placement", () => {
  it("places a reinforcement on the nearest free tile when its spawn tile is occupied", () => {
    const tiles = [
      { q: 0, r: 0, terrain: "shelter" as const, owner: "alliance" as const },
      { q: 1, r: 0, terrain: "plains" as const, owner: "raiders" as const, isKeyObjective: true },
      { q: 2, r: 0, terrain: "river" as const, owner: "raiders" as const },
      { q: 1, r: 1, terrain: "plains" as const, owner: "raiders" as const },
    ];
    const sc: ScenarioDef = {
      ...scenario([{ id: "kill", text: "歼灭", type: "eliminate", targetUnitUids: ["late"] }], [
        { id: "spawn", trigger: "turn", turn: 2, dialogues: [], spawnUnits: [{ ...unit("late"), q: 1, r: 0 }] },
      ]),
      tiles,
    };
    const next = advanceTurnAndIncome(createInitialGameState(sc));
    const late = next.units.find((u) => u.uid === "late");
    expect(late).toBeDefined();
    expect([late!.q, late!.r]).toEqual([1, 1]); // (1,0) 被占、(2,0) 是河，落到 (1,1)
    expect(next.outcome).toBe("ongoing"); // 歼灭目标不会因增援“凭空消失”而提前达成
  });
});

describe("要保护的部队还没到场", () => {
  it("天堂之战：消杀小组第 5 回合才到，之前不算“存活 0/1”，也不判负", () => {
    const sc = CAMPAIGN_SCENARIOS.find((s) => s.id === "leg-213-heaven")!;
    const o = sc.objectives.find((x) => x.id === "obj-hv-purge")!;
    let s = createInitialGameState(sc);
    const prog = (st: typeof s) => objectiveProgress(o, st.scenario, st.tiles, st.units, st.turn, st.triggeredEvents, st.surrenderedUids, st.heldObjectiveIds);
    expect(prog(s)).toMatchObject({ current: 0, total: 1, pending: 1 });
    expect(evaluateOutcome(s.scenario, s.tiles, s.units, s.turn, s.fallenRespawnPool, s.resources.respawnPoints, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds).outcome).not.toBe("defeat");
    while (s.turn < 5) s = advanceTurnAndIncome(s);
    expect(prog(s).pending).toBeUndefined();
    expect(prog(s)).toMatchObject({ current: 1, total: 1 });
  });
});
