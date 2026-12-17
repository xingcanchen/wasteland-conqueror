import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { UNIT_ASSET_FILES } from "../assets/assetLoader";
import { runEnemyAiTurn, runEnemyProduction } from "../engine/ai";
import { previewCombat } from "../engine/combat";
import { applyDifficulty } from "../engine/difficulty";
import { advanceTurnAndIncome, createInitialGameState, expandTerritoryAroundCity, indexTiles, recruitUnit } from "../engine/gameState";
import type { HexTile, ScenarioDef, UnitInstance } from "../engine/types";
import { FACTION_COLORS } from "../styles/palette";
import { CAMPAIGN_BLUEPRINTS } from "./campaignCatalog";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "./roster";
import { CAMPAIGN_SCENARIOS } from "./scenarios";
import { LEGACY_ALLIANCE_STAGE_IDS } from "../engine/campaignProgress";

const s8 = CAMPAIGN_SCENARIOS.find(s => s.id === LEGACY_ALLIANCE_STAGE_IDS[7])!;
const unit = (uid: string, defId: string, faction: UnitInstance["faction"], q: number, r: number): UnitInstance => ({
  uid, defId, faction, q, r, hp: UNIT_DEFS[defId].maxHp, maxHp: UNIT_DEFS[defId].maxHp,
  acted: false, hasMoved: false, veterancy: 0, morale: "normal",
});
const fixture = (): ScenarioDef => ({
  ...s8, id: "foundation-test", width: 9, height: 5, maxTurns: 20,
  tiles: Array.from({ length: 45 }, (_, i): HexTile => ({ q: i % 9, r: Math.floor(i / 9), terrain: "plains", owner: "alliance" })),
  units: [unit("ally", "exo_infantry", "alliance", 1, 2), unit("falcon", "falcon_infantry", "falcon", 6, 1), unit("legion", "graycoat_infantry", "legion", 6, 3)],
  hostileFactions: ["falcon", "legion"], enemyProduction: undefined,
  objectives: [{ id: "hold", type: "survive", text: "hold", targetCoords: [] }],
  events: [], introDialogues: [], victoryDialogues: [],
});

describe("212 foundations: assets and canon", () => {
  it("every roster unit maps to a file in public", () => {
    for (const id of Object.keys(UNIT_DEFS)) {
      expect(UNIT_ASSET_FILES[id], id).toMatch(/^\.\/assets\/units\/.+\.png$/);
      expect(existsSync(`public/${UNIT_ASSET_FILES[id].slice(2)}`), id).toBe(true);
    }
  });

  it("records verified first character mentions as body chapter numbers", () => {
    const debuts = { saien: 438, yade: 428, stan: 442, soft: 466, ximengde: 468, midar: 489, banshou: 134 };
    for (const [id, chapter] of Object.entries(debuts)) {
      expect(GENERAL_DEFS[id].debutChapter, id).toBe(chapter);
      expect(GENERAL_DEFS[id].portraitId).toBe(id);
      expect(GENERAL_DEFS[id].corps).toBeTruthy();
    }
    expect(GENERAL_DEFS.midar.faction).toBe("falcon");
    expect(UNIT_DEFS.power_armor.name).toBe('OD-10“龙骑兵”动力装甲');
    expect(UNIT_DEFS.power_armor.canonScope).toContain("第546章");
    expect(UNIT_DEFS.petra_cuirassier.category).toBe(UNIT_DEFS.bloodhand_rhino.category);
    for (const id of ["alliance_tank_1", "alliance_tank_2", "alliance_tank_2b", "alliance_wheeled_apc", "boulder_exo_militia", "x16_android", "conqueror_11", "wanderer_tank", "falcon_infantry", "falcon_royal_guard", "lion_regulars", "camel_garrison", "petra_cuirassier", "slum_gang_gunmen", "legion_quad_aa", "honeybadger_restoration"]) {
      expect(UNIT_DEFS[id].minEra, id).toBe("212");
      expect(UNIT_DEFS[id].canonScope, id).toMatch(/第\d+.*章/);
    }
  });

  it.each([
    [10, "445~446", ["moles", "sisi", "saien", "mcclen"]],
    [11, "467~474", ["moles", "bianyuan", "laobai", "wenzi", "soft", "ximengde", "yade"]],
    [12, "475~488", ["bianyuan", "yade", "moles"]],
    [13, "489~501", ["kuangfeng", "laobai", "midar", "quanshui", "moles"]],
    [14, "547~554", ["banshou", "laobai", "yeshi"]],
  ] as const)("stage %i uses revised chapters and field commanders", (order, chapters, generals) => {
    const b = CAMPAIGN_BLUEPRINTS.find(b => b.id === LEGACY_ALLIANCE_STAGE_IDS[order - 1])!;
    expect(b.chapterRef).toContain(`第${chapters}章`);
    expect(b.featuredGeneralIds).toEqual(generals);
    for (const id of b.featuredGeneralIds) expect(GENERAL_DEFS[id].debutChapter).toBeLessThanOrEqual(Number(chapters.split("~")[1]));
    expect(b.featuredGeneralIds).not.toContain("fangchang");
    expect(b.featuredGeneralIds).not.toContain("luyang");
  });

  it("presents palace surrender, fortress ceasefire and the slum operation accurately", () => {
    const b = (order: number) => CAMPAIGN_BLUEPRINTS.find(b => b.id === LEGACY_ALLIANCE_STAGE_IDS[order - 1])!;
    expect(b(10).briefing).toContain("核爆仍然发生");
    expect(b(11).enemyFactionLabel).toContain("索夫特、西蒙德");
    expect(b(12).title).toContain("比斯特受降");
    expect(b(13).title).toContain("猎鹰王宫与号角堡停火");
    expect(b(13).briefing).toContain("服毒自尽");
    expect(b(14).title).toBe(`第${b(14).order}关：巨石城之变`);
    expect(b(14).subtitle).toContain("清剿巨壁阴影");
    expect(b(14).enemyFactionLabel).toBe("掠夺者阵营：匕首帮、迪恩帮、毒药帮");
    expect(b(14).briefing).toContain("自毁坍塌");
  });
});

