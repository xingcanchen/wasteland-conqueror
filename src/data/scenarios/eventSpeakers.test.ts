import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "./index";
import type { ScenarioDef } from "../../engine/types";

// 由占领事件带上场的将领（什么时候上场取决于玩家打到哪）：要在别的事件里说话，那个事件要排在带他上场的事件之后
// （afterEventIds 一路追上去），或者这句台词限定他的部队还活着。按回合上场的将领可以先在无线电里说话，不在此列
const before = (s: ScenarioDef, id: string, seen = new Set<string>()): Set<string> => {
  for (const dep of s.events?.find((e) => e.id === id)?.afterEventIds ?? []) if (!seen.has(dep)) { seen.add(dep); before(s, dep, seen); }
  return seen;
};

describe("event speakers", () => {
  for (const s of CAMPAIGN_SCENARIOS) {
    it(`${s.order}: a general brought in by a capture event only speaks after that event`, () => {
      const onMap = new Set(s.units.map((u) => u.generalId).filter(Boolean));
      const bringer = new Map<string, { ev: string; uid: string }>();
      for (const e of s.events ?? []) if (e.trigger === "capture") for (const u of e.spawnUnits ?? [])
        if (u.generalId && !onMap.has(u.generalId) && !bringer.has(u.generalId)) bringer.set(u.generalId, { ev: e.id, uid: u.uid });
      const bad: string[] = [];
      for (const e of s.events ?? []) for (const line of e.dialogues ?? []) {
        const b = line.portraitId ? bringer.get(line.portraitId) : undefined;
        if (!b || b.ev === e.id || before(s, e.id).has(b.ev) || line.ifAlive?.includes(b.uid)) continue;
        bad.push(`${e.id}: ${line.speaker}`);
      }
      expect(bad).toEqual([]);
    });
  }
});
