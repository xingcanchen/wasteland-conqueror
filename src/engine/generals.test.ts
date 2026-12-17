import { describe, expect, it } from "vitest";
import { FACTION_LINE_GENERAL_CAP, STAGE_GENERAL_CAPS, isFactionLineStage } from "../data/scenarios/difficultyTuning";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { generalAptitudes, skillScale, unitBranch } from "./branches";
import { previewCombat, resolveCombat } from "./combat";
import { GENERAL_CAP_DEFAULT, GENERAL_CAP_RANGE, generalCap, lockedGeneralIds, selectableGeneralIds, storyGeneralIds } from "./deployment";
import { applyDifficulty } from "./difficulty";
import { advanceTurnAndIncome, assignGeneralToUnit, createInitialGameState, generalChangeBlockReason, generalsInPlay, getAvailablePlayerGenerals, type GameState } from "./gameState";
import { coordKey } from "./hexMath";
import { getReachableHexes } from "./pathfinding";
import {
  ALLY_GENERAL_IDS,
  DEFAULT_HQ_PROGRESSION,
  FREE_RECRUITS_AFTER_STAGE,
  getGeneralSkillLevel,
  grantClearedLineRecruits,
  grantStageRecruits,
  LINE_FREE_RECRUITS,
  generalPoolFaction,
  HQ_FACTIONS,
  hqGeneralIds,
  migrateHqProgression,
  recruitGeneralWithMerit,
  recruitPrice,
  skillUpgradeBlockReason,
  STARTING_RECRUITS,
  upgradeSkillWithMerit,
} from "./progression";
import { LEGACY_ALLIANCE_STAGE_IDS } from "./campaignProgress";
import type { HexTile, HqProgression, TerrainType, UnitInstance } from "./types";

const tiles = (terrain: (q: number, r: number) => TerrainType = () => "plains"): Map<string, HexTile> => {
  const m = new Map<string, HexTile>();
  for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) m.set(coordKey(q, r), { q, r, terrain: terrain(q, r), owner: "neutral" });
  return m;
};
const unit = (uid: string, defId: string, faction: UnitInstance["faction"], q: number, r: number, extra: Partial<UnitInstance> = {}): UnitInstance => ({
  uid, defId, faction, q, r, hp: UNIT_DEFS[defId].maxHp, maxHp: UNIT_DEFS[defId].maxHp, morale: "normal", veterancy: 0, acted: false, ...extra,
});
const hq = (over: Partial<HqProgression> = {}): HqProgression => ({ ...structuredClone(DEFAULT_HQ_PROGRESSION), ...over });

