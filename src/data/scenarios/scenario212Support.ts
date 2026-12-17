import { stageBlueprint } from "../campaignCatalog";
import { GENERAL_DEFS, UNIT_DEFS } from "../roster";
import { NPC_PORTRAITS } from "../npcPortraits";
import type { FactionId, ScenarioDef, ScenarioDialogueLine, UnitInstance } from "../../engine/types";
import { ax, type GridBrush } from "./mapBuilder";

/** 蓝图是展示文案与大地图位置的唯一来源；战术格位均为压缩后的设计坐标。 */
export function blueprint212(id: string) {
  const bp = stageBlueprint(id);
  return {
    id: bp.id, order: bp.order, campaignLine: bp.campaignLine, theaterId: bp.theaterId,
    era: bp.era, chapterRef: bp.chapterRef, title: bp.title, subtitle: bp.subtitle, briefing: bp.briefing,
    mapPosition: { xPct: bp.xPct, yPct: bp.yPct, regionName: bp.regionName },
    mode: "campaign" as const, playerFaction: "alliance" as const,
  } satisfies Partial<ScenarioDef>;
}

export function unit212(
  uid: string, defId: string, faction: FactionId, col: number, row: number,
  generalId?: string, hpRatio = 1, veterancy: UnitInstance["veterancy"] = 1,
): UnitInstance {
  const maxHp = UNIT_DEFS[defId].maxHp;
  return { uid, defId, faction, ...ax(col, row), maxHp,
    hp: Math.max(1, Math.min(maxHp, Math.round(maxHp * hpRatio))),
    morale: "normal", veterancy, acted: false, ...(generalId ? { generalId } : {}) };
}

/** 注册将领用自己的 portraitId；玩家与 NPC 用 NPC_PORTRAITS 里的专属立绘，不借用别人的头像。 */
export function say212(speaker: string, text: string): ScenarioDialogueLine {
  const general = GENERAL_DEFS[speaker];
  if (general) return { speaker: general.name, portraitId: speaker, text };
  const npc = NPC_PORTRAITS[speaker];
  return npc ? { speaker, portraitId: npc, text } : { speaker, text };
}

export function site212(
  col: number, row: number, label: string, owner: FactionId, key = false,
  terrain: GridBrush["terrain"] = "city",
): GridBrush {
  return { col, row, label, owner, terrain, isKeyObjective: key,
    supplyRoad: true, incomeCoins: 35, incomeAlloy: 8, territoryRadius: 1 };
}
