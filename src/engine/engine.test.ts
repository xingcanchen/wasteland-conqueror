import { describe, expect, it } from "vitest";
import { getUnitAssetPath, UNIT_ASSET_FILES } from "../assets/assetLoader";
import { CAMPAIGN_BLUEPRINTS } from "../data/campaignCatalog";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { DEFAULT_HQ_PROGRESSION, promoteGeneralWithMerit, upgradeEliteWithMerit } from "./progression";
import { runEnemyAiTurn } from "./ai";
import { previewCombat, resolveCombat } from "./combat";
import {
  advanceTurnAndIncome,
  assignGeneralToUnit,
  attackUnit,
  createInitialGameState,
  deployEliteUnit,
  generalChangeBlockReason,
  getAvailablePlayerGenerals,
  indexTiles,
  moveUnit,
  recruitUnit,
  respawnFallenUnit,
} from "./gameState";
import { coordKey, hexNeighbors, offsetToAxial } from "./hexMath";
import { getReachableHexes, reconstructPath } from "./pathfinding";
import type { HexTile, HqProgression, ScenarioDef, UnitInstance } from "./types";
import { LEGACY_ALLIANCE_STAGE_IDS } from "./campaignProgress";

function makeFlatGrid(
  width: number,
  height: number,
  override?: (q: number, r: number) => Partial<HexTile>
): HexTile[] {
  const tiles: HexTile[] = [];
  for (let r = 0; r < height; r++) {
    for (let q = 0; q < width; q++) {
      const base: HexTile = { q, r, terrain: "plains", owner: "neutral" };
      tiles.push({ ...base, ...(override ? override(q, r) : {}) });
    }
  }
  return tiles;
}

function makeTestScenario(overrides?: Partial<ScenarioDef>): ScenarioDef {
  const tiles: HexTile[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 10; col++) {
      const { q, r } = offsetToAxial(col, row);
      const isShelter = col === 0 && row === 0;
      const isEnemyOutpost = col === 7 && row === 1;
      const isEnemyHq = col === 8 && row === 5;
      tiles.push({
        q,
        r,
        terrain: isShelter ? "shelter" : isEnemyOutpost || isEnemyHq ? "city" : "plains",
        owner: col < 4 ? "alliance" : "raiders",
        label: isShelter
          ? "404号避难所"
          : isEnemyOutpost
          ? "血手前哨"
          : isEnemyHq
          ? "轮胎厂营地"
          : undefined,
        isKeyObjective: isShelter || isEnemyOutpost || isEnemyHq,
        incomeCoins: isShelter ? 120 : isEnemyOutpost ? 80 : isEnemyHq ? 110 : 0,
        incomeAlloy: isShelter ? 40 : isEnemyOutpost ? 20 : isEnemyHq ? 35 : 0,
        territoryRadius: isShelter || isEnemyHq ? 3 : 2,
      });
    }
  }

  const shelter = tiles[0];
  const enemyOutpost = tiles.find((t) => t.label === "血手前哨")!;
  const enemyHq = tiles.find((t) => t.label === "轮胎厂营地")!;

  return {
    id: "test-scenario-211",
    order: 1,
    campaignLine: "alliance",
    theaterId: "river_valley",
    mode: "campaign",
    era: "211",
    chapterRef: "Test Fixture",
    title: "核心战棋引擎测试关卡",
    subtitle: "Engine Verification Fixture",
    briefing: "用于校验核心战棋引擎规则的独立测试沙盘。",
    width: 10,
    height: 8,
    playerFaction: "alliance",
    hostileFactions: ["raiders"],
    unlockedUnitIds: ["scavenger_militia", "graycoat_infantry", "armed_pickup"],
    unlockedEliteIds: ["death_corps_guard", "orbital_shock"],
    allowedGeneralIds: ["chuguang", "fangchang", "kuangfeng", "bianyuan"],
    startingResources: {
      coins: 400,
      alloy: 180,
      tech: 200,
      respawnPoints: 5,
    },
    maxTurns: 15,
    tiles,
    units: [
      {
        uid: "u-404-fangchang",
        defId: "scavenger_militia",
        faction: "alliance",
        q: shelter.q + 1,
        r: shelter.r + 1,
        hp: 110,
        maxHp: 110,
        morale: "high",
        generalId: "fangchang",
        veterancy: 1,
        acted: false,
      },
      {
        uid: "u-404-mule",
        defId: "armed_pickup",
        faction: "alliance",
        q: shelter.q + 1,
        r: shelter.r + 2,
        hp: 145,
        maxHp: 145,
        morale: "normal",
        veterancy: 0,
        acted: false,
      },
      {
        uid: "u-404-bianyuan",
        defId: "death_corps_guard",
        faction: "alliance",
        q: shelter.q + 2,
        r: shelter.r + 1,
        hp: 310,
        maxHp: 310,
        morale: "high",
        generalId: "bianyuan",
        veterancy: 1,
        acted: false,
      },
      {
        uid: "u-raider-pickup1",
        defId: "armed_pickup",
        faction: "raiders",
        q: enemyOutpost.q,
        r: enemyOutpost.r,
        hp: 145,
        maxHp: 145,
        morale: "normal",
        veterancy: 0,
        acted: false,
      },
      {
        uid: "u-raider-boss",
        defId: "graycoat_infantry",
        faction: "raiders",
        q: enemyHq.q,
        r: enemyHq.r,
        hp: 150,
        maxHp: 150,
        morale: "normal",
        generalId: "xiong",
        veterancy: 1,
        acted: false,
      },
    ],
    objectives: [
      {
        id: "obj-capture",
        text: "占领全部敌方据点",
        type: "capture",
        targetCoords: [
          { q: enemyOutpost.q, r: enemyOutpost.r },
          { q: enemyHq.q, r: enemyHq.r },
        ],
      },
    ],
    ...overrides,
  };
}

