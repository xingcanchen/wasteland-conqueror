import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS } from "../campaignCatalog";
import { GENERAL_DEFS, UNIT_DEFS } from "../roster";
import { advanceTurnAndIncome, createInitialGameState, indexTiles, moveUnit, playableLines, type GameState } from "../../engine/gameState";
import { coordKey, hexNeighbors } from "../../engine/hexMath";
import { applyDifficulty } from "../../engine/difficulty";
import type { ScenarioDef } from "../../engine/types";
import { CAMPAIGN_SCENARIOS } from "./index";
import { ax } from "./mapBuilder";
import { legacyAllianceOrder } from "../../engine/campaignProgress";

const stages = CAMPAIGN_SCENARIOS.filter(s => legacyAllianceOrder(s.id) >= 10 && legacyAllianceOrder(s.id) <= 12);
const stage = (order: number) => stages.find(s => legacyAllianceOrder(s.id) === order)!;
const placed = (s: ScenarioDef) => [...s.units, ...Object.values(s.difficultyUnits ?? {}).flat(), ...(s.events ?? []).flatMap(e => [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()])];
const key = (c: { q: number; r: number }) => coordKey(c.q, c.r);
const unit = (s: GameState, uid: string) => s.units.find(u => u.uid === uid);
const texts = (s: GameState) => s.pendingDialogues.map(l => l.text).join("\n");
const through = (s: GameState, turn: number) => {
  while (s.turn < turn && s.outcome === "ongoing") s = advanceTurnAndIncome(s);
  return s;
};
// 保留被受降者：只把目标守军挪到空格，再由相邻格真实移动占领。
const capture = (s: GameState, col: number, row: number) => {
  const target = ax(col, row), mover = s.units.find(u => u.faction === "alliance")!;
  const occupied = new Set(s.units.map(key));
  const tileMap = indexTiles(s.tiles);
  const from = hexNeighbors(target).find(c => tileMap.has(key(c)) && !["mountain", "river"].includes(tileMap.get(key(c))!.terrain) && !occupied.has(key(c)))!;
  const free = s.tiles.find(t => !occupied.has(key(t)) && key(t) !== key(from) && key(t) !== key(target) && t.terrain === "plains")!;
  const units = s.units.map(u => u.uid === mover.uid ? { ...u, ...from, acted: false, hasMoved: false } : key(u) === key(target) ? { ...u, q: free.q, r: free.r } : u);
  const result = moveUnit({ ...s, units }, mover.uid, target);
  expect(result.tiles.find(t => key(t) === key(target))?.owner).toBe("alliance");
  return result;
};

