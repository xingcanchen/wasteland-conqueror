import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "./index";

// 按回合触发的剧情事件（炮击、撤离、投降、倒戈）点名的部队，触发时必须可能已经在场：
// 开局就在，或者由更早的回合事件（同一回合排在前面）带上来。占领事件什么时候触发说不准，不在这里查。
describe("turn events only name units that can already be on the map", () => {
  for (const s of CAMPAIGN_SCENARIOS) {
    it(s.id, () => {
      const events = s.events ?? [];
      const atStart = new Set([...s.units, ...Object.values(s.difficultyUnits ?? {}).flat()].map(u => u.uid));
      const turnSpawn = new Map<string, { turn: number; index: number }>();
      const otherSpawn = new Set<string>();
      events.forEach((e, index) => {
        for (const u of [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()]) {
          if (e.trigger === "turn") { if (!turnSpawn.has(u.uid)) turnSpawn.set(u.uid, { turn: e.turn!, index }); }
          else otherSpawn.add(u.uid);
        }
      });
      events.forEach((e, index) => {
        if (e.trigger !== "turn") return;
        const named = [...(e.bombard?.targetUnitUids ?? []), ...(e.withdrawUnitUids ?? []), ...(e.surrenderUnitUids ?? []), ...(e.defectUnitUids ?? [])];
        for (const uid of named) {
          if (atStart.has(uid) || otherSpawn.has(uid)) continue;
          const spawn = turnSpawn.get(uid);
          expect(spawn, `${e.id} 点名的 ${uid} 没有任何出场来源`).toBeDefined();
          const earlier = spawn!.turn < e.turn! || (spawn!.turn === e.turn && spawn!.index < index);
          expect(earlier, `${e.id}（第 ${e.turn} 回合）点名的 ${uid} 要到第 ${spawn!.turn} 回合才出场`).toBe(true);
        }
      });
    });
  }
});

// 占领事件让一批部队投降、撤离或倒戈之后，原定按回合开来的同一批部队（或已整体投降的阵营）不能再刷出来：
// 回合增援必须用 unlessEventIds 写明“这件事发生了就不来”。
describe("turn reinforcements never bring back troops a capture event already took off the map", () => {
  for (const s of CAMPAIGN_SCENARIOS) {
    it(s.id, () => {
      const events = s.events ?? [];
      for (const cap of events.filter(e => e.trigger === "capture")) {
        const gone = new Set([...(cap.surrenderUnitUids ?? []), ...(cap.withdrawUnitUids ?? []), ...(cap.defectUnitUids ?? [])]);
        const goneFactions = new Set(cap.surrenderFactions ?? []);
        for (const e of events.filter(x => x.trigger === "turn")) {
          const spawned = [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()];
          const back = spawned.filter(u => gone.has(u.uid) || goneFactions.has(u.faction));
          if (!back.length) continue;
          expect(e.unlessEventIds ?? [], `${e.id} 会在 ${cap.id} 之后再刷出 ${back.map(u => u.uid).join("、")}`).toContain(cap.id);
        }
      }
    });
  }
});
