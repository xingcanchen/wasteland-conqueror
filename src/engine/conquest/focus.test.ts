import { describe, expect, it } from "vitest";
import { CONQUEST_211 } from "../../data/conquest/era211";
import { FOCUS_TREES, NATION_TREE, SPECIAL_UNIT_IDS, describeFocusEffect, treeOf } from "../../data/conquest/focusTrees";
import { CONQUEST_TECHS } from "../../data/conquestTech";
import { CAMPAIGN_TECHS } from "../../data/campaignTech";
import { GENERAL_DEFS, UNIT_DEFS } from "../../data/roster";
import { CAMPAIGN_SCENARIOS } from "../../data/scenarios";
import { previewCombat } from "../combat";
import { combatTechOf } from "../development";
import { advanceTurnAndIncome, createInitialGameState, indexTiles, recruitUnit, type GameState } from "../gameState";
import { DEFAULT_HQ_PROGRESSION, purchaseCampaignTech } from "../progression";
import type { FactionId, HqProgression } from "../types";
import { playerGenCost } from "./actions";
import {
  FOREIGN_MARKUP, conquestUnitCost, focusBlockReason, focusEffectsOf, playerGeneralPool, playerRoster, specialBlockReason, startFocus,
} from "./focus";
import { conquestDeployment, generalsInGen, rosterInGen } from "./generals";
import { GEN_COSTS, nationOf } from "./rules";
import { createConquestGameState } from "./setup";

const fresh = (f: FactionId = "alliance", hq?: HqProgression) => createConquestGameState(CONQUEST_211, f, "veteran", hq, 5);
const patchNation = (s: GameState, f: FactionId, patch: object): GameState => ({
  ...s, scenario: { ...s.scenario, conquest: { ...s.scenario.conquest!, nations: s.scenario.conquest!.nations.map((n) => (n.id === f ? { ...n, ...patch } : n)) } },
});
const capitalSite = (s: GameState, f: FactionId) => {
  const n = nationOf(s.scenario, f)!;
  return s.tiles.find((t) => t.q === n.capital.q && t.r === n.capital.r)!;
};
const clearAround = (s: GameState, f: FactionId): GameState => {
  const cap = capitalSite(s, f);
  return { ...s, units: s.units.filter((u) => Math.abs(u.q - cap.q) + Math.abs(u.r - cap.r) > 3) };
};

describe("纪年征服：全兵种开放和外国兵种加价", () => {
  it("玩家能造别国的兵，外国兵银币 +25%、合金 +40%，本国兵原价；电脑只造本国兵", () => {
    const s = fresh();
    const native = rosterInGen(s.scenario, "alliance");
    const foreign = s.scenario.unlockedUnitIds.filter((id) => !native.includes(id));
    expect(foreign.length).toBeGreaterThan(5);
    expect(foreign).toContain("legion_clone");
    const d = UNIT_DEFS.legion_clone;
    expect(conquestUnitCost(s.scenario, "alliance", "legion_clone")).toEqual({
      coins: Math.round(d.costCoins * (1 + FOREIGN_MARKUP.coins)), alloy: Math.round(d.costAlloy * (1 + FOREIGN_MARKUP.alloy)) });
    const n0 = native[0];
    expect(conquestUnitCost(s.scenario, "alliance", n0)).toEqual({ coins: UNIT_DEFS[n0].costCoins, alloy: UNIT_DEFS[n0].costAlloy });
    // 电脑的兵种表不变
    expect(rosterInGen(s.scenario, "legion")).not.toContain(native.find((id) => !rosterInGen(s.scenario, "legion").includes(id)) ?? "x");
    // 还没到年份的兵不开放
    for (const id of s.scenario.unlockedUnitIds) expect(Number(UNIT_DEFS[id].minEra ?? 211)).toBeLessThanOrEqual(211);
  });

  it("造外国兵扣的是加价后的钱", () => {
    let s = clearAround(fresh(), "alliance");
    s = { ...s, resources: { ...s.resources, coins: 5000, alloy: 5000 } };
    const cap = capitalSite(s, "alliance");
    const next = recruitUnit(s, "legion_clone", cap);
    const cost = conquestUnitCost(s.scenario, "alliance", "legion_clone");
    expect(next.resources.coins).toBe(5000 - cost.coins);
    expect(next.resources.alloy).toBe(5000 - cost.alloy);
  });

  it("别国将领：本国还在图上请不来，本国亡了就能请", () => {
    const s = fresh();
    const owner = s.scenario.conquest!.nations.find((n) => n.id !== "alliance" && generalsInGen(s.scenario, n.id).length)!;
    const legionGeneral = generalsInGen(s.scenario, owner.id)[0];
    expect(GENERAL_DEFS[legionGeneral]).toBeTruthy();
    expect(playerGeneralPool(s.scenario)).not.toContain(legionGeneral);
    const gone = patchNation(s, owner.id, { eliminated: true });
    expect(playerGeneralPool(gone.scenario)).toContain(legionGeneral);
    expect(conquestDeployment(gone.scenario, DEFAULT_HQ_PROGRESSION).generalIds).toContain(legionGeneral);
  });
});

