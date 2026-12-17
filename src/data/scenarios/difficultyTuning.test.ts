import { describe, expect, it } from "vitest";
import { applyDifficulty, enemyDamageMult, enemyHpMult } from "../../engine/difficulty";
import { CAMPAIGN_SCENARIOS } from "./index";
import { FACTION_LINE_GENERAL_CAP, STAGE_DIFFICULTY_MULTS, STAGE_GENERAL_CAPS, isFactionLineStage } from "./difficultyTuning";

describe("各关难度微调", () => {
  it("只写在真有的关上，只调老玩家和硬核", () => {
    for (const [id, mults] of Object.entries(STAGE_DIFFICULTY_MULTS)) {
      expect(CAMPAIGN_SCENARIOS.some(s => s.id === id), id).toBe(true);
      expect(Object.keys(mults).every(k => k === "veteran" || k === "hardcore"), id).toBe(true);
    }
  });

  it("将领上限只写在真有的关上，6~10 名", () => {
    for (const [id, cap] of Object.entries(STAGE_GENERAL_CAPS)) {
      expect(CAMPAIGN_SCENARIOS.find(s => s.id === id)?.generalCap, id).toBe(cap);
      expect(cap >= 6 && cap <= 10, id).toBe(true);
    }
  });

  it("军团线、外传线、狂潮线的关卡都压到 3 名将领，主线不受影响", () => {
    const lines = CAMPAIGN_SCENARIOS.filter(s => isFactionLineStage(s.id));
    expect(lines.length).toBeGreaterThanOrEqual(45);
    for (const s of lines) expect(s.generalCap, s.id).toBe(STAGE_GENERAL_CAPS[s.id] ?? FACTION_LINE_GENERAL_CAP);
    for (const s of CAMPAIGN_SCENARIOS.filter(s => s.playerFaction === "alliance")) expect(isFactionLineStage(s.id), s.id).toBe(false);
  });

  it("每一关硬核的敌军都不比老玩家弱，老玩家的敌军生命不比萌新少", () => {
    for (const s of CAMPAIGN_SCENARIOS) {
      expect(enemyHpMult(s, "hardcore"), s.id).toBeGreaterThanOrEqual(enemyHpMult(s, "veteran"));
      expect(enemyDamageMult(s, "hardcore"), s.id).toBeGreaterThanOrEqual(enemyDamageMult(s, "veteran"));
      expect(enemyHpMult(s, "veteran"), s.id).toBeGreaterThanOrEqual(enemyHpMult(s, "rookie"));
      expect(enemyHpMult(s, "rookie"), s.id).toBe(1);
      expect(enemyDamageMult(s, "rookie"), s.id).toBe(1);
    }
  });

  it("按难度改回合数：只能少给，硬核不比老玩家多，苏拉克老玩家 7 回合", () => {
    for (const s of CAMPAIGN_SCENARIOS) {
      const v = applyDifficulty(s, "veteran").maxTurns, h = applyDifficulty(s, "hardcore").maxTurns;
      expect(v, s.id).toBeLessThanOrEqual(s.maxTurns);
      expect(h, s.id).toBeLessThanOrEqual(v);
    }
    const sulak = CAMPAIGN_SCENARIOS.find(s => s.id === "leg-214-sulak")!;
    expect(applyDifficulty(sulak, "rookie").maxTurns).toBe(8);
    expect(applyDifficulty(sulak, "veteran").maxTurns).toBe(7);
  });
});
