import type { ReactNode } from "react";
import { unitName } from "../engine/unitDisplay";
import { Building2, ChevronsUp, Factory, FlaskConical, Hammer, Info, MapPin, UserCog } from "lucide-react";
import { GENERAL_DEFS } from "../data/roster";
import { siteVisual, TIER_NUMERAL } from "../data/settlements";
import { BUILDABLE_TERRAIN, STRUCTURE_DEFS } from "../engine/development";
import { RANK_LABELS } from "../engine/progression";
import type { FactionId, HexTile, ScenarioDef, UnitInstance } from "../engine/types";
import { FACTION_COLORS, TERRAIN_STYLES } from "../styles/palette";
import { factionDisplayName } from "../engine/sides";

export type BattleModalKind = "unit-info" | "general" | "recruit" | "tile-info" | "upgrade" | "tech" | "build";

interface SelectionActionBarProps {
  unit: UnitInstance | null;
  tile: HexTile;
  era: string;
  playerFaction: string;
  /** 本关友军显示名 */
  alliesLabel?: string;
  factionLabels?: ScenarioDef["factionLabels"];
  /** 不能换将时的原因（null 表示可以） */
  generalBlockReason: string | null;
  freeGeneralCount: number;
  /** 这处据点能从旁边的水格下水造船（城里有部队驻扎也不挡造船） */
  canLaunchShips?: boolean;
  onOpen: (kind: BattleModalKind) => void;
}

interface ActionDef {
  id: string;
  label: string;
  icon: ReactNode;
  kind?: BattleModalKind;
  disabledReason?: string;
}

export function isSiteTile(tile: HexTile): boolean {
  return tile.terrain === "city" || tile.terrain === "shelter";
}

/** 选中部队或地块后，屏幕下方正中出现的操作按钮（仿《世界征服者4》） */
export function SelectionActionBar({
  unit,
  tile,
  era,
  playerFaction,
  alliesLabel,
  factionLabels,
  generalBlockReason,
  freeGeneralCount,
  canLaunchShips = false,
  onOpen,
}: SelectionActionBarProps) {
  const groups: Array<{ caption: string; actions: ActionDef[] }> = [];

  if (unit) {
    const actions: ActionDef[] = [{ id: "unit-info", label: "部队信息", icon: <Info size={20} />, kind: "unit-info" }];
    if (unit.faction === playerFaction) {
      actions.push({
        id: "general",
        label: unit.generalId ? "换将军" : "委派将军",
        icon: <UserCog size={20} />,
        kind: "general",
        disabledReason:
          generalBlockReason ?? (freeGeneralCount === 0 ? "没有空闲的将领可以委派" : undefined),
      });
    }
    groups.push({ caption: "部队", actions });
  }

  const own = tile.owner === playerFaction;
  if (isSiteTile(tile)) {
    const actions: ActionDef[] = [];
    if (own) {
      actions.push({
        id: "recruit",
        label: tile.terrain === "shelter" ? "造兵/复活" : "造兵",
        icon: <Factory size={20} />,
        kind: "recruit",
        // 陆军、空军落在据点格上，城里有部队时造不了；舰船落在据点旁的水格，照样能造
        disabledReason: unit && !canLaunchShips ? "城内有部队驻扎，先把部队移出去再造兵" : undefined,
      });
      if (tile.terrain === "city") {
        actions.push({ id: "upgrade", label: "升级", icon: <ChevronsUp size={20} />, kind: "upgrade" });
      }
      actions.push({ id: "tech", label: "科技", icon: <FlaskConical size={20} />, kind: "tech" });
    }
    actions.push({
      id: "tile-info",
      label: tile.terrain === "shelter" ? "避难所信息" : "城市信息",
      icon: <Building2 size={20} />,
      kind: "tile-info",
    });
    groups.push({ caption: tile.terrain === "shelter" ? "避难所" : "城市", actions });
  } else {
    const actions: ActionDef[] = [
      { id: "tile-info", label: "地块信息", icon: <MapPin size={20} />, kind: "tile-info" },
    ];
    // 我方领土可以建造；领土易手后留在原地的我方工事也能从这里拆除
    const ownStructure = tile.structure?.faction === playerFaction;
    if (own || ownStructure) {
      actions.push({
        id: "build",
        label: tile.structure ? "工事" : "建造",
        icon: <Hammer size={20} />,
        kind: "build",
        disabledReason:
          !tile.structure && !BUILDABLE_TERRAIN.includes(tile.terrain)
            ? `${TERRAIN_STYLES[tile.terrain].label}不能建造工事`
            : undefined,
      });
    }
    groups.push({ caption: "地块", actions });
  }

  const faction = FACTION_COLORS[(unit?.faction ?? tile.owner) as keyof typeof FACTION_COLORS];

  return (
    <div className="selection-bar steel-plate" role="toolbar" aria-label="选中目标的操作">
      <SelectionHead
        unit={unit}
        tile={tile}
        era={era}
        factionName={factionDisplayName({ alliesLabel, factionLabels }, (unit?.faction ?? tile.owner) as FactionId)}
        factionColor={faction?.primary}
      />
      <div className="sel-groups">
        {groups.map((g, gi) => (
          <div key={g.caption} className={`sel-group${gi > 0 ? " sel-group-split" : ""}`}>
            <span className="sel-caption">{g.caption}</span>
            <div className="sel-actions">
              {g.actions.map((a) => {
                return (
                  <button
                    key={a.id}
                    type="button"
                    className="sel-btn"
                    disabled={!!a.disabledReason}
                    title={a.disabledReason ?? a.label}
                    onClick={() => a.kind && onOpen(a.kind)}
                  >
                    {a.icon}
                    <span>{a.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SelectionHead({
  unit,
  tile,
  era,
  factionName,
  factionColor,
}: {
  unit: UnitInstance | null;
  tile: HexTile;
  era: string;
  factionName?: string;
  factionColor?: string;
}) {
  if (unit) {
    const gen = unit.generalId ? GENERAL_DEFS[unit.generalId] : null;
    const ratio = unit.maxHp > 0 ? unit.hp / unit.maxHp : 0;
    return (
      <div className="sel-head">
        <span className="sel-pip" style={{ background: factionColor }} title={factionName} />
        <span className="sel-name">
          {gen ? `[${RANK_LABELS[unit.generalRank ?? 1]}] ${gen.name} · ` : ""}
          {unitName(unit, unit.defId)}
        </span>
        <span className="sel-hp" title={`生命 ${unit.hp}/${unit.maxHp}`}>
          <span className="sel-hp-track">
            <span
              className="sel-hp-fill"
              style={{
                width: `${Math.round(ratio * 100)}%`,
                background: ratio > 0.6 ? "#9ccf6a" : ratio > 0.3 ? "#f2b830" : "#e0573f",
              }}
            />
          </span>
          <b>{unit.hp}</b>/{unit.maxHp}
        </span>
      </div>
    );
  }
  const terrain = TERRAIN_STYLES[tile.terrain];
  const site = isSiteTile(tile) ? siteVisual(tile, era) : null;
  return (
    <div className="sel-head">
      <span className="sel-pip" style={{ background: factionColor }} title={factionName} />
      <span className="sel-name">{tile.label || terrain.label}</span>
      <span className="sel-sub">
        {factionName}
        {site ? ` · 繁荣 ${TIER_NUMERAL[site.tier]}` : ` · ${terrain.label}`}
        {tile.structure ? ` · ${STRUCTURE_DEFS[tile.structure.kind].name}` : ""}
      </span>
    </div>
  );
}