describe("pathfinding", () => {
  it("blocks impassable river/mountain for ground units while allowing bridges and air units", () => {
    const tiles = makeFlatGrid(5, 5, (q, r) => {
      if (q === 2 && r !== 2) return { terrain: "river" };
      if (q === 2 && r === 2) return { terrain: "bridge" };
      return {};
    });
    const tileMap = indexTiles(tiles);
    const groundUnit: UnitInstance = {
      uid: "u1",
      defId: "armed_pickup",
      faction: "alliance",
      q: 1,
      r: 2,
      hp: 145,
      maxHp: 145,
      morale: "normal",
      veterancy: 0,
      acted: false,
    };

    const reach = getReachableHexes(groundUnit, tileMap, [groundUnit]);
    expect(reach.has(coordKey(2, 1))).toBe(false);
    expect(reach.has(coordKey(2, 2))).toBe(true);
    expect(reach.has(coordKey(3, 2))).toBe(true);

    const path = reconstructPath({ q: 3, r: 2 }, reach, { q: 1, r: 2 });
    expect(path.length).toBeGreaterThanOrEqual(2);

    const airUnit: UnitInstance = { ...groundUnit, uid: "air1", defId: "iron_heart_airship" };
    const airReach = getReachableHexes(airUnit, tileMap, [airUnit]);
    expect(airReach.has(coordKey(2, 1))).toBe(true);
  });

  it("stops ground movement when entering enemy ZOC", () => {
    const tiles = makeFlatGrid(6, 3);
    const tileMap = indexTiles(tiles);
    const mover: UnitInstance = {
      uid: "m1",
      defId: "armed_pickup",
      faction: "alliance",
      q: 0,
      r: 1,
      hp: 145,
      maxHp: 145,
      morale: "normal",
      veterancy: 0,
      acted: false,
    };
    const enemy: UnitInstance = {
      uid: "e1",
      defId: "scavenger_militia",
      faction: "raiders",
      q: 2,
      r: 1,
      hp: 110,
      maxHp: 110,
      morale: "normal",
      veterancy: 0,
      acted: false,
    };

    const reach = getReachableHexes(mover, tileMap, [mover, enemy]);
    expect(reach.has(coordKey(1, 1))).toBe(true);
    expect(reach.has(coordKey(3, 1))).toBe(false);
  });
});

