import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第五关，嚼骨部落牙氏族视角的逆转推演（第 323~326 章）：牙氏族把全部装甲从西洲运到松林峪，
// 军师迪隆（曾是军团的万夫长）等一场暴雨好让飞机投不准；楚光用干冰给他下了一场（323~324）。
// 二十七辆征服者十号分五个梯队冲锋：坑道里的炸药炸断第一梯队的履带，雨停后 W-2 俯冲后面的梯队，
// 冲到战壕前二十米时上百架六旋翼无人机钻进底盘，二十七辆全灭（324~325）；
// 迪隆站上南侧高地之后，H-1 打掉防空卡车，楚光带近千名玩家十分钟夺回高地（326）。
// 逆转推演：假如迪隆先让步兵趟开山脚的坑道、四联装防空卡车跟紧坦克，赶在反攻之前连炮兵阵地一起端掉呢？
// 只打仗。地图和主线“松林峪坦克突击”是同一片山谷：北边松林，南侧高地和它背后的炮兵阵地。
const MAP = [
  "MF.F.u.FRF.u.F.M", // 0
  "F.F..F.FCF.F..FF", // 1 北侧高地(8,1)：迪隆的指挥所
  ".F.FF.F.R.FF.F.F", // 2
  "FF.F.FF.R.F.FF.F", // 3 松林
  "F.FF.F.FRF.FF.FF", // 4
  ".FF.FF.FR.FF.F.F", // 5
  "F..F..F.R.F..F..", // 6 山脚：拒马、陷坑和盖着草皮的坑道口
  "M.u.u.uuCuu.u.uM", // 7 南侧高地(8,7)：壕沟和防炮洞
  "MM..u...R..u..MM", // 8
  "F.F.....R....F.F", // 9
  "FF.F...RCR..F.FF", // 10 南坡后的炮兵阵地(8,10)
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const GUNLINE = ax(8, 10);
const HEIGHTS = ax(8, 7);
const NORTH = ax(8, 1);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const trench = { structure: { kind: "trench" as const, faction: "alliance" as const } };
const TRENCH_COLS = [6, 7, 9, 10];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 10, "松林峪南坡 · 炮兵阵地", "alliance", true), ...noIncome },
  { ...site(8, 7, "南侧高地 · 死亡兵团阵地", "alliance", true), ...noIncome, ...trench },
  ...TRENCH_COLS.map((col): GridBrush => ({ col, row: 7, terrain: "ruins", ...trench })),
  { ...site(8, 1, "北侧高地 · 迪隆指挥所", "raiders"), ...noIncome },
];
const startOwner = (_col: number, row: number) => (row >= 7 ? "alliance" as const : "raiders" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });

// 迪隆的装甲：第一梯队打正面，第二、三梯队往两侧散开；四联装防空卡车夹在梯队之间（324）
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
const tank = (uid: string, col: number, row: number) => u(uid, "conqueror_10", "raiders", col, row, undefined, 1, 2);
const TANKS = ["s5-tank-1", "s5-tank-2", "s5-tank-3", "s5-tank-4", "s5-tank-5", "s5-tank-6"];
const AA = ["s5-aa-1", "s5-aa-2", "s5-aa-3"];
const armour = [
  tank(TANKS[0], 7, 4), tank(TANKS[1], 8, 4), tank(TANKS[2], 9, 4),
  tank(TANKS[3], 3, 4), tank(TANKS[4], 12, 4), tank(TANKS[5], 8, 2),
  u(AA[0], "aa_quad_truck", "raiders", 7, 3, undefined, 1, 2), u(AA[1], "aa_quad_truck", "raiders", 9, 3, undefined, 1, 2),
  u(AA[2], "aa_quad_truck", "raiders", 7, 2, undefined, 1, 2),
];
// 超编百人队：趟坑道的就是他们
const INFANTRY = ["s5-inf-1", "s5-inf-2", "s5-inf-3", "s5-inf-4", "s5-inf-5", "s5-inf-6"];
const infantry = [
  mob(INFANTRY[0], 6, 5), mob(INFANTRY[1], 10, 5), mob(INFANTRY[2], 8, 5),
  mob(INFANTRY[3], 2, 5), mob(INFANTRY[4], 14, 5), mob(INFANTRY[5], 5, 4),
];
// 北侧高地两翼的 100mm 炮
const guns = [u("s5-gun-1", "howitzer_100mm", "raiders", 4, 1, undefined, 1, 2), u("s5-gun-2", "howitzer_100mm", "raiders", 12, 1, undefined, 1, 2)];

