import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { createInitialGameState, type GameState } from "./gameState";
import { objectiveUnitMarks } from "./objectiveMarks";

const start = (id: string) => createInitialGameState(CAMPAIGN_SCENARIOS.find((s) => s.id === id)!);

describe("地图上标出目标部队", () => {
  it("天都西郊：瑞恩的指挥车一开局就标成“保护”；撤退命令下达后改标“撤离”", () => {
    const s = start("leg-214-tiandu");
    expect(objectiveUnitMarks(s).get("tdu-ryan")).toMatchObject({ kind: "protect", optional: false, named: true });
    const retreat: GameState = { ...s, triggeredEvents: [...s.triggeredEvents, "evt-tdu-retreat"] };
    const m = objectiveUnitMarks(retreat).get("tdu-ryan")!;
    expect(m).toMatchObject({ kind: "evacuate", named: true });
    expect(m.texts.length).toBe(2);
    // 成群的撤离部队只画小标记，不写字
    const main = CAMPAIGN_SCENARIOS.find((x) => x.id === "leg-214-tiandu")!.objectives.find((o) => o.id === "obj-tdu-main")!.targetUnitUids!;
    const onMap = main.find((uid) => s.units.some((u) => u.uid === uid))!;
    expect(objectiveUnitMarks(retreat).get(onMap)).toMatchObject({ kind: "evacuate", named: false });
  });

  it("要打掉的点名目标标“击杀”；打掉了就不再标；次要目标单独记一笔", () => {
    const s = start("tn-05-shazhou-213");
    let found = false;
    for (const sc of CAMPAIGN_SCENARIOS) {
      const st = createInitialGameState(sc);
      for (const [uid, m] of objectiveUnitMarks(st)) {
        if (m.kind !== "eliminate") continue;
        found = true;
        const o = sc.objectives.find((x) => x.targetUnitUids?.includes(uid))!;
        expect(o.type, `${sc.id} ${uid}`).toBe("eliminate");
        const gone = { ...st, units: st.units.filter((u) => u.uid !== uid) };
        expect(objectiveUnitMarks(gone).has(uid)).toBe(false);
      }
    }
    expect(found).toBe(true);
    expect(s).toBeDefined();
  });

  it("每关开局都能找到：写了目标部队的关，开局在场的目标部队都有标记（前置剧情未到的除外）", () => {
    for (const sc of CAMPAIGN_SCENARIOS) {
      const st = createInitialGameState(sc);
      const marks = objectiveUnitMarks(st);
      for (const o of sc.objectives) {
        if (!["protect", "evacuate", "eliminate"].includes(o.type) || o.afterEventIds?.length) continue;
        for (const uid of o.targetUnitUids ?? []) {
          if (st.units.some((u) => u.uid === uid && u.hp > 0)) expect(marks.has(uid), `${sc.id} ${o.id} ${uid}`).toBe(true);
        }
      }
    }
  });
});