describe("combat", () => {
  it("applies flanking & Quanshui bonus, AA bonus vs airship, and Yeshi stealth counter-immunity", () => {
    const tiles = makeFlatGrid(5, 5, (q, r) => (q === 1 && r === 1 ? { terrain: "forest" } : {}));
    const tileMap = indexTiles(tiles);

    const yeshi: UnitInstance = {
      uid: "y1",
      defId: "exo_infantry",
      faction: "alliance",
      q: 1,
      r: 1,
      hp: 210,
      maxHp: 210,
      morale: "high",
      generalId: "yeshi",
      veterancy: 1,
      acted: false,
    };
    const quanshui: UnitInstance = {
      uid: "q1",
      defId: "armed_pickup",
      faction: "alliance",
      q: 2,
      r: 0,
      hp: 145,
      maxHp: 145,
      morale: "high",
      generalId: "quanshui",
      veterancy: 1,
      acted: false,
    };
    const enemyBoss: UnitInstance = {
      uid: "eb1",
      defId: "conqueror_5",
      faction: "raiders",
      q: 2,
      r: 1,
      hp: 240,
      maxHp: 240,
      morale: "normal",
      generalId: "heishe",
      veterancy: 1,
      acted: false,
    };

    const forecast = previewCombat(yeshi, enemyBoss, tileMap, [yeshi, quanshui, enemyBoss]);
    expect(forecast.canAttack).toBe(true);
    expect(forecast.flankingCount).toBe(1);
    expect(forecast.canCounter).toBe(false);
    expect(forecast.tags.some((t) => t.includes("战术穿插"))).toBe(true);
    expect(forecast.tags.some((t) => t.includes("精准点名"))).toBe(true);

    const aa: UnitInstance = {
      uid: "aa1",
      defId: "aa_quad_truck",
      faction: "alliance",
      q: 0,
      r: 0,
      hp: 165,
      maxHp: 165,
      morale: "normal",
      veterancy: 0,
      acted: false,
    };
    const airship: UnitInstance = {
      uid: "air1",
      defId: "iron_heart_airship",
      faction: "legion",
      q: 1,
      r: 0,
      hp: 420,
      maxHp: 420,
      morale: "normal",
      veterancy: 0,
      acted: false,
    };
    const aaForecast = previewCombat(aa, airship, tileMap, [aa, airship]);
    expect(aaForecast.tags).toContain("防空克制");
    expect(aaForecast.attackerDamageToDefender).toBeGreaterThan(45);

    const fangchang: UnitInstance = {
      uid: "fc1",
      defId: "graycoat_infantry",
      faction: "alliance",
      q: 3,
      r: 1,
      hp: 90,
      maxHp: 150,
      morale: "normal",
      generalId: "fangchang",
      veterancy: 1,
      acted: false,
    };
    const weakEnemy: UnitInstance = {
      uid: "we1",
      defId: "scavenger_militia",
      faction: "raiders",
      q: 3,
      r: 2,
      hp: 15,
      maxHp: 110,
      morale: "low",
      veterancy: 0,
      acted: false,
    };
    const res = resolveCombat(fangchang, weakEnemy, tileMap, [fangchang, weakEnemy]);
    expect(res.defenderKilled).toBe(true);
    expect(res.attackerHpAfter).toBeGreaterThan(90);
  });
});

