import type { GameState } from "./gameState";
import type { AxialCoord } from "./types";
import { profileKey } from "./testerMode";
import { packConquestState, unpackConquestState, type PackedConquestTiles } from "./conquest/save";

export const SAVES_STORAGE_KEY = "wc404_battle_saves_v1";
/** 纪年征服的存档单独放：和战役的自动存档互不覆盖 */
export const CONQUEST_SAVES_STORAGE_KEY = "wc404_conquest_saves_v1";

export type SaveSlotId = "auto" | "slot1" | "slot2" | "slot3";
export type SaveKind = "campaign" | "conquest";

export interface BattleSaveSlot {
  slotId: SaveSlotId;
  label: string;
  scenarioId: string;
  scenarioTitle: string;
  era: string;
  turn: number;
  maxTurns: number;
  savedAt: string;
  state: GameState;
  selectedCoord: AxialCoord | null;
  /** 纪年征服的存档：state 里没有地图，地图的变化记在这里（读档时用 restoreSaveState 还原） */
  conquestTiles?: PackedConquestTiles;
}

export const SAVE_SLOT_META: Array<{ id: SaveSlotId; label: string }> = [
  { id: "auto", label: "自动存档（每回合开始）" },
  { id: "slot1", label: "战局档案 01" },
  { id: "slot2", label: "战局档案 02" },
  { id: "slot3", label: "战局档案 03" },
];

const saveKey = (kind: SaveKind) => (kind === "conquest" ? CONQUEST_SAVES_STORAGE_KEY : SAVES_STORAGE_KEY);
export const saveKindOf = (state: Pick<GameState, "scenario">): SaveKind => (state.scenario.conquest ? "conquest" : "campaign");

export function loadAllSaveSlots(kind: SaveKind = "campaign"): Partial<Record<SaveSlotId, BattleSaveSlot>> {
  try {
    const raw = localStorage.getItem(profileKey(saveKey(kind)));
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<SaveSlotId, BattleSaveSlot>>;
  } catch {
    return {};
  }
}

export function saveToSlot(
  slotId: SaveSlotId,
  state: GameState,
  selectedCoord: AxialCoord | null
): Partial<Record<SaveSlotId, BattleSaveSlot>> {
  const kind = saveKindOf(state);
  const all = loadAllSaveSlots(kind);
  const meta = SAVE_SLOT_META.find((m) => m.id === slotId);
  const now = new Date();
  const timeStr = `${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(
    now.getHours()
  ).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const packed = kind === "conquest" ? packConquestState(state) : null;
  const entry: BattleSaveSlot = {
    slotId,
    label: meta?.label ?? slotId,
    scenarioId: state.scenario.id,
    scenarioTitle: state.scenario.title,
    era: state.scenario.era,
    turn: state.turn,
    maxTurns: state.scenario.maxTurns,
    savedAt: timeStr,
    state: packed ? packed.state : state,
    selectedCoord,
    ...(packed ? { conquestTiles: packed.tiles } : {}),
  };

  const next = { ...all, [slotId]: entry };
  try {
    localStorage.setItem(profileKey(saveKey(kind)), JSON.stringify(next));
  } catch {}
  return next;
}

/** 存档里的战局：征服模式的要把地图还原回来 */
export function restoreSaveState(slot: BattleSaveSlot): GameState {
  return slot.conquestTiles ? unpackConquestState(slot.state, slot.conquestTiles) : slot.state;
}

export function deleteSaveSlot(slotId: SaveSlotId, kind: SaveKind = "campaign"): Partial<Record<SaveSlotId, BattleSaveSlot>> {
  const all = loadAllSaveSlots(kind);
  const next = { ...all };
  delete next[slotId];
  try {
    localStorage.setItem(profileKey(saveKey(kind)), JSON.stringify(next));
  } catch {}
  return next;
}

/** 标题画面“继续”：战役和征服里最近存的一档 */
export function getLatestSaveSlot(): BattleSaveSlot | null {
  const list = (["campaign", "conquest"] as SaveKind[])
    .flatMap((k) => Object.values(loadAllSaveSlots(k)))
    .filter((v): v is BattleSaveSlot => !!v);
  if (list.length === 0) return null;
  list.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  return list[0];
}