describe("stages 10–12: contracts and canon", () => {
  it("registers only this batch in increasing order", () => expect(stages.map(s => legacyAllianceOrder(s.id))).toEqual([10, 11, 12]));
  it.each(stages)("$id has complete terrain, deployment, era, generals and blueprint fields", s => {
    expect([s.width, s.height]).toEqual([16, 11]);
    const tiles = new Map(s.tiles.map(t => [key(t), t]));
    expect(tiles.size).toBe(176);
    expect(s.tiles.some(t => t.owner === "neutral")).toBe(false);
    const bp = CAMPAIGN_BLUEPRINTS.find(b => b.id === s.id)!;
    for (const f of ["id", "order", "campaignLine", "theaterId", "era", "chapterRef", "title", "subtitle", "briefing"] as const) expect(s[f]).toEqual(bp[f]);
    expect(s.mapPosition).toEqual({ xPct: bp.xPct, yPct: bp.yPct, regionName: bp.regionName });
    const all = placed(s), end = [456, 474, 488][legacyAllianceOrder(s.id) - 10];
    expect(new Set(all.map(u => u.uid)).size).toBe(all.length);
    // 只在老玩家档的部队与硬核追加部队不会同场，可以共用一格；其余部队（含剧情增援的落点）都要各占一格
    const { veteranOnly = [], hardcore = [] } = s.difficultyUnits ?? {};
    for (const exclusive of [veteranOnly, hardcore]) {
      const together = all.filter(u => !(exclusive === veteranOnly ? hardcore : veteranOnly).includes(u));
      expect(new Set(together.map(key)).size).toBe(together.length);
    }
    for (const u of all) {
      expect(UNIT_DEFS[u.defId], u.uid).toBeDefined();
      expect(u.maxHp).toBe(UNIT_DEFS[u.defId].maxHp);
      expect(u.hp).toBeGreaterThan(0); expect(u.hp).toBeLessThanOrEqual(u.maxHp);
      expect(tiles.has(key(u)), u.uid).toBe(true);
      expect(["mountain", "river"]).not.toContain(tiles.get(key(u))!.terrain);
      if (u.generalId) {
        expect(GENERAL_DEFS[u.generalId].debutChapter).toBeLessThanOrEqual(end);
        if (u.faction === "alliance") expect(s.allowedGeneralIds).toContain(u.generalId);
      }
    }
    const recruit = [...s.unlockedUnitIds, ...s.unlockedEliteIds, ...s.enemyProduction!.flatMap(r => r.unitIds)];
    const ids = [...all.map(u => u.defId), ...recruit];
    for (const id of ids) {
      expect(Number(UNIT_DEFS[id].minEra), id).toBeLessThanOrEqual(Number(s.era));
      expect(UNIT_DEFS[id].category).not.toBe("naval");
    }
    for (const [id, def] of Object.entries(UNIT_DEFS).filter(([, d]) => d.canonScope?.includes("唯一"))) {
      expect(all.filter(u => u.defId === id).length).toBeLessThanOrEqual(1);
      expect(recruit).not.toContain(id);
      expect(def).toBeDefined();
    }
    for (const id of ["chimera_ifv", "thunder_fighter", "spider_drone", "desert_raiders", "huonu_spg", "dagger_fighter", "orbital_shock", "heavy_artillery_400", "power_armor", "celestial_mech"]) expect(ids).not.toContain(id);
    for (const id of s.allowedGeneralIds ?? []) expect(GENERAL_DEFS[id].debutChapter).toBeLessThanOrEqual(end);
    expect(s.hostileFactions).toEqual(expect.arrayContaining(["legion", "falcon"]));
    expect(s.enemyProduction!.length).toBeGreaterThan(0);
    for (const r of s.enemyProduction!) {
      expect(s.tiles.some(t => t.owner === r.faction)).toBe(true);
      for (const id of r.unitIds) expect(all.some(u => u.faction === r.faction && u.defId === id)).toBe(true);
      expect(r.untilTurn).toBeDefined(); expect(r.maxProduced).toBeDefined();
    }
    for (const u of all.filter(u => u.defId.startsWith("falcon_"))) expect(u.faction).toBe("falcon");
    for (const o of s.objectives) for (const c of o.targetCoords ?? []) {
      expect(tiles.has(key(c))).toBe(true);
      if (!o.optional && o.id !== "road-11") expect(tiles.get(key(c))!.isKeyObjective).toBe(true);
    }
    for (const d of [...s.introDialogues!, ...s.victoryDialogues!, ...s.events!.flatMap(e => e.dialogues)]) {
      expect(d.text.length).toBeLessThanOrEqual(60);
      for (const uid of [...(d.ifAlive ?? []), ...(d.ifDead ?? [])]) expect(all.some(u => u.uid === uid)).toBe(true);
    }
    for (const difficulty of ["rookie", "veteran", "hardcore"] as const) {
      const adjusted = applyDifficulty(s, difficulty);
      expect(adjusted.tiles).toEqual(s.tiles); expect(adjusted.objectives).toEqual(s.objectives);
      const state = createInitialGameState(adjusted);
      expect(new Set(state.units.map(key)).size).toBe(state.units.length);
    }
  });
  it("10/445–446: the wanderer belongs to its own stage; no aircraft units or absent leaders", () => {
    const all = placed(stage(10));
    expect(all.filter(u => u.defId === "wanderer_tank")).toHaveLength(0);
    expect(all.filter(u => UNIT_DEFS[u.defId].category === "air")).toHaveLength(0);
    for (const id of ["fangchang", "zhandilao", "griffin", "chuguang", "wenzi", "yade", "weiba"]) expect(all.some(u => u.generalId === id)).toBe(false);
    expect(all.some(u => u.defId === "legion_clone")).toBe(false);
  });
  it("11/468: the direct elite are Willanters; four story AA guns plus two difficulty guards", () => {
    const all = placed(stage(11));
    expect(all.filter(u => u.defId === "legion_quad_aa")).toHaveLength(6);
    expect(all.filter(u => u.uid.startsWith("330-simond")).every(u => u.defId === "graycoat_infantry")).toBe(true);
    for (const id of ["mcclen", "kewei", "zhandilao", "fangchang", "griffin", "quanshui"]) expect(all.some(u => u.generalId === id)).toBe(false);
    expect(all.filter(u => u.generalId === "ximengde")).toHaveLength(1);
    expect(all.filter(u => u.uid.includes("laobai") || u.uid.includes("yeshi") || u.uid.includes("burning")).every(u => u.r <= 1)).toBe(true);
  });
  it("12/475–488: no northern rescue force, civilian commanders, or Bist recruitment", () => {
    const all = placed(stage(12));
    for (const id of ["laobai", "yeshi", "kuangfeng", "luyang", "luka", "fangchang", "kewei", "zhandilao", "griffin", "chuguang"]) expect(all.some(u => u.generalId === id)).toBe(false);
    expect(all.filter(u => u.uid.startsWith("bist-garrison"))).toHaveLength(3);
    expect(all.some(u => u.faction === "institute" || u.faction === "enterprise")).toBe(false);
    expect(stage(12).events!.some(e => e.defectFactionFrom || e.defectToFaction)).toBe(false);
    // 比斯特和蜜獾城的猎鹰守军都不补兵（488 比斯特死守待援、487 总督已逃）。
    expect(stage(12).enemyProduction!.some(r => r.faction === "falcon")).toBe(false);
  });
});

