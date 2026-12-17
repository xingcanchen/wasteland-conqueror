// 兵牌图的总检查：每个兵种和剧情单位的专用兵牌都有自己的图，不拿别人的图冒充（占位图会被这里拦下）。
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { UNIT_ASSET_FILES } from "../../assets/assetLoader";
import { UNIT_DEFS } from "../roster";
import { CAMPAIGN_SCENARIOS } from "./index";
import type { ScenarioDef } from "../../engine/types";

const file = (rel: string) => `public/${rel.replace(/^\.\//, "")}`;
const allUnits = (s: ScenarioDef) => [...s.units, ...Object.values(s.difficultyUnits ?? {}).flat(),
  ...(s.events ?? []).flatMap(e => [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()])];

describe("兵牌图", () => {
  it("登记的每张兵牌图都在，而且没有两张是同一张图", () => {
    const seen = new Map<string, string>();
    for (const [id, rel] of Object.entries(UNIT_ASSET_FILES)) {
      expect(existsSync(file(rel)), id).toBe(true);
      const h = readFileSync(file(rel), "latin1");
      expect(seen.get(h), `${id} 和 ${seen.get(h)} 用的是同一张图`).toBeUndefined();
      seen.set(h, id);
    }
  });

  it("每个兵种都有兵牌图", () => {
    for (const id of Object.keys(UNIT_DEFS)) expect(UNIT_ASSET_FILES[id], id).toBeDefined();
  });

  for (const s of CAMPAIGN_SCENARIOS) {
    it(`${s.id}：剧情单位的专用兵牌有图、有名字`, () => {
      for (const u of allUnits(s)) {
        if (u.art) {
          expect(UNIT_ASSET_FILES[u.art], `${u.uid} 的兵牌 ${u.art}`).toBeDefined();
          // 换了画像就得换名字，不然部队信息里写的还是借来的兵种名
          expect(u.label, `${u.uid} 换了兵牌，要写部队名`).toBeTruthy();
        }
        if (u.label !== undefined) expect(u.label.trim().length, u.uid).toBeGreaterThan(0);
      }
    });
  }
});
