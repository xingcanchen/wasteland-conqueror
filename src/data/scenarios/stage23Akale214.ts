import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 867~869 章：阿卡勒首次会战。南方第 36 万人队强渡永流河撞进死亡兵团的东岸伏击；第 36 万人队支援队 52 门“火弩”六轮齐射轰东岸，
// 燃烧从西南绕到西岸夺下托兰的炮群、调转炮口打第 37 万人队；金加仑与虎豹的装甲切进来，鲍德温西撤；落羽打断号角号吊舱的锚链，伍尔夫投降。
// 866（死亡兵团与伊舍尔新第 3 万人队开赴阿卡勒）写进开场；870~912（调防、死剂重攻、边缘阵亡与阿卡勒失守、天都重力井、
// 永夜港广播站、移民与列车事件、蛇州袭狼州）写进胜利对白。北上南下是示意；几公里到二十几公里的河湾压缩成一张图。
const MAP = [
  ".R..C.....W.....", // 0 西撤路(1,0)、西岸指挥村(4,0)：伍尔夫的指挥所
  "..F...WWWWWFFFF.", // 1 永流河在这里拐弯，东岸林地
  "...C.R.W..F..F..", // 2 托兰炮群指挥点(3,2)，炮场在它周围
  ".......W....F...", // 3 西坡：燃烧已经摸到炮场边上；东岸是渡过河的第 36 万人队
  ".....C.B........", // 4 河西封锁点(5,4)，第 36 万人队的浮桥(7,4)
  ".......W.FF.FF..", // 5 东岸伏击林：边缘划水(11,5)、婆罗第 3 万人队守点(13,5)
  ".F.....W.F..F...", // 6 死亡兵团分散在林子里；西边是燃烧绕过来时穿的林子
  ".F.....W........", // 7 第 37 万人队的克隆人在西坡南段
  ".......W........", // 8 第 37 万人队堵着南面的路
  ".......W........", // 9 金加仑、虎豹装甲从南面进来；东岸后方是 155 炮
  "......CW....C...", // 10 西岸后勤点(6,10)、死亡兵团后方(12,10)
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", R: "road", ".": "plains", C: "city", W: "river", B: "bridge" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" || ch === "B" ? { supplyRoad: true } : {}) })));

const GUN_CP = ax(3, 2);
// 缴获的火弩交给第 11 万人队后仍留在炮场：以炮群指挥点为心、半径 1 正好罩住三块炮位
const GUN_FIELD_RADIUS = 1;
const BLOCKADE = ax(5, 4);
const VILLAGE = ax(4, 0);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(6, 10, "燃烧后勤点", "alliance"), incomeCoins: 20, incomeAlloy: 6 },
  { ...site(12, 10, "死亡兵团后方", "alliance"), incomeCoins: 25, incomeAlloy: 8 },
  { ...site(3, 2, "托兰炮群指挥点", "legion", true), incomeCoins: 20, incomeAlloy: 6 },
  { ...site(5, 4, "河西封锁点", "legion", true), incomeCoins: 15, incomeAlloy: 4 },
  { ...site(4, 0, "西岸指挥村", "legion", true), incomeCoins: 25, incomeAlloy: 8 },
  // 死亡兵团和第 3 万人队在东岸林地挖的阵地（866~867）
  ...[[11, 5], [13, 5]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "alliance" } })),
];
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 燃烧后勤点: 1, 死亡兵团后方: 2, 托兰炮群指挥点: 1, 河西封锁点: 1, 西岸指挥村: 2 };
// 东岸南段是死亡兵团的伏击区，西岸南部是燃烧藏身的林子；其余是南方军团过河后占的地方
const startOwner = (col: number, row: number) => ((col >= 8 && row >= 5) || (col <= 6 && row >= 8) ? "alliance" : "legion");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 死亡兵团（东岸）：边缘划水带一营冲锋，其余分散在林子里，155 炮和 20mm 高炮藏在后面（866~867）
const BIANYUAN = "u23-bianyuan";
const death = [
  u(BIANYUAN, "exo_infantry", "alliance", 11, 5, "bianyuan"),
  u("u23-death-1", "exo_infantry", "alliance", 9, 6),
  u("u23-death-2", "exo_infantry", "alliance", 12, 6),
  u("u23-death-3", "graycoat_infantry", "alliance", 10, 5),
  u("u23-death-mortar", "mortar_squad", "alliance", 11, 7),
  u("u23-gun-1", "field_gun_155", "alliance", 10, 9),
  u("u23-gun-2", "field_gun_155", "alliance", 13, 9),
  u("u23-aa", "aa_quad_truck", "alliance", 14, 9),
];
// 燃烧突击队：老白、方长带队从西南林子绕到西坡，已经摸到炮场边上（868）
const burning = [
  u("u23-laobai", "power_armor", "alliance", 2, 4, "laobai"),
  u("u23-fangchang", "power_armor", "alliance", 1, 5, "fangchang"),
  u("u23-burn-3", "exo_infantry", "alliance", 1, 4),
  u("u23-burn-4", "exo_infantry", "alliance", 0, 4),
  u("u23-burn-5", "exo_infantry", "alliance", 2, 5),
];
// 婆罗联军：伊舍尔的新第 3 万人队守东岸，约卡勒的第 11 万人队跟着燃烧（866、868~869）
const borneo = [
  hold(u("u23-3rd-1", "xilan_conscript", "allies", 13, 5), 0),
  hold(u("u23-3rd-2", "xilan_conscript", "allies", 14, 5), 1),
  hold(u("u23-3rd-3", "xilan_conscript", "allies", 13, 4), 1),
  { ...u("u23-11th-1", "exo_infantry", "allies", 0, 5), aiOrder: { kind: "follow" as const } },
  { ...u("u23-11th-2", "exo_infantry", "allies", 1, 6), aiOrder: { kind: "follow" as const } },
];

