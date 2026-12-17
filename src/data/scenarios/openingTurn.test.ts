// 开局保护：任何关、任何难度，玩家第一回合什么都不做直接结束回合，友军和敌军走完第一回合后也不能判负。
// 第一回合玩家还没看清地图，高难度加兵不能一回合就冲进必须坚守的据点或打光玩家。
import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from ".";
import { runAlliesAiTurn, runEnemyAiTurn } from "../../engine/ai";
import { applyDifficulty, DIFFICULTY_ORDER } from "../../engine/difficulty";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";

describe("开局保护", () => {
  for (const scenario of CAMPAIGN_SCENARIOS) for (const id of DIFFICULTY_ORDER) {
    it(`${scenario.title} · ${id}：第一回合直接结束不判负`, () => {
      let s = createInitialGameState(applyDifficulty(scenario, id));
      s = runAlliesAiTurn(s).state;
      s = runEnemyAiTurn(s).state;
      if (s.outcome === "ongoing") s = advanceTurnAndIncome(s);
      expect(s.outcome, s.outcomeReason).not.toBe("defeat");
    });
  }
});