describe("10: chapter 445–446 battlefield synchronisation", () => {
  it("445: opens after the wanderer fight (443~444 is its own stage): no ambush, decoy or B types; the H-55 goes down", () => {
    const s = createInitialGameState(stage(10));
    for (const uid of ["bait-5-10", "wanderer-10", "btype-10"]) expect(unit(s, uid)).toBeUndefined();
    expect(stage(10).events!.some(e => e.defectUnitUids?.length)).toBe(false);
    expect(texts(s)).toContain("弹射后失联");
    expect(texts(s)).toContain("掀翻了H-55");
    expect(s.units.some(u => UNIT_DEFS[u.defId].category === "air")).toBe(false);
  });
  it("445/446: previously detached tanks arrive once, never replacing destroyed B types", () => {
    const s = through(createInitialGameState(stage(10)), 3);
    expect(s.units.filter(u => u.uid.startsWith("skeleton-arrival-10"))).toHaveLength(2);
    expect(s.units.some(u => u.defId === "alliance_tank_2b")).toBe(false);
    expect(through(s, 4).units.filter(u => u.uid.startsWith("skeleton-arrival-10"))).toHaveLength(2);
  });
  it("446: camp surrenders off map, McClen and adjutant surrender at the pit; nuclear blast still occurs", () => {
    let s = capture(createInitialGameState(stage(10)), 8, 3);
    expect(s.surrenderedUids).toContain("camp-10-1"); expect(unit(s, "mcclen-10")).toBeDefined();
    s = capture(s, 7, 7);
    for (const uid of ["mcclen-10", "adjutant-10"]) { expect(unit(s, uid)).toBeUndefined(); expect(s.surrenderedUids).toContain(uid); }
    expect(texts(s)).toContain("核弹便在遗迹深坑内引爆");
    expect(texts(s)).toContain("生死尚未确认");
  });
  it("446: already dead McClen cannot speak a live capture line", () => {
    const initial = createInitialGameState(stage(10));
    const s = capture(capture({ ...initial, units: initial.units.filter(u => u.uid !== "mcclen-10") }, 8, 3), 7, 7);
    expect(s.triggeredEvents).toContain("evt-10-E6");
    expect(texts(s)).not.toContain("麦克伦和副官在遗迹里投降");
    expect(s.surrenderedUids).not.toContain("mcclen-10");
  });
  it("446: taking the pit before the airfield plays no delivery; the camp then chains it", () => {
    let s = capture(createInitialGameState(stage(10)), 7, 7);
    expect(s.triggeredEvents).not.toContain("evt-10-E6");
    expect(texts(s)).not.toContain("核弹便在遗迹深坑内引爆");
    expect(s.surrenderedUids).not.toContain("mcclen-10");
    s = capture(s, 8, 3);
    expect(s.triggeredEvents.slice(-2)).toEqual(["evt-10-E5", "evt-10-E6"]);
    expect(texts(s)).toContain("核弹便在遗迹深坑内引爆");
    expect(s.surrenderedUids).toEqual(expect.arrayContaining(["mcclen-10", "adjutant-10"]));
  });
});

