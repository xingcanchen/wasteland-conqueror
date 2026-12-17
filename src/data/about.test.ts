import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GAME_VERSION, MAP_AUTHOR, MAP_CREDIT } from "./about";
import { THEATER_META } from "./campaignCatalog";

describe("关于本作与地图署名", () => {
  it("面板上的版本号和 package.json 一致", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
    expect(GAME_VERSION).toBe(pkg.version);
  });

  it("地图作者已经换成真名，没有留占位字", () => {
    expect(MAP_AUTHOR.trim().length).toBeGreaterThan(0);
    expect(MAP_AUTHOR).not.toMatch(/[{}]|地图作者/);
  });

  it("地图角落的署名写了作者和授权", () => {
    expect(MAP_CREDIT).toContain(MAP_AUTHOR);
    expect(MAP_CREDIT).toContain("已获授权");
  });

  it("战区简介凡是说地图出处的，都写上作者和授权", () => {
    const withSource = Object.values(THEATER_META).filter((m) => /测绘|原图|源自/.test(m.summary));
    expect(withSource.map((m) => m.id).sort()).toEqual(["qingquan_404", "river_valley"]);
    for (const m of withSource) {
      expect(m.summary, m.id).toContain(MAP_AUTHOR);
      expect(m.summary, m.id).toContain("已获授权");
    }
  });

  it("战役大厅两层地图上都放了署名", () => {
    const hall = readFileSync("src/components/CampaignHall.tsx", "utf8");
    expect(hall.match(/<MapCredit \/>/g)?.length).toBe(2);
  });
});