// 死亡兵团：三百人守南侧高地（324）
const BIANYUAN = "s5-bianyuan";
const gray = (uid: string, col: number, row: number, generalId?: string) => u(uid, "graycoat_infantry", "alliance", col, row, generalId);
const DEATH = [BIANYUAN, "s5-death-1", "s5-death-2", "s5-death-3", "s5-death-4", "s5-death-5"];
const death = [
  hold(gray(BIANYUAN, 8, 7, "bianyuan"), 0),
  hold(gray(DEATH[1], 6, 7), 1), hold(gray(DEATH[2], 7, 7), 1),
  hold(gray(DEATH[3], 9, 7), 1), hold(gray(DEATH[4], 10, 7), 1),
  hold(gray(DEATH[5], 4, 7), 1),
  hold(u("s5-mortar", "mortar_squad", "alliance", 7, 8), 1),
];
// 后方的炮兵阵地：两门 100mm 榴弹炮和守炮的第一兵团
const gunline = [
  hold(u("s5-howitzer-1", "howitzer_100mm", "alliance", 7, 10), 0),
  hold(u("s5-howitzer-2", "howitzer_100mm", "alliance", 9, 10), 0),
  hold(gray("s5-first-corps", 8, 10), 0),
];
// 324：雨停之后，W-2 从云底下钻出来俯冲
const BOMBERS = ["s5-w2-1", "s5-w2-2", "s5-w2-3"];
const bombers = [
  charge(u(BOMBERS[0], "mosquito_bomber", "alliance", 5, 9), ax(7, 4)),
  charge(u(BOMBERS[1], "mosquito_bomber", "alliance", 10, 9), ax(9, 4)),
  charge(u(BOMBERS[2], "mosquito_bomber", "alliance", 8, 9), ax(8, 2)),
];
// 326：楚光带着近千名玩家从南边压上来
const COUNTER = ["s5-counter-1", "s5-counter-2", "s5-counter-3", "s5-counter-4"];
const counter = [
  charge(u(COUNTER[0], "exo_infantry", "alliance", 3, 10), HEIGHTS),
  charge(u(COUNTER[1], "exo_infantry", "alliance", 12, 10, "shaji"), HEIGHTS),
  charge(gray(COUNTER[2], 5, 10, "irena"), HEIGHTS),
  charge(u(COUNTER[3], "aa_quad_truck", "alliance", 11, 9, "moles"), HEIGHTS),
];

// 山脚下盖着草皮的坑道口（324）
const PITS = [ax(5, 6), ax(6, 6), ax(7, 6), ax(8, 6), ax(9, 6), ax(10, 6), ax(11, 6), ax(4, 6)];

export const ADV05_UIDS = { TANKS, AA, INFANTRY, BIANYUAN, DEATH, BOMBERS, COUNTER };
export const ADV05_COORDS = { GUNLINE, HEIGHTS, NORTH, PITS };

