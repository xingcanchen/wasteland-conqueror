import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS } from "../campaignCatalog";
import { GENERAL_DEFS, UNIT_DEFS } from "../roster";
import { NARRATOR_SPEAKERS, NPC_PORTRAITS } from "../npcPortraits";
import { existsSync } from "node:fs";
import { runEnemyAiTurn } from "../../engine/ai";
import { previewCombat } from "../../engine/combat";
import { getReachableHexes } from "../../engine/pathfinding";
import { advanceTurnAndIncome, attackUnit, createInitialGameState, evaluateOutcome, getAvailablePlayerGenerals, indexTiles, moveUnit, playableLines, type GameState } from "../../engine/gameState";
import { coordKey, hexDistance, hexNeighbors } from "../../engine/hexMath";
import type { ScenarioDef, UnitInstance } from "../../engine/types";
import { CAMPAIGN_SCENARIOS } from "./index";
import { ax } from "./mapBuilder";
import { LEGACY_ALLIANCE_STAGE_IDS, legacyAllianceOrder } from "../../engine/campaignProgress";

const stages = CAMPAIGN_SCENARIOS.filter((s) => legacyAllianceOrder(s.id) >= 4 && s.era === "212");
const stage = (order: number) => stages.find((s) => legacyAllianceOrder(s.id) === order)!;
const placed = (s: ScenarioDef) => [...s.units, ...(s.events ?? []).flatMap((e) => e.spawnUnits ?? [])];
const key = (c: { q: number; r: number }) => coordKey(c.q, c.r);