describe("gameState & AI", () => {
  it("复活的将领部队保留局外升级的技能等级", () => {
    const hq: HqProgression = { ...DEFAULT_HQ_PROGRESSION, generalRanks: { ...DEFAULT_HQ_PROGRESSION.generalRanks, fangchang: 5 }, skillLevels: { fangchang: 5 } };
    let state = createInitialGameState(makeTestScenario(), hq);
    const shelter = state.tiles.find((t) => t.terrain === "shelter")!;
    const fang = state.units.find((u) => u.generalId === "fangchang")!;
    expect(fang.skillLevel).toBe(5);
    const enemy = state.units.find((u) => u.uid === "u-raider-pickup1")!;
    state = { ...state, units: state.units.map((u) => (u.uid === fang.uid ? { ...u, q: enemy.q - 1, r: enemy.r, hp: 5 } : u)) };
    state = attackUnit(state, enemy.uid, fang.uid).state;
    const entry = state.fallenRespawnPool.find((f) => f.generalId === "fangchang")!;
    expect(entry).toBeDefined();
    // 自动对战不传 hq 参数时也按战局里记的局外进度算
    const revived = respawnFallenUnit(state, entry.uid, { q: shelter.q, r: shelter.r }).units.find((u) => u.generalId === "fangchang");
    expect(revived?.skillLevel).toBe(5);
  });
  it("handles fallen respawn pool at 404 shelter and full AI turn cleanly", () => {
    const scenario = makeTestScenario();
    let state = createInitialGameState(scenario);

    const shelter = state.tiles.find((t) => t.terrain === "shelter")!;
    expect(shelter.owner).toBe("alliance");

    const coinsBefore = state.resources.coins;
    state = recruitUnit(state, "scavenger_militia", { q: shelter.q, r: shelter.r });
    expect(state.resources.coins).toBe(coinsBefore - 50);
    const recruited = state.units.find((u) => u.q === shelter.q && u.r === shelter.r);
    expect(recruited).toBeDefined();

    const fang = state.units.find((u) => u.uid === "u-404-fangchang")!;
    const enemy = state.units.find((u) => u.uid === "u-raider-pickup1")!;
    state = {
      ...state,
      units: state.units.map((u) =>
        u.uid === fang.uid ? { ...u, q: enemy.q - 1, r: enemy.r, hp: 5 } : u
      ),
    };
    const movedOutNeighbor = hexNeighbors({ q: shelter.q, r: shelter.r }).find(
      (c) => !state.units.some((u) => u.q === c.q && u.r === c.r)
    )!;
    state = {
      ...state,
      units: state.units.map((u) =>
        u.uid === recruited!.uid ? { ...u, acted: false, hasMoved: false } : u
      ),
    };
    state = moveUnit(state, recruited!.uid, movedOutNeighbor);

    const atkRes = attackUnit(state, enemy.uid, fang.uid);
    state = atkRes.state;
    expect(atkRes.defenderKilled).toBe(true);
    expect(state.fallenRespawnPool.some((f) => f.generalId === "fangchang")).toBe(true);

    const rpBefore = state.resources.respawnPoints;
    const fallenEntry = state.fallenRespawnPool.find((f) => f.generalId === "fangchang")!;
    state = respawnFallenUnit(state, fallenEntry.uid, { q: shelter.q, r: shelter.r });
    expect(state.resources.respawnPoints).toBe(rpBefore - fallenEntry.respawnCostPoints);
    const revivedFang = state.units.find((u) => u.generalId === "fangchang");
    expect(revivedFang).toBeDefined();
    expect(revivedFang!.hp).toBe(revivedFang!.maxHp);
    expect(revivedFang!.acted).toBe(false);

    const aiRes = runEnemyAiTurn(state);
    expect(aiRes.actionsCount).toBeGreaterThan(0);
    const nextState = advanceTurnAndIncome(aiRes.state);
    expect(nextState.turn).toBe(2);
    expect(nextState.combatLog[0].turn).toBe(2);
    expect(nextState.resources.coins).toBeGreaterThan(aiRes.state.resources.coins);
  });
});

