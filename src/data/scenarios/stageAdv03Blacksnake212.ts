import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第三关，嚼骨部落蛇氏族视角的逆转推演（第 229~233 章）：212 年 1 月 2 日，黑蛇的车队——二十辆轻型卡车、
// 八辆装甲皮卡、一辆坦克，外加卡车牵引的两门 100mm 榴弹炮——踏雪南下，要冲上省际公路，切断长久农庄和清泉市北郊（230~231）。
// 坦克被一发爆炸当场掀成废铁（231）；维德斯要把派出去的六支百人队调回来、把步兵散出去搜索，黑蛇不耐烦（231）。
// 地精火箭砸进停在雪地里的车队，履带轻卡上的四联装防空炮收割装甲皮卡，千人队全军覆没（232~233）。
// 逆转推演：假如这一次黑蛇听了维德斯的话呢？只打仗：目标是冲上省际公路口。
// 地图沿用主线“雪原春雷”的同一片雪原：北边是车队，南边是公路和伏击阵地。
const ROAD_CROSSING = ax(11, 7);
const FARM = ax(1, 7);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  { ...site(11, 7, "省际公路口", "alliance", true), ...noIncome },
  { ...site(1, 7, "长久农庄（不进攻）", "alliance"), ...noIncome },
  { ...site(11, 1, "车队的辎重卡车", "raiders"), ...noIncome },
  { ...site(14, 1, "生态实验基地高地", "raiders", false, "ruins"), ...noIncome },
  ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15].map((col): GridBrush =>
    ({ col, row: 7, terrain: "road", owner: "alliance", supplyRoad: true })),
  ...[[5, 1], [6, 1], [5, 2], [6, 2], [7, 2], [4, 3], [5, 3], [3, 2], [4, 1], [14, 8], [15, 8], [14, 9]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "forest" })),
  { col: 15, row: 0, terrain: "mountain" },
  // 公路两侧缓坡上的伏击阵地
  ...[[10, 6], [12, 6], [13, 6]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "alliance" } })),
  { col: 8, row: 9, terrain: "ruins" },
];
const startOwner = (_col: number, row: number) => (row >= 6 ? "alliance" as const : "raiders" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });

// 黑蛇的车队：坦克已经没了；装甲皮卡、卡车上的步兵和那两门一直没开过火的榴弹炮
const HEISHE = "a3-heishe";
const WEDES = "a3-wedes";
const HOWITZER = "a3-howitzer";
const PICKUPS = ["a3-pickup-1", "a3-pickup-2", "a3-pickup-3", "a3-pickup-4"];
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
const column = [
  u(HEISHE, "armed_pickup", "raiders", 12, 2, "heishe", 1, 3),
  u(WEDES, "raider_mob", "raiders", 11, 2, "wedes", 1, 3),
  u(HOWITZER, "howitzer_100mm", "raiders", 11, 0),
  u(PICKUPS[0], "armed_pickup", "raiders", 10, 4), u(PICKUPS[1], "armed_pickup", "raiders", 12, 4),
  u(PICKUPS[2], "armed_pickup", "raiders", 13, 3), u(PICKUPS[3], "armed_pickup", "raiders", 9, 3),
  mob("a3-mob-1", 10, 3), mob("a3-mob-2", 13, 2),
  // 黑蛇佣兵团的老底子：巨石城出来的雇佣兵
  u("a3-merc-1", "black_snake_merc", "raiders", 12, 0, undefined, 1, 2), u("a3-merc-2", "black_snake_merc", "raiders", 11, 1, undefined, 1, 2),
];
// 维德斯要调回来的六支百人队：从西边的林子赶回来
const RETURNING = [mob("a3-back-1", 4, 2), mob("a3-back-2", 5, 1), mob("a3-back-3", 3, 3),
  mob("a3-back-4", 2, 2), mob("a3-back-5", 3, 1), mob("a3-back-6", 2, 4)];

// 404 的伏击阵地：灰外套趴在公路两侧的雪坡上，蚊子的地精火箭在后面
const WENZI = "a3-wenzi";
const ROCKETS = [WENZI, "a3-rocket-2"];
const gray = (uid: string, col: number, row: number, generalId?: string) => u(uid, "graycoat_infantry", "alliance", col, row, generalId);
const ambush = [
  hold(gray("a3-bianyuan", 12, 6, "bianyuan"), 2, ROAD_CROSSING),
  hold(gray("a3-moles", 10, 6, "moles"), 2, ROAD_CROSSING),
  hold(gray("a3-irena", 8, 6, "irena"), 2),
  hold(gray("a3-shaji", 13, 6, "shaji"), 2, ROAD_CROSSING),
  hold(u("a3-gray-1", "scavenger_militia", "alliance", 11, 7), 1),
  // 野十一直在雪地里盯着车队
  u("a3-yeshi", "graycoat_infantry", "alliance", 15, 4, "yeshi"),
  hold(u(WENZI, "goblin_rocket", "alliance", 10, 9, "wenzi"), 1),
  hold(u(ROCKETS[1], "goblin_rocket", "alliance", 12, 9), 1),
  hold(u("a3-farm", "scavenger_militia", "alliance", 1, 7), 0),
];
// 232：履带轻卡和四联装防空履带车从东南冲出来
const QUANSHUI = "a3-quanshui";
const AA = "a3-aa";
const tracks = [
  charge(u(QUANSHUI, "armed_pickup", "alliance", 14, 10, "quanshui"), ax(12, 4)),
  charge(u(AA, "aa_quad_truck", "alliance", 15, 9), ax(12, 4)),
  charge(gray("a3-motor-1", 13, 10), ROAD_CROSSING),
];

