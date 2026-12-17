import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS, nextPlayableStageId, STAGE_ORDER } from "./campaignCatalog";
import { hallFocusOnStage } from "../components/CampaignHall";
import { CAMPAIGN_SCENARIOS } from "./scenarios";

const playable = (id: string) => CAMPAIGN_SCENARIOS.some((s) => s.id === id);

describe("胜利结算的“下一关”和返回本阵营战役", () => {
  it("下一关是同一条阵营线上紧接着的那一关，不会跳到别的线", () => {
    for (const [line, order] of Object.entries(STAGE_ORDER)) {
      order.forEach((id, i) => {
        const next = nextPlayableStageId(id, playable);
        const expected = order.slice(i + 1).find(playable) ?? null;
        expect(next, `${line} ${id}`).toBe(expected);
        if (next) expect(CAMPAIGN_BLUEPRINTS.find((b) => b.id === next)?.campaignLine).toBe(line);
      });
    }
  });

  it("每条线的最后一关没有下一关", () => {
    for (const order of Object.values(STAGE_ORDER)) {
      expect(nextPlayableStageId(order[order.length - 1], playable)).toBeNull();
    }
  });

  it("还没做成的关跳过", () => {
    const [a, b, c] = STAGE_ORDER.legion;
    expect(nextPlayableStageId(a, (id) => id !== b)).toBe(c);
  });

  it("返回战役时停在这一关所在的阵营线和战区", () => {
    for (const bp of CAMPAIGN_BLUEPRINTS) {
      const f = hallFocusOnStage(bp.id);
      expect(f).toEqual({ lineId: bp.campaignLine, theaterId: bp.theaterId, stageId: bp.id, view: "theater" });
    }
  });
});
