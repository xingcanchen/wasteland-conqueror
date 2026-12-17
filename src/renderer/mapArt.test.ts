import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { hasStageBiome, stageLook } from "./mapArt";

describe("地图画面", () => {
  it("每一关都有自己的地区画面（季节、植被、积雪），不借用别关的", () => {
    const missing = CAMPAIGN_SCENARIOS.filter(s => !hasStageBiome(s.mapArtOrder ?? s.order)).map(s => `${s.order} ${s.title}`);
    expect(missing).toEqual([]);
  });

  it("支线和主线打的是同一张地图的，地区画面号一致（画面号不是主线关序号）", () => {
    const art = (id: string) => {
      const s = CAMPAIGN_SCENARIOS.find(x => x.id === id)!;
      return s.mapArtOrder ?? s.order;
    };
    const same: [string, string][] = [
      ["adv-01-bloodhand-211", "all-211-northgate"],
      ["adv-02-wetland-211", "all-01-wetland-211"],
      ["adv-211-zhongzhou", "all-03-brokensword-211"],
      ["adv-03-blacksnake-212", "all-04-springthunder-212"],
      ["adv-04-gangya-212", "all-04-springthunder-212"],
      ["adv-212-qingshi", "all-212-qingshi"],
      ["adv-212-southslope", "all-212-southslope"],
      ["adv-212-dragnet", "all-212-warrior"],
      ["adv-05-songlin-212", "all-212-songlinyu"],
      ["adv-06-westzhou-212", "all-07-westzhou-212"],
      ["adv-213-gaen", "all-16-singularity-213"],
      ["adv-213-hoge", "all-213-institute"],
      ["adv-213-fushan", "all-213-fushan"],
      ["adv-213-brokenblade", "all-18-tenpeaks-213"],
      ["adv-09-bloodpeak-213", "all-19-bloodpeak-213"],
      ["adv-11-vault13-215", "all-26-vault13-215"],
      ["adv-12-station-215", "all-27-paradise-215"],
      ["tn-01-pioneer-211", "all-211-yumu"],
      ["tn-05-shazhou-213", "all-20-shazhou-213"],
      ["leg-02-wanderer-212", "all-212-wanderer"],
      ["leg-214-sulak", "all-22-leedsbour-214"],
      ["leg-214-sunrise", "all-22-leedsbour-214"],
      ["leg-213-heaven", "all-21-deathcoast-213"],
    ];
    for (const [side, main] of same) expect(art(side), `${side} 应和 ${main} 同一张画面`).toBe(art(main));
    expect(stageLook(art("adv-03-blacksnake-212")).snow).toBe(true);
  });
});
