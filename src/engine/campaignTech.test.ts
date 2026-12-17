import { describe, expect, it, vi } from "vitest";
import { CAMPAIGN_TECHS } from "../data/campaignTech";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { generalAptitudes, skillAppliesTo, unitBranch } from "./branches";
import { previewCombat, resolveCombat } from "./combat";
import { advanceTurnAndIncome, assignGeneralToUnit, attackUnit, createInitialGameState, deployEliteUnit, indexTiles, recruitUnit, respawnFallenUnit, type GameState } from "./gameState";
import { attackAura, doctrineScale, effectiveMove, effectiveRange, passiveValue, preparePassives } from "./passives";
import { getReachableHexes } from "./pathfinding";
import { canUnitStillAct } from "./readiness";
import { loadHqProgression, migrateHqProgression, purchaseCampaignTech, techPurchaseBlockReason } from "./progression";
import { scaledSummary } from "../components/GeneralTraits";
import type { HqProgression, PassiveEffects, UnitInstance } from "./types";

const hq = (techLevels: Record<string, number> = {}): HqProgression => ({ merit: 10000, generalRanks: {}, eliteLevels: {}, techLevels });
const unit = (uid: string, q: number, extra: Partial<UnitInstance> = {}): UnitInstance => ({
  uid, q, r: 0, defId: "graycoat_infantry", faction: "alliance", hp: 200, maxHp: 200,
  morale: "normal", acted: false, veterancy: 0, ...extra,
});
function battle(units: UnitInstance[], prog = hq()): GameState {
  const scenario = { ...CAMPAIGN_SCENARIOS[0], units, events: [], introDialogues: [],
    tiles: Array.from({ length: 12 }, (_, q) => ({ q, r: 0, terrain: "plains" as const, owner: "neutral" as const })),
    objectives: [{ id: "goal", text: "hold", type: "capture" as const, targetCoords: [{ q: 11, r: 0 }] }],
    startingResources: { coins: 10000, alloy: 10000, tech: 10000, respawnPoints: 10 },
  };
  return createInitialGameState(scenario, prog);
}
const forecast = (a: UnitInstance, b: UnitInstance, others: UnitInstance[] = []) => {
  const state = battle([]);
  return previewCombat(a, b, indexTiles(state.tiles), [a, b, ...others]);
};

