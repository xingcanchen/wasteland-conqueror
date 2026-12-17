import { useEffect, useRef } from "react";
import type { StructureKind } from "../engine/types";
import { structureSprites } from "../renderer/structureArt";

interface Frame { x: number; y: number; w: number; h: number }
type LoadedAtlas = { img: HTMLImageElement; frames: Frame[] } | null;

const atlases = new Map<string, Promise<LoadedAtlas>>();
function loadAtlas(name: string): Promise<LoadedAtlas> {
  let p = atlases.get(name);
  if (!p) {
    p = fetch(`./assets/map-props/${name}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (meta: { frames?: Frame[] } | null) =>
          new Promise<LoadedAtlas>((resolve) => {
            if (!meta?.frames?.length) return resolve(null);
            const img = new Image();
            img.onload = () => resolve({ img, frames: meta.frames! });
            img.onerror = () => resolve(null);
            img.src = `./assets/map-props/${name}.png`;
          })
      )
      .catch(() => null);
    atlases.set(name, p);
  }
  return p;
}

const SIZE = 52;

/** 建造弹窗里的工事小图：直接取地图上用的那张贴图 */
export function StructureThumb({ kind }: { kind: StructureKind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    const sp = structureSprites(kind);
    loadAtlas(sp.atlas).then((a) => {
      const c = ref.current;
      if (!live || !a || !c) return;
      const f = a.frames[sp.frames[0] % a.frames.length];
      const dpr = window.devicePixelRatio || 1;
      c.width = SIZE * dpr;
      c.height = SIZE * dpr;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      const k = Math.min((SIZE - 6) / f.w, (SIZE - 6) / f.h);
      ctx.drawImage(a.img, f.x, f.y, f.w, f.h, (SIZE - f.w * k) / 2, (SIZE - f.h * k) / 2, f.w * k, f.h * k);
    });
    return () => {
      live = false;
    };
  }, [kind]);
  return (
    <span className="bm-produce-thumb">
      <canvas ref={ref} style={{ width: SIZE, height: SIZE }} aria-hidden="true" />
    </span>
  );
}
