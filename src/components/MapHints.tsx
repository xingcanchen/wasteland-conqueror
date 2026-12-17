import type { CombatForecast } from "../engine/combat";
import type { AxialCoord, HexTile, ScenarioDef } from "../engine/types";
import { STRUCTURE_DEFS } from "../engine/development";
import { factionDisplayName } from "../engine/sides";
import { TERRAIN_STYLES } from "../styles/palette";

interface MapHintsProps {
  hoveredCoord: AxialCoord | null;
  hoveredTile: HexTile | null;
  combatForecast: CombatForecast | null;
  scenario?: Pick<ScenarioDef, "alliesLabel" | "factionLabels">;
}

/** 左下角的轻提示：指向敌军时的交火预测，以及鼠标所指地块的地形与掩体 */
export function MapHints({ hoveredCoord, hoveredTile, combatForecast, scenario }: MapHintsProps) {
  const cover = hoveredTile ? TERRAIN_STYLES[hoveredTile.terrain].defenseBonus : 0;
  return (
    <div className="inspector-dock">
      {combatForecast && combatForecast.canAttack && (
        <div className="forecast-banner">
          <span className="forecast-title">交火预测</span>
          <span className="forecast-dmg">敌方预计 -{combatForecast.attackerDamageToDefender}</span>
          <span className="forecast-ctr">
            {combatForecast.canCounter ? `反击 -${combatForecast.defenderCounterDamage}` : "敌方无法反击"}
          </span>
          {combatForecast.tags.slice(0, 2).map((t) => (
            <span key={t} className="forecast-tag">
              {t}
            </span>
          ))}
        </div>
      )}

      {hoveredCoord && hoveredTile && (
        <div className="hover-telemetry">
          <span>
            [{hoveredCoord.q}, {hoveredCoord.r}]
          </span>
          <span>
            {hoveredTile.label ? `${hoveredTile.label} · ` : ""}
            {TERRAIN_STYLES[hoveredTile.terrain].label}
          </span>
          <span>地形掩体 {cover >= 0 ? `+${cover}%` : `${cover}%`}</span>
          {hoveredTile.structure && (
            <span>
              {STRUCTURE_DEFS[hoveredTile.structure.kind].name}（{factionDisplayName(scenario ?? {}, hoveredTile.structure.faction)}）
            </span>
          )}
        </div>
      )}
    </div>
  );
}
