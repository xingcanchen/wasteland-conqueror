import { describe, expect, it } from "vitest";
import { scaledSummary } from "./GeneralTraits";

describe("技能说明按等级换算", () => {
  it("加成数字随等级放大，生命门槛这类触发条件不变", () => {
    expect(scaledSummary("生命低于55%时攻击力提升30%", 5)).toBe("生命低于55%时攻击力提升48%");
    expect(scaledSummary("装甲攻击+10%", 3)).toBe("装甲攻击+13%");
    expect(scaledSummary("生命低于55%时攻击力提升30%", 1)).toBe("生命低于55%时攻击力提升30%");
  });
  it("防御百分点随等级放大，固定反击压制和每级增量保持不变", () => {
    expect(scaledSummary("防御加成+15个百分点", 5)).toBe("防御加成+24个百分点");
    expect(scaledSummary("近距离攻击+30%，反击伤害固定降低70%", 5)).toBe("近距离攻击+48%，反击伤害固定降低70%");
    expect(scaledSummary("每升一级攻击+3%", 5)).toBe("每升一级攻击+3%");
  });
});