describe("将领技能等级与擅长兵种", () => {
  it("技能按等级放大：Lv1 原值，每级 +15%，Lv5 为 1.6 倍", () => {
    expect([1, 2, 3, 4, 5].map(skillScale)).toEqual([1, 1.15, 1.3, 1.45, 1.6]);
    const map = tiles();
    const enemy = unit("e", "raider_mob", "raiders", 2, 1);
    const at = (lv: number) => previewCombat(unit("a", "graycoat_infantry", "alliance", 1, 1, { generalId: "bianyuan", skillLevel: lv }), enemy, map, []);
    const base = previewCombat(unit("a", "graycoat_infantry", "alliance", 1, 1), enemy, map, []).attackerDamageToDefender;
    expect(at(1).tags).toContain("工兵铲冲锋+30%");
    expect(at(5).tags).toContain("工兵铲冲锋+48%");
    expect(at(5).attackerDamageToDefender).toBeGreaterThan(at(1).attackerDamageToDefender);
    expect(at(1).attackerDamageToDefender).toBeGreaterThan(base);
  });

  it("将领带着不对口的兵种时，限定兵种的技能不生效", () => {
    const map = tiles();
    const enemy = unit("e", "raider_mob", "raiders", 2, 1);
    const onTruck = previewCombat(unit("a", "armed_pickup", "alliance", 1, 1, { generalId: "bianyuan" }), enemy, map, []);
    expect(onTruck.tags.some((t) => t.startsWith("工兵铲冲锋"))).toBe(false);
    expect(onTruck.tags).not.toContain("白刃压制反击");
  });

  it("原先只有文字的技能现在生效：鼹鼠、战地佬、蚊子、捡垃圾、殷方", () => {
    const map = tiles((q) => (q === 1 ? "forest" : "plains"));
    const foot = unit("e", "raider_mob", "raiders", 2, 1);
    expect(previewCombat(unit("a", "aa_quad_truck", "alliance", 1, 2, { generalId: "moles" }), unit("e", "raider_mob", "raiders", 2, 2), map, []).tags).toContain("步坦防空网+20%");
    expect(previewCombat(unit("a", "scavenger_militia", "alliance", 1, 1, { generalId: "lajijun" }), foot, map, []).tags).toContain("丛林领域+30%");
    expect(previewCombat(unit("a", "graycoat_infantry", "alliance", 1, 1, { generalId: "yinfang" }), foot, map, []).tags).toContain("螳螂手术刃+20%");
    const tank = (gen?: string) => unit("t", "alliance_tank_1", "alliance", 3, 3, gen ? { generalId: gen } : {});
    const shooter = unit("s", "raider_mob", "raiders", 4, 3);
    expect(previewCombat(shooter, tank("zhandilao"), map, []).attackerDamageToDefender)
      .toBeLessThan(previewCombat(shooter, tank(), map, []).attackerDamageToDefender);
  });

  it("击杀回血按技能等级放大", () => {
    const map = tiles();
    const weak = { ...unit("e", "raider_mob", "raiders", 2, 1), hp: 1 };
    const hurt = (lv: number) => ({ ...unit("a", "graycoat_infantry", "alliance", 1, 1, { generalId: "fangchang", skillLevel: lv }), hp: 40 });
    const lv1 = resolveCombat(hurt(1), weak, map, []);
    const lv5 = resolveCombat(hurt(5), weak, map, []);
    expect(lv1.tags).toContain("击杀回血+15%");
    expect(lv5.tags).toContain("击杀回血+24%");
    expect(lv5.attackerHpAfter).toBeGreaterThan(lv1.attackerHpAfter);
  });

  it("擅长兵种取战斗星级 4 星以上；都不到 4 星取最高", () => {
    expect(generalAptitudes(GENERAL_DEFS.bianyuan)).toEqual([{ branch: "infantry", stars: 5 }]);
    expect(generalAptitudes(GENERAL_DEFS.moles).map((a) => a.branch)).toEqual(["armor", "artillery"]);
    expect(generalAptitudes(GENERAL_DEFS.banshou)).toEqual([{ branch: "infantry", stars: 3 }]);
  });
});

describe("五大兵种", () => {
  it("防空按底盘归类，其余与类别一致", () => {
    expect(unitBranch(UNIT_DEFS.aa_quad_truck)).toBe("armor");
    expect(unitBranch(UNIT_DEFS.legion_quad_aa)).toBe("artillery");
    expect(unitBranch(UNIT_DEFS.graycoat_infantry)).toBe("infantry");
    for (const d of Object.values(UNIT_DEFS)) expect(["infantry", "armor", "artillery", "naval", "air"]).toContain(unitBranch(d));
  });

  it("装甲上不了山、进森林耗 3；步兵不受影响", () => {
    const map = tiles((q) => (q === 2 ? "mountain" : q === 3 ? "forest" : "plains"));
    const tank = unit("t", "alliance_tank_1", "alliance", 1, 2);
    const reach = getReachableHexes(tank, map, [tank]);
    expect(reach.has(coordKey(2, 2))).toBe(false);
    const foot = unit("f", "graycoat_infantry", "alliance", 1, 2);
    expect(getReachableHexes(foot, map, [foot]).has(coordKey(2, 2))).toBe(UNIT_DEFS.graycoat_infantry.move >= 3);
  });
});

