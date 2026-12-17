import { objectiveMarkLabel, type ObjectiveMark, type ObjectiveMarkKind } from "../engine/objectiveMarks";
import { effectiveRange } from "../engine/passives";
import { getPortraitPath, type LoadedAssets } from "../assets/assetLoader";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import {
  axialToPixel,
  coordKey,
  hexDistance,
  hexNeighbors,
  hexVertices,
  pixelToAxial,
} from "../engine/hexMath";
import { getReachableHexes } from "../engine/pathfinding";
import type { AxialCoord, HexTile, MapLandmark, ScenarioDef, UnitCategory, UnitInstance } from "../engine/types";
import { FACTION_COLORS, PALETTE, TERRAIN_STYLES } from "../styles/palette";
import { siteVisual, TIER_NUMERAL } from "../data/settlements";
import { createMapArt, images as artImages, load as loadArtImage, roundRect, type MapArt } from "./mapArt";
import { offsetToAxial as offsetCellToAxial } from "../engine/hexMath";
import { canEngage, sameSide, type SideScope } from "../engine/sides";

/** 地图美术需要的关卡信息：年代决定各势力科技等级（城市外观），序号决定地区生态 */
export interface MapScene {
  era: string;
  order: number;
  /** 夜里、黄昏（见 ScenarioDef.mapLight） */
  light?: "night" | "dusk";
  /** 跨格大地标（见 ScenarioDef.mapLandmarks） */
  landmarks?: MapLandmark[];
}
/** 地图图层按两倍分辨率合成，放大时建筑和树木不发糊 */
const ART_RES = 2;
/** 一次变化的格子不超过全图这个比例就只重画附近（电脑回合里没播的几步一起结算，一次会变上百格） */
const PARTIAL_REPAINT_SHARE = 0.25;

export interface CameraState {
  offsetX: number;
  offsetY: number;
  zoom: number;
}

export interface FloatingText {
  id: string;
  q: number;
  r: number;
  text: string;
  color: string;
  createdAt: number;
}

export interface SelectionReaction {
  uid: string;
  category: UnitCategory;
  defId: string;
  q: number;
  r: number;
  createdAt: number;
}

export interface CombatEffect {
  id: string;
  attackerUid: string;
  from: AxialCoord;
  to: AxialCoord;
  kind:
    | "infantry"
    | "melee"
    | "rocket"
    | "flame"
    | "armor"
    | "aa"
    | "artillery"
    | "air"
    | "naval"
    | "torpedo"
    | "laser"
    | "orbital";
  killed: boolean;
  createdAt: number;
}

export interface RenderOptions {
  showGrid: boolean;
  showTerritory: boolean;
  showSupplyLines: boolean;
  hoveredCoord: AxialCoord | null;
  selectedCoord: AxialCoord | null;
  activeAiCoord: AxialCoord | null;
  playerFaction: ScenarioDef["playerFaction"];
  floatingTexts: FloatingText[];
  combatEffects: CombatEffect[];
  selectionReaction: SelectionReaction | null;
  /** 本回合还能行动的我方部队；不在其中的我方部队画成灰色。不传时按 acted 判断 */
  readyUids?: ReadonlySet<string>;
  /** 战略目标里点到的部队（要保护、护送撤离、要打掉的），在兵牌上标出来 */
  objectiveMarks?: ReadonlyMap<string, ObjectiveMark>;
  /** 判敌我的关卡信息：纪年征服按关系表算（中立势力不能打、不封锁移动）；不传时按玩家阵营判断 */
  sideScope?: SideScope;
}

const MARK_COLORS: Record<ObjectiveMarkKind, string> = { protect: "#62d68e", evacuate: "#5cb8f2", eliminate: "#ff5a48" };

const BASE_HEX_SIZE = 46;

