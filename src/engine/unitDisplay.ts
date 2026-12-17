import { UNIT_DEFS } from "../data/roster";
import type { UnitInstance } from "./types";

/** 部队在界面和战报里的名字：剧情单位写了 label 就用它，否则用兵种名 */
export function unitName(unit: Pick<UnitInstance, "defId" | "label">, fallback = "部队"): string {
  return unit.label ?? UNIT_DEFS[unit.defId]?.name ?? fallback;
}

/** 部队用哪张兵牌：剧情单位写了 art 就用它，否则用兵种自己的 */
export function unitArtId(unit: Pick<UnitInstance, "defId" | "art">): string {
  return unit.art ?? unit.defId;
}