// 托兰的 52 门“火弩”：缩编成三块炮牌守着指挥点周围的炮场，防空车警戒；托兰的警卫守在指挥点里（868）
const GUNS = ["u23-huonu-a", "u23-huonu-d", "u23-huonu-e"];
const TORAN = ["u23-toran-1", "u23-toran-2"];
const artillery = [
  hold(u(GUNS[0], "huonu_spg", "legion", 2, 1), 0),
  hold(u(GUNS[1], "huonu_spg", "legion", 2, 3), 0),
  hold(u(GUNS[2], "huonu_spg", "legion", 3, 3), 0),
  hold(u("u23-aa-1", "legion_aa_vehicle", "legion", 2, 2), 0),
  hold(u(TORAN[0], "legion_clone", "legion", 3, 2), 0),
  hold(u(TORAN[1], "legion_clone", "legion", 3, 1), 0),
];
// 伍尔夫的指挥所警卫与浮桥守军（第 36 万人队）
const WOLF = ["u23-wolf-1", "u23-wolf-2"];
const westGuard = [
  hold(u(WOLF[0], "exo_infantry", "legion", 4, 1), 0),
  hold(u(WOLF[1], "legion_clone", "legion", 3, 0), 1),
  hold(u("u23-bridge-1", "legion_clone", "legion", 6, 4), 0),
  hold(u("u23-bridge-2", "exo_infantry", "legion", 5, 5), 1),
];
// 第 37 万人队（鲍德温）在西岸南部堵地方装甲来的路，配属的克隆人在西坡南段（868~869）
const BALDWIN = ["u23-37-tank-1", "u23-37-tank-2", "u23-37-beast", "u23-37-at"];
const the37th = [
  hold(u(BALDWIN[0], "conqueror_5", "legion", 3, 8), 1),
  hold(u(BALDWIN[1], "conqueror_5", "legion", 5, 8), 1),
  hold(u(BALDWIN[2], "beast_ifv", "legion", 4, 7), 1),
  hold(u(BALDWIN[3], "exo_infantry", "legion", 4, 8), 1),
  hold(u("u23-37-clone-1", "legion_clone", "legion", 3, 6), 1),
  hold(u("u23-37-clone-2", "legion_clone", "legion", 5, 6), 1),
];
// 第 36 万人队第一千人队（陶特）已经过河，在东岸和死亡兵团绞在一起（867）
const CROSSED = ["u23-36-1", "u23-36-2", "u23-36-beast", "u23-36-3", "u23-36-4", "u23-36-5"];
const crossed = [
  u(CROSSED[0], "exo_infantry", "legion", 8, 4),
  u(CROSSED[1], "exo_infantry", "legion", 9, 4),
  u(CROSSED[2], "beast_ifv", "legion", 8, 3),
  u(CROSSED[3], "legion_clone", "legion", 10, 3),
  u(CROSSED[4], "legion_clone", "legion", 9, 2),
  u(CROSSED[5], "exo_infantry", "legion", 11, 3),
];
// 第 36 万人队的后续部队还在渡河（867~869：八千人分批压到东岸）
const FOLLOW_UP = ["u23-36-wave-1", "u23-36-wave-2", "u23-36-wave-3", "u23-36-wave-beast"];
const followUp = [
  u(FOLLOW_UP[0], "legion_clone", "legion", 11, 0),
  u(FOLLOW_UP[1], "legion_clone", "legion", 12, 0),
  u(FOLLOW_UP[2], "exo_infantry", "legion", 13, 0),
  u(FOLLOW_UP[3], "beast_ifv", "legion", 14, 0),
];
// 869：金加仑第一机步师的奇美拉和虎豹的征服者十号从南面切进来，直插河西封锁点
const localArmor = [
  { ...u("u23-jgl-1", "chimera_ifv", "allies", 4, 10), aiOrder: { kind: "attack" as const, target: BLOCKADE } },
  { ...u("u23-jgl-2", "chimera_ifv", "allies", 5, 9), aiOrder: { kind: "attack" as const, target: BLOCKADE } },
  { ...u("u23-tiger-1", "conqueror_10", "allies", 3, 10), aiOrder: { kind: "attack" as const, target: ax(3, 7) } },
  { ...u("u23-tiger-2", "conqueror_10", "allies", 6, 9), aiOrder: { kind: "attack" as const, target: ax(5, 7) } },
];

