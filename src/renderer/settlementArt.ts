/**
 * 据点建筑群的摆放：按“类型 × 繁荣等级 × 科技等级”在一格里挑楼、排街道、定位置。
 * 只做计算，不画图；样稿和正式地图各自用自己的贴图绘制函数把结果画出来。
 * 尺寸以格子边长 S=46 为基准，按实际 S 等比缩放。
 *
 * 繁荣等级决定楼的数量、占地、街道多少、有没有大楼；科技等级决定用哪一套建筑贴图
 * （1 拾荒铁皮棚与战前废墟 → 2 砖木小镇与烟囱工厂 → 3 水泥楼房与军事设施 → 4 高科技塔楼）。
 * 摆放由地块坐标定种子，同一格每次结果一致；据点易手、科技等级改变时，按新占领方的科技重新拼一遍。
 */
import type { SiteVisual, TechLevel } from "../data/settlements";

export interface SettlementPiece {
  atlas: string;
  frame: number;
  /** 落地点（建筑底边中点），相对格心 */
  x: number;
  y: number;
  /** 画出来的宽度 */
  w: number;
}
export interface Street {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}
export interface FieldPatch {
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
}
export interface SettlementLayout {
  /** 格心广场（部队站位），相对格心 */
  plaza: { cy: number; rx: number; ry: number };
  pieces: SettlementPiece[];
  streets: Street[];
  fields: FieldPatch[];
  /** 地基半径（相对格心） */
  radius: number;
  tech: TechLevel;
  tier: number;
}

/** 本模块用到的全部贴图集，加载时用 */
export const SETTLEMENT_ATLASES = [
  "b_t1_dwelling",
  "b_t1_fort",
  "b_t2_dwelling",
  "b_t2_big",
  "b_t2_industry",
  "b_t2_fort",
  "b_t3_dwelling",
  "b_t3_big",
  "b_t3_fort",
  "b_t4_big",
  "b_t4_small",
  "b_depot",
  "b_ruins",
  "b_shelter",
] as const;

type Role = "house" | "big" | "industry" | "fort" | "depot" | "tent" | "ware";
/** [贴图集, 可选帧号, 宽度倍数] */
type Ref = readonly [string, readonly number[], number];

// 帧号对应 tools/cut_sprites.py --keep-order 切出的原图阅读顺序，见 tools/map-props-prompts/README.md
const SETS: Record<TechLevel, Record<Role, readonly Ref[]>> = {
  1: {
    house: [["b_t1_dwelling", [0, 1, 2, 3, 4, 6, 8, 9, 10, 11], 1]],
    big: [["b_ruins", [0, 1, 2, 6, 10], 1]],
    industry: [["b_ruins", [3, 5], 1]],
    fort: [["b_t1_fort", [0, 3, 4], 0.75], ["b_t1_fort", [1, 2, 5, 10, 11], 1]],
    depot: [["b_depot", [2, 3, 4, 9, 10], 1], ["b_t1_fort", [12], 1]],
    tent: [["b_t1_dwelling", [5, 7], 1]],
    ware: [["b_t1_fort", [6, 7, 8, 9], 1], ["b_depot", [11], 1]],
  },
  2: {
    house: [["b_t2_dwelling", [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12], 1]],
    big: [["b_t2_big", [0, 3, 11], 1], ["b_t2_big", [8, 9, 10], 0.95]],
    industry: [["b_t2_industry", [0, 1, 2, 4, 5, 6, 7, 8, 9, 10], 1]],
    fort: [["b_t2_fort", [0, 1, 8, 10, 11], 1], ["b_t2_fort", [2, 9], 0.75]],
    depot: [["b_depot", [0, 1, 2, 5, 6, 7, 8], 1]],
    tent: [["b_t2_fort", [4, 6], 1]],
    ware: [["b_t2_big", [2, 4, 5, 6], 1]],
  },
  3: {
    house: [["b_t3_dwelling", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 1]],
    big: [["b_t3_big", [0, 1, 2, 3, 4], 1], ["b_t3_big", [7, 8, 9, 10], 1.45]],
    industry: [["b_t3_big", [11, 12], 1]],
    fort: [["b_t3_fort", [0, 8, 11], 1], ["b_t3_fort", [2, 3, 4, 6], 0.85]],
    depot: [["b_depot", [0, 1, 6], 1], ["b_t3_fort", [7, 9, 10], 1.2]],
    tent: [["b_t2_fort", [4, 6], 1]],
    ware: [["b_t3_big", [6], 1], ["b_t3_fort", [1], 1]],
  },
  4: {
    house: [["b_t4_small", [0, 1, 7, 8, 9, 10, 11], 1]],
    big: [["b_t4_big", [0, 2, 3, 7, 9, 10, 11], 1], ["b_t4_big", [1], 1.3]],
    industry: [["b_t4_big", [4, 5, 6, 8], 1]],
    fort: [["b_t4_small", [3, 5, 6], 1]],
    depot: [["b_t4_small", [2], 1], ["b_depot", [1, 6], 1]],
    tent: [["b_t4_small", [7, 9], 1]],
    ware: [["b_t4_small", [9, 10, 11], 1.2]],
  },
};
/** 各角色在各科技等级下的基准宽度（S=46 时的像素） */
const WIDTH: Record<Role, readonly [number, number, number, number]> = {
  house: [16, 16.5, 17, 15],
  big: [27, 27, 21, 23],
  industry: [29, 30, 31, 31],
  fort: [14.5, 14.5, 15.5, 14],
  depot: [12.5, 13, 13, 13],
  tent: [14.5, 14.5, 14.5, 14.5],
  ware: [17, 24, 26, 16],
};

