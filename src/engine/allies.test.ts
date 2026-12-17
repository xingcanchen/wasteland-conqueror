// 友军阵营：敌我关系、移动、占领、收入军功、胜负、友军 AI 任务、难度、旧存档（设定：docs/systems_allies_generals.md 第一节）
import { describe, expect, it } from "vitest";
import { UNIT_DEFS } from "../data/roster";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { hasActiveAllies, runAlliesAiTurn, runEnemyAiTurn } from "./ai";
import { applyDifficulty, freshScenarioFor } from "./difficulty";
import { selectableGeneralIds } from "./deployment";
import {
  advanceTurnAndIncome,
  attackUnit,
  createInitialGameState,
  evaluateOutcome,
  getAvailablePlayerGenerals,
  indexTiles,
  moveUnit,
  objectiveProgress,
  recruitUnit,
  type GameState,
} from "./gameState";
import { previewCombat } from "./combat";
import { coordKey, hexDistance } from "./hexMath";
import { getReachableHexes } from "./pathfinding";
import { ax } from "../data/scenarios/mapBuilder";
import type { AxialCoord, FactionId, HexTile, ScenarioDef, ScenarioEventRule, ScenarioObjective, UnitInstance } from "./types";
import { LEGACY_ALLIANCE_STAGE_IDS } from "./campaignProgress";

const key = (c: AxialCoord) => coordKey(c.q, c.r);
// 可复活的近战步兵（用来证明“友军阵亡不进复活池”不是因为兵种本身不能复活）
const FOOT = Object.values(UNIT_DEFS).find((d) => d.respawnable && d.category === "infantry" && d.rangeMax === 1 && !d.isElite)!.id;

function unit(uid: string, defId: string, faction: FactionId, q: number, r: number, extra: Partial<UnitInstance> = {}): UnitInstance {
  const d = UNIT_DEFS[defId];
  return { uid, defId, faction, q, r, hp: d.maxHp, maxHp: d.maxHp, morale: "normal", veterancy: 0, acted: false, hasMoved: false, ...extra };
}

interface FixtureOpts {
  tiles?: (t: HexTile) => HexTile;
  objectives?: ScenarioObjective[];
  events?: ScenarioEventRule[];
}
function fixture(units: UnitInstance[], opts: FixtureOpts = {}): GameState {
  const tiles: HexTile[] = Array.from({ length: 72 }, (_, i): HexTile => ({ q: i % 9, r: Math.floor(i / 9), terrain: "plains", owner: "raiders" }))
    .map(opts.tiles ?? ((t) => t));
  const scenario: ScenarioDef = {
    ...CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!, id: "allies-test", width: 9, height: 8, era: "212", tiles, units,
    events: opts.events ?? [], introDialogues: [], victoryDialogues: [], deployment: undefined, allowedGeneralIds: undefined,
    objectives: opts.objectives ?? [{ id: "hold", text: "hold", type: "survive", targetCoords: [] }], maxTurns: 100,
    enemyProduction: undefined, hostileFactions: ["raiders"], alliesLabel: "测试友军",
  };
  return createInitialGameState(scenario);
}
const find = (s: GameState, uid: string) => s.units.find((u) => u.uid === uid);