describe("Gate 4 mechanics: territory expansion, general assignment, elite forces & HQ scaling", () => {
  it("expands surrounding territory when capturing a city and turns 100% blue when all cities are captured", () => {
    let state = createInitialGameState(makeTestScenario());
    expect(state.tiles.some((t) => t.owner === "neutral")).toBe(false);

    const enemyCities = state.tiles
      .filter((t) => (t.terrain === "city" || t.terrain === "shelter") && t.owner !== "alliance")
      .sort((a, b) => Number(!!a.isKeyObjective) - Number(!!b.isKeyObjective));
    expect(enemyCities.length).toBeGreaterThan(0);

    for (const city of enemyCities) {
      const mover = state.units.find((u) => u.faction === "alliance")!;
      const adj = hexNeighbors({ q: city.q, r: city.r }).find((c) =>
        state.tiles.some((t) => t.q === c.q && t.r === c.r && t.terrain !== "river" && t.terrain !== "mountain")
      )!;
      const cleared = state.units
        .filter((u) => !(u.q === city.q && u.r === city.r) && !(u.q === adj.q && u.r === adj.r))
        .map((u) =>
          u.uid === mover.uid ? { ...u, q: adj.q, r: adj.r, hasMoved: false, acted: false } : u
        );
      if (!cleared.some((u) => u.uid === mover.uid)) {
        cleared.push({ ...mover, q: adj.q, r: adj.r, hasMoved: false, acted: false });
      }
      state = { ...state, units: cleared };
      state = moveUnit(state, mover.uid, { q: city.q, r: city.r });
    }
    expect(state.tiles.every((t) => t.owner === "alliance")).toBe(true);
  });

  it("assigns free generals dynamically and deploys & levels Elite Forces with HQ scaling", () => {
    const scenario = makeTestScenario();
    let state = createInitialGameState(scenario);
    const unassigned = state.units.find((u) => u.uid === "u-404-mule")!;
    expect(unassigned.generalId).toBeUndefined();

    state = assignGeneralToUnit(state, unassigned.uid, "kuangfeng");
    const updated = state.units.find((u) => u.uid === unassigned.uid)!;
    expect(updated.generalId).toBe("kuangfeng");
    expect(getAvailablePlayerGenerals(state)).not.toContain("kuangfeng");

    const shelter = state.tiles.find((t) => t.terrain === "shelter")!;
    state = {
      ...state,
      units: state.units.filter((u) => !(u.q === shelter.q && u.r === shelter.r)),
    };
    state = deployEliteUnit(state, "death_corps_guard", { q: shelter.q, r: shelter.r });
    const elite = state.units.find((u) => u.defId === "death_corps_guard" && u.uid !== "u-404-bianyuan");
    expect(elite).toBeDefined();
    expect(elite!.eliteLevel).toBe(1);
    expect(state.eliteCooldowns["death_corps_guard"]).toBe(3);

    let hq = upgradeEliteWithMerit(DEFAULT_HQ_PROGRESSION, "orbital_shock");
    expect(hq.eliteLevels["orbital_shock"]).toBe(2);
    hq = promoteGeneralWithMerit(hq, "bianyuan");
    expect(hq.generalRanks["bianyuan"]).toBe(2);

    const scaledState = createInitialGameState(scenario, hq);
    const bianyuanUnit = scaledState.units.find((u) => u.generalId === "bianyuan")!;
    expect(bianyuanUnit.generalRank).toBe(2);
    expect(bianyuanUnit.maxHp).toBeGreaterThan(310);
  });

  it("swaps a unit's general: old rank HP bonus leaves, new one arrives, and the old general is free again", () => {
    const hq = {
      ...DEFAULT_HQ_PROGRESSION,
      generalRanks: { ...DEFAULT_HQ_PROGRESSION.generalRanks, bianyuan: 2 as const, kuangfeng: 3 as const },
    };
    let state = createInitialGameState(makeTestScenario(), hq);
    const before = state.units.find((u) => u.generalId === "bianyuan")!;
    expect(getAvailablePlayerGenerals(state)).not.toContain("bianyuan");
    expect(generalChangeBlockReason(state, before.uid)).toBeNull();

    state = assignGeneralToUnit(state, before.uid, "kuangfeng", hq);
    const after = state.units.find((u) => u.uid === before.uid)!;
    expect(after.generalId).toBe("kuangfeng");
    expect(after.generalRank).toBe(3);
    expect(after.maxHp).toBe(before.maxHp - 22 + 44);
    expect(after.hp).toBe(before.hp - 22 + 44);
    expect(getAvailablePlayerGenerals(state)).toContain("bianyuan");
    expect(getAvailablePlayerGenerals(state)).not.toContain("kuangfeng");
    expect(state.combatLog[0].text).toContain("接替");

    // 换回原将领：生命与上限都回到最初
    state = assignGeneralToUnit(state, before.uid, "bianyuan", hq);
    const back = state.units.find((u) => u.uid === before.uid)!;
    expect(back.hp).toBe(before.hp);
    expect(back.maxHp).toBe(before.maxHp);
  });

  it("refuses a general change that would let low-HP units heal by swapping, and refuses enemy units", () => {
    const hq = {
      ...DEFAULT_HQ_PROGRESSION,
      generalRanks: { ...DEFAULT_HQ_PROGRESSION.generalRanks, bianyuan: 3 as const },
    };
    let state = createInitialGameState(makeTestScenario(), hq);
    const unit = state.units.find((u) => u.generalId === "bianyuan")!;
    state = { ...state, units: state.units.map((u) => (u.uid === unit.uid ? { ...u, hp: 44 } : u)) };
    expect(generalChangeBlockReason(state, unit.uid)).toBe("部队伤势过重，无法换将");
    expect(assignGeneralToUnit(state, unit.uid, "kuangfeng", hq)).toBe(state);

    const enemy = state.units.find((u) => u.faction !== state.scenario.playerFaction)!;
    expect(generalChangeBlockReason(state, enemy.uid)).toBe("只能给我方部队委派将领");
    expect(assignGeneralToUnit(state, enemy.uid, "kuangfeng", hq)).toBe(state);
  });
});

