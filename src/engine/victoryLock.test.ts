import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import {
  advanceTurnAndIncome,
  battleStars,
  continueAfterVictory,
  createInitialGameState,
  openOptionalObjectives,
  settleLockedVictory,
  type GameState,
} from "./gameState";

// 断刃山之战（企业外传）：主要目标撤出 4 个，次要目标 6 个全撤；撤到 4 个就赢，以前次要目标根本做不成
const sc = CAMPAIGN_SCENARIOS.find((s) => s.id === "tn-04-brokenblade-213")!;
const mercs = sc.objectives.find((o) => o.id === "obj-tn4-all")!.targetUnitUids!;

/** 撤离剧情已经发生，前 n 个连撤出了战场 */
function evacuated(n: number): GameState {
  const s = createInitialGameState(sc);
  const out = mercs.slice(0, n);
  const events = [...new Set([...s.triggeredEvents, "evt-tn4-retreat"])];
  return { ...s, triggeredEvents: events, surrenderedUids: [...(s.surrenderedUids ?? []), ...out], units: s.units.filter((u) => !out.includes(u.uid)) };
}

describe("主要目标完成后可以继续作战补次要目标", () => {
  it("撤出 4 个就胜利，但“全撤回来”还能做：胜利界面给继续作战", () => {
    const won: GameState = { ...evacuated(4), outcome: "victory", outcomeReason: "我方已完成全部必要战略目标，胜利锁定！" };
    expect(openOptionalObjectives(won).map((o) => o.id)).toContain("obj-tn4-all");
    const cont = continueAfterVictory(won, 300);
    expect(cont.outcome).toBe("ongoing");
    expect(cont.victoryLock).toEqual({ turn: won.turn, reason: won.outcomeReason, meritAwarded: 300 });
    // 继续作战中再结算，理由里写明次要目标完成几个
    const settled = settleLockedVictory(cont);
    expect(settled.outcome).toBe("victory");
    expect(settled.outcomeReason).toMatch(/次要目标完成 \d\/2/);
  });

  it("胜利锁定后不再判负：要撤离的部队阵亡了、回合用完了也按胜利结算", () => {
    const won: GameState = { ...evacuated(4), outcome: "victory", outcomeReason: "胜利" };
    const cont = continueAfterVictory(won, 0);
    // 再死一个连：撤离凑不够全撤，次要目标做不成了 —— 回合结束时直接结算胜利
    const dead = { ...cont, units: cont.units.filter((u) => u.uid !== mercs[4]) };
    expect(openOptionalObjectives(dead).some((o) => o.id === "obj-tn4-all")).toBe(false);
    const next = advanceTurnAndIncome({ ...dead, turn: sc.maxTurns });
    expect(next.outcome).toBe("victory");
    expect(next.outcomeReason).toMatch(/继续作战后结算/);
  });

  it("次要目标都做完就自动结算；三星的速度按主要目标完成那一回合算", () => {
    const won: GameState = { ...evacuated(4), turn: 3, outcome: "victory", outcomeReason: "胜利" };
    const cont = continueAfterVictory(won, 0);
    const out = mercs;
    const all: GameState = {
      ...cont,
      turn: sc.maxTurns, // 补到最后一回合，比速通回合晚
      surrenderedUids: [...new Set([...(cont.surrenderedUids ?? []), ...out])],
      units: cont.units.filter((u) => !out.includes(u.uid) && u.uid !== "tn4-recoilless"),
    };
    const next = advanceTurnAndIncome({ ...all, turn: 3 });
    expect(next.outcome).toBe("victory");
    expect(battleStars({ ...all, outcome: "victory" })).toBe(3);
  });

  it("剧情打击不会直接打死必须保住的部队（冠军研究所的电梯井冷枪打夜十）", () => {
    const champ = CAMPAIGN_SCENARIOS.find((x) => x.id === "all-213-champion")!;
    const s0 = createInitialGameState(champ);
    const weak: GameState = { ...s0, turn: 2, units: s0.units.map((u) => (u.uid === "ch-yeshi" ? { ...u, hp: 10 } : u)) };
    const next = advanceTurnAndIncome(weak);
    expect(next.triggeredEvents).toContain("evt-ch-elevator");
    expect(next.units.find((u) => u.uid === "ch-yeshi")?.hp).toBe(1);
    expect(next.outcome).not.toBe("defeat");
  });

  it("没有能补的次要目标时不给继续作战", () => {
    const won: GameState = { ...evacuated(6), outcome: "victory", outcomeReason: "胜利" };
    const noGun = { ...won, units: won.units.filter((u) => u.uid !== "tn4-recoilless") };
    expect(openOptionalObjectives(noGun)).toEqual([]);
    expect(continueAfterVictory(noGun, 0)).toBe(noGun);
  });
});