describe("纪年征服：国策树", () => {
  it("每个势力都有树：起手 1 项、左右各 4 项，说明文字都生成得出来", () => {
    for (const n of CONQUEST_211.nations) expect(treeOf(n.id)).toBeTruthy();
    for (const t of Object.values(FOCUS_TREES)) {
      expect(t.focuses.filter((f) => f.line === "root")).toHaveLength(1);
      expect(t.focuses.filter((f) => f.line === "left")).toHaveLength(4);
      expect(t.focuses.filter((f) => f.line === "right")).toHaveLength(4);
      for (const f of t.focuses) expect(describeFocusEffect(f.effect).length).toBeGreaterThan(0);
    }
    for (const tree of Object.values(NATION_TREE)) expect(FOCUS_TREES[tree!]).toBeTruthy();
    // 特殊兵种都有造价
    for (const id of SPECIAL_UNIT_IDS) expect(UNIT_DEFS[id]).toBeTruthy();
  });

  it("先点起手，再选一条线顺着点；选了左线右线就关上；同时只能推进一项", () => {
    let s = fresh();
    expect(focusBlockReason(s.scenario, "alliance", "al_l1")).toContain("先完成");
    s = startFocus(s, "al_root");
    expect(nationOf(s.scenario, "alliance")!.focus).toEqual({ id: "al_root", left: 2 });
    expect(focusBlockReason(s.scenario, "alliance", "al_l1")).toBe("同时只能推进一项国策");
    s = advanceTurnAndIncome(s);
    expect(nationOf(s.scenario, "alliance")!.focus?.left).toBe(1);
    s = advanceTurnAndIncome(s);
    expect(nationOf(s.scenario, "alliance")!.focusDone).toEqual(["al_root"]);
    expect(focusBlockReason(s.scenario, "alliance", "al_l2")).toContain("先完成");
    s = startFocus(s, "al_r1");
    s = patchNation(s, "alliance", { focus: undefined, focusDone: ["al_root", "al_r1"] });
    expect(focusBlockReason(s.scenario, "alliance", "al_l1")).toBe("已经走了另一条路线");
    expect(focusBlockReason(s.scenario, "alliance", "al_r2")).toBeNull();
  });

  it("国策生效：收入、造价打折、征召、战斗加成", () => {
    let s = clearAround(fresh(), "alliance");
    // 起手：每回合 +20 银币、+3 科技点
    const before = advanceTurnAndIncome(s).resources;
    const withRoot = advanceTurnAndIncome(patchNation(s, "alliance", { focusDone: ["al_root"] })).resources;
    expect(withRoot.coins - before.coins).toBe(20);
    expect(withRoot.tech - before.tech).toBe(3);
    // 扩大培养舱：步兵 -15%
    const inf = rosterInGen(s.scenario, "alliance").find((id) => UNIT_DEFS[id].category === "infantry")!;
    const cut = patchNation(s, "alliance", { focusDone: ["al_root", "al_r1"] });
    expect(conquestUnitCost(cut.scenario, "alliance", inf).coins).toBe(Math.round(UNIT_DEFS[inf].costCoins * 0.85));
    // 灰外套大扩编：完成时首都旁征召 3 支步兵
    s = patchNation(s, "alliance", { focusDone: ["al_root", "al_r1"], focus: { id: "al_r2", left: 1 } });
    const count = (x: GameState) => x.units.filter((u) => u.faction === "alliance" && u.hp > 0).length;
    const done = advanceTurnAndIncome(s);
    expect(count(done)).toBe(count(s) + 3);
    // 不讲武德：步兵伤害 +10%，会进到战斗预测里
    const atk = patchNation(done, "alliance", { focusDone: ["al_root", "al_r1", "al_r2", "al_r3"] });
    expect(combatTechOf(atk).alliance?.focusAttack?.infantry).toBeCloseTo(0.1);
    const me = atk.units.find((u) => u.faction === "alliance" && UNIT_DEFS[u.defId].category === "infantry")!;
    const foe = { ...atk.units.find((u) => u.faction !== "alliance")!, q: me.q + 1, r: me.r };
    const map = indexTiles(atk.tiles);
    const plain = previewCombat(me, foe, map, [me, foe], combatTechOf(done), "alliance");
    const boosted = previewCombat(me, foe, map, [me, foe], combatTechOf(atk), "alliance");
    expect(boosted.attackerDamageToDefender).toBeGreaterThan(plain.attackerDamageToDefender);
  });

  it("电脑势力自己推进国策", () => {
    let s = fresh();
    for (let i = 0; i < 6; i++) s = advanceTurnAndIncome(s);
    const legion = nationOf(s.scenario, "legion")!;
    expect((legion.focusDone ?? []).length).toBeGreaterThanOrEqual(1);
    expect(legion.focus).toBeTruthy();
  });
});