describe("11: chapter 467–474 battlefield synchronisation", () => {
  it("467: starts after G40-1 and the 40th command post fell (that is the G40 blitz stage); other sectors still hold", () => {
    const s = createInitialGameState(stage(11));
    for (const c of [{ col: 4, row: 9 }, { col: 4, row: 7 }]) {
      const t = s.tiles.find(x => key(x) === key(ax(c.col, c.row)))!;
      expect(t.owner).toBe("alliance");
    }
    expect(s.units.some(u => u.uid.startsWith("g40-"))).toBe(false);
    expect(stage(11).objectives.some(o => o.text.includes("第40千人队"))).toBe(false);
    expect(unit(s, "g39-11")).toBeDefined(); expect(unit(s, "laobai-11")).toBeUndefined();
  });
  it("467/468: the direct elite arrive once and are never dormant", () => {
    const s = through(createInitialGameState(stage(11)), 3);
    expect(s.units.filter(u => u.generalId === "ximengde")).toHaveLength(1);
    expect(unit(s, "330-simond-11")?.dormant).toBeUndefined();
    expect(through(s, 4).units.filter(u => u.generalId === "ximengde")).toHaveLength(1);
  });
  it("469: drone/EMP destroys three named AA guns, leaves fourth and keeps wolves allied", () => {
    const s = through(createInitialGameState(stage(11)), 6);
    for (let i = 1; i <= 3; i++) expect(unit(s, `330-aa-${i}`)).toBeUndefined();
    expect(unit(s, "330-aa-4")).toBeDefined();
    expect(unit(s, "bianyuan-11")?.faction).toBe("alliance");
  });
  it("469/470: burning lands at HQ and Soft is captured alive off map", () => {
    const s = through(createInitialGameState(stage(11)), 7);
    expect(unit(s, "laobai-11")!.r).toBe(0); expect(unit(s, "yeshi-11")!.r).toBe(1);
    expect(unit(s, "hq-soft")).toBeUndefined(); expect(s.surrenderedUids).toContain("hq-soft"); expect(texts(s)).toContain("索夫特活捉了");
  });
  it("470: dead Soft gives documents branch, never a false capture", () => {
    const initial = createInitialGameState(stage(11));
    const s = through({ ...initial, units: initial.units.filter(u => u.uid !== "hq-soft") }, 7);
    expect(texts(s)).toContain("索夫特已经战死"); expect(texts(s)).not.toContain("索夫特活捉了"); expect(s.surrenderedUids).not.toContain("hq-soft");
  });
  it("471: sabre ends once, controlled eagles can hurt allies and never politically defect", () => {
    const s = through(createInitialGameState(stage(11)), 9);
    expect(texts(s)).toContain("未再出现佩刀空袭");
    expect(stage(11).events!.find(e => e.id === "evt-11-E6")!.bombard!.targetFactions).toContain("alliance");
    expect(stage(11).events!.some(e => e.defectToFaction)).toBe(false);
  });
  it("474: four returning groups surrender and allied custodians really arrive", () => {
    const s = through(capture(through(createInitialGameState(stage(11)), 7), 8, 0), 11);
    for (const n of [43, 45, 47, 49]) { expect(unit(s, `return${n}-11`)).toBeUndefined(); expect(s.surrenderedUids).toContain(`return${n}-11`); }
    expect(unit(s, "lion-11")?.faction).toBe("allies"); expect(unit(s, "yade-11")).toBeDefined();
  });
});

