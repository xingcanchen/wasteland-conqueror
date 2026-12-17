import { UNIT_DEFS } from "../data/roster";
import type { CombatEffect } from "./HexMapCanvas";

/** 各兵种开火的弹道特效种类；音效（audio/battleCues.ts）也按它分开火声 */
export function getAttackFxKind(defId: string): CombatEffect["kind"] {
  if (defId === "orbital_shock") return "orbital";
  if (
    defId === "celestial_mech" ||
    defId === "spider_drone" ||
    defId === "enlightenment_turret" ||
    defId === "death_corps_guard" ||
    defId === "iron_crossbow"
  ) {
    return "laser";
  }
  if (defId === "aa_quad_truck") return "aa";
  if (defId === "dolphin_sub") return "torpedo";
  if (defId === "goblin_rocket" || defId === "dagger_fighter" || defId === "thunder_fighter") {
    return "rocket";
  }
  if (defId === "huonu_spg" || defId === "chimera_ifv") return "flame";
  if (
    defId === "crawler_swarm" ||
    defId === "bloodhand_rhino" ||
    defId === "ghost_beetle" ||
    defId === "tamed_deathclaw" ||
    defId === "mutant_cyborg" ||
    defId === "zombie_mutant" ||
    defId === "plague_champion" ||
    defId === "stitched_behemoth" ||
    defId === "slime_tank" ||
    defId === "hive_queen" ||
    defId === "wild_deathclaw" ||
    defId === "vault79_tarantula" ||
    defId === "deathclaw_matriarch"
  ) {
    return "melee";
  }
  const cat = UNIT_DEFS[defId]?.category;
  if (cat === "naval") return "naval";
  if (cat === "artillery") return "artillery";
  if (cat === "air") return "air";
  if (cat === "armor") return "armor";
  return "infantry";
}