export const STAGE_ADV05_SONGLIN_212: ScenarioDef = {
  ...blueprint212("adv-05-songlin-212"), playerFaction: "raiders", width: 16, height: 11,
  // 和主线“松林峪坦克突击”是同一片山谷
  mapArtOrder: 7,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "新联盟 · 死亡兵团与第一兵团" },
  // 装甲运来多少就是多少：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["dilong", "xiongya"],
  startingResources: { coins: 0, alloy: 0, tech: 30, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "raiders", "alliance", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 2 as const } : t)),
  units: [...armour, ...infantry, ...guns, ...death, ...gunline],
  difficultyUnits: {
    veteran: [hold(gray("s5-v-1", 12, 7), 1)],
    hardcore: [hold(gray("s5-h-1", 13, 7), 1), hold(gray("s5-h-2", 2, 7), 1)],
  },
  objectives: [
    { id: "obj-s5-heights", type: "capture", text: "冲上南侧高地，拿下死亡兵团的阵地", targetCoords: [HEIGHTS] },
    { id: "obj-s5-gunline", type: "capture", text: "赶在反攻之前，端掉南坡后的炮兵阵地", targetCoords: [GUNLINE] },
    { id: "obj-s5-bombers", type: "eliminate", text: "让四联装把俯冲下来的W-2打下来", targetUnitUids: BOMBERS, optional: true },
    { id: "obj-s5-death", type: "eliminate", text: "打垮守在南侧高地上的死亡兵团", targetUnitUids: DEATH, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从嚼骨部落牙氏族那边打，结局不照原著。"),
    say("旁白", "212年5月，松林峪。牙氏族把全部装甲从西洲运了过来。"),
    say("旁白", "坐镇前线的是军师迪隆，曾是军团的万夫长。他在等一场暴雨。"),
    say("旁白", "雨，落了下来。北侧高地上，千夫长熊牙放声大笑。"),
    say("熊牙", "哈哈哈哈！看来连老天都站在我们这边！"),
    say("旁白", "原著里，这场雨是楚光用干冰下的。"),
    say("旁白", "这一次，迪隆多看了一眼山脚：拒马后面的草皮，盖得太平整了。"),
  ],
  victoryDialogues: [
    say("旁白", "南侧高地和南坡后的炮兵阵地，都落进了牙氏族手里。"),
    say("旁白", "山脚的坑道是步兵趟开的，四联装一直跟着坦克走，没让W-2捡到便宜。"),
    say("旁白", "推演到此为止。原著里，二十七辆征服者十号一辆也没有开回去。"),
  ],
  events: [
    // 324：迪隆下令启用一号作战方案
    {
      id: "evt-s5-plan", trigger: "turn", turn: 1,
      dialogues: [
        say("迪隆", "各单位注意！启用一号作战方案，所有人立刻带着你们的家伙，前往战斗位置集合！"),
        say("迪隆", "决战时刻已至！"),
        say("旁白", "这一次的方案改了：步兵在前，先把山脚那片草皮趟一遍，坦克等坑道炸完再上。"),
      ],
    },
    // 324：坑道里的炸药包，专等坦克的履带压上来
    {
      id: "evt-s5-tunnel", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "山脚下的草皮底下轰然炸开。坑道里埋的炸药包，是给坦克的履带准备的。"),
        say("bianyuan", "卧槽，炸早了？！谁先踩上去的！"),
      ],
      bombard: { coords: PITS, damage: 160, targetFactions: ["raiders"] },
    },
    // 324：雨停了，W-2 俯冲下来
    {
      id: "evt-s5-bombers", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "雨停了。云底下钻出一串螺旋桨飞机，压低机头朝松林里的梯队俯冲。"),
        say("旁白", "这一回，四联装防空卡车就跟在坦克后面。"),
      ],
      spawnUnits: bombers,
    },
    // 325：上百架六旋翼无人机钻进坦克底盘
    {
      id: "evt-s5-drones", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "上百架六旋翼无人机从战壕里飞起来，专往坦克底盘下面钻。"),
        say("旁白", "冲在最前面的坦克底盘下接连炸开，后面的车立刻散开了。"),
      ],
      bombard: { coords: [], damage: 90, targetFactions: ["raiders"], targetUnitUids: TANKS },
    },
    // 326：楚光带近千名玩家反攻
    {
      id: "evt-s5-counter", trigger: "turn", turn: 6,
      dialogues: [
        say("chuguang", "全体都有，反攻！十分钟之内，把高地给我夺回来！"),
        say("旁白", "南坡的雪松后面，新联盟的玩家潮水一样压了上来。"),
      ],
      spawnUnits: counter,
      difficultySpawns: {
        veteran: [charge(gray("s5-v-2", 6, 10), HEIGHTS)],
        hardcore: [charge(gray("s5-h-3", 10, 10), HEIGHTS)],
      },
    },
  ],
};
