import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from ".";
import { applyDifficulty } from "../../engine/difficulty";

// 剧情里点名“炸碎、击毙”的打击（伤害 400 以上、指定了部队）在三档难度下都要真的打得死。
// 老玩家、硬核档敌军血更厚，伤害写少了会剩一丝血，和“炸成碎片”的对白对不上。
describe("story kill strikes", () => {
  it("a scripted strike of 400+ damage aimed at named units kills them on every difficulty", () => {
    const left: string[] = [];
    for (const base of CAMPAIGN_SCENARIOS) {
      for (const d of ["rookie", "veteran", "hardcore"] as const) {
        const sc = applyDifficulty(base, d);
        const all = [...sc.units, ...(sc.events ?? []).flatMap((e) => e.spawnUnits ?? [])];
        for (const e of sc.events ?? []) {
          const b = e.bombard;
          if (!b || b.damage < 400 || !b.targetUnitUids?.length) continue;
          for (const uid of b.targetUnitUids) {
            const u = all.find((x) => x.uid === uid);
            if (u && u.maxHp > b.damage) left.push(`${sc.id} ${e.id} ${uid} ${d}: ${u.maxHp} > ${b.damage}`);
          }
        }
      }
    }
    expect(left).toEqual([]);
  });
});