describe("stage 8 reinforcement story matches deployed troops", () => {
  it.each(["rookie", "veteran", "hardcore"] as const)("E4 deploys two tank counters, wolf riders and southern infantry on %s", difficulty => {
    const s = applyDifficulty(s8, difficulty);
    // 鼹鼠和边缘划水随增援到场时才带兵
    const initial = createInitialGameState(s);
    const state = advanceTurnAndIncome({ ...initial, turn: 4 });
    expect(state.triggeredEvents).toContain("evt-08-E4");
    expect(state.units.filter(u => u.faction === "alliance" && u.defId === "alliance_tank_1")).toHaveLength(2);
    expect(state.units.find(u => u.generalId === "moles")?.defId).toBe("aa_quad_truck");
    expect(state.units.find(u => u.generalId === "bianyuan")?.defId).toBe("tamed_deathclaw");
    expect(state.units.find(u => u.uid === "u-08-storm-support")?.defId).toBe("graycoat_infantry");
    expect(state.units.find(u => u.uid === "u-08-mercenary-support")?.defId).toBe("scavenger_militia");
    for (const u of initial.units.filter(u => /u-08-[vh]-/.test(u.uid))) expect(state.units.find(x => x.uid === u.uid)).toEqual(u);
  });
});

describe("falcon and legion remain independent opponents", () => {
  it("both factions act against the player", () => {
    const state = createInitialGameState(fixture());
    const result = runEnemyAiTurn(state);
    for (const uid of ["falcon", "legion"]) {
      const before = state.units.find(u => u.uid === uid)!;
      const after = result.state.units.find(u => u.uid === uid)!;
      expect(after.acted, uid).toBe(true);
      expect([after.q, after.r], uid).not.toEqual([before.q, before.r]);
    }
    expect(FACTION_COLORS.falcon.name).toBe("猎鹰王国");
  });

  it("falcon surrender leaves legion troops and territory hostile; production intervals close falcon recruitment", () => {
    const s = fixture();
    s.tiles.find(t => t.q === 7 && t.r === 1)!.owner = "falcon";
    s.tiles.find(t => t.q === 7 && t.r === 1)!.terrain = "city";
    s.tiles.find(t => t.q === 7 && t.r === 3)!.owner = "legion";
    s.tiles.find(t => t.q === 7 && t.r === 3)!.terrain = "city";
    s.enemyProduction = ["falcon", "legion"].map(faction => ({
      faction: faction as "falcon" | "legion", unitIds: [faction === "falcon" ? "falcon_infantry" : "graycoat_infantry"],
      startingFunds: { coins: 1000, alloy: 1000 }, maxProduced: 2, untilTurn: faction === "falcon" ? 1 : 20,
    }));
    s.events = [{ id: "surrender", trigger: "turn", turn: 2, surrenderUnitUids: ["falcon"], dialogues: [] }];
    const initial = createInitialGameState(s);
    const produced = runEnemyProduction(initial);
    expect(new Set(produced.produced!.map(u => u.faction))).toEqual(new Set(["falcon", "legion"]));
    const surrendered = advanceTurnAndIncome(initial);
    expect(surrendered.units.some(u => u.faction === "falcon")).toBe(false);
    expect(surrendered.surrenderedUids).toContain("falcon");
    expect(surrendered.units.find(u => u.uid === "legion")?.faction).toBe("legion");
    expect(surrendered.outcome).toBe("ongoing");
    expect(runEnemyProduction(surrendered).produced!.map(u => u.faction)).toEqual(["legion"]);
    const captured = expandTerritoryAroundCity(surrendered.tiles, surrendered.tiles.find(t => t.q === 7 && t.r === 1)!, "alliance");
    expect(captured.find(t => t.q === 7 && t.r === 1)?.owner).toBe("alliance");
    expect(captured.find(t => t.q === 7 && t.r === 3)?.owner).toBe("legion");
  });
});

