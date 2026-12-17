import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { THEATER_META } from "../data/campaignCatalog";
import { MAP_VIEW_RESET, MAP_ZOOM_MAX, clampMapView, hdMapImage, wheelZoomFactor, zoomMapAt } from "./mapZoom";

/** 读 JPEG 的宽高 */
function jpegSize(path: string): { w: number; h: number } {
  const b = readFileSync(path);
  const u16 = (at: number) => (b[at] << 8) | b[at + 1];
  let i = 2;
  while (i < b.length) {
    const m = b[i + 1];
    const len = u16(i + 2);
    if (m >= 0xc0 && m <= 0xc2) return { h: u16(i + 5), w: u16(i + 7) };
    i += 2 + len;
  }
  throw new Error(`${path} 不是 JPEG`);
}
const publicPath = (src: string) => `public/${src.replace(/^\.\//, "")}`;

describe("战役地图缩放", () => {
  it("以鼠标所在点为中心放大，这一点下面的地图位置不动", () => {
    const v = zoomMapAt(MAP_VIEW_RESET, 2, 300, 200, 1000, 800);
    // 屏幕点 (300,200) 对应的图层坐标放大前后都是 (300,200)
    expect((300 - v.tx) / v.scale).toBeCloseTo(300);
    expect((200 - v.ty) / v.scale).toBeCloseTo(200);
  });

  it("缩小到底回到原样，不会比原图更小", () => {
    const zoomed = zoomMapAt(MAP_VIEW_RESET, 3, 700, 500, 1000, 800);
    expect(zoomMapAt(zoomed, 0.5, 100, 100, 1000, 800)).toEqual({ scale: 1, tx: 0, ty: 0 });
  });

  it("放大有上限", () => {
    expect(zoomMapAt(MAP_VIEW_RESET, 99, 0, 0, 1000, 800).scale).toBe(MAP_ZOOM_MAX);
  });

  it("拖动不让地图边缘露出空白", () => {
    expect(clampMapView({ scale: 2, tx: 50, ty: -5000 }, 1000, 800)).toEqual({ scale: 2, tx: 0, ty: -800 });
  });

  it("滚轮向上放大、向下缩小", () => {
    expect(wheelZoomFactor(-100)).toBeGreaterThan(1);
    expect(wheelZoomFactor(100)).toBeLessThan(1);
  });

  it("每张战役地图都有高清图：比普通底图大、比例一样，放大时换上", () => {
    const maps = ["./assets/maps/map_continent_overview.jpg", ...Object.values(THEATER_META).map((t) => t.mapImage)];
    for (const src of new Set(maps)) {
      expect(hdMapImage(src), src).toBe(src.replace("/maps/", "/maps/hd/"));
      const base = jpegSize(publicPath(src));
      const hd = jpegSize(publicPath(hdMapImage(src)));
      expect(hd.w, src).toBeGreaterThan(base.w * 1.5);
      expect(Math.abs(hd.w / hd.h - base.w / base.h), src).toBeLessThan(0.01);
    }
  });
});
