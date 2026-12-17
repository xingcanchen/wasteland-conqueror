import { afterEach, describe, expect, it, vi } from "vitest";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { UNIT_DEFS } from "../data/roster";
import { applyDifficulty, DIFFICULTIES, enemyDamageMult, enemyHpMult, freshScenarioFor, DIFFICULTY_ORDER, isDifficultyUnlocked, loadDifficultyProgress, recordDifficultyClear, saveDifficultyProgress, scenarioDifficulty, STORAGE_DIFFICULTY_KEY } from "./difficulty";
import { combatTechOf, TECH_MAX_LEVEL } from "./development";
import { advanceTurnAndIncome, createInitialGameState, moveUnit } from "./gameState";
import { runEnemyAiTurn, runEnemyProduction } from "./ai";
import { TERRAIN_STYLES } from "../styles/palette";
import { coordKey } from "./hexMath";
import { ax } from "../data/scenarios/mapBuilder";
import { LEGACY_ALLIANCE_STAGE_IDS, legacyAllianceOrder } from "./campaignProgress";

/** 插关前的第 n 关（按 id 找，插了新关也不变） */
const legacyStage = (n: number) => CAMPAIGN_SCENARIOS.find((s) => s.id === LEGACY_ALLIANCE_STAGE_IDS[n - 1])!;

