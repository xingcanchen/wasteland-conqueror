import type { FactionId, TerrainType } from "../engine/types";

/**
 * 锁定废土军事色板（严格遵循 60/30/10 法则，禁用默认荧光紫蓝渐变）
 */
export const PALETTE = {
  bgDeep: "#121619",
  bgCanvas: "#171C1F",
  hudPanel: "#1C2227",
  hudPanelAlt: "#232A30",
  hudBorder: "#3A454E",
  hudBorderHi: "#556470",
  textPrimary: "#E6ECEF",
  textSecondary: "#9AA7B0",
  textMuted: "#687680",
  goldMedal: "#F2B830",
  respawnGreen: "#3BD16F",
  techCyan: "#47E5FF",
  emberWarm: "#FF7B2E",
  dangerRed: "#E04F44",
} as const;

export const FACTION_COLORS: Record<
  FactionId,
  { name: string; primary: string; border: string; territoryFill: string; badgeBg: string }
> = {
  alliance: {
    name: "404避难所 / 新联盟",
    primary: "#2F8BFF",
    border: "#68BAFF",
    territoryFill: "rgba(47, 139, 255, 0.16)",
    badgeBg: "#12345C",
  },
  raiders: {
    name: "掠夺者 / 牙氏族",
    primary: "#D94436",
    border: "#FF6B5B",
    territoryFill: "rgba(217, 68, 54, 0.17)",
    badgeBg: "#571D18",
  },
  legion: {
    name: "军团",
    primary: "#C88A2E",
    border: "#E0A545",
    territoryFill: "rgba(200, 138, 46, 0.15)",
    badgeBg: "#4D3310",
  },
  falcon: {
    name: "猎鹰王国",
    primary: "#C8507E",
    border: "#E486AA",
    territoryFill: "rgba(200, 80, 126, 0.15)",
    badgeBg: "#4A1C2E",
  },
  enterprise: {
    name: "企业 / 理想城",
    primary: "#48A999",
    border: "#68C9B9",
    territoryFill: "rgba(72, 169, 153, 0.14)",
    badgeBg: "#174039",
  },
  institute: {
    name: "学院（彷徨沼泽）",
    primary: "#8A9BAE",
    border: "#AEBFD1",
    territoryFill: "rgba(138, 155, 174, 0.14)",
    badgeBg: "#2E3842",
  },
  mutants: {
    name: "变种人部落",
    primary: "#6E9C3C",
    border: "#8DC454",
    territoryFill: "rgba(110, 156, 60, 0.15)",
    badgeBg: "#2B3E17",
  },
  torch: {
    name: "火炬教会",
    primary: "#7B3FB8",
    border: "#AC78DA",
    territoryFill: "rgba(123, 63, 184, 0.15)",
    badgeBg: "#321B4C",
  },
  celestials: {
    name: "启蒙会 / 天人",
    primary: "#D8D2C5",
    border: "#F0E6CE",
    territoryFill: "rgba(216, 210, 197, 0.14)",
    badgeBg: "#3F3A2F",
  },
  townguard: {
    name: "小镇卫队（镇长）",
    primary: "#9A5FA8",
    border: "#C08ACB",
    territoryFill: "rgba(154, 95, 168, 0.15)",
    badgeBg: "#3B2142",
  },
  // 纪年征服：血手氏族（洋红，和嚼骨部落的红分开）、红河镇（湖青）
  bloodhand: {
    name: "血手氏族",
    primary: "#B83A72",
    border: "#E07AA6",
    territoryFill: "rgba(184, 58, 114, 0.15)",
    badgeBg: "#481630",
  },
  redriver: {
    name: "红河镇",
    primary: "#3BB0C9",
    border: "#7AD6EA",
    territoryFill: "rgba(59, 176, 201, 0.14)",
    badgeBg: "#123F4A",
  },
  // 纪年征服 212：落霞行省的沙漠诸王。雄狮明黄（比军团的橙金偏黄）、金蜥黄绿、驼峰翠绿
  lion: {
    name: "雄狮王国",
    primary: "#E2C23A",
    border: "#F6DE78",
    territoryFill: "rgba(226, 194, 58, 0.15)",
    badgeBg: "#4E4312",
  },
  goldlizard: {
    name: "金蜥王国",
    primary: "#93C23A",
    border: "#B8E26E",
    territoryFill: "rgba(147, 194, 58, 0.15)",
    badgeBg: "#334414",
  },
  camel: {
    name: "驼峰王国",
    primary: "#2FAF7A",
    border: "#6ED6A8",
    territoryFill: "rgba(47, 175, 122, 0.15)",
    badgeBg: "#0F3D2A",
  },
  // 214 年婆罗行省：婆罗国用原著狮州战争地图上的紫色，猛虎军深红，黑豹军蓝绿，和联盟蓝、南方军团橙分得开
  borneo: {
    name: "婆罗国",
    primary: "#B455D6",
    border: "#D894EE",
    territoryFill: "rgba(180, 85, 214, 0.15)",
    badgeBg: "#43174F",
  },
  tiger: {
    name: "猛虎军",
    primary: "#D6304F",
    border: "#F07A90",
    territoryFill: "rgba(214, 48, 79, 0.15)",
    badgeBg: "#4D0F1C",
  },
  panther: {
    name: "黑豹军",
    primary: "#1F9AA6",
    border: "#67CBD4",
    territoryFill: "rgba(31, 154, 166, 0.15)",
    badgeBg: "#0B363B",
  },
  // 友军：薄荷青，比企业的灰青更亮更饱和，和联盟蓝、敌方红橙粉都分得开
  allies: {
    name: "友军",
    primary: "#1FC9A6",
    border: "#5FF0CF",
    territoryFill: "rgba(31, 201, 166, 0.15)",
    badgeBg: "#0E4A3F",
  },
  neutral: {
    name: "废土中立区",
    primary: "#6B747B",
    border: "#858F96",
    territoryFill: "rgba(107, 116, 123, 0.08)",
    badgeBg: "#2B3034",
  },
};

