import { objectiveProgress, type GameState } from "./gameState";
import type { ScenarioObjective } from "./types";

export type ObjectiveMarkKind = "protect" | "evacuate" | "eliminate";

export interface ObjectiveMark {
  kind: ObjectiveMarkKind;
  /** 只出现在次要目标里 */
  optional: boolean;
  /** 点名的少数目标（一个目标最多三支）：地图上写字标出；成群的目标只画小标记，免得满屏是字 */
  named: boolean;
  /** 相关目标的说明，部队信息里列出来 */
  texts: string[];
}

/** 地图上写字标出的上限：超过这个数的一群目标只画小标记 */
const NAMED_LIMIT = 3;

const MARK_LABEL: Record<ObjectiveMarkKind, string> = { protect: "保护", evacuate: "撤离", eliminate: "击杀" };
export const objectiveMarkLabel = (kind: ObjectiveMarkKind) => MARK_LABEL[kind];

/**
 * 地图上要标出的目标部队：要保护的、要护送撤离的、要打掉的。
 * 已经完成的不标（打掉了、撤出去了）；胜利锁定后的主要目标也不标。
 */
export function objectiveUnitMarks(state: GameState): Map<string, ObjectiveMark> {
  const marks = new Map<string, ObjectiveMark>();
  const { scenario } = state;
  const onMap = new Set(state.units.filter((u) => u.hp > 0).map((u) => u.uid));
  for (const o of scenario.objectives) {
    if (o.type !== "protect" && o.type !== "evacuate" && o.type !== "eliminate") continue;
    const uids = (o.targetUnitUids ?? []).filter((uid) => onMap.has(uid));
    if (!uids.length) continue;
    if (state.victoryLock && !o.optional) continue;
    // 前置剧情还没发生的不标（例如撤退命令下达前不写“撤离”，航弹落下前不叫人去手动打工厂）
    if ((o.afterEventIds ?? []).some((id) => !state.triggeredEvents.includes(id))) continue;
    if (o.type !== "protect" && isDone(o, state)) continue;
    const named = (o.targetUnitUids ?? []).length <= NAMED_LIMIT;
    for (const uid of uids) {
      const prev = marks.get(uid);
      if (!prev) {
        marks.set(uid, { kind: o.type, optional: !!o.optional, named, texts: [o.text] });
        continue;
      }
      // 同一支部队挂在几个目标上：主要目标优先，点名的优先；护送撤离比单纯保护更具体
      prev.texts.push(o.text);
      if (prev.optional && !o.optional) Object.assign(prev, { kind: o.type, optional: false });
      else if (prev.kind === "protect" && o.type === "evacuate" && !o.optional) prev.kind = "evacuate";
      prev.named ||= named;
    }
  }
  return marks;
}

function isDone(o: ScenarioObjective, s: GameState): boolean {
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds).done;
}