type Landmark = "castle" | "townhall" | "hq" | "hospital" | "vault" | "bunker" | "hangar" | "helipad" | "mast" | "watertower" | "radar";
function landmarkRef(kind: Landmark, tech: TechLevel): [string, number, number] | undefined {
  switch (kind) {
    case "castle":
      return ["b_t2_big", 12, 35.1];
    case "townhall":
      return tech === 1 ? ["b_ruins", 10, 23.4] : tech === 2 ? ["b_t2_big", 1, 27.3] : tech === 3 ? ["b_t3_big", 5, 28.6] : ["b_t4_big", 4, 33.8];
    case "hq":
      return tech === 1 ? ["b_ruins", 10, 24.7] : tech === 2 ? ["b_t2_big", 8, 28.6] : tech === 3 ? ["b_t3_big", 5, 29.9] : ["b_t4_big", 4, 35.1];
    case "hospital":
      return tech === 1 ? ["b_ruins", 10, 23.4] : tech === 2 ? ["b_t2_big", 11, 28.6] : tech === 3 ? ["b_t3_big", 7, 33.8] : ["b_t4_big", 5, 33.8];
    case "vault":
      return ["b_shelter", 0, 46.8];
    case "bunker":
      return ["b_shelter", 3, 28.6];
    case "hangar":
      return tech === 4 ? ["b_t4_small", 11, 20.8] : ["b_t3_fort", 1, 28.6];
    case "helipad":
      return tech === 4 ? ["b_t4_small", 4, 18.2] : ["b_t3_fort", 5, 19.5];
    case "mast":
      return ["b_t2_fort", 9, 11.7];
    case "watertower":
      return tech === 1 ? ["b_ruins", 11, 10.4] : tech === 2 ? ["b_t2_dwelling", 9, 11.1] : undefined;
    case "radar":
      return tech >= 3 ? ["b_t3_fort", 2, 15.6] : undefined;
  }
}

interface Slot {
  role?: Role;
  landmark?: Landmark;
  zone: "core" | "inner" | "any" | "outer";
}
const n = (count: number, role: Role, zone: Slot["zone"]): Slot[] => Array.from({ length: Math.max(0, count) }, () => ({ role, zone }));
const lm = (landmark: Landmark, zone: Slot["zone"] = "core"): Slot => ({ landmark, zone });

