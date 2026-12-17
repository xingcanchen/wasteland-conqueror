import { useState } from "react";
import { FolderOpen, Save, Settings, Trash2, X } from "lucide-react";
import { SAVE_SLOT_META, type BattleSaveSlot, type SaveKind, type SaveSlotId } from "../engine/saveSystem";
import type { GameSettings } from "../engine/settings";
import type { AiSpeedMode } from "../engine/types";
import { DIFFICULTIES, scenarioDifficulty } from "../engine/difficulty";

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResetProgress?: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  onUpdateSettings,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const setSpeed = (aiSpeed: AiSpeedMode) => {
    onUpdateSettings({ ...settings, aiSpeed });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="brief-modal wc4-bevel system-modal" onClick={(e) => e.stopPropagation()}>
        <div className="brief-header">
          <div className="modal-title-row">
            <Settings size={18} className="icon-gold" />
            <div>
              <div className="brief-kicker">SYSTEM CONFIGURATION</div>
              <h2>指挥系统设置</h2>
            </div>
          </div>
          <button type="button" className="hud-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="settings-section">
          <div className="settings-label">敌军 AI 回合演播速度</div>
          <div className="settings-speed-group">
            {(
              [
                { id: "normal", label: "正常节奏（推荐观察敌军调动）" },
                { id: "fast", label: "快速演播" },
                { id: "instant", label: "极速结算" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`hud-btn ${settings.aiSpeed === opt.id ? "hud-btn-primary" : ""}`}
                onClick={() => setSpeed(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-label">沙盘与界面显示偏好</div>
          <div className="settings-toggles">
            <label className="setting-toggle-item">
              <input
                type="checkbox"
                checked={settings.showGrid}
                onChange={(e) => onUpdateSettings({ ...settings, showGrid: e.target.checked })}
              />
              <span>显示六边形战术坐标网格</span>
            </label>
            <label className="setting-toggle-item">
              <input
                type="checkbox"
                checked={settings.showTerritory}
                onChange={(e) => onUpdateSettings({ ...settings, showTerritory: e.target.checked })}
              />
              <span>显示阵营国界线与疆域染色</span>
            </label>
            <label className="setting-toggle-item">
              <input
                type="checkbox"
                checked={settings.showSupplyLines}
                onChange={(e) => onUpdateSettings({ ...settings, showSupplyLines: e.target.checked })}
              />
              <span>显示战前补给公路网络</span>
            </label>
            <label className="setting-toggle-item">
              <input
                type="checkbox"
                checked={settings.enableAnimations}
                onChange={(e) => onUpdateSettings({ ...settings, enableAnimations: e.target.checked })}
              />
              <span>开启兵种专属点击动作与开火弹道特效</span>
            </label>
            <label className="setting-toggle-item">
              <input
                type="checkbox"
                checked={settings.enableRadioDialogues}
                onChange={(e) => onUpdateSettings({ ...settings, enableRadioDialogues: e.target.checked })}
              />
              <span>开启剧情无线电对话播报</span>
            </label>
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-label">声音</div>
          <div className="settings-volume">
            <label className="settings-volume-row">
              <span>背景音乐</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.musicVolume * 100)}
                onChange={(e) => onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) / 100 })}
              />
              <b>{Math.round(settings.musicVolume * 100)}</b>
            </label>
            <label className="settings-volume-row">
              <span>音效</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.sfxVolume * 100)}
                onChange={(e) => onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) / 100 })}
              />
              <b>{Math.round(settings.sfxVolume * 100)}</b>
            </label>
            <label className="setting-toggle-item">
              <input type="checkbox" checked={settings.muted} onChange={(e) => onUpdateSettings({ ...settings, muted: e.target.checked })} />
              <span>全部静音</span>
            </label>
          </div>
        </div>

        {onResetProgress && (
          <div className="settings-section settings-danger">
            <div className="settings-label">档案与进度维护</div>
            {!confirmReset ? (
              <button
                type="button"
                className="hud-btn"
                onClick={() => setConfirmReset(true)}
              >
                清空战局存档与司令部养成进度
              </button>
            ) : (
              <div className="confirm-reset-row">
                <span>确认重置所有存档、星级与局外军功？</span>
                <button
                  type="button"
                  className="hud-btn danger-btn"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                >
                  确认清空
                </button>
                <button type="button" className="hud-btn" onClick={() => setConfirmReset(false)}>
                  取消
                </button>
              </div>
            )}
          </div>
        )}

        <div className="brief-footer">
          <button type="button" className="hud-btn hud-btn-primary" onClick={onClose}>
            保存并关闭
          </button>
        </div>
      </div>
    </div>
  );
}

interface SaveLoadModalProps {
  open: boolean;
  inBattle: boolean;
  slots: Partial<Record<SaveSlotId, BattleSaveSlot>>;
  /** 战役存档还是纪年征服存档（两类分开放） */
  kind?: SaveKind;
  onSaveToSlot?: (slotId: SaveSlotId) => void;
  onLoadSlot: (slot: BattleSaveSlot) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onClose: () => void;
}

export function SaveLoadModal({
  open,
  inBattle,
  slots,
  kind = "campaign",
  onSaveToSlot,
  onLoadSlot,
  onDeleteSlot,
  onClose,
}: SaveLoadModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="brief-modal wc4-bevel system-modal" onClick={(e) => e.stopPropagation()}>
        <div className="brief-header">
          <div className="modal-title-row">
            <FolderOpen size={18} className="icon-gold" />
            <div>
              <div className="brief-kicker">BATTLEFIELD ARCHIVE</div>
              <h2>{kind === "conquest" ? (inBattle ? "纪年征服存档与读档" : "读取纪年征服存档") : inBattle ? "战局存档与读档" : "读取战局存档"}</h2>
            </div>
          </div>
          <button type="button" className="hud-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="save-slot-list">
          {SAVE_SLOT_META.map((meta) => {
            const entry = slots[meta.id];
            const isAuto = meta.id === "auto";
            return (
              <div key={meta.id} className="save-slot-row wc4-bevel">
                <div className="save-slot-info">
                  <div className="save-slot-title">
                    <span>{meta.label}</span>
                    {entry && <span className="save-time-tag">{entry.savedAt}</span>}
                  </div>
                  {entry ? (
                    <div className="save-slot-detail">
                      废土纪元 {entry.era}年 · {entry.scenarioTitle} · {DIFFICULTIES[scenarioDifficulty(entry.state.scenario)].name} · {entry.state.scenario.conquest ? `第 ${entry.turn} 回合` : `第 ${entry.turn}/${entry.maxTurns} 回合`}
                    </div>
                  ) : (
                    <div className="save-slot-empty">—— 空闲存档槽位 ——</div>
                  )}
                </div>

                <div className="save-slot-actions">
                  {inBattle && !isAuto && onSaveToSlot && (
                    <button
                      type="button"
                      className="hud-btn hud-btn-primary"
                      onClick={() => onSaveToSlot(meta.id)}
                    >
                      <Save size={13} />
                      <span>覆盖保存</span>
                    </button>
                  )}
                  {entry && (
                    <>
                      <button
                        type="button"
                        className="hud-btn"
                        onClick={() => {
                          onLoadSlot(entry);
                          onClose();
                        }}
                      >
                        读取战局
                      </button>
                      <button
                        type="button"
                        className="hud-btn"
                        title="删除该存档"
                        onClick={() => onDeleteSlot(meta.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="brief-footer">
          <button type="button" className="hud-btn" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