describe("通用将领与战役被动", () => {
  it("移动增加真实可达格，射程只扩展远程，同时用于攻击与待命判断", () => {
    const a = unit("a", 0, { campaignEffects: { move: 1, range: 1 } });
    const state = battle([]);
    const reach = (u: UnitInstance) => getReachableHexes(u, indexTiles(state.tiles), [u]);
    expect(effectiveMove(a)).toBe(UNIT_DEFS[a.defId].move + 1);
    expect(reach(a).size).toBe(reach({ ...a, campaignEffects: {} }).size + 1);
    expect(effectiveRange(a)).toBe(1);
    const gun = { ...a, defId: "mortar_squad", hasMoved: true };
    const target = unit("e", UNIT_DEFS.mortar_squad.rangeMax + 1, { faction: "raiders" });
    expect(forecast(gun, target).canAttack).toBe(true);
    expect(canUnitStillAct(gun, [gun, target])).toBe(true);
    const s = battle([]); s.units = [gun, target];
    expect(attackUnit(s, "a", "e").dealt).toBeGreaterThan(0);
    expect(forecast({ ...gun, campaignEffects: {} }, target).canAttack).toBe(false);
  });
  it("反击增伤仅作用于反击，相邻攻击光环取最大且不含自己、远处或其他阵营", () => {
    const a = unit("a", 0), b = unit("b", 1, { faction: "raiders" });
    const buff = { ...b, campaignEffects: { counter: .5 } };
    expect(forecast(a, buff).defenderCounterDamage).toBeGreaterThan(forecast(a, b).defenderCounterDamage);
    expect(forecast(buff, a).attackerDamageToDefender).toBe(forecast(b, a).attackerDamageToDefender);
    const ally = unit("ally", 1, { campaignEffects: { aura: .2 } });
    expect(attackAura(a, [ally, { ...ally, uid: "second", campaignEffects: { aura: .1 } }])).toBe(.2);
    expect(forecast(a, b, [ally]).attackerDamageToDefender).toBeGreaterThan(forecast(a, b).attackerDamageToDefender);
    expect(attackAura(a, [{ ...ally, faction: "allies" }, { ...ally, q: 3 }, { ...a, campaignEffects: { aura: .5 } }])).toBe(0);
  });
  it("士气不会崩，城市/废墟坚守减伤不影响平原", () => {
    const a = unit("a", 0, { defId: "alliance_tank_1" });
    const b = unit("b", 1, { faction: "raiders", hp: 10000, maxHp: 10000 });
    const tiles = indexTiles(battle([]).tiles);
    // Force the ordinary damage-based morale trigger.
    const weak = { ...b, maxHp: 50 };
    expect(resolveCombat(a, weak, tiles, [a, weak]).defenderMoraleAfter).toBe("low");
    expect(resolveCombat(a, { ...weak, campaignEffects: { steadfast: 1 } }, tiles, [a, weak]).defenderMoraleAfter).toBe("normal");
    for (const terrain of ["city", "ruins", "plains"] as const) {
      tiles.get("1,0")!.terrain = terrain;
      const hit = (effects: PassiveEffects) => previewCombat(a, { ...b, campaignEffects: effects }, tiles, []).attackerDamageToDefender;
      if (terrain === "plains") expect(hit({ urbanCut: .2 })).toBe(hit({}));
      else expect(hit({ urbanCut: .2 })).toBeLessThan(hit({}));
    }
  });
  it("连击恢复移动与攻击，同回合最多一次，跨回合重置，将领与科技不能叠加次数", () => {
    const prog = hq({ armor_combo: 1 });
    const a = unit("a", 0, { defId: "alliance_tank_1", generalId: "zhandilao", hasMoved: true });
    let state = battle([a, unit("b", 1, { hp: 1, faction: "raiders" }), unit("c", 1, { hp: 1, faction: "raiders" })], prog);
    state.tiles.push({ q: 0, r: 1, terrain: "plains", owner: "neutral" });
    state.units[0].hasMoved = true;
    state = attackUnit(state, "a", "b").state;
    expect(state.units[0]).toMatchObject({ acted: false, hasMoved: false, extraActionUsed: true });
    expect(getReachableHexes(state.units[0], indexTiles(state.tiles), state.units).size).toBeGreaterThan(0);
    state = attackUnit(state, "a", "c").state;
    expect(state.units[0].acted).toBe(true);
    expect(advanceTurnAndIncome(state).units[0].extraActionUsed).toBe(false);
    const noKill = battle([a, unit("b", 1, { hp: 9999, maxHp: 9999, faction: "raiders" })], prog);
    expect(attackUnit(noKill, "a", "b").state.units[0].acted).toBe(true);
  });
  it("压制使用真实命中，覆盖较弱效果并持续到下一回合结束后清除", () => {
    let state = battle([unit("a", 0, { defId: "mortar_squad" }), unit("b", 2, { faction: "raiders", hp: 10000, maxHp: 10000 })], hq({ art_suppress: 2 }));
    state = attackUnit(state, "a", "b").state;
    let target = state.units.find(u => u.uid === "b")!;
    expect(target.suppression).toBe(.16);
    const victim = unit("v", 3);
    expect(forecast(target, victim).attackerDamageToDefender).toBeLessThan(forecast({ ...target, suppression: 0 }, victim).attackerDamageToDefender);
    state = advanceTurnAndIncome(state);
    expect(state.units.find(u => u.uid === "b")!.suppression).toBe(.16);
    state = advanceTurnAndIncome(state);
    target = state.units.find(u => u.uid === "b")!;
    expect(target.suppression).toBeUndefined();
  });
  it("回合回血受最大生命限制，只给我方步兵；将领恢复也走相同路径", () => {
    const state = battle([unit("a", 0, { hp: 100 }), unit("b", 1, { faction: "allies", hp: 100 }),
      unit("c", 2, { faction: "raiders", hp: 100 }), unit("tank", 3, { defId: "alliance_tank_1", hp: 100 })], hq({ log_medic: 1 }));
    state.units.push(unit("g", 4, { hp: 199, campaignEffects: { turnHeal: .2 } }));
    const next = advanceTurnAndIncome(state);
    expect(next.units.map(u => u.hp)).toEqual([104, 100, 100, 100, 200]);
  });
});