describe("纪年征服：特殊兵种", () => {
  it("军团“徘徊者计划”解锁徘徊者坦克，同时最多 2 支，到 212 年那一代才能造", () => {
    let s = clearAround(fresh("legion"), "legion");
    expect(s.scenario.unlockedUnitIds).not.toContain("wanderer_tank");
    const tree = FOCUS_TREES.legion.focuses.filter((f) => f.line !== "left").map((f) => f.id);
    s = patchNation(s, "legion", { focusDone: tree });
    expect(specialBlockReason(s, "legion", "wanderer_tank")).toContain("212");
    s = patchNation(s, "legion", { gen: 2 });
    expect(playerRoster(s.scenario)).toContain("wanderer_tank");
    expect(specialBlockReason(s, "legion", "wanderer_tank")).toBeNull();
    s = { ...s, resources: { ...s.resources, coins: 9999, alloy: 9999 } };
    const cap = capitalSite(s, "legion");
    const one = recruitUnit(s, "wanderer_tank", cap);
    expect(one.units.filter((u) => u.defId === "wanderer_tank")).toHaveLength(1);
    const tank = one.units.at(-1)!;
    const two = { ...one, units: [...one.units.filter((u) => u.uid !== tank.uid), { ...tank, uid: "x-1", q: cap.q + 9 }, { ...tank, uid: "x-2", q: cap.q + 11 }] };
    expect(specialBlockReason(two, "legion", "wanderer_tank")).toBe("同时最多 2 支");
    expect(recruitUnit(two, "wanderer_tank", cap).units.length).toBe(two.units.length);
  });

  it("战役关卡照旧造不了唯一单位", () => {
    const camp = createInitialGameState(CAMPAIGN_SCENARIOS[0]);
    const site = camp.tiles.find((t) => t.owner === camp.scenario.playerFaction && (t.terrain === "city" || t.terrain === "shelter"))!;
    const rich = { ...camp, resources: { ...camp.resources, coins: 9999, alloy: 9999 }, units: camp.units.filter((u) => u.q !== site.q || u.r !== site.r) };
    expect(recruitUnit(rich, "wanderer_tank", site).units.length).toBe(rich.units.length);
  });
});

describe("局外征服科技", () => {
  const withCq = (levels: Record<string, number>): HqProgression => ({ ...DEFAULT_HQ_PROGRESSION, techLevels: { ...levels } });

  it("开局家底、军备规划、前沿指挥部、跨国采购按等级生效", () => {
    const base = fresh("alliance", DEFAULT_HQ_PROGRESSION);
    const s = fresh("alliance", withCq({ cq_funds: 2, cq_alloy: 1, cq_arsenal: 1, cq_command: 1, cq_trade: 2 }));
    expect(s.resources.coins - base.resources.coins).toBe(200);
    expect(s.resources.alloy - base.resources.alloy).toBe(40);
    expect(playerGenCost(s, 2)).toBe(Math.round(GEN_COSTS[2] * 0.92));
    expect(s.deployment?.cap).toBe(12);
    // 跨国采购 2 级：外国兵加价减半
    expect(conquestUnitCost(s.scenario, "alliance", "legion_clone").coins).toBe(Math.round(UNIT_DEFS.legion_clone.costCoins * (1 + FOREIGN_MARKUP.coins / 2)));
  });

  it("征服科技不进战役关卡，战役科技不进征服局；存档清理保留两种编号", () => {
    const hq = withCq({ cq_funds: 1, [CAMPAIGN_TECHS[0].id]: 1 });
    const camp = createInitialGameState(CAMPAIGN_SCENARIOS[0], { ...hq, techLevels: { ...hq.techLevels, cq_funds: 1 } });
    expect(Object.keys(camp.hqProgression?.techLevels ?? {}).some((id) => id.startsWith("cq_"))).toBe(false);
    const cq = fresh("alliance", hq);
    expect(Object.keys(cq.hqProgression?.techLevels ?? {}).every((id) => id.startsWith("cq_"))).toBe(true);
    expect(cq.scenario.conquest?.cqTech).toEqual({ cq_funds: 1 });
    // 用军功研究征服科技
    const rich = { ...DEFAULT_HQ_PROGRESSION, merit: 1000 };
    const bought = purchaseCampaignTech(rich, "cq_funds");
    expect(bought.techLevels?.cq_funds).toBe(1);
    expect(bought.merit).toBe(1000 - CONQUEST_TECHS.find((t) => t.id === "cq_funds")!.costs[0]);
    expect(purchaseCampaignTech(rich, "cq_alloy")).toBe(rich);
  });

  it("国策效果汇总：特殊兵种的上限加精英编制", () => {
    const s = patchNation(fresh("legion", withCq({ cq_elite: 1 })), "legion", { gen: 2, focusDone: FOCUS_TREES.legion.focuses.filter((f) => f.line !== "left").map((f) => f.id) });
    expect(focusEffectsOf(s.scenario, "legion").specials).toEqual([{ unitId: "wanderer_tank", cap: 2 }]);
    expect(specialBlockReason({ ...s, units: [] }, "legion", "wanderer_tank")).toBeNull();
    const three = { ...s, units: [0, 1].map((i) => ({ ...s.units[0], uid: `w${i}`, defId: "wanderer_tank", faction: "legion" as FactionId, hp: 100 })) };
    expect(specialBlockReason(three, "legion", "wanderer_tank")).toBeNull();
  });
});
