import { describe, expect, it } from "vitest";
import { CAMPAIGN_BLUEPRINTS, THEATER_META } from "./campaignCatalog";

// 战区局部图上的关卡标记带一段文字标签：同一条战役线、同一战区的两个标记靠得太近，
// 后一个就会被前一个的标签盖住，在地图上点不到（只能从右侧列表选）。
const MIN_DX = 4;
const MIN_DY = 3.5;

describe("战役地图：同一战区的关卡标记互不遮挡", () => {
  it("同一条战役线、同一战区里任意两个标记，横向差不到 4 时纵向至少差 3.5（百分比坐标）", () => {
    const clashes: string[] = [];
    for (let i = 0; i < CAMPAIGN_BLUEPRINTS.length; i++) {
      for (let j = i + 1; j < CAMPAIGN_BLUEPRINTS.length; j++) {
        const a = CAMPAIGN_BLUEPRINTS[i], b = CAMPAIGN_BLUEPRINTS[j];
        if (a.campaignLine !== b.campaignLine || a.theaterId !== b.theaterId) continue;
        if (Math.abs(a.xPct - b.xPct) < MIN_DX && Math.abs(a.yPct - b.yPct) < MIN_DY) clashes.push(`${a.id} ↔ ${b.id}`);
      }
    }
    expect(clashes).toEqual([]);
  });
});

// 1280×720 的窗口里，战区局部图的显示区约 900×559（地图按比例缩进去）；关卡图标直径 34 像素，圆心至少隔开 36 像素才不会互相压住
const BOX_W = 900, BOX_H = 559, PIN_GAP = 36;

describe("战役地图：1280×720 窗口里同一战区的关卡图标不互相压住", () => {
  it("同一条战役线、同一战区里任意两个图标，在 1280×720 窗口的局部图上圆心相距至少 36 像素", () => {
    const clashes: string[] = [];
    for (let i = 0; i < CAMPAIGN_BLUEPRINTS.length; i++) {
      for (let j = i + 1; j < CAMPAIGN_BLUEPRINTS.length; j++) {
        const a = CAMPAIGN_BLUEPRINTS[i], b = CAMPAIGN_BLUEPRINTS[j];
        if (a.campaignLine !== b.campaignLine || a.theaterId !== b.theaterId) continue;
        const [w, h] = THEATER_META[a.theaterId].aspectRatio.split("/").map(Number);
        const scale = Math.min(BOX_W / w, BOX_H / h);
        const d = Math.hypot((a.xPct - b.xPct) / 100 * w * scale, (a.yPct - b.yPct) / 100 * h * scale);
        if (d < PIN_GAP) clashes.push(`${a.id} ↔ ${b.id}：${d.toFixed(1)} 像素`);
      }
    }
    expect(clashes).toEqual([]);
  });
});