describe("unique individuals never enter mass recruitment", () => {
  it.each([...UNIQUE_UNIT_IDS])("%s cannot be recruited by either side", id => {
    const s = fixture();
    s.tiles[0] = { ...s.tiles[0], terrain: "city", owner: "alliance" };
    s.tiles[8] = { ...s.tiles[8], terrain: "city", owner: "legion" };
    s.units.push(unit("unique", id, "legion", 8, 1));
    s.enemyProduction = [{ faction: "legion", unitIds: [id], startingFunds: { coins: 9999, alloy: 9999 } }];
    const state = { ...createInitialGameState(s), resources: { coins: 9999, alloy: 9999, tech: 0, respawnPoints: 0 } };
    expect(recruitUnit(state, id, s.tiles[0])).toBe(state);
    expect(runEnemyProduction(state).produced).toEqual([]);
    expect(UNIT_DEFS[id].canonScope).toContain("唯一");
    for (const sc of CAMPAIGN_SCENARIOS) {
      for (const difficulty of ["rookie", "veteran", "hardcore"] as const) {
        const d = applyDifficulty(sc, difficulty);
        expect([...d.units, ...(d.events ?? []).flatMap(e => e.spawnUnits ?? [])].filter(u => u.defId === id).length).toBeLessThanOrEqual(1);
        expect(d.unlockedUnitIds).not.toContain(id);
        for (const r of d.enemyProduction ?? []) expect(r.unitIds).not.toContain(id);
      }
    }
  });
});

describe("new generals' declared skills affect their units", () => {
  it.each(["saien", "yade", "stan", "soft", "ximengde", "midar", "banshou"])("%s has a working modest combat bonus", id => {
    const a = { ...unit("a", id === "stan" ? "alliance_tank_1" : "exo_infantry", "alliance", 1, 2), generalId: id };
    const b = unit("b", "exo_infantry", "legion", 2, 2);
    const tiles = indexTiles(fixture().tiles.map(t => ({ ...t, terrain: "ruins" })));
    const starsOnly = { ...a, generalId: "skill-test" };
    GENERAL_DEFS["skill-test"] = { ...GENERAL_DEFS[id], id: "skill-test", skills: [] };
    try {
      if (["saien", "soft", "midar"].includes(id)) {
        expect(previewCombat(b, a, tiles, [a, b]).attackerDamageToDefender).toBeLessThan(previewCombat(b, starsOnly, tiles, [starsOnly, b]).attackerDamageToDefender);
      } else if (id === "ximengde") {
        expect(previewCombat(b, a, tiles, [a, b]).defenderCounterDamage).toBeGreaterThan(previewCombat(b, starsOnly, tiles, [starsOnly, b]).defenderCounterDamage);
      } else {
        expect(previewCombat(a, b, tiles, [a, b]).attackerDamageToDefender).toBeGreaterThan(previewCombat(starsOnly, b, tiles, [starsOnly, b]).attackerDamageToDefender);
      }
    } finally { delete GENERAL_DEFS["skill-test"]; }
  });
});