describe("Redesigned canon unit roster integrity", () => {
  it("defines minEra, canonScope, and asset mappings for all 123 units & 91 generals, plus naval/glider/turret movement", () => {
    const unitList = Object.values(UNIT_DEFS);
    expect(unitList.length).toBe(123);
    // 65 名原有将领，另有 26 名从原著补进阵营线的将领
    expect(Object.keys(GENERAL_DEFS).length).toBe(65 + 26);
    // 123 个兵种各一张，另有 42 张剧情单位的专用兵牌（数值沿用别的兵种，见 unitDress.ts）
    expect(new Set(Object.values(UNIT_ASSET_FILES)).size).toBe(123 + 43);
    for (const u of unitList) {
      expect(u.minEra).toBeDefined();
      expect(u.canonScope).toBeTruthy();
      expect(UNIT_ASSET_FILES[u.id]).toBeDefined();
      expect(getUnitAssetPath(u.id)).toBeDefined();
    }
    expect(UNIT_DEFS["huonu_spg"]?.minEra).toBe("214");
    expect(UNIT_DEFS["orbital_shock"]?.minEra).toBe("215");

    const seaGrid = makeFlatGrid(4, 2, (q) => (q >= 1 ? { terrain: "river" } : { terrain: "plains" }));
    const ship: UnitInstance = {
      uid: "ship-1",
      defId: "haiya_battleship",
      faction: "alliance",
      q: 1,
      r: 0,
      hp: 400,
      maxHp: 400,
      morale: "normal",
      veterancy: 0,
      acted: false,
    };
    const reach = getReachableHexes(ship, indexTiles(seaGrid), [ship]);
    expect(reach.has(coordKey(2, 0))).toBe(true);
    expect(reach.has(coordKey(0, 0))).toBe(false); // 舰船不可登陆陆地

    const turretGrid = indexTiles(makeFlatGrid(3, 1));
    const turret: UnitInstance = {
      uid: "turret-1",
      defId: "enlightenment_turret",
      faction: "celestials",
      q: 1,
      r: 0,
      hp: 260,
      maxHp: 260,
      morale: "normal",
      veterancy: 0,
      acted: false,
    };
    expect(getReachableHexes(turret, turretGrid, [turret]).size).toBe(0);

    // 滑翔机空降连：可飞越河道(q=1)与敌军控制区(q=1,r=1)并着陆对岸(q=2)，但不可停在深水河道上
    const glideGrid = indexTiles(
      makeFlatGrid(4, 2, (q) => (q === 1 ? { terrain: "river" } : { terrain: "plains" }))
    );
    const glider: UnitInstance = {
      uid: "glider-1",
      defId: "glider_airborne",
      faction: "alliance",
      q: 0,
      r: 0,
      hp: 150,
      maxHp: 150,
      morale: "normal",
      veterancy: 0,
      acted: false,
    };
    const riverBlocker: UnitInstance = {
      uid: "enemy-guard",
      defId: "raider_mob",
      faction: "raiders",
      q: 1,
      r: 1,
      hp: 100,
      maxHp: 100,
      morale: "normal",
      veterancy: 0,
      acted: false,
    };
    const glideReach = getReachableHexes(glider, glideGrid, [glider, riverBlocker]);
    expect(glideReach.has(coordKey(1, 0))).toBe(false); // 不可停于深水河道
    expect(glideReach.has(coordKey(2, 0))).toBe(true); // 可越河着陆对岸
  });

  it("applies mutant/turret morale immunity and new general skills in combat", () => {
    const grid = indexTiles(makeFlatGrid(4, 2));
    const talanUnit: UnitInstance = {
      uid: "talan-1",
      defId: "desert_raiders",
      faction: "alliance",
      q: 0,
      r: 0,
      hp: 185,
      maxHp: 185,
      morale: "normal",
      generalId: "talan",
      veterancy: 0,
      acted: false,
    };
    const zombieDefender: UnitInstance = {
      uid: "zm-1",
      defId: "zombie_mutant",
      faction: "mutants",
      q: 1,
      r: 0,
      hp: 165,
      maxHp: 165,
      morale: "normal",
      generalId: "shouwang",
      veterancy: 0,
      acted: false,
    };
    const forecast = previewCombat(talanUnit, zombieDefender, grid, [talanUnit, zombieDefender]);
    expect(forecast.tags).toContain("沙海奔袭+25%");
    expect(forecast.tags).toContain("斩将暴击+20%");

    const resolution = resolveCombat(talanUnit, zombieDefender, grid, [talanUnit, zombieDefender]);
    expect(resolution.defenderMoraleAfter).toBe("normal"); // 丧尸变种人+兽王免疫士气跌落
  });
});

