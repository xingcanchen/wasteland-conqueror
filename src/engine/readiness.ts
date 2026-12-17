import { effectiveRange } from "./passives";
/**
 * 本回合还能行动的部队：给「定位待命部队」按钮和地图上已行动部队变灰用。
 * 还能行动 = 没行动过，并且（还没移动，或已移动但射程内有敌人可打）。
 * 只移动过、射程内没有敌人的部队已经什么都做不了，不算在内。
 */
import { UNIT_DEFS } from "../data/roster";
import { hexDistance } from "./hexMath";
import { canEngage, sameSide, type SideScope } from "./sides";
import type { FactionId, UnitInstance } from "./types";

/**
 * playerFaction 给了时，友军算自己人（打不了，不算“射程内有敌人”）。
 * 给关卡（scope）时按能不能开打算：征服模式里中立、同盟、停战中的势力都打不了，不算。
 */
export function canUnitStillAct(unit: UnitInstance, units: UnitInstance[], side?: FactionId | SideScope): boolean {
  if (unit.hp <= 0 || unit.acted) return false;
  if (!unit.hasMoved) return true;
  const def = UNIT_DEFS[unit.defId];
  if (!def) return false;
  return units.some((o) => {
    if (o.hp <= 0 || o.dormant) return false;
    if (typeof side === "object") {
      if (!canEngage(side, unit.faction, o.faction)) return false;
    } else if (side ? sameSide(o.faction, unit.faction, side) : o.faction === unit.faction) return false;
    const d = hexDistance(unit, o);
    return d >= def.rangeMin && d <= effectiveRange(unit);
  });
}

/** 指定势力还能行动的部队，按地图上从上到下、从左到右排好，轮流定位时顺序稳定 */
export function readyUnits(units: UnitInstance[], faction: FactionId, scope?: SideScope): UnitInstance[] {
  return units
    .filter((u) => u.faction === faction && canUnitStillAct(u, units, scope ?? faction))
    .sort((a, b) => a.r - b.r || a.q + a.r / 2 - (b.q + b.r / 2));
}

/** 当前选中部队之后的下一支待命部队；当前没选中待命部队时从第一支开始，到最后一支后回到第一支 */
export function nextReadyUnit(
  units: UnitInstance[],
  faction: FactionId,
  currentUid: string | null,
  scope?: SideScope,
): UnitInstance | null {
  const list = readyUnits(units, faction, scope);
  if (list.length === 0) return null;
  const i = currentUid ? list.findIndex((u) => u.uid === currentUid) : -1;
  return list[(i + 1) % list.length];
}
