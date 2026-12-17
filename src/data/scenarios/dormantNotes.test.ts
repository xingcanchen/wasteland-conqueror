import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "./index";
import type { UnitInstance } from "../../engine/types";

// 部队信息里，按兵不动的单位默认写“内应 · 等待倒戈时机”；剧情里从不倒戈的（打不动的徘徊者、系泊的飞艇、人质）要换成自己的说法
describe("按兵不动的单位：不倒戈的要有自己的说法", () => {
  it("剧本里从不倒戈的按兵不动单位都写了 dormantNote", () => {
    const missing: string[] = [];
    for (const sc of CAMPAIGN_SCENARIOS) {
      const events = sc.events ?? [];
      const all: UnitInstance[] = [
        ...sc.units,
        ...Object.values(sc.difficultyUnits ?? {}).flat(),
        ...events.flatMap((e) => [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()]),
      ];
      for (const u of all) {
        if (!u.dormant) continue;
        const defects = events.some((e) => e.defectUnitUids?.includes(u.uid) || (e.defectGeneralId && e.defectGeneralId === u.generalId));
        if (!defects && !u.dormantNote) missing.push(`${sc.id} ${u.uid}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
