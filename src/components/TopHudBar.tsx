import {
  ChevronLeft,
  Coins,
  Cpu,
  FolderOpen,
  Gauge,
  Grid,
  MapPin,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Settings,
  ShieldAlert,
  Users,
  Wrench,
} from "lucide-react";
import type { ReactNode } from "react";
import type { GameState } from "../engine/gameState";
import type { AiSpeedMode } from "../engine/types";
import { DIFFICULTIES, scenarioDifficulty } from "../engine/difficulty";
import { playerCanRespawn } from "../engine/sides";

interface TopHudBarProps {
  gameState: GameState;
  showGrid: boolean;
  showTerritory: boolean;
  showSupplyLines: boolean;
  aiSpeed: AiSpeedMode;
  onCycleAiSpeed: () => void;
  onToggleGrid: () => void;
  onToggleTerritory: () => void;
  onToggleSupply: () => void;
  onResetCamera: () => void;
  onResetBattle: () => void;
  onOpenBriefing: () => void;
  onOpenSaves: () => void;
  onOpenSettings: () => void;
  onBackToHall: () => void;
}

const SPEED_LABEL: Record<AiSpeedMode, string> = {
  normal: "正常",
  fast: "快速",
  instant: "极速",
};

function SteelButton({
  title,
  onClick,
  on,
  accent,
  wide,
  children,
}: {
  title: string;
  onClick: () => void;
  on?: boolean;
  accent?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`steel-btn${on ? " on" : ""}${accent ? " accent" : ""}${wide ? " wide" : ""}`}
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={on}
    >
      {children}
    </button>
  );
}

/** 方向一顶栏：左上资源钢板，中间回合牌，右上方形钢按钮 */
export function TopHudBar({
  gameState,
  showGrid,
  showTerritory,
  showSupplyLines,
  aiSpeed,
  onCycleAiSpeed,
  onToggleGrid,
  onToggleTerritory,
  onToggleSupply,
  onResetCamera,
  onResetBattle,
  onOpenBriefing,
  onOpenSaves,
  onOpenSettings,
  onBackToHall,
}: TopHudBarProps) {
  const { coins, alloy, tech, respawnPoints } = gameState.resources;
  const { scenario, turn } = gameState;
  const shortTitle = scenario.title.replace(/^[^：:]*第\d+关[：:]\s*/, "");
  const difficulty = scenarioDifficulty(scenario);

  return (
    <header className="hud-top">
      <div className="hud-top-left">
        <SteelButton title="返回战役指挥中心" onClick={onBackToHall}>
          <ChevronLeft size={20} />
        </SteelButton>
        <div className="hud-res steel-plate">
          <div className="hud-res-item" title="银币 / 军费">
            <Coins size={18} className="res-ic gold" />
            <b>{coins}</b>
          </div>
          <div className="hud-res-item" title="合金材料">
            <Wrench size={18} className="res-ic" />
            <b>{alloy}</b>
          </div>
          <div className="hud-res-item" title="科技点">
            <Cpu size={18} className="res-ic tech" />
            <b>{tech}</b>
          </div>
          {/* 没有避难所、或玩家不是 404 的关不能复活，不显示复活点 */}
          {playerCanRespawn(scenario) && (
            <div className="hud-res-item" title="第四天灾玩家复活槽点数">
              <Users size={18} className="res-ic green" />
              <b>{respawnPoints}</b>
              <span className="hud-res-k">复活</span>
            </div>
          )}
        </div>
      </div>

      <div className="hud-turn steel-plate" title={scenario.title}>
        <div className="hud-turn-row">
          <span className="hud-turn-k">{scenario.era}年 · TURN</span>
          <b>{String(turn).padStart(2, "0")}</b>
          {!scenario.conquest && <span className="hud-turn-max">/ {String(scenario.maxTurns).padStart(2, "0")}</span>}
          <span className={`hud-difficulty difficulty-${difficulty}`} title="本局难度">
            {DIFFICULTIES[difficulty].name}难度
          </span>
        </div>
        <div className="hud-turn-title">{shortTitle}</div>
      </div>

      <div className="hud-top-right">
        <SteelButton title={`敌军 AI 行动演播速度：${SPEED_LABEL[aiSpeed]}（点击切换）`} onClick={onCycleAiSpeed} wide>
          <Gauge size={17} />
          <span className="steel-btn-cap">{SPEED_LABEL[aiSpeed]}</span>
        </SteelButton>
        <span className="hud-sep" />
        <SteelButton title="切换六边形战术网格" onClick={onToggleGrid} on={showGrid}>
          <Grid size={18} />
        </SteelButton>
        <SteelButton title="切换势力领土与国界" onClick={onToggleTerritory} on={showTerritory}>
          <ShieldAlert size={18} />
        </SteelButton>
        <SteelButton title="切换公路补给线" onClick={onToggleSupply} on={showSupplyLines}>
          <MapPin size={18} />
        </SteelButton>
        <span className="hud-sep" />
        <SteelButton title="重置视角居中" onClick={onResetCamera}>
          <RotateCcw size={18} />
        </SteelButton>
        <SteelButton title="重新开始本关" onClick={onResetBattle}>
          <RefreshCw size={18} />
        </SteelButton>
        <span className="hud-sep" />
        <SteelButton title="战局存档与读档" onClick={onOpenSaves}>
          <FolderOpen size={18} />
        </SteelButton>
        <SteelButton title="系统设置" onClick={onOpenSettings}>
          <Settings size={18} />
        </SteelButton>
        <SteelButton title="作战简报" onClick={onOpenBriefing} accent>
          <ScrollText size={18} />
        </SteelButton>
      </div>
    </header>
  );
}