describe("12: chapter 483–488 battlefield synchronisation", () => {
  it("483: convoy reinforcements arrive, then surrender to real lion custodians", () => {
    const s = capture(through(createInitialGameState(stage(12)), 2), 4, 6);
    for (let i = 1; i <= 4; i++) { expect(unit(s, `retreat-12-${i}`)).toBeUndefined(); expect(s.surrenderedUids).toContain(`retreat-12-${i}`); }
    expect(unit(s, "lion-12")?.faction).toBe("allies");
  });
  it("486: Kolwei and Pangolin have already transited and never appear as Bist garrison", () => {
    const s = through(createInitialGameState(stage(12)), 4);
    expect(s.units.some(u => ["kewei", "zhandilao"].includes(u.generalId ?? ""))).toBe(false);
  });
  it("487: artillery weakens suburb without destroying the levee; engineers surrender at entrance", () => {
    const s = through(createInitialGameState(stage(12)), 4);
    expect(unit(s, "honey-rearguard-0")!.hp).toBeLessThan(UNIT_DEFS.falcon_infantry.maxHp);
    expect(s.tiles.find(t => key(t) === key(ax(10, 6)))?.label).toContain("合金河堤");
    expect(capture(s, 10, 6).surrenderedUids).toContain("honey-rearguard-3");
  });
  it("487: suburb survivors surrender, governor is absent and only servant supplies documents", () => {
    const s = capture(createInitialGameState(stage(12)), 11, 5);
    for (let i = 0; i < 6; i++) { expect(unit(s, `honey-rearguard-${i}`)).toBeUndefined(); expect(s.surrenderedUids).toContain(`honey-rearguard-${i}`); }
    expect(texts(s)).toContain("总督早跑没影了"); expect(texts(s)).toContain("管账的仆人");
  });
  it("487: relief dispute leaves both guard and Yade allied and alive", () => {
    const s = capture(createInitialGameState(stage(12)), 10, 5);
    expect(unit(s, "relief-12")?.faction).toBe("alliance");
    expect(unit(s, "yade-12")?.faction).toBe("allies");
    expect(s.pendingDialogues.some(l => l.speaker === "特蕾莎")).toBe(true);
  });
  it("488: one bombard and local surrender spare other falcon forces; dead garrison branches safely", () => {
    const initial = createInitialGameState(stage(12)), s = capture(initial, 5, 3);
    for (let i = 1; i <= 3; i++) { expect(unit(s, `bist-garrison-${i}`)).toBeUndefined(); expect(s.surrenderedUids).toContain(`bist-garrison-${i}`); }
    expect(unit(s, "honey-rearguard-0")?.faction).toBe("falcon");
    const dead = capture({ ...initial, units: initial.units.filter(u => u.uid !== "bist-garrison-2") }, 5, 3);
    expect(texts(dead)).not.toContain("白衬衣这就挂出去");
    expect(playableLines(stage(12).victoryDialogues!, s.units, s.surrenderedUids).some(l => l.text.includes("其余部队仍是敌军"))).toBe(true);
  });
});
