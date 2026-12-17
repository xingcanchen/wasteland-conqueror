import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "./index";
import { earliestEventTurn } from "../../engine/gameState";
import { isFriendlySide } from "../../engine/sides";
import type { FactionId } from "../../engine/types";

// 主要目标、次要目标的逻辑自查：目标指得到东西、前置剧情能在回合上限内发生、
// 次要目标里会被剧情带离战场的敌人要在说明里写清“在……之前”，免得玩家不知道有时限。
// （次要目标被主要目标“包住”、主要目标一完成就没法再做的情况，由“继续作战”解决，见 engine/victoryLock.test.ts）
describe("objective logic", () => {
  for (const s of CAMPAIGN_SCENARIOS) {
    it(s.id, () => {
      const events = s.events ?? [];
      const all = [
        ...s.units,
        ...Object.values(s.difficultyUnits ?? {}).flat(),
        ...events.flatMap((e) => [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()]),
      ];
      const factionOf = (uid: string) => all.find((u) => u.uid === uid)?.faction;
      const friendly = (f: string) => isFriendlySide(s, f as FactionId);
      const tiles = new Set(s.tiles.map((t) => `${t.q},${t.r}`));
      const evIds = new Set(events.map((e) => e.id));
      for (const o of s.objectives) {
        const uids = o.targetUnitUids ?? [];
        for (const uid of uids) {
          const f = factionOf(uid);
          expect(f, `${o.id}：目标 ${uid} 在哪个难度都不出场`).toBeDefined();
          if (o.type === "eliminate") expect(friendly(f!), `${o.id}：歼灭目标 ${uid} 是我方或友军`).toBe(false);
          if (o.type === "protect" || o.type === "evacuate") expect(friendly(f!), `${o.id}：保护/撤离目标 ${uid} 是敌军`).toBe(true);
        }
        for (const c of o.targetCoords ?? []) expect(tiles.has(`${c.q},${c.r}`), `${o.id}：目标格 ${c.q},${c.r} 不在地图上`).toBe(true);
        const n = o.type === "capture" || o.type === "survive" ? (o.targetCoords ?? []).length : uids.length;
        if (o.minCount !== undefined) expect(o.minCount, `${o.id}：minCount 超过目标总数`).toBeLessThanOrEqual(n);
        for (const id of [...(o.afterEventIds ?? []), ...(o.untilEventIds ?? [])]) {
          expect(evIds.has(id), `${o.id}：前置剧情 ${id} 不存在`).toBe(true);
          expect(earliestEventTurn(s, id), `${o.id}：前置剧情 ${id} 最早也赶不上回合上限`).toBeLessThanOrEqual(s.maxTurns);
        }
        if (o.optional && o.type === "eliminate") {
          const takenAway = events.some((e) =>
            [...(e.surrenderUnitUids ?? []), ...(e.withdrawUnitUids ?? [])].some((uid) => uids.includes(uid)) ||
            (e.surrenderFactions ?? []).some((f) => uids.some((uid) => factionOf(uid) === f)));
          if (takenAway) expect(o.text, `${o.id}：目标会被剧情带离战场，说明里要写清时限`).toMatch(/之前|还没|趁/);
        }
      }
    });
  }
});
