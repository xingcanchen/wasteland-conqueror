import type { ScenarioObjective } from "../engine/types";

/** 目标前的短标签：主要 / 次要，坚守类写明要撑到第几回合 */
export function objectiveTag(obj: ScenarioObjective, maxTurns: number): string {
  const rank = obj.optional ? "次要" : "主要";
  if (obj.type === "survive") return obj.untilEventIds?.length || obj.wholeBattle ? `${rank} · 坚守` : `${rank} · 坚守至第${maxTurns}回合`;
  if (obj.type === "eliminate") return `${rank} · 歼灭`;
  if (obj.type === "evacuate") return `${rank} · 护送撤离`;
  if (obj.type === "protect") return `${rank} · 保护`;
  return `${rank} · 夺控`;
}