export interface TerrainStyle {
  label: string;
  base: string;
  accent: string;
  moveCost: number;
  defenseBonus: number;
  passableGround: boolean;
}

export const TERRAIN_STYLES: Record<TerrainType, TerrainStyle> = {
  plains: {
    label: "废土荒原",
    base: "#282E29",
    accent: "#323A33",
    moveCost: 1,
    defenseBonus: 0,
    passableGround: true,
  },
  road: {
    label: "战前公路",
    base: "#2D3133",
    accent: "#46494B",
    moveCost: 1,
    defenseBonus: 0,
    passableGround: true,
  },
  ruins: {
    label: "城市废墟",
    base: "#2A2F33",
    accent: "#596066",
    moveCost: 1,
    defenseBonus: 25,
    passableGround: true,
  },
  forest: {
    label: "变异丛林",
    base: "#1F2E24",
    accent: "#324D38",
    moveCost: 2,
    defenseBonus: 20,
    passableGround: true,
  },
  mountain: {
    label: "崎岖山脊",
    base: "#2B2D28",
    accent: "#4B4E44",
    moveCost: 3,
    defenseBonus: 35,
    passableGround: false,
  },
  river: {
    label: "天水河道",
    base: "#142D42",
    accent: "#1F496B",
    moveCost: 3,
    defenseBonus: -10,
    passableGround: false,
  },
  bridge: {
    label: "钢铁断桥",
    base: "#18334A",
    accent: "#60666B",
    moveCost: 1,
    defenseBonus: 0,
    passableGround: true,
  },
  shelter: {
    label: "避难所堡垒",
    base: "#262D33",
    accent: "#6E7982",
    moveCost: 1,
    defenseBonus: 40,
    passableGround: true,
  },
  city: {
    label: "聚居地据点",
    base: "#292F35",
    accent: "#697178",
    moveCost: 1,
    defenseBonus: 30,
    passableGround: true,
  },
};
