import { describe, expect, it } from "vitest";
import { UNIT_DEFS } from "./roster";
import { ELITE_UNLOCKS, STAGE_ELITE_LIMITS, stageEliteIds, stageStartChapter } from "./elites";
import { CAMPAIGN_SCENARIOS } from "./scenarios";
import { STAGE_ORDER } from "./campaignCatalog";
import { effectiveMove, effectiveRange, passiveValue } from "../engine/passives";
import { UNIT_ASSET_FILES } from "../assets/assetLoader";
import type { UnitInstance } from "../engine/types";

const NEW_ELITES = ["guard_corps", "burning_assault", "jungle_corps", "goblin_ace_wing", "skeleton_panzer"];
const byId = (id: string) => CAMPAIGN_SCENARIOS.find(s => s.id === id)!;
const inst = (defId: string): UnitInstance => ({ uid: "x", defId, faction: "alliance", q: 0, r: 0, hp: UNIT_DEFS[defId].maxHp, maxHp: UNIT_DEFS[defId].maxHp, morale: "high", veterancy: 1, hasMoved: false, acted: false });

describe("特种精英部队：原著里的联盟常备兵团", () => {
  it("五支新兵团都是特种精英，写明原著出处和专长，有图", () => {
    for (const id of NEW_ELITES) {
      const d = UNIT_DEFS[id];
      expect(d.isElite, id).toBe(true);
      expect(d.canonScope, id).toMatch(/第\d+章/);
      expect(d.loreTag, id).toMatch(/专长/);
      expect(d.passives, id).toBeDefined();
      expect(UNIT_ASSET_FILES[id], id).toBe(`./assets/units/${id}.png`);
    }
    // 近卫兵团是原住民觉醒者，不能复活；其余是玩家兵团
    expect(UNIT_DEFS.guard_corps.respawnable).toBeFalsy();
    for (const id of NEW_ELITES.filter(i => i !== "guard_corps")) expect(UNIT_DEFS[id].respawnable, id).toBe(true);
  });

  it("兵团专长按被动生效：近卫死战不退、燃烧城区减伤、丛林多走一格、地精射程+1、骷髅装甲连击", () => {
    expect(passiveValue(inst("guard_corps"), "steadfast")).toBe(1);
    expect(passiveValue(inst("guard_corps"), "counter")).toBe(.25);
    expect(passiveValue(inst("burning_assault"), "urbanCut")).toBe(.25);
    expect(effectiveMove(inst("jungle_corps"))).toBe(UNIT_DEFS.jungle_corps.move + 1);
    expect(effectiveRange(inst("goblin_ace_wing"))).toBe(UNIT_DEFS.goblin_ace_wing.rangeMax + 1);
    expect(passiveValue(inst("skeleton_panzer"), "extraAction")).toBe(1);
    // 兵种被动不改生命（生命加成只来自将领和科技）
    expect(passiveValue(inst("guard_corps"), "hp")).toBe(0);
  });

  it("按原著章节解锁：兵团成立之前的关不能部署，之后能征兵的联盟关都能部署", () => {
    const line = STAGE_ORDER.alliance.map(byId);
    for (const s of line) {
      const start = stageStartChapter(s)!;
      for (const e of ELITE_UNLOCKS) {
        const has = s.unlockedEliteIds.includes(e.eliteId);
        if (start < e.fromChapter && !has) continue;
        if (start < e.fromChapter) {
          // 关卡自己写的（老数据）才允许早于章节
          expect(e.eliteId, `${s.id} ${e.eliteId}`).toBe("death_corps_guard");
          continue;
        }
        const limited = STAGE_ELITE_LIMITS[s.id] && !STAGE_ELITE_LIMITS[s.id].includes(e.eliteId);
        if (s.unlockedUnitIds.length && !limited && Number(UNIT_DEFS[e.eliteId].minEra) <= Number(s.era)) expect(has, `${s.id} ${e.eliteId}`).toBe(true);
      }
    }
    // 北伐西洲（收窄后 328 章起）：燃烧、死亡、近卫、丛林和地精兵团（307 章上天）能部署；骷髅兵团的坦克营要到 437 章
    const west = line.find(s => s.id.startsWith("all-07-westzhou"))!;
    for (const id of ["burning_assault", "death_corps_guard", "guard_corps", "jungle_corps", "goblin_ace_wing"]) expect(west.unlockedEliteIds, id).toContain(id);
    expect(west.unlockedEliteIds).not.toContain("skeleton_panzer");
    // 夺取钢铁之心（375 章起）地精兵团已经能飞
    expect(byId("all-08-ironheart-212").unlockedEliteIds).toContain("goblin_ace_wing");
    // 湿地公园（211 年）什么都没有
    expect(byId("all-01-wetland-211").unlockedEliteIds).toEqual([]);
    // 巨石城之变没有成建制部队；金加仑港只有燃烧兵团
    expect(byId("all-14-boulder-212").unlockedEliteIds).toEqual([]);
    expect(byId("all-17-goldgallon-213").unlockedEliteIds).toEqual(["burning_assault"]);
  });

  it("不能征兵的关不加精英；关卡自己写的照旧保留", () => {
    for (const s of CAMPAIGN_SCENARIOS) {
      if (!s.unlockedUnitIds.length) expect(stageEliteIds({ ...s, unlockedEliteIds: [] }), s.id).toEqual([]);
      expect(stageEliteIds(s), s.id).toEqual(s.unlockedEliteIds);
    }
  });
});
