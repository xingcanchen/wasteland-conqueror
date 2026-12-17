import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { MAP_VIEW_RESET, MAP_ZOOM_MAX, MAP_ZOOM_MIN, clampMapView, hdMapImage, wheelZoomFactor, zoomMapAt, type MapView } from "./mapZoom";

/** 图层当前放大倍率，给地图底图决定要不要换高清图 */
const MapZoomScale = createContext(1);

/**
 * 战役地图底图：平时显示普通底图；第一次放大后加载高清图盖在上面，放大看也清楚。
 * 高清图解码占内存，所以不放大就不加载。
 */
export function ZoomableMapImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  const scale = useContext(MapZoomScale);
  const [wantHd, setWantHd] = useState(false);
  const [hdReady, setHdReady] = useState(false);
  useEffect(() => {
    if (scale > 1) setWantHd(true);
  }, [scale]);
  return (
    <>
      <img src={src} alt={alt} className={className} />
      {wantHd && (
        <img
          src={hdMapImage(src)}
          alt=""
          aria-hidden="true"
          className={`${className} map-hd-img ${hdReady ? "ready" : ""}`}
          onLoad={() => setHdReady(true)}
        />
      )}
    </>
  );
}

/**
 * 战役地图的可缩放图层：滚轮以鼠标为中心放大缩小，放大后按住左键拖动地图。
 * 图层里的标记通过 CSS 变量 --map-zoom 反向缩放，放大地图时标记大小不变、彼此拉开。
 */
export function MapZoomLayer({ children }: { children: ReactNode }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<MapView>(MAP_VIEW_RESET);
  const viewRef = useRef(view);
  viewRef.current = view;
  const dragRef = useRef<{ x: number; y: number; tx: number; ty: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  const frameSize = () => {
    const parent = layerRef.current?.parentElement;
    return { w: parent?.clientWidth ?? 1, h: parent?.clientHeight ?? 1 };
  };

  // React 的 onWheel 是被动监听，拦不住页面滚动，所以手动挂非被动监听
  useEffect(() => {
    const parent = layerRef.current?.parentElement;
    if (!parent) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = parent.getBoundingClientRect();
      const { w, h } = frameSize();
      const v = viewRef.current;
      const next = zoomMapAt(v, v.scale * wheelZoomFactor(e.deltaY), e.clientX - rect.left, e.clientY - rect.top, w, h);
      // 同一帧里连着来的滚轮事件要接着上一次的结果算，不然快速滚动只算一格
      viewRef.current = next;
      setView(next);
    };
    parent.addEventListener("wheel", onWheel, { passive: false });
    return () => parent.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < 4) return;
      d.moved = true;
      const { w, h } = frameSize();
      setView(clampMapView({ scale: viewRef.current.scale, tx: d.tx + dx, ty: d.ty + dy }, w, h));
    };
    const onUp = () => {
      if (dragRef.current?.moved) suppressClickRef.current = true;
      dragRef.current = null;
      layerRef.current?.classList.remove("dragging");
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  const zoomBy = (factor: number) => {
    const { w, h } = frameSize();
    setView(zoomMapAt(view, view.scale * factor, w / 2, h / 2, w, h));
  };

  return (
    <>
      <div
        ref={layerRef}
        className={`map-zoom-layer ${view.scale > 1 ? "zoomed" : ""}`}
        style={{
          transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`,
          ["--map-zoom" as string]: view.scale,
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || viewRef.current.scale <= 1) return;
          dragRef.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false };
          layerRef.current?.classList.add("dragging");
        }}
        onClickCapture={(e) => {
          // 拖动地图松手时不当作点了标记
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            e.stopPropagation();
            e.preventDefault();
          }
        }}
      >
        <MapZoomScale.Provider value={view.scale}>{children}</MapZoomScale.Provider>
      </div>
      <div className="map-zoom-controls wc4-bevel" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" className="map-zoom-btn" title="放大（也可用滚轮）" disabled={view.scale >= MAP_ZOOM_MAX} onClick={() => zoomBy(1.4)}>
          <ZoomIn size={14} />
        </button>
        <span className="map-zoom-pct">{Math.round(view.scale * 100)}%</span>
        <button type="button" className="map-zoom-btn" title="缩小（也可用滚轮）" disabled={view.scale <= MAP_ZOOM_MIN} onClick={() => zoomBy(1 / 1.4)}>
          <ZoomOut size={14} />
        </button>
        <button type="button" className="map-zoom-btn" title="复原整张地图" disabled={view.scale <= MAP_ZOOM_MIN} onClick={() => setView(MAP_VIEW_RESET)}>
          <Maximize2 size={14} />
        </button>
      </div>
    </>
  );
}
