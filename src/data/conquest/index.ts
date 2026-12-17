// 纪年征服剧本目录（按年份排）
import { CONQUEST_211 } from "./era211";
import { CONQUEST_212 } from "./era212";
import { CONQUEST_212_FULL } from "./era212full";
import { CONQUEST_213 } from "./era213";
import { CONQUEST_214 } from "./era214";
import { CONQUEST_215 } from "./era215";
import type { ConquestScenarioDef } from "./types";

export const CONQUEST_SCENARIOS: ConquestScenarioDef[] = [CONQUEST_211, CONQUEST_212, CONQUEST_212_FULL, CONQUEST_213, CONQUEST_214, CONQUEST_215];

export function conquestScenarioById(id: string): ConquestScenarioDef | undefined {
  return CONQUEST_SCENARIOS.find((s) => s.id === id);
}
