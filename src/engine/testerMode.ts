/**
 * 测试者模式：封面上点楚光的耳麦，答对“这是第几次避难所重启？”后开启。
 * 开启后改用一套单独的“测试档”（全部关卡和难度可玩、将领全部入伍、军功不限），
 * 正式存档的每一项原样留着；退出后回到正式存档，测试档也留着，下次进来接着用。
 */
import type { HqProgression } from "./types";

const TESTER_FLAG_KEY = "wc404_tester_mode_v1";
const TESTER_PASSCODE = "777";
/** 测试档里的军功：每次花掉都补回这个数，界面上显示成 ∞ */
export const TESTER_MERIT = 999999;
/** 测试档里“已解锁到第几关”：比任何一条线的关数都大 */
export const TESTER_UNLOCKED_ORDER = 9999;

/**
 * 这个页面用的是哪一套存档：页面载入后第一次问到时从存储里读一次，之后不再变。
 * 同一个浏览器开着两个标签页时，另一个标签页切换了模式，这个页面也继续读写自己载入时的那一套，
 * 不会把测试档的东西写进正式存档（或反过来）；要换，得这个页面自己切换并重新载入。
 */
let pageMode: boolean | null = null;

function readTesterFlag(): boolean {
  try {
    return localStorage.getItem(TESTER_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

export function isTesterMode(): boolean {
  if (pageMode === null) pageMode = readTesterFlag();
  return pageMode;
}

/** 切换模式并记进存储；调用的页面随后要整页重新载入，让所有进度按另一套键重读 */
export function setTesterMode(on: boolean): void {
  try {
    if (on) localStorage.setItem(TESTER_FLAG_KEY, "1");
    else localStorage.removeItem(TESTER_FLAG_KEY);
  } catch { /* 存不了就只在这一次页面里生效 */ }
  pageMode = on;
}

/** 只给测试用：模拟页面重新载入，下一次再从存储里读开关 */
export function reloadTesterModeForTest(): void {
  pageMode = null;
}

/** 口令对不对：前后空格不算，全角数字也认 */
export function checkTesterPasscode(input: string): boolean {
  const normalized = input.trim().replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
  return normalized === TESTER_PASSCODE;
}

/**
 * 进度类存档的键：测试者模式下换成测试档的键，正式存档不会被读写。
 * 所有进度（星级、解锁、难度、司令部、战局存档）读写 localStorage 都要经过它；系统设置两边共用，不经过。
 */
export function profileKey(key: string, tester: boolean = isTesterMode()): string {
  return tester ? key.replace(/^wc404_/, "wc404_tester_") : key;
}

/** 测试档的司令部：军功补满，能进司令部的将领全部入伍；军衔、技能、精英等级照旧，自己用军功去升 */
export function withTesterPerks(prog: HqProgression, allGeneralIds: readonly string[]): HqProgression {
  const recruited = prog.recruited ?? [];
  const full = recruited.length === allGeneralIds.length && allGeneralIds.every((id) => recruited.includes(id));
  if (prog.merit === TESTER_MERIT && full) return prog;
  return { ...prog, merit: TESTER_MERIT, recruited: [...allGeneralIds] };
}

/** 军功怎么显示：测试者模式下是 ∞ */
export function meritLabel(merit: number, tester: boolean): string {
  return tester ? "∞" : String(merit);
}