describe("友军：敌我关系", () => {
  it("玩家和友军互相不能攻击；友军能打敌人；敌人会打友军", () => {
    const s = fixture([
      unit("p", FOOT, "alliance", 1, 3),
      unit("a", FOOT, "allies", 2, 3),
      unit("e", "raider_mob", "raiders", 3, 3),
    ]);
    expect(attackUnit(s, "p", "a").dealt).toBe(0);
    expect(attackUnit(s, "a", "p").dealt).toBe(0);
    expect(attackUnit(s, "a", "e").dealt).toBeGreaterThan(0);
    // 敌人身边只有友军时去打友军
    const lone = fixture([unit("p", FOOT, "alliance", 8, 7), unit("a", FOOT, "allies", 2, 3), unit("e", "raider_mob", "raiders", 3, 3)]);
    const after = runEnemyAiTurn(lone).state;
    expect(find(after, "a")!.hp).toBeLessThan(UNIT_DEFS[FOOT].maxHp);
  });

  it("玩家和友军可以互相穿过，但不能停在对方格子上", () => {
    // 只留 r=3 一条路，中间站着对方的部队
    const corridor = (t: HexTile): HexTile => (t.r === 3 ? t : { ...t, terrain: "mountain" });
    const mover = Object.values(UNIT_DEFS).find((d) => d.category === "infantry" && d.move >= 2 && !d.isElite)!.id;
    for (const [me, other] of [["alliance", "allies"], ["allies", "alliance"]] as const) {
      const s = fixture([unit("m", mover, me, 0, 3), unit("o", FOOT, other, 1, 3), unit("e", "raider_mob", "raiders", 8, 0)], { tiles: corridor });
      const reach = getReachableHexes(find(s, "m")!, indexTiles(s.tiles), s.units, s.scenario.playerFaction);
      expect(reach.has(key({ q: 2, r: 3 }))).toBe(true);
      expect(reach.has(key({ q: 1, r: 3 }))).toBe(false);
      // 不给玩家阵营时仍按旧规则（同阵营才能穿过）
      expect(getReachableHexes(find(s, "m")!, indexTiles(s.tiles), s.units).has(key({ q: 2, r: 3 }))).toBe(false);
    }
    const s = fixture([unit("m", mover, "alliance", 0, 3), unit("o", FOOT, "allies", 1, 3), unit("e", "raider_mob", "raiders", 8, 0)], { tiles: corridor });
    expect(find(moveUnit(s, "m", { q: 2, r: 3 }), "m")).toMatchObject({ q: 2, r: 3 });
  });
});

describe("友军：占领、收入、军功、胜负", () => {
  const cityAt = (c: AxialCoord, owner: FactionId) => (t: HexTile): HexTile =>
    t.q === c.q && t.r === c.r ? { ...t, terrain: "city", owner, label: "测试城" } : t;

  it("友军占下敌城归友军，关卡占领目标算完成，占领剧情照常触发", () => {
    const city = { q: 5, r: 4 };
    const s = fixture([unit("p", FOOT, "alliance", 0, 0), unit("a", FOOT, "allies", 4, 4), unit("e", "raider_mob", "raiders", 8, 7)], {
      tiles: cityAt(city, "raiders"),
      objectives: [{ id: "take", text: "拿下测试城", type: "capture", targetCoords: [city] }],
      events: [{ id: "cap", trigger: "capture", coord: city, dialogues: [{ speaker: "旁白", text: "测试城拿下了" }] }],
    });
    const after = moveUnit(s, "a", city);
    expect(after.tiles.find((t) => key(t) === key(city))!.owner).toBe("allies");
    expect(objectiveProgress(s.scenario.objectives[0], after.scenario, after.tiles, after.units, after.turn, after.triggeredEvents).done).toBe(true);
    expect(after.triggeredEvents).toContain("cap");
    expect(after.outcome).toBe("victory");
    // 友军占城不给玩家军功
    expect(after.earnedMerit).toBe(0);
  });

  it("友军不会去占玩家的城", () => {
    const city = { q: 5, r: 4 };
    const s = fixture([unit("a", FOOT, "allies", 4, 4), unit("p", FOOT, "alliance", 0, 0), unit("e", "raider_mob", "raiders", 8, 7)], { tiles: cityAt(city, "alliance") });
    expect(moveUnit(s, "a", city).tiles.find((t) => key(t) === key(city))!.owner).toBe("alliance");
  });

  it("友军城不给玩家收入，玩家也不能在友军城招兵", () => {
    const city = { q: 5, r: 4 };
    const s = fixture([unit("p", FOOT, "alliance", 0, 0), unit("e", "raider_mob", "raiders", 8, 7)], { tiles: cityAt(city, "allies") });
    const next = advanceTurnAndIncome(s);
    expect(next.resources.coins).toBe(s.resources.coins);
    expect(next.resources.alloy).toBe(s.resources.alloy);
    expect(recruitUnit(s, FOOT, city)).toBe(s);
  });

  it("友军击杀不加军功，友军阵亡不进复活池", () => {
    const s = fixture([unit("p", FOOT, "alliance", 0, 0), unit("a", FOOT, "allies", 2, 3), unit("e", "raider_mob", "raiders", 3, 3, { hp: 1 })]);
    const kill = attackUnit(s, "a", "e");
    expect(kill.defenderKilled).toBe(true);
    expect(kill.state.earnedMerit).toBe(0);
    const doomed = fixture([unit("p", FOOT, "alliance", 0, 0), unit("a", FOOT, "allies", 2, 3, { hp: 1 }), unit("e", "raider_mob", "raiders", 3, 3)]);
    const died = attackUnit(doomed, "e", "a");
    expect(died.defenderKilled).toBe(true);
    expect(died.state.fallenRespawnPool).toHaveLength(0);
    // 同样的兵种由玩家带、阵亡就会进复活池
    const mine = fixture([unit("p", FOOT, "alliance", 2, 3, { hp: 1 }), unit("q", FOOT, "alliance", 0, 0), unit("e", "raider_mob", "raiders", 3, 3)]);
    expect(attackUnit(mine, "e", "p").state.fallenRespawnPool).toHaveLength(1);
  });

  it("玩家全灭而友军还在判负；友军全灭而玩家还在不判负", () => {
    const s = fixture([unit("p", FOOT, "alliance", 0, 0), unit("a", FOOT, "allies", 2, 3), unit("e", "raider_mob", "raiders", 8, 7)]);
    const onlyAllies = s.units.filter((u) => u.faction !== "alliance");
    expect(evaluateOutcome(s.scenario, s.tiles, onlyAllies, 1, [], 0).outcome).toBe("defeat");
    const onlyPlayer = s.units.filter((u) => u.faction !== "allies");
    expect(evaluateOutcome(s.scenario, s.tiles, onlyPlayer, 1, [], 0).outcome).toBe("ongoing");
  });
});