export class HexMapCanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tiles: HexTile[] = [];
  private units: UnitInstance[] = [];
  private tileMap: Map<string, HexTile> = new Map();
  private unitMap: Map<string, UnitInstance> = new Map();
  private roadEdges: Array<[HexTile, HexTile]> = [];
  private mapBounds: { minX: number; minY: number; maxX: number; maxY: number } = {
    minX: 0,
    minY: 0,
    maxX: 1,
    maxY: 1,
  };
  private grainPattern: CanvasPattern | null = null;
  private assets: LoadedAssets = { units: {}, landmarks: {}, ready: false };
  // 方向一地图美术：地表只算一次；领土/国界/城市随归属变化重画；地物整层缓存
  private scene: MapScene | null = null;
  private art: MapArt | null = null;
  private artAtlasReady = false;
  private groundLayer: HTMLCanvasElement | null = null;
  /** 和归属无关、整局不变的两层：地面+农田（压在领土色下面）、河流+道路（压在上面）。算一次存着，城易手时不用再算 */
  private underLayer: HTMLCanvasElement | null = null;
  private overLayer: HTMLCanvasElement | null = null;
  private terrainLayer: HTMLCanvasElement | null = null;
  private propsLayer: HTMLCanvasElement | null = null;
  /** 底图的缩小版（每级减半）：缩小看大地图时贴小图，免得每帧把几千万像素的整图重新缩放 */
  private layerMips = new WeakMap<HTMLCanvasElement, HTMLCanvasElement[]>();
  /** 底图改过、缩小版要在原画布上重画的（不另开新画布，免得显存越占越多） */
  private mipsDirty = new WeakSet<HTMLCanvasElement>();
  /** 这一帧屏幕看得见的世界坐标范围：屏幕外的网格、部队、地名不画（大地图上省掉大半） */
  private view = { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity };

  private updateView(ctx: CanvasRenderingContext2D) {
    const inv = ctx.getTransform().inverse();
    const a = inv.transformPoint({ x: 0, y: 0 });
    const b = inv.transformPoint({ x: this.canvas.width, y: this.canvas.height });
    this.view = { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
  }

  /** 这一格（加上 pad 的余量）在不在画面里 */
  private inView(q: number, r: number, pad = BASE_HEX_SIZE * 2): boolean {
    const { x, y } = axialToPixel(q, r, BASE_HEX_SIZE);
    const v = this.view;
    return x >= v.x0 - pad && x <= v.x1 + pad && y >= v.y0 - pad && y <= v.y1 + pad;
  }
  private terrainKey = "";
  private propsKey = "";
  private terrainGlobal = "";
  private propsGlobal = "";
  /** 每格外观签名（见 ensureArtLayers），以及上一次的，用来找出变化的格子做局部重画 */
  private sigTiles: HexTile[] | null = null;
  private terrainSigs: string[] = [];
  private propsSigs: string[] = [];
  private prevTerrainSigs: string[] = [];
  private prevPropsSigs: string[] = [];
  /** 兵牌上的将领头像，用到时才加载 */
  private portraits = new Map<string, HTMLImageElement>();
  /** 图片异步加载完成后通知外部重画一帧 */
  public onAssetLoaded: (() => void) | null = null;
  /** 有环境雾的关：按最近一次的镜头与选项低频重画，让雾飘起来 */
  private ambientTimer: number | null = null;
  private lastFrame: { cam: CameraState; opts: RenderOptions } | null = null;

  constructor(canvas: HTMLCanvasElement, initialTiles: HexTile[], initialUnits: UnitInstance[], scene?: MapScene) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable");
    }
    this.ctx = ctx;
    this.resetScenario(initialTiles, initialUnits, scene);
    this.grainPattern = this.buildTerrainGrainPattern();
  }

  public resetScenario(tiles: HexTile[], units: UnitInstance[], scene?: MapScene): void {
    if (scene) this.scene = scene;
    this.art = null;
    this.artAtlasReady = false;
    this.groundLayer = this.terrainLayer = this.propsLayer = this.underLayer = this.overLayer = null;
    this.terrainKey = this.propsKey = "";
    this.syncData(tiles, units);
    this.mapBounds = this.computeMapBounds();
    this.roadEdges = this.buildSpanningRoadEdges();
    if (this.scene) {
      this.art = createMapArt({ tiles, order: this.scene.order, era: this.scene.era, light: this.scene.light, style: "a", hexSize: BASE_HEX_SIZE });
    }
  }

  /** 加载手绘地物与建筑贴图；加载前地物用代码绘制，加载完重画一次 */
  public async loadMapArt(): Promise<void> {
    const art = this.art;
    if (!art) return;
    await Promise.all([art.loadAtlases(), ...(this.scene?.landmarks ?? []).map((l) => loadArtImage(landmarkSrc(l)))]);
    if (art !== this.art) return;
    this.artAtlasReady = true;
    this.terrainKey = this.propsKey = "";
  }

  public setAssets(assets: LoadedAssets): void {
    this.assets = assets;
  }

  private portraitOf(generalId: string): HTMLImageElement | null {
    const id = GENERAL_DEFS[generalId]?.portraitId ?? generalId;
    let img = this.portraits.get(id);
    if (!img) {
      img = new Image();
      img.onload = () => this.onAssetLoaded?.();
      img.src = getPortraitPath(id);
      this.portraits.set(id, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  public syncData(tiles: HexTile[], units: UnitInstance[]): void {
    if (this.art && tiles !== this.tiles) this.art.setTiles(tiles);
    this.tiles = tiles;
    this.units = units;
    this.tileMap.clear();
    this.unitMap.clear();
    for (const t of tiles) {
      this.tileMap.set(coordKey(t.q, t.r), t);
    }
    for (const u of units) {
      if (u.hp > 0) {
        this.unitMap.set(coordKey(u.q, u.r), u);
      }
    }
  }

  private buildTerrainGrainPattern(): CanvasPattern | null {
    const off = document.createElement("canvas");
    off.width = 128;
    off.height = 128;
    const octx = off.getContext("2d");
    if (!octx) return null;
    const img = octx.createImageData(128, 128);
    let seed = 1337;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed & 0xff) > 128 ? 255 : 0;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = (seed >>> 24) % 16;
    }
    octx.putImageData(img, 0, 0);
    return this.ctx.createPattern(off, "repeat");
  }

  private computeMapBounds() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const t of this.tiles) {
      const { x, y } = axialToPixel(t.q, t.r, BASE_HEX_SIZE);
      minX = Math.min(minX, x - BASE_HEX_SIZE);
      minY = Math.min(minY, y - BASE_HEX_SIZE);
      maxX = Math.max(maxX, x + BASE_HEX_SIZE);
      maxY = Math.max(maxY, y + BASE_HEX_SIZE);
    }
    return { minX, minY, maxX, maxY };
  }

  private buildSpanningRoadEdges(): Array<[HexTile, HexTile]> {
    const edges: Array<[HexTile, HexTile]> = [];
    const visited = new Set<string>();
    for (const start of this.tiles) {
      if (!start.supplyRoad) continue;
      const sk = coordKey(start.q, start.r);
      if (visited.has(sk)) continue;
      visited.add(sk);
      const queue: HexTile[] = [start];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const n of hexNeighbors(cur)) {
          const nk = coordKey(n.q, n.r);
          if (visited.has(nk)) continue;
          const nb = this.tileMap.get(nk);
          if (!nb || !nb.supplyRoad) continue;
          visited.add(nk);
          edges.push([cur, nb]);
          queue.push(nb);
        }
      }
    }
    return edges;
  }

  public getDefaultCamera(): CameraState {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    const mapW = this.mapBounds.maxX - this.mapBounds.minX;
    const mapH = this.mapBounds.maxY - this.mapBounds.minY;
    const fitZoom = Math.min((w * 0.78) / mapW, (h * 0.71) / mapH);
    const zoom = Math.max(0.62, Math.min(1.18, fitZoom));
    const cx = (this.mapBounds.minX + this.mapBounds.maxX) / 2;
    const cy = (this.mapBounds.minY + this.mapBounds.maxY) / 2;
    return {
      offsetX: w * 0.43 - cx * zoom,
      offsetY: h / 2 - cy * zoom - 8,
      zoom,
    };
  }

  /** 保持缩放不变，把某一格移到画面中央略偏上（底部有单位面板和指令区） */
  public cameraFocusedOn(coord: AxialCoord, cam: CameraState): CameraState {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    const p = axialToPixel(coord.q, coord.r, BASE_HEX_SIZE);
    return { zoom: cam.zoom, offsetX: w * 0.5 - p.x * cam.zoom, offsetY: h * 0.45 - p.y * cam.zoom };
  }

  /** 这一格在画面中间一圈里（离四边都不少于 margin 比例），镜头跟随电脑行动时用：在里面就不挪镜头 */
  public isWellInView(coord: AxialCoord, cam: CameraState, margin = 0.18): boolean {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    const p = axialToPixel(coord.q, coord.r, BASE_HEX_SIZE);
    const x = p.x * cam.zoom + cam.offsetX;
    const y = p.y * cam.zoom + cam.offsetY;
    return x >= w * margin && x <= w * (1 - margin) && y >= h * margin && y <= h * (1 - margin);
  }

  public screenToAxial(clientX: number, clientY: number, cam: CameraState): AxialCoord {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = (sx - cam.offsetX) / cam.zoom;
    const wy = (sy - cam.offsetY) / cam.zoom;
    return pixelToAxial(wx, wy, BASE_HEX_SIZE);
  }

  private syncAmbient(): void {
    const want = !!this.art?.hasFog;
    if (want && this.ambientTimer === null) {
      this.ambientTimer = window.setInterval(() => {
        if (!this.canvas.isConnected) { this.stopAmbient(); return; }
        if (document.hidden || !this.lastFrame) return;
        this.render(this.lastFrame.cam, this.lastFrame.opts);
      }, 100);
    } else if (!want) this.stopAmbient();
  }

  public stopAmbient(): void {
    if (this.ambientTimer !== null) window.clearInterval(this.ambientTimer);
    this.ambientTimer = null;
  }

  public render(cam: CameraState, opts: RenderOptions): void {
    this.lastFrame = { cam, opts };
    this.syncAmbient();
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(1, Math.floor(rect.width));
    const cssH = Math.max(1, Math.floor(rect.height));

    if (this.canvas.width !== Math.floor(cssW * dpr) || this.canvas.height !== Math.floor(cssH * dpr)) {
      this.canvas.width = Math.floor(cssW * dpr);
      this.canvas.height = Math.floor(cssH * dpr);
    }

    const now = Date.now();
    let shakeX = 0;
    let shakeY = 0;
    for (const fx of opts.combatEffects) {
      const elapsed = now - fx.createdAt;
      if (elapsed >= 160 && elapsed <= 430) {
        const amp = (fx.killed ? 3.4 : fx.kind === "artillery" || fx.kind === "orbital" ? 2.8 : 1.6) * (1 - (elapsed - 160) / 270);
        shakeX += Math.sin(elapsed * 0.45) * amp;
        shakeY += Math.cos(elapsed * 0.62) * amp;
      }
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    ctx.fillStyle = PALETTE.bgDeep;
    ctx.fillRect(0, 0, cssW, cssH);
    this.drawBackdropGrid(ctx, cssW, cssH);

    ctx.translate(cam.offsetX + shakeX, cam.offsetY + shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    this.updateView(ctx);

    if (this.art) {
      this.renderArtMap(ctx, opts, now);
      ctx.restore();
      return;
    }

    for (const tile of this.tiles) {
      this.drawHexTileBase(ctx, tile, opts);
    }

    if (opts.showSupplyLines) {
      this.drawSupplyRoads(ctx);
    }

    if (opts.showTerritory) {
      this.drawTerritoryBorders(ctx);
    }

    if (opts.showGrid) {
      this.drawHexGridLines(ctx);
    }

    if (opts.selectedCoord) {
      this.drawSelectionRangeOverlay(ctx, opts.selectedCoord, opts.playerFaction, opts.sideScope);
    }

    this.drawHoverAndSelectionRings(ctx, opts.hoveredCoord, opts.selectedCoord, opts.activeAiCoord);

    for (const tile of this.tiles) {
      this.drawTerrainProps(ctx, tile);
    }

    const airUnits: UnitInstance[] = [];
    for (const unit of this.units) {
      if (unit.hp <= 0) continue;
      const def = UNIT_DEFS[unit.defId];
      if (def?.category === "air") {
        airUnits.push(unit);
        continue;
      }
      this.drawUnitCounter(ctx, unit, opts, now, false);
    }

    for (const air of airUnits) {
      this.drawUnitCounter(ctx, air, opts, now, true);
    }

    for (const tile of this.tiles) {
      if (tile.label) {
        this.drawCityLabel(ctx, tile);
      }
    }

    this.drawSelectionWave(ctx, opts.selectionReaction, now);
    this.drawCombatEffects(ctx, opts.combatEffects, now);
    this.drawFloatingTexts(ctx, opts.floatingTexts, now);

    ctx.restore();
  }

  /** 方向一地图：预合成的连续地表 + 地物层，其上是网格、选择范围、部队、地名与特效 */
  private renderArtMap(ctx: CanvasRenderingContext2D, opts: RenderOptions, now: number) {
    const art = this.art!;
    this.ensureArtLayers(art, opts.showTerritory);
    const { originX: ox, originY: oy, W, H } = art;
    this.drawLayerVisible(ctx, this.terrainLayer!, ox, oy, W, H);
    if (opts.showSupplyLines) this.drawSupplyOverlay(ctx);
    if (opts.showGrid) this.drawHexGridLines(ctx, "rgba(255, 248, 230, 0.1)");
    this.drawLayerVisible(ctx, this.propsLayer!, ox, oy, W, H);
    if (art.hasLight) { ctx.save(); ctx.translate(ox, oy); art.paintLight(ctx); ctx.restore(); }
    if (art.hasFog) { ctx.save(); ctx.translate(ox, oy); art.paintFog(ctx, now); ctx.restore(); }

    if (opts.selectedCoord) {
      this.drawSelectionRangeOverlay(ctx, opts.selectedCoord, opts.playerFaction, opts.sideScope);
    }
    this.drawHoverAndSelectionRings(ctx, opts.hoveredCoord, opts.selectedCoord, opts.activeAiCoord);

    const airUnits: UnitInstance[] = [];
    const ground = this.units.filter((u) => u.hp > 0 && this.inView(u.q, u.r)).sort((a, b) => axialToPixel(a.q, a.r, BASE_HEX_SIZE).y - axialToPixel(b.q, b.r, BASE_HEX_SIZE).y);
    for (const unit of ground) {
      if (UNIT_DEFS[unit.defId]?.category === "air") {
        airUnits.push(unit);
        continue;
      }
      this.drawUnitCounter(ctx, unit, opts, now, false);
    }
    for (const air of airUnits) this.drawUnitCounter(ctx, air, opts, now, true);

    for (const tile of this.tiles) if (tile.label && this.inView(tile.q, tile.r, BASE_HEX_SIZE * 4)) this.drawArtLabel(ctx, tile);

    this.drawSelectionWave(ctx, opts.selectionReaction, now);
    this.drawCombatEffects(ctx, opts.combatEffects, now);
    this.drawFloatingTexts(ctx, opts.floatingTexts, now);
  }

  /**
   * 只贴底图在屏幕里看得见的那一块；画面缩得越小，用越小的缩小版（每级减半，第一次用到时生成，底图重画后重新生成）。
   * 大地图的底图有两千多万像素，以前每帧整张按最高画质缩放，缩小看全图时一帧要几十毫秒。
   */
  private drawLayerVisible(ctx: CanvasRenderingContext2D, layer: HTMLCanvasElement, ox: number, oy: number, W: number, H: number) {
    const m = ctx.getTransform();
    const scale = Math.hypot(m.a, m.b) || 1;
    // 屏幕四角换回世界坐标，和底图范围求交
    const inv = m.inverse();
    const cw = this.canvas.width, ch = this.canvas.height;
    const xs = [0, cw], ys = [0, ch];
    let vx0 = Infinity, vy0 = Infinity, vx1 = -Infinity, vy1 = -Infinity;
    for (const x of xs) for (const y of ys) {
      const p = inv.transformPoint({ x, y });
      vx0 = Math.min(vx0, p.x); vy0 = Math.min(vy0, p.y); vx1 = Math.max(vx1, p.x); vy1 = Math.max(vy1, p.y);
    }
    // 留一点边，防止震屏时露缝
    const pad = 8 / scale;
    const x0 = Math.max(ox, vx0 - pad), y0 = Math.max(oy, vy0 - pad);
    const x1 = Math.min(ox + W, vx1 + pad), y1 = Math.min(oy + H, vy1 + pad);
    if (x1 <= x0 || y1 <= y0) return;
    // 选一级：这一级每个世界单位的像素数不低于屏幕上的像素数
    let img = layer;
    const mips = this.layerMips.get(layer) ?? [];
    if (mips.length && mips[0].width !== Math.max(1, Math.round(layer.width / 2))) {
      mips.length = 0; // 底图换了尺寸，缩小版作废
    }
    if (this.mipsDirty.has(layer)) {
      this.mipsDirty.delete(layer);
      let src = layer;
      for (const m of mips) {
        const mx = m.getContext("2d")!;
        mx.clearRect(0, 0, m.width, m.height);
        mx.drawImage(src, 0, 0, m.width, m.height);
        src = m;
      }
    }
    let level = 0;
    while (img.width / W / 2 >= scale && img.width > 256) {
      let next = mips[level];
      if (!next) {
        next = document.createElement("canvas");
        next.width = Math.max(1, Math.round(img.width / 2));
        next.height = Math.max(1, Math.round(img.height / 2));
        const nx = next.getContext("2d")!;
        nx.imageSmoothingEnabled = true;
        nx.imageSmoothingQuality = "high";
        nx.drawImage(img, 0, 0, next.width, next.height);
        mips[level] = next;
        this.layerMips.set(layer, mips);
      }
      img = next;
      level++;
    }
    const kx = img.width / W, ky = img.height / H;
    const prevQ = ctx.imageSmoothingQuality;
    ctx.imageSmoothingQuality = "medium";
    ctx.drawImage(img, (x0 - ox) * kx, (y0 - oy) * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0);
    ctx.imageSmoothingQuality = prevQ;
  }

  /**
   * 归属、显示开关或城市繁荣等级变化时重画地表层（领土、国界、城市地基）；
   * 城市科技外观、繁荣等级或地块工事变化时重画地物层（建筑群、工事）。
   */
  private ensureArtLayers(art: MapArt, showTerritory: boolean) {
    const ready = this.artAtlasReady ? "A" : "P";
    const era = this.scene?.era ?? "212";
    // 每一格的外观签名：地表层看归属和城的繁荣等级，地物层看城的科技外观、繁荣等级和工事。地块数组没换就不重算
    if (this.sigTiles !== this.tiles) {
      this.prevTerrainSigs = this.terrainSigs;
      this.prevPropsSigs = this.propsSigs;
      this.terrainSigs = [];
      this.propsSigs = [];
      for (const t of this.tiles) {
        const v = art.isSite(t) ? siteVisual(t, era) : null;
        this.terrainSigs.push(`${t.owner}${v ? `|${v.tier}` : ""}`);
        this.propsSigs.push(`${v ? `${v.tech}|${v.tier}` : ""}${t.structure ? `|${t.structure.kind}${t.structure.faction}` : ""}`);
      }
      this.sigTiles = this.tiles;
    }
    const terrainKey = `${ready}${showTerritory ? 1 : 0}|${this.terrainSigs.join(",")}`;
    const propsKey = `${ready}|${this.propsSigs.join(",")}`;
    const terrainGlobal = `${ready}${showTerritory ? 1 : 0}${this.tiles.length}`;
    const propsGlobal = `${ready}${this.tiles.length}`;
    const make = (prev: HTMLCanvasElement | null) => {
      const c = prev ?? document.createElement("canvas");
      // 纪年征服的大地图：底图按 1 倍画，免得两层缓存吃掉几百兆显存
      const res = art.W * art.H > 2_500_000 ? 1 : ART_RES;
      c.width = Math.ceil(art.W * res);
      c.height = Math.ceil(art.H * res);
      const x = c.getContext("2d")!;
      x.setTransform(res, 0, 0, res, 0, 0);
      return { c, x };
    };
    const paintTerrain = (x: CanvasRenderingContext2D) => {
      if (!this.underLayer) {
        const u = make(null);
        this.groundLayer ??= art.paintGround();
        u.x.drawImage(this.groundLayer, 0, 0);
        art.paintFields(u.x);
        this.underLayer = u.c;
      }
      if (!this.overLayer) {
        // 河流、道路对底下只做普通叠加，先画到透明画布上再整张贴，结果和直接画一样
        const o = make(null);
        art.paintWater(o.x);
        art.paintRoads(o.x);
        this.overLayer = o.c;
      }
      x.drawImage(this.underLayer, 0, 0, art.W, art.H);
      if (showTerritory) art.paintTerritory(x);
      x.drawImage(this.overLayer, 0, 0, art.W, art.H);
      art.paintSettlements(x);
      if (showTerritory) art.paintBorders(x);
      art.paintEdgeFade(x);
    };
    // 一次重画里分几团局部重画时，地物清单只算一次
    let propList: ReturnType<MapArt["buildProps"]> | null = null;
    const paintProps = (x: CanvasRenderingContext2D, near?: Set<string>) => {
      propList ??= art.buildProps();
      for (const p of propList) {
        // 局部重画：只画变化附近几格的地物（没记格子的，例如沿线的地物，照画，反正画在裁剪框外的不生效）
        if (near && p.cx !== undefined && !near.has(`${Math.round(p.cx)},${Math.round(p.cy!)}`)) continue;
        p.draw(x);
      }
      if (this.artAtlasReady) paintLandmarks(art, x, this.scene?.landmarks ?? []);
      art.paintEdgeFade(x);
    };

    if (terrainKey !== this.terrainKey || !this.terrainLayer) {
      const dirty = this.terrainLayer && terrainGlobal === this.terrainGlobal ? this.changedTiles(this.prevTerrainSigs, this.terrainSigs) : null;
      if (dirty && dirty.length && dirty.length <= this.tiles.length * PARTIAL_REPAINT_SHARE) {
        this.repaintRegion(art, this.terrainLayer!, dirty, (x) => paintTerrain(x));
      } else {
        const { c, x } = make(this.terrainLayer);
        this.mipsDirty.add(c);
        x.clearRect(0, 0, art.W, art.H);
        paintTerrain(x);
        this.terrainLayer = c;
      }
      this.terrainKey = terrainKey;
      this.terrainGlobal = terrainGlobal;
    }
    if (propsKey !== this.propsKey || !this.propsLayer) {
      const dirty = this.propsLayer && propsGlobal === this.propsGlobal ? this.changedTiles(this.prevPropsSigs, this.propsSigs) : null;
      if (dirty && dirty.length && dirty.length <= this.tiles.length * PARTIAL_REPAINT_SHARE) {
        this.repaintRegion(art, this.propsLayer!, dirty, (x, near) => paintProps(x, near));
      } else {
        const { c, x } = make(this.propsLayer);
        this.mipsDirty.add(c);
        x.clearRect(0, 0, art.W, art.H);
        paintProps(x);
        this.propsLayer = c;
      }
      this.propsKey = propsKey;
      this.propsGlobal = propsGlobal;
    }
  }

  /** 两份签名里不一样的格子 */
  private changedTiles(prev: string[], next: string[]): HexTile[] {
    if (prev.length !== next.length) return this.tiles.slice();
    const out: HexTile[] = [];
    for (let i = 0; i < next.length; i++) if (prev[i] !== next[i]) out.push(this.tiles[i]);
    return out;
  }

  /**
   * 只重画变化格子附近：把变化的格子按远近分成几团，每团裁出一个方框清掉重画；地物只画离变化格 3 格以内的（高的山、树会伸进框里）。
   * 领土色和国界只在方框外扩一圈的窗口里算（见 mapArt.setWindow），临时画布小，省显存。
   * 画法和整张重画一样（同样的随机种子），所以结果一致，只是快很多。
   */
  private repaintRegion(art: MapArt, layer: HTMLCanvasElement, dirty: HexTile[], paint: (x: CanvasRenderingContext2D, near: Set<string>) => void) {
    const x = layer.getContext("2d")!;
    const pad = art.S * 2;
    // 相距 6 格以内的变化格归成一团
    const groups: HexTile[][] = [];
    for (const t of dirty) {
      const g = groups.find((g) => g.some((d) => hexDistance(d, t) <= 6));
      if (g) g.push(t);
      else groups.push([t]);
    }
    for (const group of groups) {
      const near = new Set<string>();
      for (const t of this.tiles) {
        if (!group.some((d) => hexDistance(d, t) <= 3)) continue;
        const c = art.center(t);
        near.add(`${Math.round(c.x)},${Math.round(c.y)}`);
      }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const t of group) {
        const c = art.center(t);
        x0 = Math.min(x0, c.x - pad); y0 = Math.min(y0, c.y - pad);
        x1 = Math.max(x1, c.x + pad); y1 = Math.max(y1, c.y + pad);
      }
      // 方框对齐整像素，免得框边半透明留下接缝
      x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.ceil(x1); y1 = Math.ceil(y1);
      x.save();
      x.beginPath();
      x.rect(x0, y0, x1 - x0, y1 - y0);
      x.clip();
      x.clearRect(x0, y0, x1 - x0, y1 - y0);
      art.setWindow({ x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 });
      try {
        paint(x, near);
      } finally {
        art.setWindow(null);
        x.restore();
      }
    }
    this.mipsDirty.add(layer);
  }

  /** 补给线开关：沿补给道路画一道淡琥珀色虚线（道路本身已画在地表里） */
  private drawSupplyOverlay(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(242, 184, 48, 0.42)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    for (const [a, b] of this.roadEdges) {
      const p1 = axialToPixel(a.q, a.r, BASE_HEX_SIZE);
      const p2 = axialToPixel(b.q, b.r, BASE_HEX_SIZE);
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  /** 地名牌：城市与据点左侧是势力色盾标（罗马数字为繁荣等级），关键目标描琥珀边 */
  private drawArtLabel(ctx: CanvasRenderingContext2D, tile: HexTile) {
    const art = this.art!;
    const { x, y } = axialToPixel(tile.q, tile.r, BASE_HEX_SIZE);
    const garrisoned = this.unitMap.has(coordKey(tile.q, tile.r));
    const site = art.isSite(tile);
    const key = !!tile.isKeyObjective;
    const text = tile.label!.length > 10 ? tile.label!.slice(0, 10) + "…" : tile.label!;
    const ly = y + (garrisoned ? 40 : site ? BASE_HEX_SIZE * 0.8 : 30);
    ctx.save();
    ctx.font = `700 12px "Microsoft YaHei", "PingFang SC", sans-serif`;
    const w = ctx.measureText(text).width + 14;
    const sw = site ? 16 : 0;
    const gap = site ? 2 : 0;
    const total = sw + gap + w;
    const x0 = x - total / 2;
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    roundRect(ctx, x0 + 1.5, ly - 8, total, 19, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(20, 24, 27, 0.86)";
    roundRect(ctx, x0 + sw + gap, ly - 9, w, 18, 3);
    ctx.fill();
    ctx.strokeStyle = key ? "rgba(242, 184, 48, 0.9)" : "rgba(200, 205, 210, 0.32)";
    ctx.lineWidth = 1;
    ctx.stroke();
    if (site) {
      const fc = art.T.faction[tile.owner] ?? { fill: FACTION_COLORS[tile.owner].primary };
      const tier = siteVisual(tile, this.scene?.era ?? "212").tier;
      const sx = x0, sy = ly - 11;
      const shield = new Path2D();
      shield.moveTo(sx, sy);
      shield.lineTo(sx + sw, sy);
      shield.lineTo(sx + sw, sy + 13);
      shield.lineTo(sx + sw / 2, sy + 22);
      shield.lineTo(sx, sy + 13);
      shield.closePath();
      const g = ctx.createLinearGradient(sx, sy, sx + sw, sy + 22);
      g.addColorStop(0, art.mixHex(fc.fill, "#ffffff", 0.25));
      g.addColorStop(1, art.mixHex(fc.fill, "#000000", 0.35));
      ctx.fillStyle = g;
      ctx.fill(shield);
      ctx.strokeStyle = key ? "#f2b830" : "#c9c4b8";
      ctx.lineWidth = 1.2;
      ctx.stroke(shield);
      ctx.fillStyle = "#f8f3e8";
      ctx.font = `800 ${tier >= 3 ? 8.5 : 10}px Georgia, "Times New Roman", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "#000";
      ctx.shadowBlur = 2;
      ctx.fillText(TIER_NUMERAL[tier], sx + sw / 2, sy + 9);
      ctx.font = `700 12px "Microsoft YaHei", "PingFang SC", sans-serif`;
    }
    ctx.fillStyle = "#f4efe4";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#000";
    ctx.shadowBlur = 3;
    ctx.fillText(text, x0 + sw + gap + w / 2, ly + 0.5);
    ctx.restore();
  }

  private drawBackdropGrid(ctx: CanvasRenderingContext2D, w: number, h: number) {
    ctx.strokeStyle = "rgba(85, 100, 112, 0.08)";
    ctx.lineWidth = 1;
    const step = 48;
    ctx.beginPath();
    for (let x = 0; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  private drawHexTileBase(ctx: CanvasRenderingContext2D, tile: HexTile, opts: RenderOptions) {
    const { x, y } = axialToPixel(tile.q, tile.r, BASE_HEX_SIZE);
    const verts = hexVertices(x, y, BASE_HEX_SIZE);
    const style = TERRAIN_STYLES[tile.terrain];

    ctx.beginPath();
    verts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();

    if (tile.terrain === "river" || tile.terrain === "bridge") {
      const grad = ctx.createRadialGradient(x - 6, y - 6, 4, x, y, BASE_HEX_SIZE);
      grad.addColorStop(0, "#1D4666");
      grad.addColorStop(0.55, style.base);
      grad.addColorStop(1, "#0B1B29");
      ctx.fillStyle = grad;
      ctx.fill();

      // 水纹斜向反光波纹
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = "rgba(130, 195, 240, 0.14)";
      ctx.lineWidth = 1.4;
      for (let row = -20; row <= 22; row += 12) {
        ctx.beginPath();
        ctx.moveTo(x - 28, y + row);
        ctx.quadraticCurveTo(x - 6, y + row - 4, x + 28, y + row + 2);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // 世征4立体浮雕地形渐层 + 废土微地貌纹理
      const relief = ctx.createLinearGradient(x - 30, y - 34, x + 30, y + 34);
      relief.addColorStop(0, style.accent);
      relief.addColorStop(0.52, style.base);
      relief.addColorStop(1, "#181C1E");
      ctx.fillStyle = relief;
      ctx.fill();

      if (this.grainPattern) {
        ctx.fillStyle = this.grainPattern;
        ctx.fill();
      }

      // 荒原/废墟随机感弹坑与废土裂缝细节（确定性哈希，无闪烁）
      const hash = Math.abs((tile.q * 73856093) ^ (tile.r * 19349663));
      if (tile.terrain === "plains" && hash % 4 === 0) {
        ctx.fillStyle = "rgba(14, 17, 18, 0.35)";
        ctx.beginPath();
        ctx.ellipse(x + ((hash % 18) - 9), y + (((hash >> 3) % 14) - 7), 7, 4, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(95, 102, 92, 0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // 100% 全图归属着色（含河道与桥梁微调染色，彻底消除无主之地）
    if (opts.showTerritory && tile.owner !== "neutral") {
      ctx.save();
      if (tile.terrain === "river" || tile.terrain === "bridge") {
        ctx.globalAlpha = 0.45;
      }
      ctx.fillStyle = FACTION_COLORS[tile.owner].territoryFill;
      ctx.fill();
      ctx.restore();
    }
  }

  private drawSupplyRoads(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const [a, b] of this.roadEdges) {
      const p1 = axialToPixel(a.q, a.r, BASE_HEX_SIZE);
      const p2 = axialToPixel(b.q, b.r, BASE_HEX_SIZE);

      // 路基阴影边坡
      ctx.strokeStyle = "#14181A";
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // 战前磨损沥青路面
      ctx.strokeStyle = "#4A4E52";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // 路肩高光边线
      ctx.strokeStyle = "rgba(155, 165, 172, 0.22)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // 褪色黄色道路中线
      ctx.strokeStyle = "rgba(222, 186, 104, 0.42)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  private drawTerritoryBorders(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.lineCap = "round";
    const edgeToNeighbor: Array<{ v0: number; v1: number; dq: number; dr: number }> = [
      { v0: 0, v1: 1, dq: 1, dr: 0 },
      { v0: 1, v1: 2, dq: 0, dr: 1 },
      { v0: 2, v1: 3, dq: -1, dr: 1 },
      { v0: 3, v1: 4, dq: -1, dr: 0 },
      { v0: 4, v1: 5, dq: 0, dr: -1 },
      { v0: 5, v1: 0, dq: 1, dr: -1 },
    ];

    for (const tile of this.tiles) {
      if (tile.owner === "neutral") continue;
      const { x, y } = axialToPixel(tile.q, tile.r, BASE_HEX_SIZE);
      const verts = hexVertices(x, y, BASE_HEX_SIZE - 1.5);
      for (const e of edgeToNeighbor) {
        const nb = this.tileMap.get(coordKey(tile.q + e.dq, tile.r + e.dr));
        if (!nb || nb.owner !== tile.owner) {
          // 世征4双层国界描边：外深底衬 + 内亮势力边界
          ctx.strokeStyle = "rgba(10, 14, 18, 0.72)";
          ctx.lineWidth = 4.6;
          ctx.beginPath();
          ctx.moveTo(verts[e.v0].x, verts[e.v0].y);
          ctx.lineTo(verts[e.v1].x, verts[e.v1].y);
          ctx.stroke();

          ctx.strokeStyle = FACTION_COLORS[tile.owner].border;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(verts[e.v0].x, verts[e.v0].y);
          ctx.lineTo(verts[e.v1].x, verts[e.v1].y);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  private drawHexGridLines(ctx: CanvasRenderingContext2D, color = "rgba(180, 198, 212, 0.13)") {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    // 看得见的格子拼成一条路径，一次描完
    ctx.beginPath();
    for (const tile of this.tiles) {
      if (!this.inView(tile.q, tile.r, BASE_HEX_SIZE)) continue;
      const { x, y } = axialToPixel(tile.q, tile.r, BASE_HEX_SIZE);
      const verts = hexVertices(x, y, BASE_HEX_SIZE);
      verts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawSelectionRangeOverlay(
    ctx: CanvasRenderingContext2D,
    selected: AxialCoord,
    playerFaction: ScenarioDef["playerFaction"],
    sideScope?: SideScope
  ) {
    const unit = this.unitMap.get(coordKey(selected.q, selected.r));
    if (!unit) return;
    const def = UNIT_DEFS[unit.defId];
    if (!def) return;

    const showControls = unit.faction === playerFaction && !unit.acted;
    const reachable =
      showControls && !unit.hasMoved ? getReachableHexes(unit, this.tileMap, this.units, sideScope ?? playerFaction) : new Map();

    ctx.save();
    for (const [k] of reachable) {
      const tile = this.tileMap.get(k);
      if (!tile) continue;
      const { x, y } = axialToPixel(tile.q, tile.r, BASE_HEX_SIZE);
      const verts = hexVertices(x, y, BASE_HEX_SIZE - 2);
      ctx.beginPath();
      verts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = "rgba(71, 229, 255, 0.14)";
      ctx.fill();
      ctx.strokeStyle = "rgba(71, 229, 255, 0.6)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    if (!unit.acted) {
      for (const enemy of this.units) {
        const foe = sideScope ? canEngage(sideScope, enemy.faction, unit.faction) : !sameSide(enemy.faction, unit.faction, playerFaction);
        if (enemy.hp <= 0 || !foe || enemy.dormant) continue;
        const d = hexDistance(selected, enemy);
        if (d < def.rangeMin || d > effectiveRange(unit)) continue;
        const { x, y } = axialToPixel(enemy.q, enemy.r, BASE_HEX_SIZE);
        const verts = hexVertices(x, y, BASE_HEX_SIZE - 2);
        ctx.beginPath();
        verts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fillStyle = "rgba(255, 123, 46, 0.25)";
        ctx.fill();
        ctx.strokeStyle = PALETTE.emberWarm;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.strokeStyle = "#FFD166";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y, 24, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawHoverAndSelectionRings(
    ctx: CanvasRenderingContext2D,
    hovered: AxialCoord | null,
    selected: AxialCoord | null,
    activeAi: AxialCoord | null
  ) {
    if (hovered) {
      const tile = this.tileMap.get(coordKey(hovered.q, hovered.r));
      if (tile) {
        const { x, y } = axialToPixel(tile.q, tile.r, BASE_HEX_SIZE);
        const verts = hexVertices(x, y, BASE_HEX_SIZE - 1.5);
        ctx.save();
        ctx.beginPath();
        verts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.strokeStyle = "rgba(230, 236, 239, 0.58)";
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }
    }

    if (selected) {
      const tile = this.tileMap.get(coordKey(selected.q, selected.r));
      if (tile) {
        const { x, y } = axialToPixel(tile.q, tile.r, BASE_HEX_SIZE);
        const verts = hexVertices(x, y, BASE_HEX_SIZE - 2);
        ctx.save();
        ctx.beginPath();
        verts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.strokeStyle = PALETTE.techCyan;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
    }

    if (activeAi) {
      const tile = this.tileMap.get(coordKey(activeAi.q, activeAi.r));
      if (tile) {
        const { x, y } = axialToPixel(tile.q, tile.r, BASE_HEX_SIZE);
        const verts = hexVertices(x, y, BASE_HEX_SIZE - 2);
        ctx.save();
        ctx.beginPath();
        verts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.strokeStyle = PALETTE.emberWarm;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawTerrainProps(ctx: CanvasRenderingContext2D, tile: HexTile) {
    const { x, y } = axialToPixel(tile.q, tile.r, BASE_HEX_SIZE);
    ctx.save();

    if (tile.terrain === "mountain") {
      // 世征4风格立体岩石山脉：明暗山脊面 + 花岗岩高光 + 散落碎岩
      ctx.fillStyle = "rgba(6, 9, 11, 0.58)";
      ctx.beginPath();
      ctx.ellipse(x + 4, y + 14, 27, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // 后侧次峰
      ctx.fillStyle = "#454A40";
      ctx.beginPath();
      ctx.moveTo(x - 24, y + 11);
      ctx.lineTo(x - 10, y - 14);
      ctx.lineTo(x + 2, y + 11);
      ctx.closePath();
      ctx.fill();

      // 主峰受光坡（左斜）
      ctx.fillStyle = "#696F60";
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 13);
      ctx.lineTo(x + 1, y - 22);
      ctx.lineTo(x + 3, y + 13);
      ctx.closePath();
      ctx.fill();

      // 主峰背阴陡壁（右斜）
      ctx.fillStyle = "#2E332B";
      ctx.beginPath();
      ctx.moveTo(x + 1, y - 22);
      ctx.lineTo(x + 22, y + 13);
      ctx.lineTo(x + 3, y + 13);
      ctx.closePath();
      ctx.fill();

      // 山脊霜灰高光线
      ctx.strokeStyle = "rgba(182, 190, 174, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 4);
      ctx.lineTo(x + 1, y - 22);
      ctx.lineTo(x + 10, y - 5);
      ctx.stroke();

      // 前缘小岩丘
      ctx.fillStyle = "#52584B";
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 15);
      ctx.lineTo(x + 19, y - 4);
      ctx.lineTo(x + 28, y + 15);
      ctx.closePath();
      ctx.fill();
    } else if (tile.terrain === "forest") {
      // 废土变异针叶/荒林丛：多层错落暗橄榄冠层 + 枯木高光
      const trees = [
        { dx: -15, dy: -4, r: 9.5, shade: "#253D2C", hi: "#385B40" },
        { dx: 12, dy: -5, r: 10.5, shade: "#203727", hi: "#32523A" },
        { dx: -6, dy: 8, r: 10, shade: "#294430", hi: "#42684B" },
        { dx: 10, dy: 9, r: 8.5, shade: "#1D3123", hi: "#2D4B34" },
        { dx: 0, dy: -11, r: 9, shade: "#2C4834", hi: "#466E50" },
      ];
      for (const tr of trees) {
        ctx.fillStyle = "rgba(4, 7, 6, 0.55)";
        ctx.beginPath();
        ctx.ellipse(x + tr.dx + 3, y + tr.dy + 6, tr.r * 0.95, tr.r * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = tr.shade;
        ctx.beginPath();
        ctx.arc(x + tr.dx, y + tr.dy, tr.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = tr.hi;
        ctx.beginPath();
        ctx.arc(x + tr.dx - 2.2, y + tr.dy - 2.4, tr.r * 0.56, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (tile.terrain === "ruins") {
      // 等距立体战前水泥废墟群（断壁窗口 + 外露钢筋感 + 瓦砾阴影）
      const blocks = [
        { dx: -17, dy: -11, w: 13, h: 17, broken: true },
        { dx: 1, dy: -15, w: 15, h: 22, broken: false },
        { dx: -8, dy: 3, w: 17, h: 12, broken: true },
      ];
      for (const b of blocks) {
        ctx.fillStyle = "rgba(6, 8, 10, 0.62)";
        ctx.fillRect(x + b.dx + 4, y + b.dy + 5, b.w, b.h);

        // 建筑受光左侧壁
        ctx.fillStyle = "#626970";
        ctx.fillRect(x + b.dx, y + b.dy, b.w, b.h);
        // 右侧背阴立面
        ctx.fillStyle = "#3B4147";
        ctx.fillRect(x + b.dx + b.w * 0.56, y + b.dy, b.w * 0.44, b.h);

        // 顶部锯齿断壁
        if (b.broken) {
          ctx.fillStyle = "#777F87";
          ctx.fillRect(x + b.dx + 1, y + b.dy - 2, 4, 3);
          ctx.fillRect(x + b.dx + b.w - 6, y + b.dy - 3, 4, 4);
        }

        // 战损黑洞窗口
        ctx.fillStyle = "#1B1F23";
        for (let wy = 4; wy < b.h - 4; wy += 5) {
          ctx.fillRect(x + b.dx + 2.5, y + b.dy + wy, 3, 2.5);
          if (b.w > 13) {
            ctx.fillRect(x + b.dx + 9, y + b.dy + wy, 3, 2.5);
          }
        }

        ctx.strokeStyle = "#202428";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + b.dx, y + b.dy, b.w, b.h);
      }
    } else if (tile.terrain === "bridge") {
      // 铆接钢桁架军事浮桥
      ctx.fillStyle = "rgba(4, 10, 16, 0.78)";
      ctx.fillRect(x - 27, y - 2, 54, 16);
      ctx.fillStyle = "#5B636B";
      ctx.fillRect(x - 28, y - 8, 56, 15);
      ctx.fillStyle = "#3E454B";
      ctx.fillRect(x - 28, y - 5, 56, 9);
      ctx.strokeStyle = "#9BA5AD";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x - 28, y - 8, 56, 15);
      // 钢梁桁架斜撑
      ctx.strokeStyle = "#7D8790";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let bx = -24; bx <= 16; bx += 10) {
        ctx.moveTo(x + bx, y - 8);
        ctx.lineTo(x + bx + 5, y + 7);
        ctx.lineTo(x + bx + 10, y - 8);
      }
      ctx.stroke();
    } else if (tile.terrain === "shelter" || tile.terrain === "city") {
      ctx.fillStyle = "rgba(5, 8, 10, 0.65)";
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 14, 25, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      const landmarkImg = this.assets.landmarks[tile.terrain];
      if (landmarkImg) {
        const size = tile.terrain === "shelter" ? 66 : 62;
        ctx.drawImage(landmarkImg, x - size / 2, y - size / 2 - 4, size, size);
      } else {
        ctx.fillStyle = "#5D656D";
        ctx.fillRect(x - 16, y - 11, 32, 22);
      }

      const fColor = FACTION_COLORS[tile.owner];
      ctx.strokeStyle = "#E6ECEF";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 17, y - 2);
      ctx.lineTo(x + 17, y - 24);
      ctx.stroke();

      ctx.fillStyle = fColor.primary;
      ctx.beginPath();
      ctx.moveTo(x + 17, y - 24);
      ctx.lineTo(x + 30, y - 19);
      ctx.lineTo(x + 17, y - 14);
      ctx.closePath();
      ctx.fill();

      if (tile.isKeyObjective) {
        const glowColor =
          tile.owner === "alliance" ? "rgba(59, 209, 111, 0.85)" : "rgba(255, 132, 46, 0.9)";
        const glow = ctx.createRadialGradient(x + 17, y - 24, 1, x + 17, y - 24, 13);
        glow.addColorStop(0, glowColor);
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x + 17, y - 24, 13, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawUnitCounter(
    ctx: CanvasRenderingContext2D,
    unit: UnitInstance,
    opts: RenderOptions,
    now: number,
    isAir: boolean
  ) {
    const def = UNIT_DEFS[unit.defId];
    if (!def) return;
    const basePos = axialToPixel(unit.q, unit.r, BASE_HEX_SIZE);
    let x = basePos.x;
    let y = basePos.y;
    let rot = 0;
    let scaleX = 1;
    let scaleY = 1;

    // 1. 全兵种纯视觉点击动作反应（无文字：步兵立正敬礼跃动、装甲重坦悬挂震动/扫塔、火炮昂首仰角校炮、防空雷达回转、飞艇升空脉冲）
    if (opts.selectionReaction && opts.selectionReaction.uid === unit.uid) {
      const age = now - opts.selectionReaction.createdAt;
      if (age < 460) {
        const p = age / 460;
        const pulse = Math.sin(p * Math.PI);
        if (def.category === "infantry") {
          // 步兵干脆两段式立正敬礼小跃 + 枪身微扬
          const beat = p < 0.5 ? Math.sin(p * 2 * Math.PI) : Math.sin((p - 0.5) * 2 * Math.PI) * 0.55;
          y -= beat * 7.5;
          scaleY = 1 + beat * 0.1;
          scaleX = 1 - beat * 0.04;
          rot = -beat * 0.08;
        } else if (def.category === "armor") {
          // 坦克/装甲车：底盘低沉启动压缩回弹 + 柴油震颤
          x += Math.sin(age * 0.09) * 2.2 * (1 - p);
          y -= pulse * 3;
          scaleX = 1 + pulse * 0.07;
          scaleY = 1 - pulse * 0.06;
        } else if (def.category === "aa_special") {
          // 防空/特种机械：高射炮塔快速左右扫掠校准
          rot = Math.sin(p * Math.PI * 3) * 0.12 * (1 - p);
          y -= pulse * 3.5;
        } else if (def.category === "artillery") {
          // 火炮/迫击炮：炮架后坐微蹲并抬升炮管仰角
          rot = -pulse * 0.16;
          y += pulse * 1.8;
          scaleX = 1 + pulse * 0.05;
        } else if (def.category === "air") {
          // 浮空战列舰 / 战机 / 扑翼机：引擎推进抬升悬浮高度并微仰首
          y -= pulse * 8.5;
          rot = -pulse * 0.06;
          scaleX = 1 + pulse * 0.04;
          scaleY = 1 + pulse * 0.04;
        } else if (def.category === "naval") {
          // 海军舰艇：舰艏吃水微仰摇摆
          y -= pulse * 2.5;
          rot = Math.sin(p * Math.PI * 2) * 0.05;
        }
      }
    }

    // 2. 攻击开火瞬间模型前冲/后坐力反馈（如坦克开火前冲、火炮后坐）
    for (const fx of opts.combatEffects) {
      if (fx.attackerUid !== unit.uid) continue;
      const age = now - fx.createdAt;
      if (age < 260) {
        const p2 = axialToPixel(fx.to.q, fx.to.r, BASE_HEX_SIZE);
        const dx = p2.x - basePos.x;
        const dy = p2.y - basePos.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const thrust = Math.sin((age / 260) * Math.PI) * (fx.kind === "armor" ? 7 : fx.kind === "artillery" ? -5 : 4);
        x += (dx / len) * thrust;
        y += (dy / len) * thrust;
      }
    }

    const isSelected = opts.selectedCoord && opts.selectedCoord.q === unit.q && opts.selectedCoord.r === unit.r;
    const fColor = FACTION_COLORS[unit.faction];
    // 方向一兵牌：与地图领土同一套势力色
    const fc = this.art?.T.faction[unit.faction] ?? { fill: fColor.primary, line: fColor.border, dark: fColor.badgeBg };
    const gold = PALETTE.goldMedal;
    // 本回合已经不能再行动的我方部队整体变灰（敌军不变）
    const spent =
      unit.faction === opts.playerFaction ? (opts.readyUids ? !opts.readyUids.has(unit.uid) : unit.acted) : unit.acted;
    const bx0 = basePos.x;
    const by0 = basePos.y;

    ctx.save();
    if (spent) ctx.filter = "grayscale(0.85) brightness(0.72)";

    // 落地阴影：空中单位的影子落在地面并偏后
    ctx.fillStyle = isAir ? "rgba(5, 8, 10, 0.4)" : "rgba(5, 8, 10, 0.5)";
    ctx.beginPath();
    if (isAir) ctx.ellipse(bx0 + 12, by0 + 20, 22, 8, -0.15, 0, Math.PI * 2);
    else ctx.ellipse(bx0 + 3, by0 + 15, 24, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 金属底座 + 势力色圈；特种精英多一道金圈
    if (!isAir) {
      const plate = ctx.createLinearGradient(bx0, by0 + 3, bx0, by0 + 20);
      plate.addColorStop(0, "#4a545b");
      plate.addColorStop(0.5, "#2a3034");
      plate.addColorStop(1, "#15191c");
      ctx.fillStyle = plate;
      ctx.beginPath();
      ctx.ellipse(bx0, by0 + 12, 23, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = fc.fill;
    ctx.lineWidth = isSelected ? 3 : 2.2;
    if (isAir) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(bx0, by0 + 11, 23, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(bx0, by0 + 10, 21, 7.4, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    if (def.isElite) {
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(bx0, by0 + 11, 26.5, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const uy = isAir ? y - 12 : y - 3;

    const sprite = this.assets.units[unit.art ?? unit.defId] ?? this.assets.units[unit.defId];
    if (sprite) {
      const spriteSize = isAir ? 64 : def.category === "infantry" ? 56 : 60;
      ctx.save();
      ctx.translate(x, uy);
      if (rot !== 0) ctx.rotate(rot);
      // 玩家和友军朝右，敌军朝左
      ctx.scale((sameSide(unit.faction, opts.playerFaction, opts.playerFaction) ? 1 : -1) * scaleX, scaleY);
      ctx.drawImage(sprite, -spriteSize / 2, -spriteSize / 2, spriteSize, spriteSize);
      ctx.restore();
    } else {
      this.drawUnitSilhouette(ctx, x, uy, def.category, fColor.primary, fColor.border);
    }

    // 血条：底座前缘，按剩余血量变色，五格刻度
    const barW = 34;
    const barH = 4;
    const bx = bx0 - barW / 2 + 4;
    const by = by0 + 21;
    ctx.fillStyle = "rgba(10, 12, 14, 0.9)";
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    const hpRatio = Math.max(0, Math.min(1, unit.hp / unit.maxHp));
    ctx.fillStyle = hpRatio > 0.6 ? "#9ccf6a" : hpRatio > 0.3 ? "#f2b830" : "#e0573f";
    ctx.fillRect(bx, by, barW * hpRatio, barH);
    ctx.fillStyle = "rgba(10, 12, 14, 0.7)";
    for (let seg = 1; seg < 5; seg++) ctx.fillRect(bx + (barW * seg) / 5, by, 1, barH);

    // 血条左端的势力小盾
    const sx = bx - 9;
    const sy = by - 4;
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy);
    ctx.lineTo(sx + 5, sy);
    ctx.lineTo(sx + 5, sy + 7);
    ctx.lineTo(sx, sy + 11);
    ctx.lineTo(sx - 5, sy + 7);
    ctx.closePath();
    ctx.fillStyle = fc.fill;
    ctx.fill();
    ctx.strokeStyle = def.isElite ? gold : "#d8d2c4";
    ctx.lineWidth = 1;
    ctx.stroke();

    // 老兵星 / 精英等级：血条右侧的金色小星
    const stars = def.isElite ? Math.min(3, unit.eliteLevel ?? 1) : Math.min(3, unit.veterancy);
    ctx.fillStyle = gold;
    for (let s = 0; s < stars; s++) this.drawStar(ctx, bx + barW + 6 + s * 7, by + 2, 3.2);

    // 内应：右上角一面小白旗，表示倒戈前按兵不动、双方都不能攻击
    if (unit.dormant) {
      const fx0 = bx0 + 16;
      const fy0 = uy - 30;
      ctx.strokeStyle = "#d8d2c4";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(fx0, fy0);
      ctx.lineTo(fx0, fy0 + 18);
      ctx.stroke();
      ctx.fillStyle = "#f4f1e8";
      ctx.beginPath();
      ctx.moveTo(fx0 + 0.7, fy0);
      ctx.lineTo(fx0 + 12, fy0 + 2);
      ctx.lineTo(fx0 + 10, fy0 + 5);
      ctx.lineTo(fx0 + 12, fy0 + 8);
      ctx.lineTo(fx0 + 0.7, fy0 + 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(10, 12, 14, 0.6)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // 将领：左上角金边头像章 + 军衔星
    if (unit.generalId && GENERAL_DEFS[unit.generalId]) {
      const gen = GENERAL_DEFS[unit.generalId];
      const px = bx0 - 22;
      const py = uy - 22;
      ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
      ctx.beginPath();
      ctx.arc(px + 1.5, py + 2.5, 13, 0, Math.PI * 2);
      ctx.fill();
      const ring = ctx.createLinearGradient(px - 13, py - 13, px + 13, py + 13);
      ring.addColorStop(0, "#f6d77e");
      ring.addColorStop(1, "#7c5a1a");
      ctx.fillStyle = ring;
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, 11, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = fc.dark;
      ctx.fillRect(px - 11, py - 11, 22, 22);
      const por = this.portraitOf(unit.generalId);
      if (por) {
        ctx.drawImage(por, px - 11, py - 11, 22, 22);
      } else {
        ctx.fillStyle = "#f3ead6";
        ctx.font = "800 11px 'Microsoft YaHei', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(gen.name.slice(0, 1), px, py + 0.5);
      }
      ctx.restore();
      ctx.fillStyle = gold;
      this.drawStar(ctx, px + 10, py + 9, 4.2);
    }

    ctx.restore();

    const mark = opts.objectiveMarks?.get(unit.uid);
    if (mark) this.drawObjectiveMark(ctx, mark, bx0, by0, uy, isAir);
  }

  /** 目标部队的标记：底座外一圈目标色（次要目标虚线），头顶一枚标签；点名的目标写“保护/撤离/击杀”，成群的只画图标 */
  private drawObjectiveMark(ctx: CanvasRenderingContext2D, mark: ObjectiveMark, bx0: number, by0: number, uy: number, isAir: boolean) {
    const color = MARK_COLORS[mark.kind];
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = mark.named ? 2.6 : 1.8;
    ctx.shadowColor = color;
    ctx.shadowBlur = mark.named ? 8 : 4;
    if (mark.optional || isAir) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(bx0, by0 + 11, 30, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;

    const cy = uy - 42;
    const icon = (x: number, y: number, r: number) => {
      ctx.strokeStyle = "#fff";
      ctx.fillStyle = "#fff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (mark.kind === "eliminate") {
        // 准星
        ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
        ctx.moveTo(x - r, y); ctx.lineTo(x - r * 0.3, y);
        ctx.moveTo(x + r * 0.3, y); ctx.lineTo(x + r, y);
        ctx.moveTo(x, y - r); ctx.lineTo(x, y - r * 0.3);
        ctx.moveTo(x, y + r * 0.3); ctx.lineTo(x, y + r);
        ctx.stroke();
      } else if (mark.kind === "protect") {
        // 盾
        ctx.moveTo(x - r * 0.8, y - r * 0.75);
        ctx.lineTo(x + r * 0.8, y - r * 0.75);
        ctx.lineTo(x + r * 0.8, y + r * 0.1);
        ctx.lineTo(x, y + r);
        ctx.lineTo(x - r * 0.8, y + r * 0.1);
        ctx.closePath();
        ctx.fill();
      } else {
        // 撤离箭头
        ctx.moveTo(x - r, y - r * 0.3); ctx.lineTo(x + r * 0.1, y - r * 0.3); ctx.lineTo(x + r * 0.1, y - r * 0.85);
        ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.1, y + r * 0.85); ctx.lineTo(x + r * 0.1, y + r * 0.3);
        ctx.lineTo(x - r, y + r * 0.3); ctx.closePath();
        ctx.fill();
      }
    };

    if (mark.named) {
      const label = objectiveMarkLabel(mark.kind) + (mark.optional ? "·次要" : "");
      ctx.font = "800 14px 'Microsoft YaHei', sans-serif";
      const tw = ctx.measureText(label).width;
      const w = tw + 30;
      const h = 21;
      const x0 = bx0 - w / 2;
      ctx.fillStyle = "rgba(8, 10, 12, 0.88)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      roundRect(ctx, x0, cy - h / 2, w, h, 8);
      ctx.fill();
      ctx.stroke();
      // 指向兵牌的小尖角
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(bx0 - 4, cy + h / 2);
      ctx.lineTo(bx0 + 4, cy + h / 2);
      ctx.lineTo(bx0, cy + h / 2 + 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x0 + 11, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      icon(x0 + 11, cy, 5.2);
      ctx.fillStyle = "#f4f1e8";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x0 + 22, cy + 0.5);
    } else {
      ctx.fillStyle = color;
      ctx.strokeStyle = "rgba(8, 10, 12, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bx0, cy + 6, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      icon(bx0, cy + 6, 5);
    }
    ctx.restore();
  }

  private drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
    }
    ctx.closePath();
    ctx.fill();
  }

  private drawSelectionWave(
    ctx: CanvasRenderingContext2D,
    reaction: SelectionReaction | null,
    now: number
  ) {
    if (!reaction) return;
    const age = now - reaction.createdAt;
    if (age > 460) return;

    const { x, y } = axialToPixel(reaction.q, reaction.r, BASE_HEX_SIZE);
    const p = age / 460;
    const alpha = 1 - p;

    ctx.save();
    // 通用战术扩散声呐波纹
    ctx.strokeStyle = `rgba(71, 229, 255, ${alpha * 0.85})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 18 + p * 20, 7.5 + p * 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 分兵种纯图形专属动作特效（彻底移除文字提示）
    if (reaction.category === "infantry") {
      // 步兵敬礼微光护腕闪烁 + 上扬双翼战术V徽
      const armY = y - 22 - Math.sin(p * Math.PI) * 7;
      ctx.strokeStyle = `rgba(110, 255, 165, ${alpha})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - 10, armY + 4);
      ctx.lineTo(x, armY - 3);
      ctx.lineTo(x + 10, armY + 4);
      ctx.stroke();
    } else if (reaction.category === "armor") {
      // 坦克/装甲车尾气白烟团喷出
      for (let i = 0; i < 3; i++) {
        const puffX = x - 18 - i * 6 - p * 12;
        const puffY = y + 4 - i * 3 - p * 10;
        ctx.fillStyle = `rgba(185, 195, 204, ${alpha * (0.48 - i * 0.12)})`;
        ctx.beginPath();
        ctx.arc(puffX, puffY, 3.5 + p * 5 + i * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (reaction.category === "aa_special") {
      // 防空车：旋转雷达锁定括弧
      const rRad = 22 + Math.sin(p * Math.PI) * 5;
      ctx.strokeStyle = `rgba(255, 184, 72, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 4, rRad, -0.5 + p * 1.2, 0.5 + p * 1.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y - 4, rRad, Math.PI - 0.5 + p * 1.2, Math.PI + 0.5 + p * 1.2);
      ctx.stroke();
    } else if (reaction.category === "artillery") {
      // 火炮：炮口装填校验准星圆环
      ctx.strokeStyle = `rgba(242, 184, 48, ${alpha})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x, y - 5, 24 - p * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (reaction.category === "air") {
      // 飞艇：螺旋桨双道气浪尾迹
      ctx.strokeStyle = `rgba(165, 232, 255, ${alpha * 0.8})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x - 16 - p * 10, y - 14, 10 + p * 6, 2.3, 4.0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x - 22 - p * 12, y - 14, 14 + p * 8, 2.4, 3.9);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawUnitSilhouette(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    category: UnitCategory,
    fill: string,
    stroke: string
  ) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = "#0F1316";
    ctx.lineWidth = 2;

    if (category === "infantry") {
      const offsets = [-8, 0, 8];
      for (const ox of offsets) {
        const oy = ox === 0 ? -2 : 2;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy - 7, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(x + ox - 3.5, y + oy - 3, 7, 10);
        ctx.strokeRect(x + ox - 3.5, y + oy - 3, 7, 10);
      }
    } else if (category === "armor") {
      ctx.beginPath();
      ctx.roundRect(x - 15, y - 5, 28, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 5, y - 6);
      ctx.lineTo(x + 20, y - 9);
      ctx.stroke();
    } else if (category === "artillery") {
      ctx.fillRect(x - 10, y - 1, 20, 9);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x - 2, y);
      ctx.lineTo(x + 15, y - 15);
      ctx.stroke();
    } else if (category === "aa_special") {
      ctx.fillRect(x - 14, y - 2, 26, 10);
      ctx.strokeRect(x - 14, y - 2, 26, 10);
    } else if (category === "air") {
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 22, 9.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (category === "naval") {
      ctx.beginPath();
      ctx.moveTo(x - 24, y + 6);
      ctx.lineTo(x + 20, y + 6);
      ctx.lineTo(x + 26, y - 2);
      ctx.lineTo(x - 20, y - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(x - 8, y - 10, 14, 8);
      ctx.strokeRect(x - 8, y - 10, 14, 8);
    }
  }

  private drawCityLabel(ctx: CanvasRenderingContext2D, tile: HexTile) {
    if (!tile.label) return;
    const { x, y } = axialToPixel(tile.q, tile.r, BASE_HEX_SIZE);
    const fColor = FACTION_COLORS[tile.owner];

    ctx.save();
    ctx.font = "bold 11px 'Microsoft YaHei', sans-serif";
    const textW = ctx.measureText(tile.label).width;
    const boxW = textW + 16;
    const boxH = 18;
    const bx = x - boxW / 2;
    const by = y + 25;

    ctx.fillStyle = "rgba(15, 19, 23, 0.94)";
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = tile.isKeyObjective ? PALETTE.goldMedal : fColor.border;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx, by, boxW, boxH);

    ctx.fillStyle = PALETTE.textPrimary;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tile.label, x, by + boxH / 2 + 0.5);
    ctx.restore();
  }

  private drawCombatEffects(ctx: CanvasRenderingContext2D, effects: CombatEffect[], now: number) {
    if (effects.length === 0) return;
    ctx.save();

    for (const fx of effects) {
      const age = now - fx.createdAt;
      if (age > 780) continue;

      const p1 = axialToPixel(fx.from.q, fx.from.r, BASE_HEX_SIZE);
      const p2 = axialToPixel(fx.to.q, fx.to.r, BASE_HEX_SIZE);
      const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);

      // 分兵种专属攻击发射与弹道特效
      if (fx.kind === "infantry") {
        // 步兵三连发快速枪口焰与高速曳光弹束
        if (age <= 260) {
          for (let b = 0; b < 3; b++) {
            const bt = (age - b * 55) / 140;
            if (bt < 0 || bt > 1) continue;
            const spread = (b - 1) * 5;
            const ox = -Math.sin(ang) * spread;
            const oy = Math.cos(ang) * spread;
            const sx = p1.x + ox + (p2.x - p1.x) * Math.max(0, bt - 0.3);
            const sy = p1.y + oy + (p2.y - p1.y) * Math.max(0, bt - 0.3);
            const ex = p1.x + ox + (p2.x - p1.x) * bt;
            const ey = p1.y + oy + (p2.y - p1.y) * bt;
            ctx.strokeStyle = "#FFE380";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
          }
          // 枪口闪光
          if (age < 130) {
            ctx.fillStyle = "rgba(255, 224, 120, 0.85)";
            ctx.beginPath();
            ctx.arc(p1.x + Math.cos(ang) * 18, p1.y + Math.sin(ang) * 18, 6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (fx.kind === "armor") {
        // 坦克主炮：大团扇形炮口焰 + 高速穿甲弹直贯目标
        if (age < 150) {
          const mAlpha = 1 - age / 150;
          const mx = p1.x + Math.cos(ang) * 22;
          const my = p1.y + Math.sin(ang) * 22;
          const mGrad = ctx.createRadialGradient(mx, my, 1, mx, my, 16);
          mGrad.addColorStop(0, `rgba(255, 250, 210, ${mAlpha})`);
          mGrad.addColorStop(0.5, `rgba(255, 140, 40, ${mAlpha * 0.9})`);
          mGrad.addColorStop(1, "rgba(255, 80, 20, 0)");
          ctx.fillStyle = mGrad;
          ctx.beginPath();
          ctx.arc(mx, my, 16, 0, Math.PI * 2);
          ctx.fill();
        }
        if (age <= 200) {
          const t = Math.min(1, age / 170);
          const cx = p1.x + (p2.x - p1.x) * t;
          const cy = p1.y + (p2.y - p1.y) * t;
          ctx.strokeStyle = "#FFF0A8";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(p1.x + (p2.x - p1.x) * Math.max(0, t - 0.35), p1.y + (p2.y - p1.y) * Math.max(0, t - 0.35));
          ctx.lineTo(cx, cy);
          ctx.stroke();
        }
      } else if (fx.kind === "aa") {
        // 四联防空车：四道高速交替防空曳光连射
        if (age <= 280) {
          for (let b = 0; b < 4; b++) {
            const bt = (age - b * 45) / 150;
            if (bt < 0 || bt > 1) continue;
            const spread = (b - 1.5) * 4;
            const ox = -Math.sin(ang) * spread;
            const oy = Math.cos(ang) * spread;
            ctx.strokeStyle = "#FF6A5E";
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(p1.x + ox + (p2.x - p1.x) * Math.max(0, bt - 0.25), p1.y + oy + (p2.y - p1.y) * Math.max(0, bt - 0.25));
            ctx.lineTo(p1.x + ox + (p2.x - p1.x) * bt, p1.y + oy + (p2.y - p1.y) * bt);
            ctx.stroke();
          }
        }
      } else if (fx.kind === "melee") {
        // 变种人/狂兽/缝合怪近战扑击：猩红三道利爪撕裂弧线
        if (age <= 240) {
          const mt = Math.min(1, age / 170);
          const alpha = Math.max(0, 1 - age / 240);
          ctx.lineCap = "round";
          for (let c = -1; c <= 1; c++) {
            const perpX = -Math.sin(ang) * c * 7;
            const perpY = Math.cos(ang) * c * 7;
            const startX = p2.x + perpX - Math.cos(ang + 0.35) * 18;
            const startY = p2.y + perpY - Math.sin(ang + 0.35) * 18;
            const endX = startX + Math.cos(ang + 0.35) * 36 * mt;
            const endY = startY + Math.sin(ang + 0.35) * 36 * mt;
            ctx.strokeStyle = `rgba(255, 68, 86, ${alpha})`;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            ctx.stroke();
          }
        }
      } else if (fx.kind === "rocket") {
        // 多管火箭炮/战斗机火箭巢齐射：4枚带尾烟的弧线火箭弹
        if (age <= 320) {
          for (let rIdx = 0; rIdx < 4; rIdx++) {
            const rt = (age - rIdx * 42) / 180;
            if (rt < 0 || rt > 1) continue;
            const lat = (rIdx - 1.5) * 6;
            const ox = -Math.sin(ang) * lat;
            const oy = Math.cos(ang) * lat;
            const lift = Math.sin(rt * Math.PI) * (18 + (rIdx % 2) * 8);
            const rx = p1.x + ox + (p2.x - p1.x) * rt;
            const ry = p1.y + oy + (p2.y - p1.y) * rt - lift;
            const tx = p1.x + ox + (p2.x - p1.x) * Math.max(0, rt - 0.28);
            const ty = p1.y + oy + (p2.y - p1.y) * Math.max(0, rt - 0.28) - lift * 0.7;
            ctx.strokeStyle = "rgba(215, 222, 230, 0.65)";
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(rx, ry);
            ctx.stroke();
            ctx.fillStyle = "#FF9A3C";
            ctx.beginPath();
            ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (fx.kind === "flame") {
        // 喷火坦克/火弩温压武器：锥形高温喷流与余烬火花
        if (age <= 290) {
          const ft = Math.min(1, age / 200);
          const fAlpha = Math.max(0, 1 - age / 290);
          const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          const tipX = p1.x + Math.cos(ang) * dist * ft;
          const tipY = p1.y + Math.sin(ang) * dist * ft;
          const grad = ctx.createLinearGradient(p1.x, p1.y, tipX, tipY);
          grad.addColorStop(0, `rgba(255, 240, 160, ${fAlpha * 0.95})`);
          grad.addColorStop(0.55, `rgba(255, 118, 28, ${fAlpha * 0.9})`);
          grad.addColorStop(1, "rgba(180, 32, 12, 0)");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 11 * (0.4 + 0.6 * ft);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p1.x + Math.cos(ang) * 14, p1.y + Math.sin(ang) * 14);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
        }
      } else if (fx.kind === "torpedo") {
        // 潜艇鱼雷：水下青白泡沫尾迹直扑目标
        if (age <= 270) {
          const tt = Math.min(1, age / 230);
          const tx = p1.x + (p2.x - p1.x) * tt;
          const ty = p1.y + (p2.y - p1.y) * tt;
          ctx.strokeStyle = "rgba(128, 236, 255, 0.85)";
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#E6FCFF";
          ctx.beginPath();
          ctx.arc(tx, ty, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (fx.kind === "naval") {
        // 海军舰炮齐射：双联重炮低伸弹道 + 金白炮口焰
        if (age <= 240) {
          for (let s = -1; s <= 1; s += 2) {
            const lat = s * 5;
            const ox = -Math.sin(ang) * lat;
            const oy = Math.cos(ang) * lat;
            const nt = Math.min(1, age / 200);
            const lift = Math.sin(nt * Math.PI) * 18;
            const sx = p1.x + ox + (p2.x - p1.x) * Math.max(0, nt - 0.3);
            const sy = p1.y + oy + (p2.y - p1.y) * Math.max(0, nt - 0.3) - lift * 0.75;
            const ex = p1.x + ox + (p2.x - p1.x) * nt;
            const ey = p1.y + oy + (p2.y - p1.y) * nt - lift;
            ctx.strokeStyle = "#FFD878";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
          }
        }
      } else if (fx.kind === "laser") {
        // 天人/启蒙会/机械蜘蛛高能激光与脉冲电弧
        if (age <= 230) {
          const la = Math.max(0, 1 - age / 230);
          ctx.strokeStyle = `rgba(92, 234, 255, ${la * 0.65})`;
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(p1.x + Math.cos(ang) * 14, p1.y + Math.sin(ang) * 14);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
          ctx.strokeStyle = `rgba(235, 253, 255, ${la})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(p1.x + Math.cos(ang) * 14, p1.y + Math.sin(ang) * 14);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      } else if (fx.kind === "orbital") {
        // 轨道突击师：蓝白轨道空降/天基光束直劈目标
        if (age <= 340) {
          const oa = 1 - age / 340;
          const beamW = 14 * (1 - (age / 340) * 0.5);
          const grad = ctx.createLinearGradient(p2.x - beamW, p2.y, p2.x + beamW, p2.y);
          grad.addColorStop(0, "rgba(71, 229, 255, 0)");
          grad.addColorStop(0.5, `rgba(210, 252, 255, ${oa})`);
          grad.addColorStop(1, "rgba(71, 229, 255, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(p2.x - beamW, p2.y - 240, beamW * 2, 240);
        }
      } else {
        // 火炮/浮空战列舰：高抛物线或倾斜重型炮弹
        if (age <= 230) {
          const t = Math.min(1, age / 210);
          const arcLift = fx.kind === "artillery" ? Math.sin(t * Math.PI) * 44 : Math.sin(t * Math.PI) * 14;
          const cx = p1.x + (p2.x - p1.x) * t;
          const cy = p1.y + (p2.y - p1.y) * t - arcLift;
          ctx.strokeStyle = "rgba(180, 180, 180, 0.55)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(p1.x + (p2.x - p1.x) * Math.max(0, t - 0.25), p1.y + (p2.y - p1.y) * Math.max(0, t - 0.25) - arcLift * 0.8);
          ctx.lineTo(cx, cy);
          ctx.stroke();
          ctx.fillStyle = "#FFE5A3";
          ctx.beginPath();
          ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 命中爆炸冲击波
      if (age >= 150) {
        const bt = Math.min(1, (age - 150) / 580);
        const baseRad =
          fx.kind === "artillery" ||
          fx.kind === "air" ||
          fx.kind === "orbital" ||
          fx.kind === "rocket" ||
          fx.kind === "naval"
            ? 30
            : fx.kind === "melee"
            ? 18
            : 21;
        const radius = (fx.killed ? baseRad + 9 : baseRad) * (0.35 + bt * 0.85);
        const alpha = Math.max(0, 1 - bt);
        const isEnergy = fx.kind === "orbital" || fx.kind === "laser";
        const isWaterSplash = fx.kind === "naval" || fx.kind === "torpedo";

        ctx.strokeStyle = isEnergy
          ? `rgba(71, 229, 255, ${alpha * 0.9})`
          : isWaterSplash
          ? `rgba(176, 238, 255, ${alpha * 0.88})`
          : fx.kind === "melee"
          ? `rgba(255, 76, 92, ${alpha * 0.88})`
          : `rgba(255, 158, 68, ${alpha * 0.85})`;
        ctx.lineWidth = 2.5 * (1 - bt * 0.6);
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, radius * 1.15, 0, Math.PI * 2);
        ctx.stroke();

        const grad = ctx.createRadialGradient(p2.x, p2.y, 1, p2.x, p2.y, radius);
        grad.addColorStop(
          0,
          isWaterSplash ? `rgba(235, 252, 255, ${alpha})` : `rgba(255, 245, 190, ${alpha})`
        );
        grad.addColorStop(
          0.45,
          isEnergy
            ? `rgba(71, 229, 255, ${alpha * 0.85})`
            : isWaterSplash
            ? `rgba(82, 186, 235, ${alpha * 0.8})`
            : fx.kind === "melee"
            ? `rgba(220, 40, 58, ${alpha * 0.85})`
            : `rgba(255, 120, 35, ${alpha * 0.9})`
        );
        grad.addColorStop(1, "rgba(40, 20, 12, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, radius, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < 6; i++) {
          const spAng = (Math.PI * 2 * i) / 6 + 0.35;
          const dist = radius * (0.6 + bt * 0.7);
          ctx.fillStyle = isWaterSplash
            ? `rgba(210, 246, 255, ${alpha})`
            : isEnergy
            ? `rgba(145, 244, 255, ${alpha})`
            : `rgba(255, 205, 92, ${alpha})`;
          ctx.fillRect(p2.x + Math.cos(spAng) * dist - 1.5, p2.y + Math.sin(spAng) * dist - 1.5, 3, 3);
        }
      }
    }

    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, popups: FloatingText[], now: number) {
    if (popups.length === 0) return;
    ctx.save();
    ctx.font = "bold 15px 'Microsoft YaHei', sans-serif";
    ctx.textAlign = "center";
    for (const p of popups) {
      const age = (now - p.createdAt) / 1000;
      if (age > 1.4) continue;
      const { x, y } = axialToPixel(p.q, p.r, BASE_HEX_SIZE);
      const lift = age * 28;
      ctx.globalAlpha = Math.max(0, 1 - age / 1.4);
      ctx.strokeStyle = "#0B0E11";
      ctx.lineWidth = 3.2;
      ctx.strokeText(p.text, x, y - 24 - lift);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, x, y - 24 - lift);
    }
    ctx.restore();
  }
}

const landmarkSrc = (l: MapLandmark) => "./" + l.image.replace(/^\.?\//, "");

/**
 * 跨格大地标：先把 clearCells 里的树和房子清掉（地面、道路、据点底座在下面一层，不受影响），
 * 再按行从上到下贴图；飞在天上的最后画，地上留一块错开的影子。
 */
function paintLandmarks(art: MapArt, ctx: CanvasRenderingContext2D, landmarks: MapLandmark[]) {
  if (!landmarks.length) return;
  const S = art.S;
  const at = (col: number, row: number) => art.center(offsetCellToAxial(col, row));
  const cells = landmarks.flatMap((l) => l.clearCells ?? []);
  if (cells.length) {
    ctx.save();
    ctx.beginPath();
    for (const [c, r] of cells) {
      const p = at(c, r);
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 180) * (60 * i - 30);
        const px = p.x + S * 1.02 * Math.cos(a), py = p.y + S * 1.02 * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
    ctx.clip();
    ctx.clearRect(0, 0, art.W, art.H);
    ctx.restore();
  }
  const order = [...landmarks].sort((a, b) => Number(!!a.flying) - Number(!!b.flying) || a.row - b.row);
  for (const l of order) {
    const im = artImages.get(landmarkSrc(l));
    if (!im) continue;
    const p = at(l.col, l.row);
    const w = S * l.width, h = (im.height / im.width) * w;
    const x = p.x + S * (l.dx ?? 0), y = p.y + S * (l.dy ?? 0);
    if (l.flying) {
      ctx.save(); ctx.globalAlpha = 0.35; ctx.filter = "brightness(0) blur(3px)";
      ctx.drawImage(im, x - w / 2 + S * 0.8, y - h / 2 + S * 1.5, w * 0.9, h * 0.9);
      ctx.restore();
      ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
      continue;
    }
    const shadow = l.shadow ?? 0.35;
    if (shadow > 0) {
      ctx.save(); ctx.fillStyle = `rgba(12,14,10,${shadow})`; ctx.filter = "blur(6px)";
      ctx.beginPath(); ctx.ellipse(x + w * 0.06, y - h * 0.04, w * 0.46, h * 0.12, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.drawImage(im, x - w / 2, y - h, w, h);
  }
}
