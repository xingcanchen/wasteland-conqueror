// 战役地图滚轮缩放与拖动的纯计算：图层坐标 p 显示到屏幕上是 t + s·p（t 为平移，s 为倍率）。
export const MAP_ZOOM_MIN = 1;
export const MAP_ZOOM_MAX = 5;

export interface MapView {
  scale: number;
  tx: number;
  ty: number;
}

export const MAP_VIEW_RESET: MapView = { scale: 1, tx: 0, ty: 0 };

/** 平移不让地图边缘露出空白：t 落在 [边长 − s·边长, 0] 之间 */
export function clampMapView(v: MapView, width: number, height: number): MapView {
  const scale = Math.min(MAP_ZOOM_MAX, Math.max(MAP_ZOOM_MIN, v.scale));
  const minX = width - scale * width;
  const minY = height - scale * height;
  return {
    scale,
    tx: Math.min(0, Math.max(minX, v.tx)),
    ty: Math.min(0, Math.max(minY, v.ty)),
  };
}

/** 以屏幕上 (cx, cy) 这一点为中心缩放到 nextScale，这一点下面的地图位置保持不动 */
export function zoomMapAt(
  v: MapView,
  nextScale: number,
  cx: number,
  cy: number,
  width: number,
  height: number,
): MapView {
  const scale = Math.min(MAP_ZOOM_MAX, Math.max(MAP_ZOOM_MIN, nextScale));
  const k = scale / v.scale;
  return clampMapView(
    { scale, tx: cx - (cx - v.tx) * k, ty: cy - (cy - v.ty) * k },
    width,
    height,
  );
}

/** 滚轮一格放大或缩小 20% */
export function wheelZoomFactor(deltaY: number): number {
  return deltaY < 0 ? 1.2 : 1 / 1.2;
}

/**
 * 高清底图放在 maps/hd/ 下，文件名和普通底图相同：从“地图包”的原图重新裁出，
 * 深色配色和普通底图一致（tools/hd_maps/make_hd_maps.py）。
 */
export function hdMapImage(src: string): string {
  return src.replace(/\/maps\/([^/]+)$/, "/maps/hd/$1");
}