describe("友军 AI", () => {
  it("坚守的友军不离开驻地半径", () => {
    const post = { q: 2, r: 2 };
    let s = fixture([unit("p", FOOT, "alliance", 0, 7), unit("a", FOOT, "allies", 2, 2, { anchor: { ...post, radius: 1 } }), unit("e", "raider_mob", "raiders", 7, 5)]);
    for (let i = 0; i < 4; i++) {
      s = advanceTurnAndIncome(runEnemyAiTurn(runAlliesAiTurn(s).state).state);
      const a = find(s, "a");
      if (a) expect(hexDistance(a, post)).toBeLessThanOrEqual(1);
    }
  });

  it("坚守的友军站在要守的城上就不离开（敌人来了原地开火）", () => {
    const town = { q: 4, r: 4 };
    let s = fixture([unit("p", FOOT, "alliance", 0, 7), unit("a", FOOT, "allies", 4, 4, { anchor: { ...town, radius: 1 } }), unit("e", "raider_mob", "raiders", 6, 4)], {
      tiles: (t) => (t.q === town.q && t.r === town.r ? { ...t, terrain: "city", owner: "allies" } : t),
      objectives: [{ id: "hold", text: "守城", type: "survive", targetCoords: [town] }],
    });
    for (let i = 0; i < 3; i++) {
      s = runAlliesAiTurn(s).state;
      const a = find(s, "a");
      if (a) expect(key(a)).toBe(key(town));
      s = advanceTurnAndIncome(runEnemyAiTurn(s).state);
    }
  });

  it("随行的友军移动后离最近的玩家部队不超过 2 格", () => {
    const s = fixture([unit("p", FOOT, "alliance", 3, 3), unit("a", FOOT, "allies", 6, 3, { aiOrder: { kind: "follow" } }), unit("e", "raider_mob", "raiders", 8, 7)]);
    const a = find(runAlliesAiTurn(s).state, "a")!;
    expect(hexDistance(a, { q: 3, r: 3 })).toBeLessThanOrEqual(2);
  });

  it("进攻的友军与目标的距离不增加，并一路推进", () => {
    const target = { q: 7, r: 6 };
    let s = fixture([unit("p", FOOT, "alliance", 0, 0), unit("a", FOOT, "allies", 1, 1, { aiOrder: { kind: "attack", target } }), unit("e", "raider_mob", "raiders", 0, 7)]);
    let last = hexDistance(find(s, "a")!, target);
    const start = last;
    for (let i = 0; i < 3; i++) {
      s = runAlliesAiTurn(s).state;
      const now = hexDistance(find(s, "a")!, target);
      expect(now).toBeLessThanOrEqual(last);
      last = now;
      s = advanceTurnAndIncome(s);
    }
    expect(last).toBeLessThan(start);
  });

  it("站在敌城上的友军会先挪开、再走进去占领", () => {
    const city = { q: 4, r: 4 };
    let s = fixture([unit("p", FOOT, "alliance", 0, 0), unit("a", FOOT, "allies", 4, 4)], {
      tiles: (t) => (t.q === city.q && t.r === city.r ? { ...t, terrain: "city", owner: "raiders" } : t),
    });
    s = { ...s, units: [...s.units, unit("e", "raider_mob", "raiders", 8, 7)] };
    for (let i = 0; i < 3 && s.tiles.find((t) => key(t) === key(city))!.owner !== "allies"; i++)
      s = advanceTurnAndIncome(runAlliesAiTurn(s).state);
    expect(s.tiles.find((t) => key(t) === key(city))!.owner).toBe("allies");
  });

  it("敌军回合只动敌对阵营，友军回合只动友军", () => {
    const s = fixture([unit("p", FOOT, "alliance", 0, 0), unit("a", FOOT, "allies", 1, 6), unit("e", "raider_mob", "raiders", 7, 2)]);
    const enemyTurn = runEnemyAiTurn(s).state;
    for (const uid of ["p", "a"]) expect(find(enemyTurn, uid)).toMatchObject({ q: find(s, uid)!.q, r: find(s, uid)!.r, acted: false });
    expect(find(enemyTurn, "e")!.acted).toBe(true);
    const allyTurn = runAlliesAiTurn(s).state;
    for (const uid of ["p", "e"]) expect(find(allyTurn, uid)).toMatchObject({ q: find(s, uid)!.q, r: find(s, uid)!.r, acted: false });
    expect(find(allyTurn, "a")!.acted).toBe(true);
    // 回合推进后友军的行动标记一并重置
    expect(find(advanceTurnAndIncome(allyTurn), "a")).toMatchObject({ acted: false, hasMoved: false });
  });
});

