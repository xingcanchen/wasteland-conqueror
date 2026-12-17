import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { UNIT_ASSET_FILES } from "../assets/assetLoader";
import { runEnemyAiTurn, runEnemyProduction } from "../engine/ai";
import { previewCombat } from "../engine/combat";
import { advanceTurnAndIncome, attackUnit, createInitialGameState, expandTerritoryAroundCity, indexTiles, moveUnit, recruitUnit } from "../engine/gameState";
import { sameTeam } from "../engine/sides";
import type { FactionId, HexTile, ScenarioDef, UnitInstance } from "../engine/types";
import { FACTION_COLORS } from "../styles/palette";
import { CAMPAIGN_BLUEPRINTS } from "./campaignCatalog";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS } from "./roster";
import { CAMPAIGN_SCENARIOS } from "./scenarios";
import { LEGACY_ALLIANCE_STAGE_IDS } from "../engine/campaignProgress";

const NEW_UNITS = [
  "k10_heavy_infantry", "mutant_gunner", "mutant_technical", "goliath_bioweapon",
  "batwing", "nightmare_armor", "mutant_goblin", "oulong_brute",
  "storm_shield_squad", "enterprise_mercenary", "plague_monk", "alpha_commando",
];
// novel.epub 正文首次具名章，非本场战役章；K-10 型号实际早见于544章。
const DEBUTS = { lvbei: 170, luoyu: 288, delu: 598, oulong: 733, suoduo: 743, modelin: 731, aliu: 748 };
const FIRST_STAGE_ENDS = { lvbei: 657, luoyu: 657, delu: 605, oulong: 740, suoduo: 753, modelin: 740, aliu: 753 };
const bp = (order: number) => CAMPAIGN_BLUEPRINTS.find(b => b.id === LEGACY_ALLIANCE_STAGE_IDS[order - 1])!;
const unit = (uid: string, defId: string, faction: FactionId, q: number, r: number): UnitInstance => ({
  uid, defId, faction, q, r, hp: UNIT_DEFS[defId].maxHp, maxHp: UNIT_DEFS[defId].maxHp,
  acted: false, hasMoved: false, veterancy: 0, morale: "normal",
});
const fixture = (): ScenarioDef => ({
  ...CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!, id: "foundation213-test", era: "213", width: 9, height: 5, maxTurns: 20,
  tiles: Array.from({ length: 45 }, (_, i): HexTile => ({ q: i % 9, r: Math.floor(i / 9), terrain: "plains", owner: "alliance" })),
  units: [unit("player", "exo_infantry", "alliance", 1, 2), unit("torch", "goliath_bioweapon", "torch", 6, 1), unit("mutant", "mutant_gunner", "mutants", 6, 3)],
  playerFaction: "alliance", hostileFactions: ["torch", "mutants"],
  unlockedUnitIds: [], unlockedEliteIds: [], allowedGeneralIds: [], deployment: undefined,
  enemyProduction: undefined, difficultyUnits: undefined,
  objectives: [{ id: "hold", type: "survive", text: "hold", targetCoords: [] }],
  events: [], introDialogues: [], victoryDialogues: [],
});