describe("全体将领新增技能契约", () => {
  it.each(Object.values(GENERAL_DEFS))("$id 保留特色且有2~4技、擅长兵种属性与等级强度符合目标", g => {
    expect(g.skills.length).toBeGreaterThanOrEqual(2);
    expect(g.skills.length).toBeLessThanOrEqual(4);
    const doctrine = g.skills.find(s => s.id === `${g.id}_doctrine`)!;
    expect(doctrine.branches).toEqual(generalAptitudes(g).map(a => a.branch));
    const power = (lv: number) => (1 + doctrine.effects!.attack! * doctrineScale(lv)) * (1 + doctrine.effects!.defense! * doctrineScale(lv));
    expect(power(1)).toBeGreaterThanOrEqual(1.25);
    expect(power(1)).toBeLessThanOrEqual(1.4);
    expect(power(5) / power(1)).toBeGreaterThan(1.9);
    expect(power(5) / power(1)).toBeLessThan(2.1);
    for (const skill of g.skills.filter(s => s.effects)) {
      const def = Object.values(UNIT_DEFS).find(d => skillAppliesTo(skill, d))!;
      const u = unit("a", 0, { defId: def.id, generalId: g.id, skillLevel: 5 });
      const original = g.skills;
      try {
        for (const [key, value] of Object.entries(skill.effects!)) {
          const k = key as keyof PassiveEffects;
          g.skills = original;
          const active = passiveValue(u, k);
          g.skills = original.filter(s => s !== skill);
          expect(active).toBeGreaterThan(passiveValue(u, k));
          expect(value).toBeGreaterThan(0);
        }
      } finally { g.skills = original; }
      if (skill.effects?.attack) expect(scaledSummary(skill.summary, 5, true)).toContain("80%");
    }
  });
  it("新增效果读取将领定义，遵守兵种范围并与科技共用战斗路径", () => {
    const general = GENERAL_DEFS.bianyuan;
    const original = general.skills;
    try {
      general.skills = [{ id: "generic", name: "test", summary: "test", values: {}, branches: ["infantry"],
        effects: { move: 1, range: 1, turnHeal: .1, aura: .1, counter: .2, steadfast: 1, hp: .1 } }];
      const a = unit("a", 0, { generalId: general.id });
      expect(effectiveMove(a)).toBe(UNIT_DEFS[a.defId].move + 1);
      const tank = { ...a, defId: "alliance_tank_1" };
      expect(passiveValue(tank, "move")).toBe(0);
      const prepared = preparePassives(a);
      expect(prepared.maxHp).toBe(220);
      const state = battle([]); state.units = [{ ...prepared, hp: 100 }];
      expect(advanceTurnAndIncome(state).units[0].hp).toBe(122);
      const b = unit("b", 1, { faction: "raiders" });
      expect(forecast(b, a).defenderCounterDamage).toBeGreaterThan(forecast(b, { ...a, generalId: undefined }).defenderCounterDamage);
    } finally { general.skills = original; }
  });
});