describe("212 batch: registration, canon and scenario contracts", () => {
  it("registers stages 1 through 9 in order, preserving every blueprint display field", () => {
    const orders = CAMPAIGN_SCENARIOS.map((s) => s.order);
    expect(orders.slice(0, 9)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // 每条战役线内部按顺序登记
    const lines = CAMPAIGN_SCENARIOS.map((s) => s.campaignLine);
    expect(CAMPAIGN_SCENARIOS.every((s, i) => CAMPAIGN_SCENARIOS.slice(0, i).filter((x) => x.campaignLine === s.campaignLine).every((x) => x.order < s.order))).toBe(true);
    expect(new Set(lines).size).toBeGreaterThan(1);
    for (const s of stages) {
      const bp = CAMPAIGN_BLUEPRINTS.find((b) => b.id === s.id)!;
      for (const field of ["id", "order", "campaignLine", "theaterId", "era", "chapterRef", "title", "subtitle", "briefing"] as const) {
        expect(s[field], `${s.id}: ${field}`).toBe(bp[field]);
      }
      expect(s.mapPosition).toEqual({ xPct: bp.xPct, yPct: bp.yPct, regionName: bp.regionName });
    }
  });

  it.each(stages)("$id has valid terrain, unique units, objectives and substantial dialogues", (s) => {
    expect([s.width, s.height]).toEqual(legacyAllianceOrder(s.id) === 7 ? [18, 12] : [16, 11]);
    const tiles = new Map(s.tiles.map((t) => [key(t), t]));
    expect(tiles.size).toBe(s.width * s.height);
    expect(s.tiles.some((t) => t.owner === "neutral")).toBe(false);
    expect(s.tiles.filter((t) => t.terrain === "shelter").every((t) => t.owner === "alliance" && /避难所/.test(t.label ?? ""))).toBe(true);

    const units = placed(s);
    expect(new Set(units.map((u) => u.uid)).size).toBe(units.length);
    // Reserve distinct locations for initial deployment and scripted reinforcements.
    expect(new Set(units.map(key)).size).toBe(units.length);
    const chapterEnd = Number(s.chapterRef.match(/~(\d+)章/)![1]);
    const usedGenerals = new Set(s.allowedGeneralIds);
    for (const u of units) {
      const def = UNIT_DEFS[u.defId];
      expect(def, u.uid).toBeDefined();
      expect(Number(def.minEra), u.uid).toBeLessThanOrEqual(212);
      expect(u.maxHp, u.uid).toBe(def.maxHp);
      expect(u.hp, u.uid).toBeGreaterThan(0);
      expect(u.hp, u.uid).toBeLessThanOrEqual(u.maxHp);
      const tile = tiles.get(key(u));
      expect(tile, u.uid).toBeDefined();
      if (def.category !== "air" && def.category !== "naval") {
        expect(["mountain", "river"], u.uid).not.toContain(tile!.terrain);
      }
      if (u.generalId) {
        usedGenerals.add(u.generalId);
        if (u.faction === "alliance") expect(s.allowedGeneralIds, u.uid).toContain(u.generalId);
      }
    }
    for (const id of [...s.unlockedUnitIds, ...s.unlockedEliteIds]) {
      expect(UNIT_DEFS[id], id).toBeDefined();
      expect(Number(UNIT_DEFS[id].minEra)).toBeLessThanOrEqual(212);
    }
    expect(s.unlockedUnitIds.every((id) => !UNIT_DEFS[id].isElite)).toBe(true);
    expect(s.unlockedEliteIds.every((id) => UNIT_DEFS[id].isElite)).toBe(true);

    expect(s.introDialogues!.length).toBeGreaterThanOrEqual(2);
    expect(s.introDialogues!.length).toBeLessThanOrEqual(4);
    expect(s.events!.length).toBeGreaterThanOrEqual(6);
    expect(new Set(s.events!.map((e) => e.id)).size).toBe(s.events!.length);
    for (const [index, e] of s.events!.entries()) {
      expect(e.id).toBe(`evt-${String(legacyAllianceOrder(s.id)).padStart(2, "0")}-E${index + 1}`);
      if (e.trigger === "turn") {
        expect(e.turn).toBeGreaterThanOrEqual(1);
        expect(e.turn).toBeLessThanOrEqual(s.maxTurns);
      } else {
        expect(tiles.get(key(e.coord!))?.terrain).toBe("city");
      }
      // 前置事件必须是本关排在前面的事件，否则永远等不到
      for (const id of e.afterEventIds ?? []) expect(s.events!.slice(0, index).map((x) => x.id), `${e.id} after ${id}`).toContain(id);
      if (e.defectGeneralId) usedGenerals.add(e.defectGeneralId);
      for (const uid of e.defectUnitUids ?? []) expect(units.some((u) => u.uid === uid), uid).toBe(true);
      if (e.bombard) {
        expect(e.bombard.damage).toBeGreaterThan(0);
        expect(e.bombard.targetFactions!.length).toBeGreaterThan(0);
        for (const c of e.bombard.coords) expect(tiles.has(key(c))).toBe(true);
        for (const uid of e.bombard.targetUnitUids ?? []) expect(units.some((u) => u.uid === uid), uid).toBe(true);
      }
    }
    expect(s.victoryDialogues!.length).toBeGreaterThanOrEqual(2);
    for (const e of s.events!) expect(e.dialogues.length, e.id).toBeGreaterThanOrEqual(1);
    for (const d of [...s.introDialogues!, ...s.events!.flatMap((e) => e.dialogues), ...s.victoryDialogues!]) {
      // 与第1~3关一致：一句一屏，短而有信息量
      expect(d.text.length, `${s.id} ${d.speaker}`).toBeGreaterThanOrEqual(15);
      expect(d.text.length, `${s.id} ${d.speaker} ${d.text}`).toBeLessThanOrEqual(60);
      if (d.portraitId && NPC_PORTRAITS[d.speaker] === d.portraitId) {
        const general = GENERAL_DEFS[d.portraitId];
        if (general) {
          // 已转为正式将领的亚德仍以全名出现在第9关对白中。
          expect(general.name).toBe(d.speaker.split("·")[0]);
          usedGenerals.add(general.id);
        }
      } else if (d.portraitId) {
        expect(GENERAL_DEFS[d.portraitId]?.name).toBe(d.speaker);
        usedGenerals.add(d.portraitId);
      } else {
        expect(Object.values(GENERAL_DEFS).some((g) => g.name === d.speaker)).toBe(false);
      }
    }
    for (const id of usedGenerals) expect(GENERAL_DEFS[id].debutChapter, id).toBeLessThanOrEqual(chapterEnd);
    expect(new Set(s.objectives.map((o) => o.id)).size).toBe(s.objectives.length);
    for (const o of s.objectives) {
      for (const id of [...(o.afterEventIds ?? []), ...(o.untilEventIds ?? [])]) expect(s.events!.map((e) => e.id), `${o.id} after ${id}`).toContain(id);
      // 守到剧情推进只对坚守目标有意义，而且和“撑满回合 + 前置剧情”不能混写
      if (o.untilEventIds) { expect(o.type, o.id).toBe("survive"); expect(o.afterEventIds, o.id).toBeUndefined(); }
      // 全程坚守只写在坚守目标上，不和剧情前置混写；而且得另有一个要去完成的主要目标，否则开局就算赢
      if (o.wholeBattle) {
        expect(o.type, o.id).toBe("survive");
        expect(o.untilEventIds ?? o.afterEventIds, o.id).toBeUndefined();
        expect(s.objectives.some((x) => !x.optional && x.type !== "survive"), o.id).toBe(true);
      }
      // 目标文字写着“第 N 回合结束”的坚守必须真的撑满回合
      if (o.type === "survive" && /回合结束/.test(o.text)) expect(o.wholeBattle, o.id).toBeUndefined();
      if (o.type === "survive" && /回合结束/.test(o.text)) expect(o.untilEventIds, o.id).toBeUndefined();
      if (o.type === "eliminate") {
        expect(o.targetUnitUids!.length).toBeGreaterThan(0);
        for (const uid of o.targetUnitUids!) expect(units.some((u) => u.uid === uid), uid).toBe(true);
      } else {
        expect(o.targetCoords!.length).toBeGreaterThan(0);
        for (const c of o.targetCoords!) {
          const tile = tiles.get(key(c));
          expect(tile).toBeDefined();
          expect(["mountain", "river"]).not.toContain(tile!.terrain);
          if (!o.optional) expect(tile!.isKeyObjective, o.id).toBe(true);
        }
      }
    }
  });

  it("enforces chapter-specific weapons and faction limits beyond minEra", () => {
    for (const s of stages.filter((s) => legacyAllianceOrder(s.id) <= 6)) {
      const ids = [...placed(s).map((u) => u.defId), ...s.unlockedUnitIds, ...s.unlockedEliteIds];
      expect(ids).not.toContain("exo_infantry");
      expect(ids).not.toContain("death_corps_guard");
    }
    const s4 = stage(4);
    expect(placed(s4).filter((u) => u.defId === "conqueror_10")).toHaveLength(1);
    expect(placed(s4).filter((u) => u.defId === "conqueror_5")).toHaveLength(0);
    expect(s4.events!.find((e) => e.id === "evt-04-E2")!.bombard?.coords).toHaveLength(2);
    expect([...placed(s4).filter((u) => u.faction === "alliance").map((u) => u.defId), ...s4.unlockedUnitIds]).not.toContain("howitzer_100mm");
    for (const u of placed(stage(6))) {
      // stitched_behemoth itself is categorized aa_special; the vehicle ban applies to our defenders.
      if (u.faction === "alliance") expect(["armor", "aa_special"]).not.toContain(UNIT_DEFS[u.defId].category);
      expect(["armed_pickup", "howitzer_100mm", "bloodhand_rhino"]).not.toContain(u.defId);
      if (u.faction === "mutants") expect(["crawler_swarm", "stitched_behemoth"]).toContain(u.defId);
    }
    expect(stage(6).objectives.find((o) => !o.optional)?.type).toBe("survive");
    const s7 = stage(7);
    // 第 329 章：牙氏族的坦克在松林峪全军覆没，攻城这几天只剩步兵
    expect(placed(s7).filter((u) => UNIT_DEFS[u.defId].category === "armor" && u.faction === "raiders")).toHaveLength(0);
    expect(s7.units.find((u) => u.generalId === "yanya")?.faction).toBe("raiders");
    // 岩牙倒戈后归友军 AI 带，玩家不能委派他
    expect(s7.allowedGeneralIds).not.toContain("yanya");
    for (const s of [stage(8), stage(9)]) expect(placed(s).map((u) => u.defId)).not.toContain("legion_clone");
    const s8 = stage(8);
    expect(placed(s8).filter((u) => u.defId === "iron_heart_airship")).toHaveLength(1);
    expect(s8.events!.some((e) => e.defectUnitUids?.includes("u-08-ironheart"))).toBe(true);
    expect(s8.units.some((u) => ["mcclen", "kewei"].includes(u.generalId ?? ""))).toBe(false);
    expect(s8.events!.some((e) => e.spawnUnits?.some((u) => u.defId === "glider_airborne"))).toBe(true);
    const s9 = stage(9);
    expect(s9.allowedGeneralIds).toEqual(["bianyuan"]);
    for (const id of ["orca_gunship", "cloudwing_gunship", "glider_airborne", "iron_heart_airship", "goblin_rocket", "conqueror_10"]) {
      expect([...placed(s9).map((u) => u.defId), ...s9.unlockedUnitIds, ...s9.unlockedEliteIds]).not.toContain(id);
    }
    expect(placed(s9).filter((u) => u.faction === "alliance").every((u) => UNIT_DEFS[u.defId].category !== "armor")).toBe(true);
  });
});

describe("212 batch: engine integration (real scenario events)", () => {
  it.each(stages)("$id initializes and runs AI/income through its turn budget without invalid units", (s) => {
    let state = createInitialGameState(s);
    expect(state.outcome).toBe("ongoing");
    for (let i = 0; i <= s.maxTurns && state.outcome === "ongoing"; i++) {
      const ai = runEnemyAiTurn(state);
      expect(Number.isFinite(ai.actionsCount)).toBe(true);
      state = advanceTurnAndIncome(ai.state);
      expect(new Set(state.units.map((u) => u.uid)).size).toBe(state.units.length);
      expect(new Set(state.units.map(key)).size).toBe(state.units.length);
      expect(state.units.every((u) => Number.isFinite(u.hp) && u.hp > 0 && u.hp <= u.maxHp)).toBe(true);
    }
    expect(state.outcome).not.toBe("ongoing");
  }, 30000);

  it("fires turn-one springthunder briefing at initialization", () => {
    expect(createInitialGameState(stage(4)).triggeredEvents).toContain("evt-04-E1");
  });

  it("the crawler bomb destroys a raider tank at the impact coordinate and spares allied occupants", () => {
    const s = stage(4);
    let state = createInitialGameState(s);
    const ally = { ...s.units.find((u) => u.faction === "alliance")!, uid: "test-ally", ...ax(11, 4) };
    state = { ...state, units: [...state.units.filter((u) => key(u) !== key(ally)), ally] };
    state = advanceTurnAndIncome(state);
    expect(state.triggeredEvents).toContain("evt-04-E2");
    expect(state.units.some((u) => u.uid === "u-04-tank")).toBe(false);
    expect(state.units.find((u) => u.uid === ally.uid)?.hp).toBe(ally.hp);
  });

  it("Boulder City incendiaries kill the behemoth but spare the infantry at another impact coordinate", () => {
    const s = stage(6);
    const giant = placed(s).find((u) => u.uid === "u-06-behemoth")!;
    const ally = { ...s.units[0], uid: "test-incendiary-ally", ...ax(6, 9) };
    const initial = createInitialGameState(s);
    const state = advanceTurnAndIncome({ ...initial, turn: 6, units: [...initial.units.filter((u) => key(u) !== key(ally)), giant, ally] });
    expect(state.triggeredEvents).toContain("evt-06-E5");
    expect(state.units.some((u) => u.uid === giant.uid)).toBe(false);
    expect(state.units.find((u) => u.uid === ally.uid)?.hp).toBe(ally.hp);
  });

  it("Yanya's centurion leads the rafts in at midnight; Yanya himself turns only after the HQ falls", () => {
    const initial = createInitialGameState(stage(7));
    const state = advanceTurnAndIncome({ ...initial, turn: 7 });
    expect(state.units.find((u) => u.uid === "u-07-yanya-men")?.faction).toBe("allies");
    // 岩牙的部下带燃烧兵团朝四新区中央指挥部打
    expect(state.units.find((u) => u.uid === "u-07-yanya-men")?.aiOrder).toEqual({ kind: "attack", target: ax(6, 4) });
    expect(state.units.find((u) => u.generalId === "yanya")?.faction).toBe("raiders");
    expect(state.units.find((u) => u.generalId === "laobai")?.faction).toBe("alliance");
    // 狐牙被骗去城南，守在商业中心
    expect(state.units.find((u) => u.uid === "u-07-fox")).toBeUndefined();
    expect(state.units.find((u) => u.uid === "u-07-fox-south")).toBeDefined();
    expect(getAvailablePlayerGenerals(state)).not.toContain("yanya");
    expect(state.units.find((u) => u.generalId === "jinya")?.faction).toBe("raiders");
  });

  it("capturing the anchorage converts the airship by uid and leaves unrelated marines hostile", () => {
    const s = stage(8);
    const initial = createInitialGameState(s);
    const mover: UnitInstance = { ...initial.units.find((u) => u.uid === "u-08-hospital")!, ...ax(5, 3), acted: false, hasMoved: false };
    const state = moveUnit({ ...initial, units: [mover, ...initial.units.filter((u) => u.uid !== mover.uid && key(u) !== key(ax(4, 3)) && key(u) !== key(mover))] }, mover.uid, ax(4, 3));
    expect(state.triggeredEvents).toContain("evt-08-E7");
    expect(state.units.find((u) => u.uid === "u-08-ironheart")?.faction).toBe("alliance");
    expect(state.units.find((u) => u.uid === "u-08-marine-west")?.faction).toBe("legion");
  });

  it("530 EMP/airstrike damages legion positions without creating any combat transport aircraft", () => {
    let state = createInitialGameState(stage(9));
    state = advanceTurnAndIncome(state);
    expect(state.triggeredEvents).toContain("evt-09-E2");
    expect(state.units.some((u) => u.uid === "u-09-mortar-1")).toBe(false);
    expect(state.units.some((u) => u.defId === "orca_gunship")).toBe(false);
  });

  it("65 Street does not win early just because its defensive key tile begins allied", () => {
    const s = stage(6);
    expect(evaluateOutcome(s, s.tiles, s.units, 1, [], 0).outcome).toBe("ongoing");
  });

  it("65 Street wins after surviving the entire turn budget even with the optional crossing lost", () => {
    const s = stage(6);
    const tiles = s.tiles.map((t) => key(t) === key(ax(7, 5)) ? { ...t, owner: "mutants" as const } : t);
    expect(evaluateOutcome(s, tiles, s.units, s.maxTurns + 1, [], 0).outcome).toBe("victory");
  });

  it("losing the mandatory 68 Street defense tile is a defeat", () => {
    const s = stage(6);
    const tiles = s.tiles.map((t) => key(t) === key(ax(7, 1)) ? { ...t, owner: "mutants" as const } : t);
    expect(evaluateOutcome(s, tiles, s.units, 5, [], 0).outcome).toBe("defeat");
  });

  it("captured cities alone cannot bypass Westzhou's mandatory assassination objective", () => {
    const s = stage(7);
    const tiles = s.tiles.map((t) => t.isKeyObjective ? { ...t, owner: "alliance" as const } : t);
    expect(evaluateOutcome(s, tiles, s.units, 5, [], 0).outcome).toBe("ongoing");
  });
});

describe("story events match the battlefield (defectors, bosses, deaths, surrenders)", () => {
  /** 目标格上的守军先挪到 relocate 指定的格子（或按 remove 删掉），再让一支我方部队从相邻陆地格开进目标格，触发占领事件 */
  const captureWith = (state: GameState, moverUid: string, target: { q: number; r: number }, opts: { remove?: string[]; relocate?: Record<string, { q: number; r: number }> } = {}) => {
    const tiles = indexTiles(state.tiles);
    const moved = state.units.filter((u) => !opts.remove?.includes(u.uid)).map((u) => opts.relocate?.[u.uid] ? { ...u, ...opts.relocate[u.uid] } : u);
    const from = hexNeighbors(target).find((c) => {
      const t = tiles.get(key(c));
      return t && !["river", "mountain"].includes(t.terrain) && !moved.some((u) => u.uid !== moverUid && key(u) === key(c));
    })!;
    const mover: UnitInstance = { ...moved.find((u) => u.uid === moverUid)!, ...from, acted: false, hasMoved: false };
    const rest = moved.filter((u) => u.uid !== moverUid && key(u) !== key(target));
    return moveUnit({ ...state, units: [mover, ...rest] }, moverUid, target);
  };
  const texts = (state: GameState) => state.pendingDialogues.map((l) => l.text).join("\n");
  const unit = (state: GameState, uid: string) => state.units.find((u) => u.uid === uid);

  it("Yanya's troops sit out the fight untouched until they defect, and Jinya never leaves the HQ", () => {
    let state = createInitialGameState(stage(7));
    const yanya = unit(state, "u-07-yanya")!;
    expect(yanya.dormant).toBe(true);
    // 我方摸到岩牙身边也打不了他
    const scout: UnitInstance = { ...unit(state, "u-07-chuguang")!, ...ax(2, 4), acted: false, hasMoved: false };
    const probe = { ...state, units: [scout, ...state.units.filter((u) => u.uid !== scout.uid)] };
    expect(previewCombat(scout, yanya, indexTiles(probe.tiles), probe.units).canAttack).toBe(false);
    expect(attackUnit(probe, scout.uid, yanya.uid).dealt).toBe(0);

    for (let guard = 0; state.turn < 8; guard++) {
      expect(guard).toBeLessThan(8);
      expect(state.outcome).toBe("ongoing");
      state = runEnemyAiTurn(state).state;
      for (const uid of ["u-07-yanya", "u-07-yanya-men"]) {
        const u = unit(state, uid)!;
        expect([u.q, u.r, u.hp, u.faction]).toEqual([s7(uid).q, s7(uid).r, s7(uid).hp, "raiders"]);
      }
      const jinya = unit(state, "u-07-jinya")!;
      expect(key(jinya)).toBe(key(ax(6, 4)));
      const wulun = unit(state, "u-07-wulun");
      if (wulun) expect(hexDistance(wulun, ax(6, 4))).toBeLessThanOrEqual(1);
      state = advanceTurnAndIncome(state);
    }
    expect(state.triggeredEvents).toContain("evt-07-E5");
    // 午夜带路的是岩牙的部下；岩牙本人等金牙死讯传来才倒戈
    expect(unit(state, "u-07-yanya-men")?.faction).toBe("allies");
    expect(unit(state, "u-07-yanya-men")?.dormant).toBeUndefined();
    expect(unit(state, "u-07-yanya")?.dormant).toBe(true);
  });

  it("a dormant defector neither flanks for its side nor pins our units with its zone of control", () => {
    const state = createInitialGameState(stage(7));
    const tiles = indexTiles(state.tiles);
    const cg: UnitInstance = { ...unit(state, "u-07-chuguang")!, ...ax(2, 4), acted: false, hasMoved: false };
    const fox: UnitInstance = { ...unit(state, "u-07-fox")!, ...ax(2, 3), acted: false, hasMoved: false };
    const units = [cg, fox, ...state.units.filter((u) => u.uid !== cg.uid && u.uid !== fox.uid)];
    const awake = (list: UnitInstance[]) => list.map((u) => (u.dormant ? { ...u, dormant: false } : u));
    // 岩牙部队就在楚光旁边，但按兵不动时不算狐牙的夹击友军
    expect(previewCombat(fox, cg, tiles, awake(units)).flankingCount).toBeGreaterThan(0);
    expect(previewCombat(fox, cg, tiles, units).flankingCount).toBe(0);
    // 也不封锁楚光的移动
    const alone = units.filter((u) => u.uid !== fox.uid);
    expect(getReachableHexes(cg, tiles, alone).size).toBeGreaterThan(getReachableHexes(cg, tiles, awake(alone)).size);
  });

  it("stage 3: Laobai only boasts about the deathclaw first kill when it is actually dead", () => {
    const s3 = CAMPAIGN_SCENARIOS.find((s) => s.id === LEGACY_ALLIANCE_STAGE_IDS[2])!;
    const initial = createInitialGameState(s3);
    expect(unit(initial, "u-03-lab-deathclaw")?.defId).toBe("wild_deathclaw");
    const alive = captureWith(initial, "u-03-chuguang", ax(11, 3));
    expect(texts(alive)).toContain("这首杀我补不补");
    expect(texts(alive)).not.toContain("刷屏");
    const dead = captureWith(initial, "u-03-chuguang", ax(11, 3), { remove: ["u-03-lab-deathclaw"] });
    expect(texts(dead)).toContain("刷屏");
    expect(texts(dead)).not.toContain("这首杀我补不补");
  });

  it("taking the HQ only after Jinya falls kills a surviving Wulun, turns Yanya and sends Yuanya at the mall", () => {
    const initial = createInitialGameState(stage(7));
    const state = captureWith(initial, "u-07-chuguang", ax(6, 4), { remove: ["u-07-jinya", "u-07-fox"] });
    expect(state.triggeredEvents).toContain("evt-07-E10");
    expect(unit(state, "u-07-wulun")).toBeUndefined();
    expect(texts(state)).toContain("乌伦和他的外骨骼小队没能躲开");
    expect(unit(state, "u-07-yanya")?.faction).toBe("allies");
    expect(unit(state, "u-07-yuanya")?.faction).toBe("allies");
    expect(unit(state, "u-07-yuanya")?.aiOrder).toEqual({ kind: "attack", target: ax(8, 6) });
    expect(texts(state)).toContain("狐牙的脑袋");
    expect(state.outcome === "victory" || evaluateOutcome(state.scenario, state.tiles, state.units, state.turn, [], 1).outcome !== "defeat").toBe(true);

    const bothDead = captureWith(initial, "u-07-chuguang", ax(6, 4), { remove: ["u-07-jinya", "u-07-fox", "u-07-wulun", "u-07-yuanya"] });
    expect(texts(bothDead)).not.toContain("乌伦和他的外骨骼小队");
    expect(texts(bothDead)).not.toContain("狐牙的脑袋");
  });

  it("reaching the HQ gate calls in the gunship, and next turn the switchblade drone kills Jinya and Wulun", () => {
    const initial = createInitialGameState(stage(7));
    // 燃烧兵团第 8 回合午夜才入城：炮艇机和弹簧刀从第 9 回合起
    const atGate = captureWith({ ...initial, turn: 8 }, "u-07-chuguang", ax(5, 4), { remove: ["u-07-fox", "u-07-yunya"] });
    expect(atGate.triggeredEvents).toContain("evt-07-E8");
    const next = advanceTurnAndIncome(atGate);
    expect(next.triggeredEvents).toContain("evt-07-E9");
    expect(unit(next, "u-07-jinya")).toBeUndefined();
    expect(unit(next, "u-07-wulun")).toBeUndefined();
    expect(texts(next)).toContain("碎颅者·金牙");
  });

  it("Black Snake is really shot when the forest outpost falls; Wedes really surrenders at the guns", () => {
    const initial = createInitialGameState(stage(4));
    const sniped = captureWith(initial, "u-04-irena", ax(7, 1));
    expect(sniped.triggeredEvents).toContain("evt-04-E7");
    expect(unit(sniped, "u-04-heishe")).toBeUndefined();
    expect(texts(sniped)).toContain("放我一条生路");

    const alreadyDead = captureWith(initial, "u-04-irena", ax(7, 1), { remove: ["u-04-heishe"] });
    expect(texts(alreadyDead)).not.toContain("放我一条生路");
    expect(texts(alreadyDead)).toContain("林缘哨点拿下了");

    const guns = captureWith(initial, "u-04-moles", ax(11, 2), { relocate: { "u-04-wedes": ax(14, 3) } });
    expect(guns.triggeredEvents).toContain("evt-04-E6");
    expect(unit(guns, "u-04-wedes")).toBeUndefined();
    expect(guns.surrenderedUids).toContain("u-04-wedes");
    expect(texts(guns)).toContain("我投降");
    // 投降的韦德斯在胜利对白里仍会露面；战死的不会
    expect(playableLines(stage(4).victoryDialogues!, guns.units, guns.surrenderedUids).some((l) => l.text.includes("瓦努斯"))).toBe(true);
    expect(playableLines(stage(4).victoryDialogues!, guns.units.filter((u) => u.uid !== "u-04-wedes"), []).some((l) => l.text.includes("瓦努斯"))).toBe(false);
  });

  it("530: Piman and the Weasel crew surrender off the map instead of lingering as enemies", () => {
    const initial = createInitialGameState(stage(9));
    const hq = captureWith(initial, "u-09-a-team", ax(8, 5), { relocate: { "u-09-piman": ax(13, 2) } });
    expect(hq.triggeredEvents).toContain("evt-09-E7");
    expect(unit(hq, "u-09-piman")).toBeUndefined();
    expect(texts(hq)).toContain("我投降");

    const south = captureWith(initial, "u-09-b-team", ax(8, 7));
    expect(south.triggeredEvents).toContain("evt-09-E6");
    expect(unit(south, "u-09-weasel")).toBeUndefined();
    expect(texts(south)).toContain("挂白旗");
  });

  it("Iron Heart: the moored airship and the turned auxiliaries stay out of the fight until their events", () => {
    let state = createInitialGameState(stage(8));
    for (const uid of ["u-08-ironheart", "u-08-auxiliary-1", "u-08-auxiliary-2"]) expect(unit(state, uid)?.dormant).toBe(true);
    // 敌军连走几回合，内应和飞艇原地不动、满血
    for (let i = 0; i < 3; i++) {
      state = advanceTurnAndIncome(runEnemyAiTurn(state).state);
      for (const uid of ["u-08-ironheart", "u-08-auxiliary-1", "u-08-auxiliary-2"]) {
        const u = unit(state, uid)!, orig = stage(8).units.find((x) => x.uid === uid)!;
        expect([u.q, u.r, u.hp, u.faction]).toEqual([orig.q, orig.r, orig.hp, "legion"]);
      }
    }
    state = advanceTurnAndIncome({ ...createInitialGameState(stage(8)), turn: 6 });
    for (const uid of ["u-08-auxiliary-1", "u-08-auxiliary-2"]) {
      expect(unit(state, uid)?.faction).toBe("allies");
      // 起义后坚守落叶营地一带
      expect(unit(state, uid)?.anchor).toEqual({ ...ax(2, 2), radius: 1 });
      expect(unit(state, uid)?.dormant).toBeUndefined();
    }
    expect(unit(state, "u-08-ironheart")?.dormant).toBe(true);
    const boarded = captureWith(createInitialGameState(stage(8)), "u-08-hospital", ax(4, 3));
    expect(unit(boarded, "u-08-ironheart")?.faction).toBe("alliance");
    expect(unit(boarded, "u-08-ironheart")?.dormant).toBeUndefined();
  });

  it("every conditional line in the 212 scripts names units that exist in that stage", () => {
    for (const s of CAMPAIGN_SCENARIOS) {
      const uids = new Set(placed(s).map((u) => u.uid));
      const lines = [...(s.introDialogues ?? []), ...(s.victoryDialogues ?? []), ...(s.events ?? []).flatMap((e) => e.dialogues)];
      for (const l of lines) for (const uid of [...(l.ifAlive ?? []), ...(l.ifDead ?? [])]) expect(uids.has(uid), `${s.id}: ${uid}`).toBe(true);
      // 投降名单可以点名只在高难度出现的部队。
      const extra = [...Object.values(s.difficultyUnits ?? {}), ...(s.events ?? []).flatMap((e) => Object.values(e.difficultySpawns ?? {}))].flat().map((u) => u!.uid);
      for (const e of s.events ?? []) for (const uid of e.surrenderUnitUids ?? []) expect(uids.has(uid) || extra.includes(uid), `${s.id}: ${uid}`).toBe(true);
    }
  });
});

const s7 = (uid: string) => STAGE7_UNITS.get(uid)!;
const STAGE7_UNITS = new Map(stage(7).units.map((u) => [u.uid, u]));

describe("every speaker in the campaign has a portrait", () => {
  it.each(CAMPAIGN_SCENARIOS)("$id: all story lines except narration show a portrait file that exists", (s) => {
    const lines = [...(s.introDialogues ?? []), ...(s.victoryDialogues ?? []), ...(s.events ?? []).flatMap((e) => e.dialogues)];
    for (const l of lines) {
      if (NARRATOR_SPEAKERS.has(l.speaker)) continue;
      expect(l.portraitId, `${s.id}：「${l.speaker}」没有立绘`).toBeTruthy();
      expect(existsSync(`public/assets/portraits/${l.portraitId}.png`), `${l.portraitId}.png 不存在`).toBe(true);
    }
  });
});
