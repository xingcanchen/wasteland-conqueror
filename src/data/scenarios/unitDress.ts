// 给借用别的兵种数值的剧情单位换上专用兵牌和部队名：数值照旧，地图、部队信息和战报里看到的是它自己。
import type { FactionId, ScenarioDef, UnitInstance } from "../../engine/types";

export interface DressRule {
  /** UNIT_ASSET_FILES 里的兵牌 */
  art: string;
  /** 部队名 */
  label: string;
  /** 只换这几支（写了就不看 defId、faction） */
  uids?: string[];
  defId?: string;
  faction?: FactionId;
}

const matches = (u: UnitInstance, r: DressRule) =>
  r.uids ? r.uids.includes(u.uid) : (!r.defId || u.defId === r.defId) && (!r.faction || u.faction === r.faction);

/** 按顺序找第一条对得上的规则（写 uids 的放前面，按兵种的兜底放后面） */
export function dressUnit(u: UnitInstance, rules: DressRule[]): UnitInstance {
  const r = rules.find((x) => matches(u, x));
  return r ? { ...u, art: r.art, label: r.label } : u;
}

/** 把关卡里所有部队（开局、难度加兵、剧情增援）都过一遍规则 */
export function dressUnits(s: ScenarioDef, rules: DressRule[]): ScenarioDef {
  const list = (us: UnitInstance[]) => us.map((u) => dressUnit(u, rules));
  const byDifficulty = <T extends Partial<Record<string, UnitInstance[]>>>(m: T): T =>
    Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v && list(v)])) as T;
  return {
    ...s,
    units: list(s.units),
    ...(s.difficultyUnits && { difficultyUnits: byDifficulty(s.difficultyUnits) }),
    ...(s.events && {
      events: s.events.map((e) => ({
        ...e,
        ...(e.spawnUnits && { spawnUnits: list(e.spawnUnits) }),
        ...(e.difficultySpawns && { difficultySpawns: byDifficulty(e.difficultySpawns) }),
      })),
    }),
  };
}