describe("213 foundations: canon, assets and field commanders", () => {
  it.each(NEW_UNITS)("%s has a dedicated mapped placeholder and chapter boundary", id => {
    const d = UNIT_DEFS[id];
    expect(UNIT_ASSET_FILES[id]).toBe(`./assets/units/${id}.png`);
    expect(existsSync(`public/assets/units/${id}.png`)).toBe(true);
    expect(d.minEra).toBe(id === "k10_heavy_infantry" ? "212" : "213");
    expect(d.canonScope).toMatch(/第\d+.*章/);
    expect(d.loreTag).toBeTruthy();
    expect(d.category).toBe(id === "batwing" ? "air" : id === "mutant_technical" ? "armor" : "infantry");
  });

  it("separates the church, enlightenment and Blood Mountain brood", () => {
    expect(FACTION_COLORS.torch).toMatchObject({ name: "火炬教会", primary: "#7B3FB8" });
    for (const color of ["border", "territoryFill", "badgeBg"] as const) expect(FACTION_COLORS.torch[color]).toBeTruthy();
    expect(FACTION_COLORS.celestials.name).toBe("启蒙会 / 天人");
    expect(FACTION_COLORS.celestials.name).not.toContain("火炬");
    expect(GENERAL_DEFS.shouwang.faction).toBe("torch");
    expect(GENERAL_DEFS.shouwang.title).not.toContain("瘟疫之主");
    expect(GENERAL_DEFS.shengzi.faction).toBe("torch");
    expect(UNIT_DEFS.plague_champion.name).toBe("瘟疫冠军（生物学动力装甲）");
    expect(UNIT_DEFS.plague_champion.canonScope).toContain("第747~748章");
    expect(UNIT_DEFS.plague_champion.canonScope).toContain("50");
    expect(UNIT_DEFS.thunder_fighter.canonScope).toContain("第749章");
    expect(UNIT_DEFS.k10_heavy_infantry.canonScope).toContain("第544章");
    expect(UNIT_DEFS.mutant_goblin.canonScope).toContain("第728章");
  });

  it.each(Object.entries(DEBUTS))("%s uses its verified first body chapter %i", (id, chapter) => {
    const g = GENERAL_DEFS[id];
    expect(g.debutChapter).toBe(chapter);
    expect(g.debutChapter).toBeLessThanOrEqual(FIRST_STAGE_ENDS[id as keyof typeof FIRST_STAGE_ENDS]);
    expect(g.portraitId).toBe(id);
    expect(g.stars[id === "luoyu" ? "air" : "infantry"]).toBe(4);
    for (const skill of g.skills) expect(skill.branches).toEqual([id === "luoyu" ? "air" : "infantry"]);
  });

  it("retains national origins, female Aliu, and the real Lu Yang", () => {
    expect(GENERAL_DEFS.modelin.faction).toBe("legion");
    expect(GENERAL_DEFS.aliu.faction).toBe("institute");
    // 名册没有性别字段：阿六是女性（第748章），立绘按此画，名册注释里写明
    expect(GENERAL_DEFS.luyang).toMatchObject({ name: "卢扬", faction: "enterprise" });
    expect(GENERAL_DEFS.luoyu).toMatchObject({ name: "落羽", faction: "alliance" });
  });

  it.each([
    [15, "598~605", ["moles", "shaji", "fangchang", "laobai", "bianyuan", "delu"]],
    [16, "606~657", ["chuguang", "laobai", "lvbei", "fangchang", "kuangfeng", "yeshi", "jiaen"]],
    [18, "727~740", ["quanshui", "modelin", "oulong"]],
    [19, "741~753", ["bianyuan", "aliu", "suoduo", "shouwang"]],
    [20, "754~783", ["laobai", "fangchang", "shaji"]],
  ] as const)("stage %i covers %s with only its main-map commanders", (order, chapters, generals) => {
    expect(bp(order).chapterRef).toContain(`第${chapters}章`);
    expect(bp(order).featuredGeneralIds).toEqual(generals);
    for (const id of bp(order).featuredGeneralIds) expect(GENERAL_DEFS[id].debutChapter).toBeLessThanOrEqual(Number(chapters.split("~")[1]));
    expect(bp(order).featuredGeneralIds).not.toContain("luyang");
  });

  it("preserves single-map battles and the adjacent naval batch boundaries", () => {
    expect(bp(15).subtitle).toContain("地表巢穴");
    expect(bp(16).title).toContain("钢铁之心夜战");
    expect(bp(16).briefing).toContain("另线大战，本关不含");
    expect(bp(18).title).toContain("断刃山");
    expect(bp(19).title).toContain("血山决战");
    expect(bp(19).briefing).toContain("场外");
    expect(bp(19).featuredGeneralIds).not.toContain("zhandilao");
    expect(bp(17).chapterRef).toContain("第658~726章");
    expect(bp(17).featuredGeneralIds).not.toContain("liminghui"); // 722章首见，不是696章登陆将领。
    expect(bp(20).chapterRef).toContain("第754~783章");
    expect(bp(21).chapterRef).toContain("第784~802章");
    expect(bp(21).featuredGeneralIds).not.toContain("griffin");
    // 死亡海岸主图只有燃烧兵团；科尔威与战地佬在海北另一战区，只在胜利后交代（第796~797章）
    expect(bp(21).featuredGeneralIds).toEqual(["laobai", "fangchang"]);
    // 格里芬第 498 章自尽：之后开始的关卡都不能再列他
    const firstChapter = (ref: string) => Number(/第(\d+)/.exec(ref)?.[1] ?? 0);
    expect(CAMPAIGN_BLUEPRINTS.filter(b => b.featuredGeneralIds.includes("griffin") && firstChapter(b.chapterRef) > 498).map(b => b.id)).toEqual([]);
    expect(bp(21).briefing).toContain("科尔威");
  });
});