describe("Canonical 211 batch scenarios integrity & era-lock verification", () => {
  it("validates all playable CAMPAIGN_SCENARIOS against blueprints, passable coords, and strict era caps", () => {
    expect(CAMPAIGN_SCENARIOS.length).toBeGreaterThanOrEqual(3);
    const bpMap = new Map(CAMPAIGN_BLUEPRINTS.map((b) => [b.id, b]));

    for (const sc of CAMPAIGN_SCENARIOS) {
      const bp = bpMap.get(sc.id);
      expect(bp).toBeDefined();
      expect(sc.order).toBe(bp!.order);
      expect(sc.era).toBe(bp!.era);
      expect(sc.tiles.length).toBe(sc.width * sc.height);
      expect(sc.tiles.some((t) => t.owner === "neutral")).toBe(false);

      const tileMap = indexTiles(sc.tiles);
      const occupied = new Set<string>();

      for (const uid of [...sc.unlockedUnitIds, ...sc.unlockedEliteIds]) {
        const def = UNIT_DEFS[uid];
        expect(def).toBeDefined();
        expect(Number(def.minEra)).toBeLessThanOrEqual(Number(sc.era));
      }

      for (const u of sc.units) {
        const def = UNIT_DEFS[u.defId];
        expect(def).toBeDefined();
        expect(Number(def.minEra)).toBeLessThanOrEqual(Number(sc.era));
        if (u.generalId) expect(GENERAL_DEFS[u.generalId]).toBeDefined();

        const tile = tileMap.get(coordKey(u.q, u.r));
        expect(tile).toBeDefined();
        if (def.category !== "air" && def.category !== "naval") {
          expect(tile!.terrain).not.toBe("mountain");
          expect(tile!.terrain).not.toBe("river");
        }
        const key = coordKey(u.q, u.r);
        expect(occupied.has(key)).toBe(false);
        occupied.add(key);
      }

      for (const evt of sc.events ?? []) {
        for (const su of evt.spawnUnits ?? []) {
          const def = UNIT_DEFS[su.defId];
          expect(def).toBeDefined();
          expect(Number(def.minEra)).toBeLessThanOrEqual(Number(sc.era));
          const tile = tileMap.get(coordKey(su.q, su.r));
          expect(tile).toBeDefined();
          if (def.category !== "air" && def.category !== "naval") {
            expect(tile!.terrain).not.toBe("mountain");
            expect(tile!.terrain).not.toBe("river");
          }
          if (su.generalId) expect(GENERAL_DEFS[su.generalId]).toBeDefined();
        }
      }

      for (const gid of sc.allowedGeneralIds ?? []) {
        expect(GENERAL_DEFS[gid]).toBeDefined();
      }
      for (const obj of sc.objectives) {
        for (const c of obj.targetCoords ?? []) {
          expect(tileMap.get(coordKey(c.q, c.r))).toBeDefined();
        }
      }

      const initState = createInitialGameState(sc, DEFAULT_HQ_PROGRESSION);
      expect(initState.outcome).toBe("ongoing");
    }

    // 舰船只能出现在河道/桥上；事件增援与开局单位同一套地形规则
    for (const sc of CAMPAIGN_SCENARIOS) {
      const tileMap = indexTiles(sc.tiles);
      const placed = [...sc.units, ...(sc.events ?? []).flatMap((e) => e.spawnUnits ?? [])];
      for (const u of placed) {
        const def = UNIT_DEFS[u.defId];
        const terrain = tileMap.get(coordKey(u.q, u.r))?.terrain;
        if (def.category === "naval") expect(["river", "bridge"]).toContain(terrain);
      }
    }

    // 第1关第2回合触发海恩诱敌+蚊子50发土法火箭弹增援
    const s1 = createInitialGameState(CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!, DEFAULT_HQ_PROGRESSION);
    const s1Turn2 = advanceTurnAndIncome(s1);
    expect(s1Turn2.units.some((u) => u.uid === "u-01-wenzi-rockets")).toBe(true);
    expect(s1Turn2.pendingDialogues.some((d) => d.portraitId === "haien")).toBe(true);
  });
});

/** 还没收窄的合并图：章节范围盖住了从它里面拆出去的新关。收窄后从这里删掉 */
// 远征红河镇（257~277）、夺取钢铁之心（401~406）、失落谷（445~446）、G40 防线（467~474）、巨石城之变（547~554）、天国降临 I（598~605）、
// 北伐西洲（328~335）都已收窄，名单现在是空的；以后再有合并图没收窄才加进来。
const MERGED_STAGE_IDS = new Set<string>([]);