describe("友军：难度、剧情将领、旧存档", () => {
  const stage = (n: number) => CAMPAIGN_SCENARIOS.find((s) => s.id === LEGACY_ALLIANCE_STAGE_IDS[n - 1])!;

  it("老玩家/硬核的生命倍率和额外部队不作用于友军", () => {
    for (const n of [5, 9, 10, 12, 14]) for (const id of ["veteran", "hardcore"] as const) {
      const sc = applyDifficulty(stage(n), id);
      const allies = sc.units.filter((u) => u.faction === "allies");
      expect(allies.length, `${n} ${id}`).toBe(stage(n).units.filter((u) => u.faction === "allies").length);
      for (const u of allies) expect(u.maxHp, `${n} ${id} ${u.uid}`).toBe(UNIT_DEFS[u.defId].maxHp);
      for (const u of Object.values(sc.difficultyUnits ?? {}).flat()) expect(u.faction).not.toBe("allies");
    }
  });

  it("塞恩、亚德由友军带：不进选将页，也不能委派", () => {
    for (const [n, gid] of [[9, "yade"], [10, "saien"], [12, "yade"]] as const) {
      const s = stage(n);
      expect(s.units.find((u) => u.generalId === gid)?.faction, `${n}`).toBe("allies");
      expect(selectableGeneralIds(s, { merit: 0, generalRanks: {}, eliteLevels: {} })).not.toContain(gid);
      expect(getAvailablePlayerGenerals(createInitialGameState(s))).not.toContain(gid);
      // 交给友军的兵种不在玩家招兵列表里
      for (const u of s.units.filter((x) => x.faction === "allies" && n !== 9)) expect(s.unlockedUnitIds, `${n}`).not.toContain(u.defId);
    }
  });

  it("友军占格不影响玩家建工事的“本格有敌军”判断", async () => {
    const { buildBlockReason } = await import("./development");
    const s = fixture([unit("p", FOOT, "alliance", 1, 1), unit("a", FOOT, "allies", 2, 1), unit("e", "raider_mob", "raiders", 8, 7)], {
      tiles: (t) => ({ ...t, owner: "alliance" }),
    });
    expect(buildBlockReason({ ...s, resources: { ...s.resources, coins: 9999, alloy: 9999 } }, { q: 2, r: 1 }, "trench")).not.toBe("本格有敌军");
  });

  it("旧版第 7 关存档（岩牙已按旧规则归玩家、回合 10）读档后照常打完：猿牙投降归友军", () => {
    const sc = stage(7);
    let s = createInitialGameState(sc);
    for (let i = 0; i < 8; i++) s = advanceTurnAndIncome(s);
    expect(s.turn).toBe(9);
    // 旧版存档：岩牙部倒戈时归玩家阵营，没有任务；存档里的关卡数据读档时会换成新数据
    const legacy: GameState = {
      ...s,
      units: s.units.map((u) => (u.faction === "allies" || u.generalId === "yanya"
        ? { ...u, faction: "alliance" as const, aiOrder: undefined, dormant: undefined } : u)),
      deployment: undefined,
      scenario: freshScenarioFor(sc, CAMPAIGN_SCENARIOS),
    };
    expect(getAvailablePlayerGenerals(legacy)).not.toContain("yanya");
    let cur = legacy;
    for (let i = 0; i < 3 && cur.outcome === "ongoing"; i++) cur = advanceTurnAndIncome(runEnemyAiTurn(runAlliesAiTurn(cur).state).state);
    expect(cur.units.find((u) => u.generalId === "yanya")?.faction ?? "alliance").toBe("alliance");
    // 打下指挥部：猿牙按新数据归友军
    const hq = ax(6, 4);
    const mover = cur.units.find((u) => u.faction === "alliance" && UNIT_DEFS[u.defId].category !== "air")!;
    // 金牙已被击毙、指挥部空着，玩家部队站在旁边一格
    // 指挥部四面是水，只有西边的栅栏门能进：门口的人也挪开
    const gate = { q: hq.q - 1, r: hq.r };
    const rest = cur.units.filter((u) => u.uid !== mover.uid && u.uid !== "u-07-jinya" && key(u) !== key(hq) && key(u) !== key(gate));
    const from = hqNeighbourOf({ ...cur, units: rest }, hq);
    const cleared: GameState = { ...cur, units: [{ ...mover, ...from, acted: false, hasMoved: false }, ...rest] };
    const taken = moveUnit(cleared, mover.uid, hq);
    expect(taken.triggeredEvents).toContain("evt-07-E10");
    const yuanya = taken.units.find((u) => u.uid === "u-07-yuanya");
    if (yuanya) expect(yuanya.faction).toBe("allies");
  });

  it("旧存档（部队里没有友军、关卡是新数据）照常进行回合", () => {
    const sc = stage(10);
    const fresh = createInitialGameState(sc);
    // 旧版第 10 关：佩特拉守军和骑兵都在玩家手里
    const legacy: GameState = {
      ...fresh,
      units: fresh.units.map((u) => (u.faction === "allies" ? { ...u, faction: "alliance" as const, aiOrder: undefined, anchor: undefined } : u)),
    };
    expect(hasActiveAllies(legacy)).toBe(false);
    let s = legacy;
    for (let i = 0; i < 3 && s.outcome === "ongoing"; i++) s = advanceTurnAndIncome(runEnemyAiTurn(runAlliesAiTurn(s).state).state);
    expect(s.units.some((u) => u.faction === "allies")).toBe(false);
    expect(s.turn).toBeGreaterThan(1);
  });
});