describe("torch integrates with existing faction mechanics", () => {
  it("acts alongside mutants against the player without attacking its teammate", () => {
    const s = fixture();
    expect(sameTeam(s, "torch", "mutants")).toBe(true);
    expect(sameTeam(s, "torch", "alliance")).toBe(false);
    expect(sameTeam(s, "torch", "allies")).toBe(false);
    const initial = createInitialGameState(s);
    const after = runEnemyAiTurn(initial).state;
    for (const uid of ["torch", "mutant"]) {
      const before = initial.units.find(u => u.uid === uid)!;
      const moved = after.units.find(u => u.uid === uid)!;
      expect(moved.acted).toBe(true);
      expect([moved.q, moved.r]).not.toEqual([before.q, before.r]);
      expect(moved.hp).toBe(before.hp);
    }
    const adjacent = { ...initial, units: [unit("torch", "mutant_gunner", "torch", 3, 2), unit("mutant", "mutant_gunner", "mutants", 4, 2)] };
    expect(attackUnit(adjacent, "torch", "mutant").state).toBe(adjacent);
  });

  it("produces by faction and surrenders only torch without transferring mutant territory", () => {
    const s = fixture();
    for (const [q, r, owner] of [[7, 1, "torch"], [7, 3, "mutants"]] as const) {
      Object.assign(s.tiles.find(t => t.q === q && t.r === r)!, { terrain: "city", owner });
    }
    s.enemyProduction = (["torch", "mutants"] as const).map(faction => ({
      faction, unitIds: [faction === "torch" ? "goliath_bioweapon" : "mutant_gunner"], startingFunds: { coins: 1000, alloy: 1000 }, maxProduced: 2,
    }));
    s.events = [{ id: "surrender", trigger: "turn", turn: 2, surrenderFactions: ["torch"], endProductionFactions: ["torch"], dialogues: [] }];
    const initial = createInitialGameState(s);
    expect(new Set(runEnemyProduction(initial).produced!.map(u => u.faction))).toEqual(new Set(["torch", "mutants"]));
    const after = advanceTurnAndIncome(initial);
    expect(after.units.some(u => u.faction === "torch")).toBe(false);
    expect(after.surrenderedUids).toContain("torch");
    expect(after.units.some(u => u.faction === "mutants")).toBe(true);
    expect(runEnemyProduction(after).produced!.map(u => u.faction)).toEqual(["mutants"]);
    const captured = expandTerritoryAroundCity(after.tiles, after.tiles.find(t => t.q === 7 && t.r === 1)!, "alliance");
    expect(captured.find(t => t.q === 7 && t.r === 1)?.owner).toBe("alliance");
    expect(captured.find(t => t.q === 7 && t.r === 3)?.owner).toBe("mutants");
    const nearCity = { ...initial, units: initial.units.map(u => u.uid === "torch" ? { ...u, q: 7, r: 2 } : u) };
    const crossing = moveUnit(nearCity, "torch", { q: 7, r: 3 });
    expect(crossing.units.find(u => u.uid === "torch")).toMatchObject({ q: 7, r: 3 });
    expect(crossing.tiles.find(t => t.q === 7 && t.r === 3)?.owner).toBe("mutants");
  });
});

describe("new unique individuals reuse existing recruitment restrictions", () => {
  it.each(["nightmare_armor", "oulong_brute"])("%s cannot be mass produced by either side", id => {
    expect(UNIQUE_UNIT_IDS.has(id)).toBe(true);
    expect(UNIT_DEFS[id].canonScope).toContain("唯一");
    const s = fixture();
    s.tiles[0].terrain = "city";
    Object.assign(s.tiles[8], { terrain: "city", owner: "torch" });
    s.units.push(unit("unique", id, "torch", 8, 1));
    s.enemyProduction = [{ faction: "torch", unitIds: [id], startingFunds: { coins: 9999, alloy: 9999 } }];
    s.unlockedUnitIds = [id];
    const state = { ...createInitialGameState(s), resources: { coins: 9999, alloy: 9999, tech: 0, respawnPoints: 0 } };
    expect(recruitUnit(state, id, s.tiles[0])).toBe(state);
    expect(runEnemyProduction(state).produced).toEqual([]);
  });
});

describe("new generals reuse working branch-specific skills", () => {
  it.each(Object.keys(DEBUTS))("%s receives its declared combat benefit", id => {
    const a = { ...unit("a", id === "luoyu" ? "mosquito_bomber" : "exo_infantry", "alliance", 1, 2), generalId: id };
    const b = unit("b", "exo_infantry", "torch", 2, 2);
    const tiles = indexTiles(fixture().tiles.map(t => ({ ...t, terrain: "ruins" })));
    const plain = { ...a, generalId: "foundation213-skill-test" };
    GENERAL_DEFS[plain.generalId] = { ...GENERAL_DEFS[id], id: plain.generalId, skills: [] };
    try {
      if (["lvbei", "oulong"].includes(id)) {
        expect(previewCombat(b, a, tiles, [a, b]).attackerDamageToDefender).toBeLessThan(previewCombat(b, plain, tiles, [plain, b]).attackerDamageToDefender);
      } else if (["suoduo", "modelin"].includes(id)) {
        expect(previewCombat(b, a, tiles, [a, b]).defenderCounterDamage).toBeGreaterThan(previewCombat(b, plain, tiles, [plain, b]).defenderCounterDamage);
      } else {
        expect(previewCombat(a, b, tiles, [a, b]).attackerDamageToDefender).toBeGreaterThan(previewCombat(plain, b, tiles, [plain, b]).attackerDamageToDefender);
      }
    } finally { delete GENERAL_DEFS[plain.generalId]; }
  });
});
