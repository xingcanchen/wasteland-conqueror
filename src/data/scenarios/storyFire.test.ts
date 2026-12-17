import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "./index";
import { advanceTurnAndIncome, createInitialGameState, type GameState } from "../../engine/gameState";

// 剧情炮击若是图上某几支部队打的，这几支都被打掉之后就不该再来（以前南坡两辆火箭车没了，火箭照样砸下来）
const byId = (id: string) => CAMPAIGN_SCENARIOS.find((s) => s.id === id)!;
const through = (s: GameState, turn: number) => {
  while (s.turn < turn && s.outcome === "ongoing") s = advanceTurnAndIncome(s);
  return s;
};

describe("剧情炮击跟着开火的部队走", () => {
  it("写明的开火部队、前提部队在本关都出得了场", () => {
    for (const s of CAMPAIGN_SCENARIOS) {
      const ev = s.events ?? [];
      const uids = new Set([
        ...s.units, ...Object.values(s.difficultyUnits ?? {}).flat(),
        ...ev.flatMap((e) => [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()]),
      ].map((u) => u.uid));
      for (const e of ev) {
        const named = [...(e.whileAlive ?? []), ...(e.bombard?.firedBy ?? []), ...e.dialogues.flatMap((d) => d.ifAnyAlive ?? [])];
        for (const uid of named) expect(uids.has(uid), `${s.id} ${e.id}：${uid} 不在本关`).toBe(true);
      }
    }
  });

  it("海涯号被击沉之后，不再有电磁炮三连射", () => {
    const sc = byId("tn-05-shazhou-213");
    const s3 = through(createInitialGameState(sc), 3);
    expect(s3.units.some((u) => u.uid === "tn5-haiya")).toBe(true);
    const sunk = { ...s3, units: s3.units.filter((u) => u.uid !== "tn5-haiya") };
    const s6 = through(sunk, 6);
    expect(s6.triggeredEvents).not.toContain("evt-tn5-salvo-1");
    expect(s6.triggeredEvents).not.toContain("evt-tn5-salvo-2");
  });

  it("65 号街：两组迫击炮都没了，女皇照样现身，但没人喊开炮、也没有炮弹", () => {
    const sc = byId("all-06-65street-212");
    const s9 = through(createInitialGameState(sc), 9);
    const noGuns = { ...s9, pendingDialogues: [], units: s9.units.filter((u) => !u.uid.startsWith("u-06-mortar")) };
    const s10 = through(noGuns, 10);
    expect(s10.triggeredEvents).toContain("evt-06-E7");
    const said = s10.pendingDialogues.map((d) => d.text).join("");
    expect(said).toMatch(/拥抱进化/);
    expect(said).not.toMatch(/向我的位置开炮/);
  });
});
