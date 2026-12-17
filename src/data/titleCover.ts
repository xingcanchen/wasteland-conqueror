// 封面构图：顶部游戏名，正中下方毛玻璃菜单，左侧我方、右侧敌方的最高级别指挥官，两侧按中轴对称摆放。
// 站位按 16:9 画面设计，页面再按实际宽高等比收缩：
//   edge —— 立绘外缘离同侧屏幕边的距离（单位 vh，可为负，表示伸出画面）
//   top  —— 立绘上缘离屏幕顶部的距离（vh）
//   size —— 立绘边长（vh；立绘是正方形）
//   cutout —— 用 public/assets/portraits/cover/ 里抠掉背景的透明底立绘（和原立绘同一构图），只在下缘渐隐
// 数组里靠后的画在上层；front 的那位是这一侧的主将，名牌只给主将。
// 两侧同一位次的人站位相同（镜像），立绘不伸进中间菜单那一栏，测试会检查。

export interface CoverCommander {
  id: string;
  edge: number;
  top: number;
  size: number;
  front?: boolean;
  cutout?: boolean;
}

export interface CoverLayout {
  allies: CoverCommander[];
  enemies: CoverCommander[];
}

/** 主将立绘边长的上限（vh）：人像不要压过游戏名和菜单，测试会检查 */
export const COVER_LEAD_MAX_SIZE = 58;

// 三对三群像，两侧镜像：我方楚光居前，泉水在外侧、扳手在内侧；敌方萨伦居前，提尔在外侧、归墟在内侧
const OUTER = { edge: -2, top: 13, size: 39 };
const INNER = { edge: 33, top: 17, size: 36 };
const LEAD = { edge: 11, top: 35, size: 56, front: true, cutout: true };
export const COVER_LAYOUT: CoverLayout = {
  allies: [
    { id: "quanshui", ...OUTER },
    { id: "banshou", ...INNER },
    { id: "chuguang", ...LEAD },
  ],
  enemies: [
    { id: "tier", ...OUTER },
    { id: "guixu", ...INNER },
    { id: "salun", ...LEAD },
  ],
};

/** 封面上这位指挥官用的立绘：主将用透明底的那张 */
export function coverArtPath(c: CoverCommander, portraitPath: (id: string) => string): string {
  return c.cutout ? `./assets/portraits/cover/${c.id}.png` : portraitPath(c.id);
}

/** 中间菜单那一栏的半宽（vh，16:9 画面下）：两侧立绘的内缘不越过它 */
export const COVER_MENU_HALF_WIDTH = 19;

/**
 * 楚光立绘上耳麦的位置（占立绘边长的百分比）：封面上这一块是看不见的点击区，点了弹出管理者通讯面板。
 * 换楚光立绘时要跟着重量，测试只检查它落在立绘右半边的耳朵高度。
 */
export const COVER_HEADSET = { generalId: "chuguang", left: 59, top: 34, width: 14, height: 18 };