describe("友军：城防与工事", () => {
  it("友军守玩家的城、玩家守友军的城都有城防和工事加成；敌人站在上面没有", async () => {
    const { fortificationPct, cityUpgradeBonus } = await import("./development");
    const city = (owner: FactionId): HexTile => ({ q: 3, r: 3, terrain: "city", owner, cityLevel: 4, structure: { kind: "trench", faction: owner } } as HexTile);
    const garrison = cityUpgradeBonus(city("alliance")).garrisonPct;
    expect(garrison).toBeGreaterThan(0);
    const at = (faction: FactionId) => unit("x", FOOT, faction, 3, 3);
    // 同阵营：城防 + 战壕
    expect(fortificationPct(city("alliance"), at("alliance"), "alliance")).toBe(garrison + 20);
    // 友军在玩家城、玩家在友军城：一样
    expect(fortificationPct(city("alliance"), at("allies"), "alliance")).toBe(garrison + 20);
    expect(fortificationPct(city("allies"), at("alliance"), "alliance")).toBe(garrison + 20);
    // 敌人站在玩家或友军的城上（例如空投、刷出来）：没有
    expect(fortificationPct(city("allies"), at("raiders"), "alliance")).toBe(0);
    expect(fortificationPct(city("alliance"), at("raiders"), "alliance")).toBe(0);
    // 倒戈成友军的部队站在敌城上：没有
    expect(fortificationPct(city("raiders"), at("allies"), "alliance")).toBe(0);
  });

  it("战斗结算里友军在玩家城上挨打更少", () => {
    const c = { q: 4, r: 4 };
    const s = fixture([unit("a", FOOT, "allies", c.q, c.r), unit("e", "raider_mob", "raiders", c.q + 1, c.r)], {
      tiles: (t) => (t.q === c.q && t.r === c.r ? { ...t, terrain: "city", owner: "alliance", cityLevel: 4 } : t),
    });
    const plain = fixture([unit("a", FOOT, "allies", c.q, c.r), unit("e", "raider_mob", "raiders", c.q + 1, c.r)], {
      tiles: (t) => (t.q === c.q && t.r === c.r ? { ...t, terrain: "city", owner: "raiders", cityLevel: 4 } : t),
    });
    const dealt = (st: GameState) => attackUnit(st, "e", "a").dealt;
    expect(dealt(plain)).toBeGreaterThan(0);
    expect(dealt(s)).toBeLessThan(dealt(plain));
  });
});

