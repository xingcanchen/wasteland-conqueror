import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import { campaignEffects } from "../data/campaignTech";
import { skillAppliesTo, unitBranch } from "./branches";
import { hexDistance } from "./hexMath";
import type { HqProgression, PassiveEffects, UnitInstance } from "./types";

export function doctrineScale(level = 1): number { return 1 + .75 * (Math.min(5, Math.max(1, level)) - 1); }
export function passiveValue(unit: UnitInstance, key: keyof PassiveEffects): number {
  const def = UNIT_DEFS[unit.defId];
  const gen = unit.generalId ? GENERAL_DEFS[unit.generalId] : undefined;
  let value = (unit.campaignEffects?.[key] ?? 0) + (key === "hp" ? 0 : def?.passives?.[key] ?? 0);
  for (const s of gen?.skills ?? []) if (s.effects?.[key] && def && skillAppliesTo(s, def)) {
    const scale = ["move", "range", "steadfast", "extraAction"].includes(key) ? 1 : doctrineScale(unit.skillLevel);
    value += (s.effects?.[key] ?? 0) * scale;
  }
  return value;
}
export function effectiveRange(unit: UnitInstance): number {
  const def = UNIT_DEFS[unit.defId];
  return def.rangeMax + (def.rangeMax > 1 ? Math.floor(passiveValue(unit, "range")) : 0);
}
export function effectiveMove(unit: UnitInstance): number { return UNIT_DEFS[unit.defId].move + Math.floor(passiveValue(unit, "move")); }
export function attackAura(unit: UnitInstance, units: UnitInstance[]): number {
  let bonus = 0;
  for (const u of units) {
    if (u.uid !== unit.uid && u.hp > 0 && !u.dormant && u.faction === unit.faction && hexDistance(u, unit) === 1) {
      bonus = Math.max(bonus, passiveValue(u, "aura"));
    }
  }
  return bonus;
}
/** Attach HQ snapshot once on entry, then add general HP separately so switching never heals. */
export function preparePassives(unit: UnitInstance, hq?: HqProgression): UnitInstance {
  const effects = campaignEffects(hq?.techLevels, unitBranch(UNIT_DEFS[unit.defId]), !!unit.generalId);
  const hpMult = 1 + (effects.hp ?? 0);
  const next = { ...unit, ...(Object.keys(effects).length ? { campaignEffects: effects } : {}), hp: Math.round(unit.hp * hpMult), maxHp: Math.round(unit.maxHp * hpMult) };
  const generalRatio = passiveValue({ ...next, campaignEffects: {} }, "hp");
  const generalHpBonus = Math.round(next.maxHp * generalRatio);
  return { ...next, ...(generalHpBonus ? { generalHpBonus } : {}), maxHp: next.maxHp + generalHpBonus,
    hp: next.hp + Math.round(next.hp * generalRatio) };
}

/** Faction transfers must not carry campaign bonuses into allied/enemy armies. */
export function transferCampaignEffects(unit: UnitInstance, hq?: HqProgression): UnitInstance {
  const effects = campaignEffects(hq?.techLevels, unitBranch(UNIT_DEFS[unit.defId]), !!unit.generalId);
  const ratio = (1 + (effects.hp ?? 0)) / (1 + (unit.campaignEffects?.hp ?? 0));
  const { campaignEffects: _old, ...rest } = unit;
  return { ...rest, ...(Object.keys(effects).length ? { campaignEffects: effects } : {}),
    hp: Math.round(unit.hp * ratio), maxHp: Math.round(unit.maxHp * ratio) };
}
