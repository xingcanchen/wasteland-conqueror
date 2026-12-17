import { describe, expect, it } from "vitest";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { scaledSummary } from "../components/GeneralTraits";
import { FLAT_SKILL_ATTACK_PER_LEVEL, skillScale } from "./branches";
import { previewCombat, resolveCombat } from "./combat";
import { advanceTurnAndIncome, createInitialGameState, moveUnit } from "./gameState";
import type { GeneralSkill, HexTile, TerrainType, UnitInstance } from "./types";

const entries = Object.values(GENERAL_DEFS).flatMap(g => g.skills.filter(skill => !skill.effects).map(skill => ({ g, skill })));
const unit = (defId: string, q: number, extra: Partial<UnitInstance> = {}): UnitInstance => ({
  uid: `u${q}`, defId, q, r: 0, faction: q === 0 ? "alliance" : "raiders",
  hp: 400, maxHp: 1000, veterancy: 0, morale: "normal", acted: false, skillLevel: 5, ...extra,
});
const map = (terrain: TerrainType) => new Map<string, HexTile>([0, 1, 2].map(q =>
  [`${q},0`, { q, r: 0, owner: "neutral", terrain }]));

describe("全部将领技能契约", () => {
  it.each(entries)("$g.id/$skill.id 的说明、门槛及等级显示与定义一致", ({ skill }) => {
    const mentioned: number[] = [];
    for (const match of skill.summary.matchAll(/(低于|高于|不足|超过|每升一级攻击\+|固定降低)?(\d+)(%|个百分点)/g)) {
      const [, gate, n] = match;
      const value = Number(n) / 100;
      if (gate === "每升一级攻击+") {
        expect(skill.values.attackPerLevel).toBe(FLAT_SKILL_ATTACK_PER_LEVEL);
        expect(value).toBe(skill.values.attackPerLevel);
      } else if (gate === "固定降低") {
        expect(value).toBe(skill.values.counterCut);
        expect(scaledSummary(skill.summary, 5)).toContain(`固定降低${n}%`);
        mentioned.push(value);
      } else if (gate) {
        expect(value).toBe(skill.values.hpThreshold);
      } else {
        expect(Object.entries(skill.values).filter(([key]) => !["hpThreshold", "captureRespawn", "attackPerLevel"].includes(key)).map(([, v]) => v)).toContain(value);
        mentioned.push(value);
      }
    }
    for (const [key, value] of Object.entries(skill.values)) {
      if (["hpThreshold", "captureRespawn", "attackPerLevel"].includes(key)) continue;
      expect(mentioned, `${skill.id}.${key} 必须出现在说明里`).toContain(value);
    }
    if (skill.values.attackPerLevel !== undefined) {
      expect(skill.summary).toContain("每升一级攻击+3%");
      expect(scaledSummary(skill.summary, 5)).toContain("每升一级攻击+3%");
    }
  });

  // 移除技能再调用真实结算，星级、军衔等保持不变；比较数值结果，不能只凭提示标签通过。
  it.each(entries.filter(e => e.skill.id !== "bio_regen"))(
    "$g.id/$skill.id 在战斗结算中确实改变生命、伤害或士气", ({ g, skill }) => {
      const original = g.skills;
      const without = original.filter(s => s !== skill);
      let effective = false;
      const candidates = Object.values(UNIT_DEFS).filter(d => d.rangeMin <= 1 && d.rangeMax >= 1);
      try {
        outer: for (const def of candidates) for (const terrain of ["forest", "plains", "city", "ruins", "mountain", "shelter"] as TerrainType[]) {
          const a = unit(def.id, 0, { generalId: g.id });
          const b = unit("graycoat_infantry", 1, { generalId: "laobai" });
          const ally = unit("graycoat_infantry", 2, { faction: "alliance" });
          const tiles = map(terrain);
          const sample = () => {
            const results = [resolveCombat(a, b, tiles, [a, b, ally]), resolveCombat(b, a, tiles, [a, b]),
              resolveCombat(a, { ...b, hp: 1 }, tiles, [a, b])];
            return results.map(({ tags: _tags, ...values }) => values);
          };
          g.skills = original;
          const active = sample();
          g.skills = without;
          if (JSON.stringify(active) !== JSON.stringify(sample())) { effective = true; break outer; }
        }
      } finally { g.skills = original; }
      expect(effective, `${g.id}/${skill.id} 缺少结算路径`).toBe(true);
    });

  it("赫娅回合回血读取定义，按等级缩放且同类光环取最大值", () => {
    const state = createInitialGameState(CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!);
    state.units = [unit("graycoat_infantry", 0, { generalId: "heya" }),
      unit("graycoat_infantry", 1, { faction: "alliance" }),
      unit("graycoat_infantry", 2, { faction: "alliance", generalId: "heya", skillLevel: 1 })];
    state.tiles = [...map("plains").values()];
    const skill = GENERAL_DEFS.heya.skills[0];
    const heal = skill.values.heal!;
    try {
      for (const value of [heal, 0.2, 0]) {
        skill.values.heal = value;
        const next = advanceTurnAndIncome(state);
        for (const u of next.units) expect(u.hp).toBe(400 + Math.round(1000 * value * skillScale(u.q === 2 ? 1 : 5)));
      }
    } finally { skill.values.heal = heal; }
  });

  it("新增技能的目标与兵种条件及等级缩放", () => {
    const forecast = (id: string, defId: string, targetGeneral?: string, level = 1) => {
      const a = unit(defId, 0, { generalId: id, skillLevel: level });
      return previewCombat(a, unit("graycoat_infantry", 1, { generalId: targetGeneral }), map("plains"), []);
    };
    expect(forecast("aisi", "graycoat_infantry", "laobai").tags).toContain("觉醒突袭+30%");
    expect(forecast("aisi", "graycoat_infantry").tags).not.toContain("觉醒突袭+30%");
    expect(forecast("fangfa", "graycoat_infantry").tags).not.toContain("技术奇点+20%");
    const high = Object.values(UNIT_DEFS).find(d => d.tier >= 4 && d.rangeMin === 1)!;
    expect(forecast("fangfa", high.id, undefined, 5).tags).toContain("技术奇点+32%");
    expect(forecast("orion_ai", "spider_drone", undefined, 5).tags).toContain("电子战压制+48%");
    expect(forecast("orion_ai", "graycoat_infantry").tags).not.toContain("电子战压制+30%");
  });

  it("楚光占城复活点奖励读取技能定义", () => {
    const state = createInitialGameState(CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!);
    state.units = [unit("graycoat_infantry", 0, { generalId: "chuguang" })];
    state.tiles = [...map("plains").values()];
    state.tiles[1] = { ...state.tiles[1], terrain: "city", owner: "raiders" };
    state.scenario = { ...state.scenario, tiles: state.tiles, events: [], objectives: [] };
    const skill = GENERAL_DEFS.chuguang.skills.find(s => s.id === "admin_authority")!;
    const bonus = skill.values.captureRespawn;
    try {
      for (const value of [1, 2, 0]) {
        skill.values.captureRespawn = value;
        const next = moveUnit(state, "u0", { q: 1, r: 0 });
        expect(next.resources.respawnPoints).toBe(state.resources.respawnPoints + value);
      }
    } finally { skill.values.captureRespawn = bonus; }
  });

  it("双效果数值与生命门槛分别读取定义", () => {
    const skill: GeneralSkill = GENERAL_DEFS.yinfang.skills[0];
    const a = unit("graycoat_infantry", 0, { generalId: "yinfang", skillLevel: 1 });
    const b = unit("graycoat_infantry", 1, { hp: 1 });
    const result = resolveCombat(a, b, map("plains"), []);
    expect(result.attackerHpAfter).toBe(550);
    expect(result.tags).toContain("螳螂手术刃+20%");
    expect(skill.values.heal).toBe(0.15);
    for (const id of ["heishe", "xiong", "laxi"]) {
      const s = GENERAL_DEFS[id].skills[0];
      const threshold = s.values.hpThreshold!;
      const target = unit("graycoat_infantry", 1, { hp: 1000, generalId: "laobai" });
      const attacker = unit("graycoat_infantry", 0, { generalId: id, hp: 1000 });
      const subject = id === "heishe" ? target : attacker;
      subject.hp = threshold * subject.maxHp;
      const at = previewCombat(attacker, target, map("plains"), []).tags;
      subject.hp--;
      const below = previewCombat(attacker, target, map("plains"), []).tags;
      expect(at.some(t => t.startsWith(s.name))).toBe(false);
      expect(below.some(t => t.startsWith(s.name))).toBe(true);
    }
  });
});