afterEach(() => vi.unstubAllGlobals());
describe("difficulty", () => {
  it.each(CAMPAIGN_SCENARIOS)("$id keeps rookie unchanged and scales only specified fields immutably", scenario => {
    const before = structuredClone(scenario);
    expect(applyDifficulty(scenario, "rookie")).toEqual({ ...scenario, difficulty: "rookie" });
    expect(scenarioDifficulty(scenario)).toBe("rookie");
    for (const id of ["veteran", "hardcore"] as const) {
      const d = DIFFICULTIES[id], scaled = applyDifficulty(scenario, id);
      const originalUnits = [...scenario.units, ...(scenario.events ?? []).flatMap(e => e.spawnUnits ?? [])];
      const scaledUnits = [...scaled.units, ...(scaled.events ?? []).flatMap(e => e.spawnUnits ?? [])];
      for (const u of originalUnits) {
        expect(scaledUnits.find(v => v.uid === u.uid)).toEqual(scenario.hostileFactions.includes(u.faction)
          ? { ...u, hp: Math.round(u.hp * enemyHpMult(scenario, id)), maxHp: Math.round(u.maxHp * enemyHpMult(scenario, id)) } : u);
      }
      expect(scaled.startingResources).toEqual({ ...scenario.startingResources,
        coins: Math.round(scenario.startingResources.coins * d.playerFundsMult), alloy: Math.round(scenario.startingResources.alloy * d.playerFundsMult),
        respawnPoints: Math.max(1, Math.round(scenario.startingResources.respawnPoints * d.respawnPointsMult)) });
      for (const [i,r] of (scenario.enemyProduction ?? []).entries()) expect(scaled.enemyProduction![i]).toEqual({ ...r,
        startingFunds: { coins: Math.round(r.startingFunds.coins*d.enemyProduction.fundsMult), alloy: Math.round(r.startingFunds.alloy*d.enemyProduction.fundsMult) },
        incomeMultiplier: (r.incomeMultiplier ?? 1)*d.enemyProduction.incomeMult,
        ...(r.maxProduced === undefined ? {} : { maxProduced: Math.ceil(r.maxProduced*d.enemyProduction.maxProducedMult) }) });
      expect(scaled.objectives).toEqual(scenario.objectives); expect(scaled.tiles).toEqual(scenario.tiles);
      expect(scenarioDifficulty(scaled)).toBe(id);
    }
    expect(scenario).toEqual(before);
  });
  it.each(CAMPAIGN_SCENARIOS)("$id adds cumulative garrisons and event reinforcements once, with scaled HP", scenario => {
    for (const id of ["veteran", "hardcore"] as const) {
      const scaled = applyDifficulty(scenario, id);
      const groups = id === "hardcore" ? ["veteran", "hardcore"] as const : ["veteran", "veteranOnly"] as const;
      const sources = [{ base: scenario.units, extra: scenario.difficultyUnits, result: scaled.units },
        ...(scenario.events ?? []).map((e, i) => ({ base: e.spawnUnits ?? [], extra: e.difficultySpawns, result: scaled.events![i].spawnUnits ?? [] }))];
      for (const { base, extra, result } of sources) {
        const added = groups.flatMap(g => extra?.[g] ?? []);
        expect(result.map(u => u.uid)).toEqual([...base, ...added].map(u => u.uid));
        for (const u of added) expect(result.find(v => v.uid === u.uid)).toEqual({ ...u,
          hp: Math.round(u.hp * enemyHpMult(scenario, id)), maxHp: Math.round(u.maxHp * enemyHpMult(scenario, id)) });
      }
    }
  });
  it("caps difficulty technology at the supported maximum", () => {
    for (const d of Object.values(DIFFICULTIES)) {
      expect(Number.isInteger(d.enemyTechLevel)).toBe(true);
      expect(d.enemyTechLevel).toBeGreaterThanOrEqual(0);
      expect(d.enemyTechLevel).toBeLessThanOrEqual(TECH_MAX_LEVEL);
    }
  });
  it.each(DIFFICULTY_ORDER)("%s keeps stage-8 guards at their posts and preserves E7/E8 capture effects", id => {
    const scenario = applyDifficulty(legacyStage(8), id);
    const initial = createInitialGameState(scenario);
    const afterAi = runEnemyAiTurn(initial).state;
    for (const [uid, col, row] of [["u-08-anchor-guard", 4, 3], ["u-08-camp-guard", 2, 2]] as const) {
      expect(afterAi.units.find(u => u.uid === uid)).toMatchObject({ ...ax(col, row), anchor: { ...ax(col, row), radius: 0 } });
    }
    for (const [event, col, row] of [["evt-08-E7", 4, 3], ["evt-08-E8", 2, 2]] as const) {
      const dest = ax(col, row), start = ax(col, row + 1);
      const mover = { ...initial.units.find(u => u.uid === "u-08-hospital")!, ...start };
      const state = moveUnit({ ...initial, units: [mover, ...initial.units.filter(u => u.uid !== mover.uid &&
        coordKey(u.q, u.r) !== coordKey(dest.q, dest.r) && coordKey(u.q, u.r) !== coordKey(start.q, start.r))] }, mover.uid, dest);
      expect(state.triggeredEvents).toContain(event);
      if (event === "evt-08-E7") expect(state.units.find(u => u.uid === "u-08-ironheart")?.faction).toBe("alliance");
    }
  });
  it("feeds difficulty spawns through the existing event engine", () => {
    for (const id of DIFFICULTY_ORDER) {
      const scenario = applyDifficulty(legacyStage(6), id);
      const state = advanceTurnAndIncome(createInitialGameState(scenario));
      const event = scenario.events!.find(e => e.id === "evt-06-E1")!;
      expect(state.triggeredEvents).toContain(event.id);
      for (const u of event.spawnUnits!) expect(state.units.find(v => v.uid === u.uid)).toMatchObject({ defId: u.defId, hp: u.hp, maxHp: u.maxHp });
      if (id === "rookie") expect(state.units.some(u => /u-06-[vh]-/.test(u.uid))).toBe(false);
    }
  });
  it("keeps every extra unit canonical, legally placed and globally unique", () => {
    const bans: Record<number, string[]> = { 1: ["bloodhand_rhino"], 3: ["wild_deathclaw"], 4: ["conqueror_10"], 7: ["conqueror_10", "aa_quad_truck", "exo_infantry"], 8: ["iron_heart_airship"], 9: ["hyena_apc"] };
    const allUids = CAMPAIGN_SCENARIOS.flatMap(s => [...s.units, ...(s.events ?? []).flatMap(e => e.spawnUnits ?? [])]).map(u => u.uid);
    const seenUids = new Set(allUids);
    for (const s of CAMPAIGN_SCENARIOS) {
      const original = [...s.units, ...(s.events ?? []).flatMap(e => e.spawnUnits ?? [])];
      for (const source of [{ groups: s.difficultyUnits, base: s.units }, ...(s.events ?? []).map(e => ({ groups: e.difficultySpawns, base: [...s.units, ...(e.spawnUnits ?? [])] }))]) {
        // Both groups coexist on hardcore: check their combined positions too.
        const shared = new Set(source.base.map(u => coordKey(u.q, u.r)));
        for (const u of source.groups?.veteran ?? []) shared.add(coordKey(u.q, u.r));
        // 只在老玩家档的部队与硬核追加部队不会同场（可以用同一格），但都要和开局部队、老玩家共用部队错开
        const veteranOccupied = new Set(source.base.map(u => coordKey(u.q, u.r)));
        const placed = [...(source.groups?.veteran ?? []).map(u => ({ u, occupied: veteranOccupied })),
          ...[source.groups?.hardcore ?? [], source.groups?.veteranOnly ?? []].flatMap(group => { const occupied = new Set(shared); return group.map(u => ({ u, occupied })); })];
        for (const { u, occupied } of placed) {
          expect(seenUids.has(u.uid), u.uid).toBe(false); seenUids.add(u.uid);
          expect(s.hostileFactions, u.uid).toContain(u.faction);
          expect(u.generalId, u.uid).toBeUndefined();
          expect(original.some(v => v.faction === u.faction && v.defId === u.defId), u.uid).toBe(true);
          const def = UNIT_DEFS[u.defId];
          expect(def.isElite, u.uid).not.toBe(true);
          expect(u.maxHp, u.uid).toBe(def.maxHp);
          expect(u.hp, u.uid).toBeGreaterThan(0);
          expect(u.hp, u.uid).toBeLessThanOrEqual(u.maxHp);
          expect(bans[legacyAllianceOrder(s.id)] ?? [], u.uid).not.toContain(u.defId);
          const key = coordKey(u.q, u.r), tile = s.tiles.find(t => coordKey(t.q, t.r) === key);
          expect(tile, u.uid).toBeDefined();
          expect(tile!.owner, u.uid).not.toBe(s.playerFaction);
          const legal = def.category === "air" || (def.category === "naval" ? ["river", "bridge"].includes(tile!.terrain)
            : ["glider_airborne", "orbital_shock"].includes(def.id) ? tile!.terrain !== "river" : TERRAIN_STYLES[tile!.terrain].passableGround);
          expect(legal, u.uid).toBe(true);
          expect(occupied.has(key), u.uid).toBe(false); occupied.add(key);
        }
      }
    }
  });
  it("grants hostile tech only above rookie", () => {
    for (const id of DIFFICULTY_ORDER) {
      const s = createInitialGameState(applyDifficulty(legacyStage(1), id));
      s.techLevels = { infantry: 3, armor: 1, artillery: 2, civic: 1 };
      const tech = combatTechOf(s);
      expect(tech[s.scenario.playerFaction]).toEqual(s.techLevels);
      for (const faction of s.scenario.hostileFactions) expect(tech[faction]).toEqual(id === "rookie" ? undefined : {
        infantry: DIFFICULTIES[id].enemyTechLevel, armor: DIFFICULTIES[id].enemyTechLevel, artillery: DIFFICULTIES[id].enemyTechLevel, civic: 0,
        ...(enemyDamageMult(s.scenario, id) !== 1 ? { damageMult: enemyDamageMult(s.scenario, id) } : {}) });
    }
  });
  it("scales recruited enemy HP", () => {
    let s = createInitialGameState(applyDifficulty(legacyStage(1), "hardcore"));
    s = { ...s, units: s.units.filter(u => u.faction === s.scenario.playerFaction) };
    const result = runEnemyProduction(s);
    expect(result.produced!.length).toBeGreaterThan(0);
    for (const p of result.produced!) expect(result.state.units.find(u => u.uid === p.uid)?.maxHp).toBe(Math.round(UNIT_DEFS[p.defId].maxHp * DIFFICULTIES.hardcore.enemyHpMult));
  });
  it("migrates old stars only when new key is absent, saves, retains best stars and unlocks locally", () => {
    const data = new Map<string,string>();
    vi.stubGlobal("localStorage", { getItem: (k:string) => data.get(k) ?? null, setItem: (k:string,v:string) => data.set(k,v) });
    let p = loadDifficultyProgress({ a: 2, b: 0 }); expect(p).toEqual({ a: { rookie: 2 } });
    expect(isDifficultyUnlocked({}, "a", "rookie")).toBe(true);
    expect(isDifficultyUnlocked(p, "a", "veteran")).toBe(true);
    expect(isDifficultyUnlocked(p, "b", "veteran")).toBe(false);
    expect(isDifficultyUnlocked(p, "a", "hardcore")).toBe(false);
    const before = structuredClone(p); const next = recordDifficultyClear(p, "a", "veteran", 3);
    expect(p).toEqual(before); p = next;
    expect(recordDifficultyClear(p, "a", "veteran", 1)).toEqual(p);
    expect(isDifficultyUnlocked(p, "a", "hardcore")).toBe(true);
    saveDifficultyProgress(p); expect(loadDifficultyProgress({ c: 3 })).toEqual(p);
    data.set(STORAGE_DIFFICULTY_KEY, '{}'); expect(loadDifficultyProgress({ c: 3 })).toEqual({});
    data.set(STORAGE_DIFFICULTY_KEY, 'bad'); expect(loadDifficultyProgress({})).toEqual({});
  });
  it("loading a save keeps its difficulty while picking up the latest scenario data", () => {
    const base = legacyStage(7);
    const savedHard = applyDifficulty(base, "hardcore");
    const restored = freshScenarioFor(savedHard, CAMPAIGN_SCENARIOS);
    expect(scenarioDifficulty(restored)).toBe("hardcore");
    expect(restored).toEqual(applyDifficulty(base, "hardcore"));
    // 旧存档没有难度字段：按萌新
    const legacy = { ...base, difficulty: undefined };
    expect(scenarioDifficulty(freshScenarioFor(legacy, CAMPAIGN_SCENARIOS))).toBe("rookie");
    // 目录里找不到的关卡原样返回，不会二次套倍率
    const orphan = { ...savedHard, id: "gone" };
    expect(freshScenarioFor(orphan, CAMPAIGN_SCENARIOS)).toBe(orphan);
    // 整关重做过的关：重做前的存档留着旧版，不换成新数据；同一版的照常换新
    const redone = CAMPAIGN_SCENARIOS.find((s) => (s.contentRevision ?? 1) > 1)!;
    const oldSave = { ...redone, contentRevision: undefined, events: [], difficulty: "veteran" as const };
    expect(freshScenarioFor(oldSave, CAMPAIGN_SCENARIOS)).toBe(oldSave);
    expect(freshScenarioFor({ ...redone, events: [] }, CAMPAIGN_SCENARIOS).events).toEqual(redone.events);
    // 重新挑战时指定难度
    expect(scenarioDifficulty(freshScenarioFor(savedHard, CAMPAIGN_SCENARIOS, "veteran"))).toBe("veteran");
  });
  it("production respects all unique-unit bans and has owned sites", () => {
    const bans: Record<number,string[]> = { 1: ["bloodhand_rhino"], 3: ["wild_deathclaw"], 4: ["conqueror_10"], 7: ["conqueror_10", "aa_quad_truck", "exo_infantry"], 8: ["iron_heart_airship"], 9: ["hyena_apc"] };
    expect(legacyStage(6).enemyProduction).toBeUndefined();
    for (const s of CAMPAIGN_SCENARIOS) for (const r of s.enemyProduction ?? []) {
      expect(s.tiles.some(t => t.owner === r.faction && ["city", "shelter"].includes(t.terrain))).toBe(true);
      const seen = [...s.units, ...(s.events ?? []).flatMap(e => e.spawnUnits ?? [])].filter(u => u.faction === r.faction).map(u => u.defId);
      for (const id of r.unitIds) { expect(seen).toContain(id); expect(UNIT_DEFS[id].isElite).not.toBe(true); expect(bans[legacyAllianceOrder(s.id)] ?? []).not.toContain(id); expect(["x16_android", "wanderer_tank"]).not.toContain(id); }
    }
  });
});