describe("战役科技购买、迁移和所有部队入口", () => {
  it("科技不进入征服模式；剧情倒戈后重新按阵营附加或移除科技", () => {
    const prog = hq({ inf_attack: 1, inf_hp: 1 });
    const state = battle([unit("a", 0), unit("b", 1, { faction: "raiders" })], prog);
    const conquest = createInitialGameState({ ...state.scenario, mode: "conquest" }, prog);
    expect(conquest.units[0].campaignEffects).toBeUndefined();
    expect(conquest.units[0].maxHp).toBe(200);
    state.scenario = { ...state.scenario, events: [
      { id: "out", trigger: "turn", turn: 2, dialogues: [], defectUnitUids: ["a"], defectToFaction: "allies" },
      { id: "in", trigger: "turn", turn: 2, dialogues: [], defectUnitUids: ["b"], defectToFaction: "alliance" },
    ] };
    const next = advanceTurnAndIncome(state);
    expect(next.units[0].campaignEffects).toBeUndefined();
    expect(next.units[0].maxHp).toBe(200);
    expect(next.units[1].campaignEffects).toMatchObject({ attack: .06, hp: .08 });
    expect(next.units[1].maxHp).toBe(216);
  });

  it("24项科技有合法价格、前置和上限，全部能顺序买到1级", () => {
    expect(CAMPAIGN_TECHS).toHaveLength(24);
    expect(new Set(CAMPAIGN_TECHS.map(t => t.id)).size).toBe(24);
    let prog = hq();
    for (const t of CAMPAIGN_TECHS) {
      expect(t.maxLevel).toBeGreaterThanOrEqual(1); expect(t.maxLevel).toBeLessThanOrEqual(3);
      expect(t.costs).toHaveLength(t.maxLevel);
      expect(t.costs.every(c => c > 0)).toBe(true);
      const before = prog;
      prog = purchaseCampaignTech(prog, t.id);
      expect(prog.techLevels![t.id]).toBe(1);
      expect(prog.merit).toBe(before.merit - t.costs[0]);
    }
  });
  it("拒绝未知科技、未满足前置、军功不足和超过上限；购买不修改原对象", () => {
    const prog = hq();
    for (const id of ["missing", "armor_combo"]) expect(purchaseCampaignTech(prog, id)).toBe(prog);
    const poor = { ...prog, merit: 0 };
    expect(purchaseCampaignTech(poor, "inf_attack")).toBe(poor);
    let up = purchaseCampaignTech(prog, "inf_attack");
    expect(prog.techLevels).toEqual({});
    up = purchaseCampaignTech(purchaseCampaignTech(up, "inf_attack"), "inf_attack");
    expect(up.techLevels!.inf_attack).toBe(3);
    expect(techPurchaseBlockReason(up, "inf_attack")).toBe("科技已满级");
    expect(purchaseCampaignTech(up, "inf_attack")).toBe(up);
  });
  it("旧存档缺科技补空对象，保留存档键；坏等级清洗", () => {
    const getItem = vi.fn(() => JSON.stringify({ merit: 20, generalRanks: {}, eliteLevels: {} }));
    vi.stubGlobal("localStorage", { getItem });
    try {
      expect(loadHqProgression().techLevels).toEqual({});
      expect(getItem.mock.calls.flat()).toContain("wc404_hq_progression_v1");
      getItem.mockReturnValue(JSON.stringify({ techLevels: { inf_attack: 999, armor_attack: -2, art_attack: "oops" } }));
      expect(loadHqProgression().techLevels).toEqual({ inf_attack: 3 });
      const migrated = migrateHqProgression({ merit: 0, generalRanks: {}, eliteLevels: {}, recruited: [] }, []);
      expect(migrated.techLevels).toEqual({});
      expect(migrateHqProgression(migrated, [])).toBe(migrated);
    } finally { vi.unstubAllGlobals(); }
  });
  it("科技只作用于玩家；不改兵种、征兵表、外观或关卡定义", () => {
    const prog = hq({ inf_attack: 2, inf_defense: 1, inf_hp: 2, log_hp: 1, log_coins: 1, log_respawn: 1 });
    const units = [unit("a", 0), unit("b", 1, { faction: "allies" }), unit("c", 2, { faction: "raiders" })];
    const beforeDefs = JSON.stringify(UNIT_DEFS);
    const base = battle(units), boosted = battle(units, prog);
    expect(boosted.units[0].maxHp).toBe(240);
    expect(boosted.units.slice(1).map(u => u.maxHp)).toEqual([200, 200]);
    expect(boosted.units[0].campaignEffects).toMatchObject({ attack: .12, defense: .08, hp: .2 });
    expect(boosted.resources.coins).toBe(base.resources.coins + 60);
    expect(boosted.resources.respawnPoints).toBe(base.resources.respawnPoints + 1);
    expect(boosted.scenario.unlockedUnitIds).toEqual(base.scenario.unlockedUnitIds);
    expect(boosted.scenario.unlockedEliteIds).toEqual(base.scenario.unlockedEliteIds);
    expect(JSON.stringify(UNIT_DEFS)).toBe(beforeDefs);
    expect(unitBranch(UNIT_DEFS.aa_quad_truck)).toBe("armor");
  });
  it("增援、招募、精英、复活同样携带科技；换将保留技能等级且不重复叠血", () => {
    const prog = hq({ log_hp: 1, cmd_attack: 1 });
    prog.generalRanks = { bianyuan: 3, fangchang: 3 }; prog.skillLevels = { bianyuan: 3, fangchang: 3 };
    let state = battle([unit("a", 0)], prog);
    state.scenario = { ...state.scenario, events: [{ id: "reinforce", trigger: "turn", turn: 2, dialogues: [], spawnUnits: [unit("reinforce", 2)] }] };
    state.tiles[1] = { ...state.tiles[1], owner: "alliance", terrain: "city" };
    state.tiles[3] = { ...state.tiles[3], owner: "alliance", terrain: "shelter" };
    state = advanceTurnAndIncome(state);
    expect(state.units.find(u => u.uid === "reinforce")!.maxHp).toBe(208);
    const recruited = recruitUnit(state, "graycoat_infantry", { q: 1, r: 0 }).units.at(-1)!;
    expect(recruited.maxHp).toBe(Math.round(UNIT_DEFS.graycoat_infantry.maxHp * 1.04));
    const elite = deployEliteUnit(state, "death_corps_guard", { q: 1, r: 0 }).units.at(-1)!;
    expect(elite.campaignEffects!.hp).toBe(.04);
    state.fallenRespawnPool = [{ uid: "fallen", defId: "graycoat_infantry", veterancy: 0, respawnCostCoins: 0, respawnCostPoints: 1 }];
    expect(respawnFallenUnit(state, "fallen", { q: 3, r: 0 }).units.at(-1)!.campaignEffects!.hp).toBe(.04);
    state.deployment = { cap: null, generalIds: ["bianyuan", "fangchang"] };
    const assigned = assignGeneralToUnit(state, "a", "bianyuan");
    expect(assigned.units[0].skillLevel).toBe(3);
    const swapped = assignGeneralToUnit(assigned, "a", "fangchang");
    expect(swapped.units[0].maxHp).toBe(assigned.units[0].maxHp);
    expect(swapped.units[0].campaignEffects!.attack).toBe(.05);
  });
});
