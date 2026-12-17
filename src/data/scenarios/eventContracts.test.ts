// 全关通用：只有城市和避难所能被部队占领。占领触发落在别的格子上永远触发不了；
// 占领目标落在别的格子上只能靠开局就归我方（“保住某处”），不能要求玩家去夺
import { describe, expect, it } from "vitest";
import { coordKey, hexDistance } from "../../engine/hexMath";
import { CAMPAIGN_SCENARIOS } from "./index";

describe("占领触发与占领目标都在能占领的格子上", () => {
  it.each(CAMPAIGN_SCENARIOS)("$id", (s) => {
    const tiles = new Map(s.tiles.map((t) => [coordKey(t.q, t.r), t]));
    const capturable = (c: { q: number; r: number }) => ["city", "shelter"].includes(tiles.get(coordKey(c.q, c.r))?.terrain ?? "");
    for (const e of s.events ?? []) if (e.trigger === "capture") expect(capturable(e.coord!), `${e.id}`).toBe(true);
    const friendly = (c: { q: number; r: number }) => ["allies", s.playerFaction].includes(tiles.get(coordKey(c.q, c.r))?.owner ?? "");
    // 次要目标还可以靠占下旁边的城、领土扩张把它带过来
    const nearCity = (c: { q: number; r: number }) => s.tiles.some((t) => ["city", "shelter"].includes(t.terrain) && hexDistance(t, c) <= 2);
    for (const o of s.objectives) if (o.type !== "eliminate") for (const c of o.targetCoords ?? [])
      expect(capturable(c) || friendly(c) || (!!o.optional && nearCity(c)), `${o.id}`).toBe(true);
  });
});