function composition(v: SiteVisual, label: string): Slot[] {
  const t = v.tier;
  const low = v.tech <= 2;
  switch (v.kind) {
    case "town":
      return [
        ...(t >= 3 ? [lm("townhall")] : []),
        ...n([0, 1, 3, 5][t - 1], "big", t >= 3 ? "any" : "inner"),
        ...n(t >= 3 ? 1 : 0, "industry", "any"),
        ...n([4, 7, 11, 15][t - 1], "house", "any"),
        ...n(t >= 2 ? 1 + (t >> 2) : 0, "depot", "any"),
        ...(low && t >= 2 ? [lm("watertower", "any")] : []),
        ...n(v.tech === 1 && t <= 2 ? 1 : 0, "tent", "any"),
        ...n(1, "fort", "outer"),
      ];
    case "outpost":
      return [...n(2 + t, "fort", "outer"), ...n(t, "house", "inner"), ...n(1, "depot", "any"), ...n(t >= 2 ? 1 : 0, "tent", "inner")];
    case "camp":
      return [...n(2 + t, "tent", "any"), ...n(1, "fort", "outer"), ...n(1, "depot", "inner"), ...n(t - 1, "house", "any"), ...(v.tech >= 3 ? [lm("radar", "any")] : [])];
    case "depot":
      return [...n(t >= 3 ? 2 : 1, "ware", "inner"), ...n(3 + t, "depot", "any"), ...n(1 + (t >> 1), "fort", "outer"), ...n(t - 1, "house", "any")];
    case "command":
      return [
        lm(/城堡/.test(label) ? "castle" : "hq"),
        ...n(t >= 3 ? t - 2 : 0, "big", "inner"),
        ...n(2, "fort", "outer"),
        ...n(1 + t, "house", "any"),
        ...n(1, "depot", "any"),
        ...(v.tech >= 3 ? [lm("radar", "any")] : []),
      ];
    case "factory":
      return [...n(t >= 3 ? 2 : 1, "industry", "core"), ...n(1, "ware", "inner"), ...n(1 + (t >> 1), "depot", "any"), ...n(t, "house", "any"), ...n(1, "fort", "outer")];
    case "farm":
      return [...n(2 + (t >> 1), "house", "inner"), ...(low ? [lm("watertower", "inner")] : n(1, "ware", "inner")), ...n(1, "depot", "any"), ...n(t >= 2 ? 1 : 0, "fort", "outer")];
    case "hospital":
      return [lm("hospital"), ...n(1 + t, "house", "any"), ...n(2, "tent", "any"), ...n(1, "fort", "outer")];
    case "airbase":
      return [
        lm("hangar"),
        ...(t >= 3 ? [lm("hangar", "inner")] : []),
        lm("helipad", "any"),
        lm("mast", "any"),
        ...(v.tech >= 3 ? [lm("radar", "any")] : []),
        ...n(t, "tent", "any"),
        ...n(1, "depot", "any"),
        ...n(1, "fort", "outer"),
      ];
    case "shelter":
      return [lm("vault"), ...n(t >= 3 ? 2 : 1, "fort", "outer"), ...n(t - 1, "house", "any"), ...n(1, "depot", "any"), ...(t >= 3 ? [lm("bunker", "any")] : [])];
  }
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickOf = <T>(arr: readonly T[], r: () => number): T => arr[Math.floor(r() * arr.length) % arr.length];
/** 按每组可选帧数加权抽一组，帧多的组出现得多（少见的造型不会刷屏） */
function pickRef(refs: readonly Ref[], r: () => number): Ref {
  const total = refs.reduce((s, x) => s + x[1].length, 0);
  let u = r() * total;
  for (const x of refs) if ((u -= x[1].length) < 0) return x;
  return refs[refs.length - 1];
}

function segDist(px: number, py: number, s: Street): number {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const l2 = dx * dx + dy * dy || 1;
  const k = Math.max(0, Math.min(1, ((px - s.x1) * dx + (py - s.y1) * dy) / l2));
  return Math.hypot(px - (s.x1 + dx * k), py - (s.y1 + dy * k));
}

/**
 * @param roadAngles 通往相邻道路/据点的方向（弧度），主街顺着它们走；没有时按坐标随机取一条六角轴线
 */
export function layoutSettlement(q: number, r: number, v: SiteVisual, label: string, S: number, roadAngles: number[] = []): SettlementLayout {
  const k = S / 46;
  const rand = mulberry(q * 92821 + r * 68917 + 7);
  // 楼群沿格子四周铺开，格心留一块广场给驻守部队站；大城市略微溢出格子
  const radius = S * [0.6, 0.72, 0.86, 1.0][v.tier - 1];
  const rimLimit = S * [0.98, 0.98, 1.05, 1.15][v.tier - 1];
  const plazaX = S * 0.17, plazaY = S * 0.13, plazaCy = -S * 0.02;

  // 街道：一级据点没有；二级一条主街；三级加一条横街；四级再加两条平行街
  const streets: Street[] = [];
  const axis = roadAngles.length ? roadAngles[0] : (Math.floor(rand() * 3) * Math.PI) / 3 + Math.PI / 6;
  const sw = (v.tech >= 3 ? 3 : 2.4) * k;
  const line = (ang: number, off: number, len: number) => {
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const ox = -uy * off, oy = ux * off;
    streets.push({ x1: ox - ux * len, y1: oy - uy * len, x2: ox + ux * len, y2: oy + uy * len, width: sw });
  };
  if (v.kind !== "shelter" && v.tier >= 2) {
    line(axis, 0, radius * 1.05);
    if (v.tier >= 3) line(roadAngles[1] ?? axis + Math.PI / 2, 0, radius * 0.95);
    if (v.tier >= 4) line(axis, radius * 0.55, radius * 0.8);
  }

  // 农庄：地基里铺几块田
  const fields: FieldPatch[] = [];
  if (v.kind === "farm") {
    for (let i = 0; i < 3; i++) {
      const a = rand() * Math.PI * 2;
      fields.push({ x: Math.cos(a) * radius * 0.75, y: Math.sin(a) * radius * 0.6, w: (14 + rand() * 8) * k, h: (9 + rand() * 5) * k, angle: axis + (rand() - 0.5) * 0.3 });
    }
  }

  const placed: { x: number; y: number; hx: number; hy: number }[] = [];
  const pieces: SettlementPiece[] = [];
  const fits = (x: number, y: number, w: number, core: boolean) => {
    const cx = x, cy = y - w * 0.25;
    const hx = w * 0.38, hy = w * 0.19;
    if (Math.abs(cx) > rimLimit * 0.866 || Math.abs(cy) > rimLimit - Math.abs(cx) / Math.sqrt(3)) return false;
    if (!core && (cx / (plazaX + hx * 0.5)) ** 2 + ((cy - plazaCy) / (plazaY + hy * 0.5)) ** 2 < 1) return false;
    for (const p of placed) if (Math.abs(p.x - cx) < p.hx + hx && Math.abs(p.y - cy) < p.hy + hy) return false;
    for (const s of streets) if (segDist(cx, cy, s) < w * 0.24 + s.width / 2 + 0.5) return false;
    for (const f of fields) if (Math.abs(f.x - cx) < f.w / 2 + hx * 0.6 && Math.abs(f.y - cy) < f.h / 2 + hy * 0.6) return false;
    return true;
  };
  const place = (atlas: string, frame: number, w: number, zone: Slot["zone"]) => {
    for (let tries = 0; tries < 90; tries++) {
      let x: number, y: number;
      if (zone === "core") {
        // 地标在广场正后方：部队站在格心时，高楼从部队身后露出来
        x = (rand() - 0.5) * radius * 0.4;
        y = -radius * (0.42 + rand() * 0.12) + w * 0.25;
      } else {
        const [r0, r1] = zone === "inner" ? [0.2, 0.72] : zone === "outer" ? [0.68, 1.06] : [0.2, 1];
        const rr = radius * Math.sqrt(r0 * r0 + rand() * (r1 * r1 - r0 * r0));
        const a = rand() * Math.PI * 2;
        x = Math.cos(a) * rr;
        y = Math.sin(a) * rr * 0.86 + w * 0.25;
      }
      // 越往外放宽一点，避免挤不下时整栋楼丢失
      if (!fits(x, y, w * (tries > 45 ? 0.82 : 1), zone === "core")) continue;
      placed.push({ x, y: y - w * 0.25, hx: w * 0.38, hy: w * 0.19 });
      pieces.push({ atlas, frame, x, y, w });
      return;
    }
  };

  const slots = composition(v, label);
  for (const s of slots) {
    if (s.landmark) {
      const ref = landmarkRef(s.landmark, v.tech);
      if (ref) place(ref[0], ref[1], ref[2] * k, s.zone);
      continue;
    }
    const role = s.role!;
    // 外圈的民居有一部分还是上一代的房子，城镇看起来是慢慢长起来的
    const older = role === "house" && v.tech >= 2 && s.zone !== "inner" && rand() < 0.22;
    const tech = (older ? v.tech - 1 : v.tech) as TechLevel;
    const ref = pickRef(SETS[tech][role], rand);
    const grow = role === "big" && v.tier >= 4 ? 1.15 : 1;
    const w = WIDTH[role][tech - 1] * ref[2] * grow * (0.92 + rand() * 0.16) * k;
    place(ref[0], pickOf(ref[1], rand), w, s.zone);
  }
  pieces.sort((a, b) => a.y - b.y);
  return { plaza: { cy: plazaCy, rx: plazaX, ry: plazaY }, pieces, streets, fields, radius, tech: v.tech, tier: v.tier };
}

/** 地基与街道的配色（按科技等级）：拾荒土场 → 碎石街 → 水泥地与柏油路 → 浅色铺装 */
export const GROUND_STYLE: Record<TechLevel, { plate: string; plateAlpha: number; street: string; streetEdge?: string; speck: string }> = {
  1: { plate: "#4a4034", plateAlpha: 0.8, street: "#8a7a5c", speck: "rgba(30,24,18,0.6)" },
  2: { plate: "#5a5244", plateAlpha: 0.82, street: "#a09479", speck: "rgba(40,32,24,0.5)" },
  3: { plate: "#62625e", plateAlpha: 0.85, street: "#36383a", streetEdge: "rgba(210,205,190,0.35)", speck: "rgba(32,32,32,0.4)" },
  4: { plate: "#7f8585", plateAlpha: 0.86, street: "#41494e", streetEdge: "rgba(200,230,235,0.5)", speck: "rgba(50,56,60,0.3)" },
};

/** 画地基、街道和田块（在建筑之前画，压在领土色之上、建筑之下） */
export function paintSettlementGround(ctx: CanvasRenderingContext2D, cx: number, cy: number, L: SettlementLayout, seed: number, dim = false) {
  const st = GROUND_STYLE[L.tech];
  const rand = mulberry(seed);
  const R = L.radius * 1.08;
  const blob = new Path2D();
  const N = 30;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const rr = R * (0.88 + 0.14 * Math.sin(a * 3 + seed) * 0.5 + rand() * 0.1);
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.86;
    if (i === 0) blob.moveTo(x, y);
    else blob.lineTo(x, y);
  }
  blob.closePath();
  ctx.save();
  ctx.filter = `blur(${Math.max(1.5, R * 0.09)}px)`;
  ctx.globalAlpha = st.plateAlpha * (dim ? 0.7 : 1);
  ctx.fillStyle = st.plate;
  ctx.fill(blob);
  ctx.restore();

  ctx.save();
  ctx.clip(blob);
  // 田块
  for (const f of L.fields) {
    ctx.save();
    ctx.translate(cx + f.x, cy + f.y);
    ctx.rotate(f.angle);
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = rand() < 0.5 ? "#8a8a4a" : "#9c8d58";
    ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
    ctx.strokeStyle = "rgba(30,26,16,0.4)";
    ctx.lineWidth = 0.5;
    for (let s = -f.w / 2 + 1.6; s < f.w / 2; s += 2) {
      ctx.beginPath();
      ctx.moveTo(s, -f.h / 2);
      ctx.lineTo(s, f.h / 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // 格心广场：拾荒据点是踩实的泥地，城镇是石板/水泥地面
  if (L.tier >= 2 || L.tech >= 3) {
    ctx.save();
    ctx.filter = "blur(1.5px)";
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = L.tech === 1 ? "#6d604a" : L.tech === 2 ? "#8e8670" : L.tech === 3 ? "#7d7c76" : "#a3a8a6";
    ctx.beginPath();
    ctx.ellipse(cx, cy + L.plaza.cy, L.plaza.rx * 0.85, L.plaza.ry * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // 街道：柔边宽底 + 路面 + 高科技的浅色路沿
  ctx.lineCap = "round";
  for (const s of L.streets) {
    ctx.save();
    ctx.filter = "blur(0.8px)";
    ctx.strokeStyle = "rgba(20,18,14,0.35)";
    ctx.lineWidth = s.width + 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + s.x1, cy + s.y1);
    ctx.lineTo(cx + s.x2, cy + s.y2);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = st.street;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    ctx.moveTo(cx + s.x1, cy + s.y1);
    ctx.lineTo(cx + s.x2, cy + s.y2);
    ctx.stroke();
    if (st.streetEdge) {
      ctx.strokeStyle = st.streetEdge;
      ctx.lineWidth = 0.5;
      ctx.setLineDash([2.5, 2]);
      ctx.beginPath();
      ctx.moveTo(cx + s.x1, cy + s.y1);
      ctx.lineTo(cx + s.x2, cy + s.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
  }
  // 地面杂物斑点（拾荒据点多、高科技少）
  const specks = [40, 26, 14, 6][L.tech - 1] * (L.radius / 30);
  ctx.fillStyle = st.speck;
  for (let i = 0; i < specks; i++) {
    const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * R;
    ctx.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.86, 0.8 + rand() * 1.4, 0.7 + rand());
  }
  ctx.restore();
}