// 车队在雪地里停下来的地方：原著里火箭雨就砸在这里
const PARKED = [ax(11, 1), ax(11, 2), ax(12, 2), ax(10, 3), ax(11, 3), ax(12, 3), ax(13, 2), ax(13, 3), ax(10, 4), ax(11, 4), ax(12, 4), ax(9, 3), ax(12, 1), ax(10, 2)];

export const ADV03_UIDS = { HEISHE, WEDES, HOWITZER, PICKUPS, WENZI, ROCKETS, QUANSHUI, AA,
  RETURNING: RETURNING.map((x) => x.uid), TRACKS: tracks.map((x) => x.uid) };
export const ADV03_COORDS = { ROAD_CROSSING, FARM, PARKED };

export const STAGE_ADV03_BLACKSNAKE_212: ScenarioDef = {
  ...blueprint212("adv-03-blacksnake-212"), playerFaction: "raiders", width: 16, height: 11,
  // 和主线“雪原春雷”是同一片雪原
  mapArtOrder: 4,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "404避难所的伏击阵地" },
  // 千人队开出来的就是全部家当：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["heishe", "wedes"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "raiders", "alliance", brushes, startOwner),
  units: [...column, ...ambush],
  difficultyUnits: {
    veteran: [hold(gray("a3-v-1", 9, 8), 1, ROAD_CROSSING)],
    hardcore: [hold(gray("a3-h-1", 13, 8), 1, ROAD_CROSSING), hold(gray("a3-h-2", 7, 6), 2)],
  },
  objectives: [
    { id: "obj-a3-road", type: "capture", text: "冲上省际公路口，切断长久农庄和清泉市北郊", targetCoords: [ROAD_CROSSING] },
    { id: "obj-a3-heishe", type: "protect", text: "黑蛇不能倒下", targetUnitUids: [HEISHE] },
    { id: "obj-a3-rockets", type: "eliminate", text: "端掉公路南边的地精火箭", targetUnitUids: ROCKETS, optional: true },
    { id: "obj-a3-wedes", type: "protect", text: "维德斯不能掉队", targetUnitUids: [WEDES], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从嚼骨部落蛇氏族那边打，结局不照原著。"),
    say("旁白", "212年1月2日。轻卡、装甲皮卡和一辆坦克，牵着两门榴弹炮，踏着雪往南开。"),
    say("旁白", "东南方向一声爆响。车队正中央的坦克，被炸成了一堆废铁。"),
    say("wedes", "把派出去的六支百人队调回来！步兵散开搜索，袭击者不只一个。"),
    say("旁白", "原著里，黑蛇不耐烦地把这句话当成了耳旁风。"),
    say("heishe", "……照你说的办。所有人下车，散开！"),
  ],
  victoryDialogues: [
    say("旁白", "车队冲上了省际公路口。长久农庄和清泉市北郊之间的路，断了。"),
    { ...say("wedes", "千夫长，先稳住这里，等后面的百人队跟上来。"), ifAlive: [WEDES] },
    say("heishe", "看来胜利就在眼前。"),
    say("旁白", "推演到此为止。原著里没有这一次：那天黄昏，黑蛇千人队全军覆没。"),
  ],
  events: [
    // 231：维德斯看着停在雪地里的车队，心里的不安越来越强
    {
      id: "evt-a3-scatter", trigger: "turn", turn: 1,
      dialogues: [
        say("wedes", "别挤在车队中间！坦克停的地方，他们早就瞄好了。"),
        say("旁白", "公路比两侧高。埋伏的人只会趴在南边的缓坡上，等着车队开到脸上。"),
      ],
    },
    // 232：火箭雨砸进车队原先停着的地方；调回来的百人队从西边林子赶到
    {
      id: "evt-a3-rockets", trigger: "turn", turn: 2, whileAlive: ROCKETS,
      dialogues: [
        say("旁白", "尖锐的啸叫声从天上压下来，几十枚火箭砸进车队原先停着的那片雪地。"),
        { ...say("wedes", "散开得及时……下一轮之前，先把那些火箭端掉！"), ifAlive: [WEDES] },
        say("旁白", "西边的林子里，调回来的百人队赶到了。"),
      ],
      bombard: { coords: PARKED, damage: 45, targetFactions: ["raiders"] },
      spawnUnits: RETURNING,
    },
    // 232：履带轻卡像雪橇一样在雪地上飞，四联装防空炮专打装甲皮卡
    {
      id: "evt-a3-tracks", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "东南的雪地上冲出几辆轻卡，橡胶履带在雪上开得飞快，像雪橇一样。"),
        say("quanshui", "先绕去他们后面！四联装优先点装甲皮卡！"),
      ],
      spawnUnits: tracks,
      difficultySpawns: {
        veteran: [charge(gray("a3-v-2", 15, 10), ROAD_CROSSING)],
        hardcore: [charge(gray("a3-h-3", 13, 9), ROAD_CROSSING)],
      },
    },
    // 第二轮火箭：还待在车队旧位置上的人最倒霉
    {
      id: "evt-a3-rockets-2", trigger: "turn", turn: 5, whileAlive: ROCKETS,
      dialogues: [
        { ...say("wenzi", "第二轮！感受老子的火热吧！"), ifAlive: [WENZI] },
        say("旁白", "长久农庄那边的火箭车又打了一轮。这一回，车队已经不在那里了。"),
      ],
      bombard: { coords: PARKED, damage: 30, targetFactions: ["raiders"] },
    },
  ],
};