/** 从 "原著第230~233章 · ..." 取出 [起始章, 结束章] */
function parseChapterRange(ref: string): [number, number] {
  const m = ref.match(/第(\d+)(?:~(\d+))?章/);
  expect(m, `chapterRef 无法解析章节号：${ref}`).not.toBeNull();
  const start = Number(m![1]);
  return [start, Number(m![2] ?? start)];
}

describe("Canon chronology guard: stage order & general debut chapters", () => {
  it("every general carries a debut chapter inside the novel", () => {
    for (const g of Object.values(GENERAL_DEFS)) {
      expect(Number.isInteger(g.debutChapter), g.id).toBe(true);
      expect(g.debutChapter, g.id).toBeGreaterThanOrEqual(1);
      expect(g.debutChapter, g.id).toBeLessThanOrEqual(1075);
    }
  });

  it("orders each campaign line by the novel's chapter timeline", () => {
    const lines = new Set(CAMPAIGN_BLUEPRINTS.map((b) => b.campaignLine));
    for (const line of lines) {
      const bps = CAMPAIGN_BLUEPRINTS.filter((b) => b.campaignLine === line).sort((a, b) => a.order - b.order);
      bps.forEach((b, i) => expect(b.order, `${line} 关卡序号需连续`).toBe(i + 1));
      for (let i = 1; i < bps.length; i++) {
        const [prevStart, prevEnd] = parseChapterRange(bps[i - 1].chapterRef);
        const [curStart, curEnd] = parseChapterRange(bps[i].chapterRef);
        // 还没收窄的合并图：从它里面拆出来的关排在它前面，只要求它收尾更晚
        if (MERGED_STAGE_IDS.has(bps[i].id)) expect(curEnd, `${bps[i].id} 收尾早于上一关 ${bps[i - 1].id}`).toBeGreaterThan(prevEnd);
        else expect(curStart, `${bps[i].id} 早于上一关 ${bps[i - 1].id}`).toBeGreaterThanOrEqual(prevStart);
      }
      // 插关以后序号会变：已有主线关的 id 里是插关前的旧序号，旧关之间的先后不能变；新关的 id 写年份
      if (line === "alliance") {
        expect(bps.map((b) => b.id).filter((id) => LEGACY_ALLIANCE_STAGE_IDS.includes(id))).toEqual([...LEGACY_ALLIANCE_STAGE_IDS]);
        for (const b of bps.filter((x) => !LEGACY_ALLIANCE_STAGE_IDS.includes(x.id))) expect(b.id).toMatch(new RegExp(`^all-${b.era}-[a-z0-9-]+$`));
      }
    }
  });

  it("never fields a general before the novel introduces them", () => {
    for (const sc of CAMPAIGN_SCENARIOS) {
      const [, chapterEnd] = parseChapterRange(sc.chapterRef);
      const events = sc.events ?? [];
      const used = new Set<string>([
        ...(sc.allowedGeneralIds ?? []),
        ...sc.units.flatMap((u) => (u.generalId ? [u.generalId] : [])),
        ...events.flatMap((e) => (e.spawnUnits ?? []).flatMap((u) => (u.generalId ? [u.generalId] : []))),
        ...events.flatMap((e) => (e.defectGeneralId ? [e.defectGeneralId] : [])),
        ...[...(sc.introDialogues ?? []), ...events.flatMap((e) => e.dialogues), ...(sc.victoryDialogues ?? [])]
          .map((d) => d.portraitId)
          .filter((id): id is string => !!id && !!GENERAL_DEFS[id]),
      ]);
      for (const gid of used) {
        expect(GENERAL_DEFS[gid], `${sc.id} 引用了不存在的将领 ${gid}`).toBeDefined();
        expect(GENERAL_DEFS[gid].debutChapter, `${sc.id}（止于第${chapterEnd}章）提前出现 ${gid}`).toBeLessThanOrEqual(
          chapterEnd
        );
      }

      // 开局就在玩家阵营的将领，必须在本关可调配名单里
      const allowed = new Set(sc.allowedGeneralIds ?? []);
      for (const u of sc.units) {
        if (u.faction === sc.playerFaction && u.generalId) {
          expect(allowed.has(u.generalId), `${sc.id} 我方将领 ${u.generalId} 不在 allowedGeneralIds`).toBe(true);
        }
      }
    }
  });
});
