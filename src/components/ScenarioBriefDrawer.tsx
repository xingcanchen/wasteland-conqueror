import { Flag, X } from "lucide-react";
import { playerCanRespawn } from "../engine/sides";
import type { ScenarioDef } from "../engine/types";
import { objectiveTag } from "./objectiveTag";

interface ScenarioBriefDrawerProps {
  scenario: ScenarioDef;
  open: boolean;
  onClose: () => void;
}

export function ScenarioBriefDrawer({ scenario, open, onClose }: ScenarioBriefDrawerProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="brief-modal" onClick={(e) => e.stopPropagation()}>
        <div className="brief-header">
          <div>
            <div className="brief-kicker">{scenario.chapterRef} · Gate 2 可玩战棋内核版</div>
            <h2>{scenario.title}</h2>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="关闭简报">
            <X size={18} />
          </button>
        </div>

        <p className="brief-text">{scenario.briefing}</p>

        <div className="brief-section">
          <h3>作战目标</h3>
          <ul className="obj-list">
            {scenario.objectives.map((obj) => (
              <li key={obj.id} className={obj.optional ? "obj-optional" : undefined}>
                <Flag size={14} className={obj.optional ? "icon-muted" : "icon-gold"} />
                <span className="obj-tag">{objectiveTag(obj, scenario.maxTurns)}</span>
                <span>{obj.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="brief-section">
          <h3>操作指南</h3>
          <p className="brief-hint">
            左键拖拽平移、滚轮缩放；点击我方蓝色部队后，点击青色高亮格移动、点击橙色敌军格发动攻击（先移动再攻击）。
            {playerCanRespawn(scenario)
              ? "点击空置的我方避难所或据点城市，可招募新部队或消耗复活点重连阵亡老兵。"
              : "点击空置的我方据点城市，可招募新部队。本关不能复活，阵亡的部队不会回来。"}
          </p>
        </div>

        <div className="brief-footer">
          <button type="button" className="hud-btn hud-btn-primary" onClick={onClose}>
            进入战术沙盘
          </button>
        </div>
      </div>
    </div>
  );
}
