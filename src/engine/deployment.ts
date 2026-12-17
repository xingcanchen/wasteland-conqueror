// 局内委派将领：不再有出征选将页。本关剧情将领和司令部已入伍的将领都能在战场上委派，
// 三档难度一样；同时带兵的将领有上限；剧情主将一直带着开局那支部队（设定：docs/systems_allies_generals.md 第二节）
import { GENERAL_DEFS } from "../data/roster";
import { ALLY_GENERAL_IDS, generalPoolFaction, hqGeneralIds, isRecruited } from "./progression";
import type { HqProgression, ScenarioDef, UnitInstance } from "./types";

const placedUnits = (s: ScenarioDef): UnitInstance[] => [
  ...s.units,
  ...(s.events ?? []).flatMap((e) => e.spawnUnits ?? []),
];

/** 本关剧情将领：开局与剧情增援里带兵的我方将领，再加本关可委派名单，按出场顺序 */
export function storyGeneralIds(s: ScenarioDef): string[] {
  const ids = placedUnits(s)
    .filter((u) => u.faction === s.playerFaction && u.generalId)
    .map((u) => u.generalId!);
  ids.push(...(s.allowedGeneralIds ?? []));
  const elsewhere = generalsNotWithPlayer(s);
  return [...new Set(ids)].filter(
    (id) => GENERAL_DEFS[id] && generalPoolFaction(id) === s.playerFaction && !ALLY_GENERAL_IDS.has(id) && !elsewhere.has(id)
  );
}

/** 本关在敌方或友军一边的将领（例如倒戈前后的岩牙）：玩家不能带 */
function generalsNotWithPlayer(s: ScenarioDef): Set<string> {
  const ids = placedUnits(s)
    .filter((u) => u.faction !== s.playerFaction && u.generalId)
    .map((u) => u.generalId!);
  for (const e of s.events ?? []) if (e.defectGeneralId && e.defectToFaction !== s.playerFaction) ids.push(e.defectGeneralId);
  return new Set(ids);
}

/** 剧情主将：剧情事件要他出场的人，一直带着开局那支部队，不能换下（只认确实在本关剧情里的） */
export function lockedGeneralIds(s: ScenarioDef): string[] {
  const story = storyGeneralIds(s);
  return (s.deployment?.lockedGeneralIds ?? []).filter((id) => story.includes(id));
}

/** 本局能委派的将领：本关剧情将领 + 司令部已入伍的将领 */
export function selectableGeneralIds(s: ScenarioDef, prog?: HqProgression): string[] {
  const story = storyGeneralIds(s);
  const elsewhere = generalsNotWithPlayer(s);
  // 司令部里各阵营的将领都有，但只能在自己阵营的关卡里带兵（联盟将领不去军团线，军团将领也不来主线；猎鹰跟着军团）
  const hq = prog ? hqGeneralIds().filter((id) => generalPoolFaction(id) === s.playerFaction && isRecruited(prog, id) && !story.includes(id) && !elsewhere.has(id)) : [];
  return [...story, ...hq];
}

/** 不写 generalCap 的关卡上限 8 名；按难度模拟逐关定，偏难的放到 10 名，偏易的收到 6 名 */
export const GENERAL_CAP_DEFAULT = 8;
export const GENERAL_CAP_RANGE = [6, 10] as const;

/** 本局同时带兵的将领上限（三档难度一样；锁定的剧情主将不占名额） */
export function generalCap(s: ScenarioDef): number {
  return s.generalCap ?? GENERAL_CAP_DEFAULT;
}
