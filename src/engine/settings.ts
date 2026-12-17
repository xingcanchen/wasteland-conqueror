import type { AiSpeedMode } from "./types";

const SETTINGS_KEY = "wc404_game_settings_v1";

export interface GameSettings {
  aiSpeed: AiSpeedMode;
  showGrid: boolean;
  showTerritory: boolean;
  showSupplyLines: boolean;
  enableAnimations: boolean;
  enableRadioDialogues: boolean;
  /** 背景音乐音量 0~1 */
  musicVolume: number;
  /** 音效音量 0~1（战场音效和界面音） */
  sfxVolume: number;
  muted: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  aiSpeed: "normal",
  showGrid: true,
  showTerritory: true,
  showSupplyLines: true,
  enableAnimations: true,
  enableRadioDialogues: true,
  musicVolume: 0.6,
  sfxVolume: 0.8,
  muted: false,
};

export function loadGameSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
}