describe("友军：夹击", () => {
  it("玩家与友军一起围住敌人算夹击；敌人身边的友军不算敌人的夹击", () => {
    const enemy = unit("e", "raider_mob", "raiders", 2, 1);
    const me = unit("p", FOOT, "alliance", 2, 2);
    const ally = unit("a", FOOT, "allies", 1, 1);
    const tiles = indexTiles(fixture([]).tiles);
    const units = [enemy, me, ally];
    const withAlly = previewCombat(me, enemy, tiles, units, undefined, "alliance");
    const alone = previewCombat(me, enemy, tiles, [enemy, me], undefined, "alliance");
    expect(withAlly.flankingCount).toBe(1);
    expect(withAlly.attackerDamageToDefender).toBeGreaterThan(alone.attackerDamageToDefender);
    // 友军出手时，旁边的玩家部队同样算夹击
    expect(previewCombat(ally, enemy, tiles, units, undefined, "alliance").flankingCount).toBe(1);
    // 敌人打玩家时，玩家身边的友军不帮敌人夹击
    const foe = unit("f", "raider_mob", "raiders", 3, 2);
    expect(previewCombat(foe, me, tiles, [...units, foe], undefined, "alliance").flankingCount).toBe(1);
  });
});

describe("敌对阵营之间", () => {
  it("同一关的两个敌对阵营不互相占城、不互相攻击", () => {
    const city = { q: 5, r: 4 };
    const base = fixture([unit("p", FOOT, "alliance", 0, 0), unit("f", "raider_mob", "legion", 4, 4), unit("e", "raider_mob", "raiders", 5, 5)], {
      tiles: (t) => (t.q === city.q && t.r === city.r ? { ...t, terrain: "city", owner: "raiders" } : t),
    });
    const s: GameState = { ...base, scenario: { ...base.scenario, hostileFactions: ["raiders", "legion"] } };
    expect(moveUnit(s, "f", city).tiles.find((t) => key(t) === key(city))!.owner).toBe("raiders");
    expect(attackUnit(s, "e", "f").dealt).toBe(0);
  });
});

/** 指挥部旁一个能站、没被占的格子 */
function hqNeighbourOf(s: GameState, c: AxialCoord): AxialCoord {
  const tiles = indexTiles(s.tiles);
  for (const [dq, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]) {
    const n = { q: c.q + dq, r: c.r + dr };
    const t = tiles.get(key(n));
    if (t && !["river", "mountain"].includes(t.terrain) && !s.units.some((u) => u.q === n.q && u.r === n.r)) return n;
  }
  throw new Error("no free neighbour");
}