describe("将领入伍与提前招募", () => {
  it("塞恩、亚德不进司令部；发放表里只有司令部将领且不重复", () => {
    expect(hqGeneralIds()).not.toContain("saien");
    expect(hqGeneralIds()).not.toContain("yade");
    const listed = [...STARTING_RECRUITS, ...Object.values(FREE_RECRUITS_AFTER_STAGE).flat()];
    expect(new Set(listed).size).toBe(listed.length);
    for (const id of listed) expect(hqGeneralIds()).toContain(id);
  });

  it("免费入伍不早于他在剧情里第一次出场的那一关", () => {
    for (const [stageId, ids] of Object.entries(FREE_RECRUITS_AFTER_STAGE)) for (const id of ids) {
      const stage = CAMPAIGN_SCENARIOS.find((s) => s.id === stageId);
      expect(stage, stageId).toBeDefined();
      // 在剧情里出场：带我方部队，或像岩牙那样从敌方倒戈，或像塔兰那样在本关对白里亲口交代自己带兵的战事
      // 各条战役线的关卡序号各自从 1 数起：只和同一条线比
      const sameLine = CAMPAIGN_SCENARIOS.filter((s) => (s.campaignLine ?? "alliance") === (stage!.campaignLine ?? "alliance"));
      const first = sameLine.find((s) => storyGeneralIds(s).includes(id) ||
        [...s.units, ...(s.events ?? []).flatMap((e) => e.spawnUnits ?? [])].some((u) => u.generalId === id) ||
        [...(s.introDialogues ?? []), ...(s.victoryDialogues ?? []), ...(s.events ?? []).flatMap((e) => e.dialogues)].some((l) => l.portraitId === id));
      expect(first, id).toBeDefined();
      expect(first!.order, id).toBeLessThanOrEqual(stage!.order);
    }
  });

  it("旧存档迁移：开局三人 + 已通关该发的 + 升过军衔的；退回别国统帅的军衔投入；只迁一次", () => {
    const old = hq({ merit: 100, generalRanks: { ...DEFAULT_HQ_PROGRESSION.generalRanks, zhandilao: 2, saien: 3 } });
    const migrated = migrateHqProgression(old, LEGACY_ALLIANCE_STAGE_IDS.slice(0, 2));
    expect(migrated.recruited).toEqual(expect.arrayContaining(["chuguang", "fangchang", "yeshi", "laobai", "kuangfeng", "bianyuan", "moles", "zhandilao"]));
    expect(migrated.recruited).not.toContain("quanshui");
    expect(migrated.merit).toBe(100 + 70 + 120);
    expect(migrated.generalRanks.saien).toBeUndefined();
    expect(migrateHqProgression(migrated, LEGACY_ALLIANCE_STAGE_IDS.slice(0, 3))).toBe(migrated);
    expect(migrateHqProgression(hq(), []).recruited).toEqual(STARTING_RECRUITS);
  });

  it("提前招募按星级定价，到原定免费入伍时退一半", () => {
    expect(recruitPrice("zhandilao")).toBe(400);
    expect(recruitPrice("quanshui")).toBe(250);
    expect(recruitPrice("banshou")).toBe(150);
    const start = migrateHqProgression(hq({ merit: 500 }), []);
    const bought = recruitGeneralWithMerit(start, "quanshui");
    expect(bought.merit).toBe(250);
    expect(bought.recruited).toContain("quanshui");
    expect(recruitGeneralWithMerit(bought, "quanshui")).toBe(bought);
    expect(recruitGeneralWithMerit(start, "saien")).toBe(start);
    const granted = grantStageRecruits(bought, "all-03-brokensword-211");
    expect(granted.refund).toBe(125);
    expect(granted.granted).toEqual(["irena", "wenzi"]);
    expect(granted.prog.merit).toBe(375);
    expect(grantStageRecruits(granted.prog, "all-03-brokensword-211").refund).toBe(0);
  });

  it("阵营线：通关一关，这一关第一次带队的剧情将领入伍；司令部里各阵营的将领都有", () => {
    const expected: Record<string, string[]> = {};
    const seen = new Set<string>();
    for (const line of ["legion", "tech_navy", "adversaries"]) {
      for (const s of CAMPAIGN_SCENARIOS.filter((x) => x.campaignLine === line).sort((a, b) => a.order - b.order)) {
        const ids = storyGeneralIds(s).filter((id) => !seen.has(id));
        ids.forEach((id) => seen.add(id));
        if (ids.length) expected[s.id] = ids;
      }
    }
    expect(LINE_FREE_RECRUITS).toEqual(expected);
    for (const id of Object.values(LINE_FREE_RECRUITS).flat()) expect(GENERAL_DEFS[id].faction, id).not.toBe("alliance");
    // 司令部里的阵营 = 有玩家关卡的阵营；猎鹰跟着军团，学院没有关卡、先不进司令部
    expect(HQ_FACTIONS).toEqual(new Set(CAMPAIGN_SCENARIOS.map((s) => s.playerFaction)));
    const factions = new Set(hqGeneralIds().map((id) => generalPoolFaction(id)));
    expect(factions).toEqual(HQ_FACTIONS);
    expect(hqGeneralIds()).toContain("midar");
    expect(generalPoolFaction("midar")).toBe("legion");
    expect(hqGeneralIds().filter((id) => GENERAL_DEFS[id].faction === "institute")).toEqual([]);
  });

  it("老存档：阵营线将领进司令部以前打过的阵营线关卡，读档时把该发的人补上，只加不减", () => {
    const old = migrateHqProgression(hq(), LEGACY_ALLIANCE_STAGE_IDS.slice(0, 3));
    const caught = grantClearedLineRecruits(old, ["leg-01-ironheart-212", "adv-03-blacksnake-212", LEGACY_ALLIANCE_STAGE_IDS[5]]);
    expect(caught.recruited).toEqual([...old.recruited!, "kewei", "heishe", "wedes"]);
    expect(grantClearedLineRecruits(caught, ["leg-01-ironheart-212"])).toBe(caught);
    expect(grantClearedLineRecruits(old, [])).toBe(old);
    // 还没有入伍名单的最老存档：先按主线迁移，阵营线照样补
    expect(grantClearedLineRecruits(migrateHqProgression(hq(), []), ["tn-01-pioneer-211"]).recruited).toEqual([...STARTING_RECRUITS, "luyang"]);
  });

  it("阵营线将领可以提前招募；入伍后能在同阵营的其他关里委派，不去别的阵营", () => {
    const start = migrateHqProgression(hq({ merit: 1000 }), []);
    const bought = recruitGeneralWithMerit(start, "stan");
    expect(bought.recruited).toContain("stan");
    expect(bought.merit).toBe(1000 - recruitPrice("stan"));
    const guangtian = CAMPAIGN_SCENARIOS.find((s) => s.id === "leg-06-guangtian-213")!;
    expect(selectableGeneralIds(guangtian, start)).not.toContain("stan");
    expect(selectableGeneralIds(guangtian, bought)).toContain("stan");
    for (const s of CAMPAIGN_SCENARIOS.filter((x) => x.playerFaction !== "legion")) expect(selectableGeneralIds(s, bought), s.id).not.toContain("stan");
    // 通关他第一次带队的那一关时退一半
    const granted = grantStageRecruits(bought, "leg-02-wanderer-212");
    expect(granted.refund).toBe(Math.floor(recruitPrice("stan") / 2));
    // 猎鹰王国的米达尔没有自己的线，买下之后跟着军团出征
    const midar = recruitGeneralWithMerit(start, "midar");
    expect(midar.recruited).toContain("midar");
    expect(selectableGeneralIds(guangtian, midar)).toContain("midar");
    for (const s of CAMPAIGN_SCENARIOS.filter((x) => x.playerFaction !== "legion")) expect(selectableGeneralIds(s, midar), s.id).not.toContain("midar");
    // 学院的将领没有能打的关卡，买不了
    expect(recruitGeneralWithMerit(start, "fangfa")).toBe(start);
  });

  it("技能升级花军功，不能高于军衔", () => {
    const p = hq({ merit: 1000, generalRanks: { laobai: 2 } });
    expect(getGeneralSkillLevel(p, "laobai")).toBe(1);
    const up = upgradeSkillWithMerit(p, "laobai");
    expect(up.merit).toBe(950);
    expect(getGeneralSkillLevel(up, "laobai")).toBe(2);
    expect(skillUpgradeBlockReason(up, "laobai")).toBe("先晋升军衔");
    expect(upgradeSkillWithMerit(up, "laobai")).toBe(up);
  });
});