export const STAGE_23_AKALE_214: ScenarioDef = {
  ...blueprint212("all-23-boarcounter-214"), width: 16, height: 11,
  hostileFactions: ["legion"],
  factionLabels: { legion: "南方军团第36、37万人队" },
  alliesLabel: "婆罗联军（第3、11万人队与金加仑、虎豹装甲）",
  // 第 36 万人队从西岸的村子和封锁点补克隆人和步战车；炮和防空车不补
  enemyProduction: [{ faction: "legion", unitIds: ["legion_clone", "exo_infantry", "beast_ifv"], startingFunds: { coins: 150, alloy: 50 },
    maxAlive: 26, maxProduced: 5, fromTurn: 2, untilTurn: 12 }],
  unlockedUnitIds: ["exo_infantry", "mortar_squad"], unlockedEliteIds: [],
  allowedGeneralIds: ["bianyuan", "laobai", "fangchang"],
  startingResources: { coins: 240, alloy: 90, tech: 90, respawnPoints: 5 }, maxTurns: 16,
  tiles: buildScenarioGrid(16, 11, "alliance", "legion", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...death, ...burning, ...borneo, ...artillery, ...westGuard, ...the37th, ...crossed],
  // 老玩家：浮桥北边多一辆猛兽；硬核：猛兽之外，炮群指挥点东南守一队外骨骼，东岸再多一队外骨骼
  difficultyUnits: {
    veteranOnly: [hold(u("vo23-1", "beast_ifv", "legion", 6, 2), 1)],
    hardcore: [hold(u("h23-1", "exo_infantry", "legion", 4, 3), 0), hold(u("h23-2", "beast_ifv", "legion", 6, 2), 1), hold(u("h23-3", "exo_infantry", "legion", 12, 2), 1)],
  },
  objectives: [
    { id: "obj-23-akale", type: "capture", text: "夺下托兰的炮群，打通河西封锁点，攻进伍尔夫的指挥村",
      targetCoords: [GUN_CP, BLOCKADE, VILLAGE], afterEventIds: ["evt-23-guns", "evt-23-blockade", "evt-23-wolf"] },
    { id: "obj-23-crossed", type: "eliminate", text: "拿下西岸指挥村之前，打垮已经渡过河的第36万人队第一千人队（投降的不算）", targetUnitUids: CROSSED, optional: true },
  ],
  introDialogues: [
    say("旁白", "214年夏，雨季。死亡兵团跟着伊舍尔的新第3万人队开到阿卡勒，把炮分散藏进东岸林子。"),
    say("旁白", "南方第36万人队强渡永流河，一头撞进了伏击圈。号角号飞艇压在头顶。"),
    say("bianyuan", "死亡兵团，贴上去打！贴得越近，飞艇越不敢开炮。"),
    say("yeshi", "无人机拍到了，炮场全围着西岸那个指挥点，边上有防空车。"),
    say("laobai", "燃烧摸到炮场边了！前面就是炮群指挥点，拿下！"),
  ],
  victoryDialogues: [
    say("旁白", "第36万人队六千多人被俘。可阿卡勒的胜利没能维持多久。"),
    say("旁白", "第3、11万人队被调往北方。换防部队刚到，五艘飞艇就带着改良的死剂压了上来。"),
    say("旁白", "边缘划水战死，死亡兵团全军覆没，阿卡勒失守，永流河被死剂污染。"),
    say("旁白", "天都西郊，学院用天宫造出重力井，五艘飞艇一起坠落，婆罗军和联军趁势反攻。"),
    say("talan", "永夜港广播站，我们守到了最后。一死一伤，真相还是播出去了。"),
    say("旁白", "九月以前，蛇州的九支婆罗万人队突袭了狼州的后勤线。"),
  ],
  events: [
    // 868：第 36 万人队支援队 52 门“火弩”分五个阵地，六轮齐射轰东岸
    {
      id: "evt-23-barrage", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "西岸的炮场同时开火。五十二门火弩六轮齐射，炮弹砸进东岸林子。"),
        { ...say("bianyuan", "进防炮洞！炮停了再出来！"), ifAlive: [BIANYUAN] },
        { ...say("laobai", "炮群在那边，燃烧快上！"), ifAlive: ["u23-laobai"] },
      ],
      bombard: { coords: [ax(9, 6), ax(10, 5), ax(11, 5), ax(12, 6), ax(11, 7), ax(13, 5), ax(14, 5)], damage: 35, targetFactions: ["alliance", "allies"] },
    },
    // 868：落羽放出 EMP 诱饵，十枚导弹全扑空，24 枚制导火箭打进渡河的步战车队
    {
      id: "evt-23-luoyu", trigger: "turn", turn: 3,
      dialogues: [
        say("luoyu", "诱饵放出去了，十枚导弹全扑了空！火箭弹，打步战车！"),
        say("旁白", "二十四枚制导火箭钻进渡河的步战车队，东岸烧起一片。"),
      ],
      bombard: { coords: [], damage: 70, targetUnitUids: [CROSSED[2]], targetFactions: ["legion"] },
    },
    {
      id: "evt-23-follow-up", trigger: "turn", turn: 4, unlessEventIds: ["evt-23-wolf"],
      dialogues: [
        say("旁白", "第36万人队的后续部队还在渡河，东岸的压力越来越大。"),
        { ...say("bianyuan", "顶住！西岸那边很快就有动静！"), ifAlive: [BIANYUAN] },
      ],
      spawnUnits: followUp,
    },
    // 869：燃烧冲进炮群指挥点，托兰投降；炮手被押回炮位，缴获的火弩交给约卡勒的第 11 万人队
    {
      id: "evt-23-guns", trigger: "capture", coord: GUN_CP,
      dialogues: [
        say("旁白", "燃烧冲进了炮群指挥点，托兰举起双手。炮手们被押回炮位，调转炮口。"),
        { ...say("fangchang", "别炸，全部缴获！炮交给第11万人队，诸元我们帮着调。"), ifAlive: ["u23-fangchang"] },
      ],
      surrenderUnitUids: TORAN,
      defectUnitUids: GUNS, defectToFaction: "allies", defectAnchor: { ...GUN_CP, radius: GUN_FIELD_RADIUS },
    },
    {
      id: "evt-23-counterfire", trigger: "capture", coord: GUN_CP, afterEventIds: ["evt-23-guns"],
      dialogues: [say("旁白", "缴获的火弩先校射一轮，随后密集的炮弹落在第37万人队头上。")],
      bombard: { coords: [], damage: 60, targetUnitUids: BALDWIN, targetFactions: ["legion"] },
    },
    {
      id: "evt-23-armor", trigger: "capture", coord: GUN_CP, afterEventIds: ["evt-23-guns"],
      dialogues: [say("旁白", "金加仑第一机步师的奇美拉和虎豹的征服者从南面开上来，直插河西封锁点。")],
      spawnUnits: localArmor,
    },
    // 869：封锁点被打通，鲍德温带第 37 万人队残部西撤，只留克隆人阻击
    {
      id: "evt-23-blockade", trigger: "capture", coord: BLOCKADE, afterEventIds: ["evt-23-guns"],
      dialogues: [
        say("旁白", "封锁点拿下了。第37万人队的鲍德温带着残部向西撤走，只留下克隆人阻击。"),
        { ...say("laobai", "别追第37万人队，去指挥村，堵住伍尔夫！"), ifAlive: ["u23-laobai"] },
      ],
      withdrawUnitUids: BALDWIN,
    },
    // 869：落羽带僚机打断号角号吊舱的锚链；伍尔夫逃跑失败，竖起白旗；陶特拒降仍被活捉，边缘拦住了要杀俘的人
    {
      id: "evt-23-wolf", trigger: "capture", coord: VILLAGE, afterEventIds: ["evt-23-blockade"],
      dialogues: [
        say("luoyu", "两架雷霆，三十二枚火箭，打锚链！"),
        say("旁白", "吊舱断了锚链，摔进泥地里。伍尔夫没逃成，竖起了白旗。"),
        say("旁白", "号角号丢下吊舱向西退走，船身完好，还能作战。"),
        { ...say("bianyuan", "陶特被活捉了。谁也不许杀俘！"), ifAlive: [BIANYUAN] },
      ],
      surrenderUnitUids: [...WOLF, ...CROSSED, ...FOLLOW_UP, "u23-bridge-1", "u23-bridge-2"],
      endProductionFactions: ["legion"],
    },
  ],
};

export const STAGE_23_GUNS = GUNS;
export const STAGE_23_CROSSED = CROSSED;