describe("局内委派将领：没有出征选将页，同时带兵的将领有上限", () => {
  it("每关的剧情主将都在本关剧情里；剧情将领没有友军将领", () => {
    for (const s of CAMPAIGN_SCENARIOS) {
      expect(s.deployment, s.id).toBeDefined();
      expect(Object.keys(s.deployment!), s.id).toEqual(["lockedGeneralIds"]);
      expect(lockedGeneralIds(s), s.id).toEqual(s.deployment!.lockedGeneralIds);
      for (const id of storyGeneralIds(s)) expect(ALLY_GENERAL_IDS.has(id), `${s.id} ${id}`).toBe(false);
    }
  });

  it("三档难度能委派的将领和上限一样；上限 6~10 名、默认 8 名（阵营线默认 3 名），锁定的剧情主将不占名额，开局带兵的其他剧情将领都放得下", () => {
    for (const s of CAMPAIGN_SCENARIOS) {
      const states = (["rookie", "veteran", "hardcore"] as const).map((d) => createInitialGameState(applyDifficulty(s, d)));
      for (const st of states) expect(st.deployment, s.id).toEqual({ cap: generalCap(s), generalIds: selectableGeneralIds(s) });
      const bound = s.units.filter((u) => u.faction === s.playerFaction && u.generalId);
      for (const u of bound) expect(states[0].units.find((x) => x.uid === u.uid)?.generalId, `${s.id} ${u.uid}`).toBe(u.generalId);
      if (isFactionLineStage(s.id) && !STAGE_GENERAL_CAPS[s.id]) {
        // 阵营线的关卡兵少，将领一多就太好打：默认只能带 3 名
        expect(generalCap(s), s.id).toBe(FACTION_LINE_GENERAL_CAP);
      } else {
        if (s.generalCap === undefined) expect(generalCap(s), s.id).toBe(GENERAL_CAP_DEFAULT);
        expect(generalCap(s), s.id).toBeGreaterThanOrEqual(GENERAL_CAP_RANGE[0]);
        expect(generalCap(s), s.id).toBeLessThanOrEqual(GENERAL_CAP_RANGE[1]);
      }
      const locked = lockedGeneralIds(s);
      expect(generalsInPlay(states[0]).some((id) => locked.includes(id)), s.id).toBe(false);
      expect(generalsInPlay(states[0]).length, s.id).toBeLessThanOrEqual(generalCap(s));
    }
  });

  it("满员时不能再委派新人，只能换将；剧情主将不能换下", () => {
    const s = CAMPAIGN_SCENARIOS.find((x) => x.id === LEGACY_ALLIANCE_STAGE_IDS[10])!;
    const prog = migrateHqProgression(hq(), LEGACY_ALLIANCE_STAGE_IDS.slice(0, 8));
    const state = createInitialGameState(s, prog);
    const [first, second] = state.units.filter((u) => u.faction === "alliance" && !u.generalId);
    const [idA, idB] = getAvailablePlayerGenerals(state);
    expect(generalChangeBlockReason(state, first.uid)).toBeNull();
    const withOne = assignGeneralToUnit(state, first.uid, idA, prog);
    const full: GameState = { ...withOne, deployment: { ...withOne.deployment!, cap: generalsInPlay(withOne).length } };
    expect(generalChangeBlockReason(full, second.uid)).toMatch(/已满/);
    expect(assignGeneralToUnit(full, second.uid, idB, prog)).toBe(full);
    // 换将不占新名额
    const swapped = assignGeneralToUnit(full, first.uid, idB, prog);
    expect(swapped.units.find((u) => u.uid === first.uid)?.generalId).toBe(idB);
    expect(generalsInPlay(swapped)).toHaveLength(generalsInPlay(full).length);
    const locked = lockedGeneralIds(s);
    const leads = state.units.filter((u) => u.generalId && locked.includes(u.generalId));
    expect(leads.length).toBeGreaterThan(0);
    for (const lead of leads) expect(generalChangeBlockReason(state, lead.uid), lead.generalId).toMatch(/剧情主将/);
    // 旧存档没有上限
    expect(generalChangeBlockReason({ ...full, deployment: { ...full.deployment!, cap: null } }, second.uid)).toBeNull();
  });

  it("司令部的联盟将领不出现在别的阵营的关卡里（军团线、狂潮线）", () => {
    const prog = migrateHqProgression(hq(), LEGACY_ALLIANCE_STAGE_IDS.slice(0, 8));
    expect(selectableGeneralIds(CAMPAIGN_SCENARIOS.find((s) => s.id === LEGACY_ALLIANCE_STAGE_IDS[10])!, prog)).toContain("zhandilao");
    for (const s of CAMPAIGN_SCENARIOS.filter((x) => x.playerFaction !== "alliance"))
      for (const id of selectableGeneralIds(s, prog)) expect(GENERAL_DEFS[id].faction, `${s.id} ${id}`).toBe(s.playerFaction);
  });

  it("司令部将领可以中途委派；剧情增援的将领到场时带着自己的部队，满员也照常到场", () => {
    const vet = applyDifficulty(CAMPAIGN_SCENARIOS.find((s) => s.id === LEGACY_ALLIANCE_STAGE_IDS[10])!, "veteran");
    const prog = migrateHqProgression(hq(), LEGACY_ALLIANCE_STAGE_IDS.slice(0, 8));
    expect(selectableGeneralIds(vet, prog)).toContain("zhandilao");
    const state = createInitialGameState(vet, prog);
    expect(getAvailablePlayerGenerals(state)).toContain("zhandilao");
    const free = state.units.find((u) => u.faction === "alliance" && !u.generalId)!;
    expect(assignGeneralToUnit(state, free.uid, "zhandilao", prog).units.find((u) => u.uid === free.uid)?.generalId).toBe("zhandilao");
    let s: GameState = { ...state, deployment: { ...state.deployment!, cap: generalsInPlay(state).length } };
    while (s.turn < 8 && s.outcome === "ongoing") s = advanceTurnAndIncome(s);
    expect(s.units.find((u) => u.uid === "bianyuan-11")?.generalId).toBe("bianyuan");
  });
});
