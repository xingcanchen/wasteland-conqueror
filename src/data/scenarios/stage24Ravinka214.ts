import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 第 944 章：拉文卡工业区反斜面碉堡突破。狼蛛机器人钻半人高的地道炸开碉堡，骷髅的三号坦克和威兰特人远征军跟着冲，
// 企业第 100 山地师绕第 112、113 万人队的侧翼；仆从先降、正规军陆续降，卢比斯命亲卫投降后自尽，悲风氏族的灰变种人佣兵拒绝缴械。
// 913~943（北风、永夜港登陆、凯旋城变局、第 117 万人队撤离）是别的战场，只在开场交代僵持一个月；945~947（企业两师阻援、自治委员会、
// 十二月法案）写进胜利对白。北上西左，河在西北；四个加工中心、五个矿业基地压缩成一个加工区，方位是示意。
const MAP = [
  "WWWWWW......R...", // 0 拉文卡河；铁路出口(12,0)，光荣军从北面后备阵地填上来
  "WWWWWC.C...UU...", // 1 深水港(5,1)、重船厂(7,1)、矿业堆场
  "....R.U.C..C..U.", // 2 河岸公路；工业枢纽(8,2)是卢比斯的指挥所，第四加工中心(11,2)
  "....R.RRRRRRR...", // 3 北线铁路；第 112、113 万人队
  "..U.........U...", // 4 两侧出口(4,4)/(12,4)；火弩炮位(7,4)/(10,4)
  "................", // 5 反斜面混凝土碉堡(5,5)/(8,5)/(11,5)，拆下的征服者炮塔
  "................", // 6 连接碉堡的交通壕(6,6)/(9,6)/(12,6)，仆从军
  ".....C..C..C....", // 7 沙丘上的三个前沿哨所：狼蛛从这里钻进地道
  "................", // 8 沙丘前的开阔地
  "................", // 9 骷髅兵团的坦克和奇美拉；企业第 100 山地师从东南(13,9)上来
  "........C.......", // 10 联军前进兵站(8,10)、威兰特人远征军、155 自行火炮
];
const TERRAIN: Record<string, TerrainType> = { W: "river", R: "road", ".": "plains", C: "city", U: "ruins" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const OUTPOST_W = ax(5, 7);
const OUTPOST_C = ax(8, 7);
const OUTPOST_E = ax(11, 7);
const PORT = ax(5, 1);
const HUB = ax(8, 2);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 10, "联军前进兵站", "alliance"), incomeCoins: 25, incomeAlloy: 8 },
  { ...site(5, 7, "西沙丘哨所", "legion", true), incomeCoins: 10, incomeAlloy: 2 },
  { ...site(8, 7, "中沙丘哨所", "legion", true), incomeCoins: 10, incomeAlloy: 2 },
  { ...site(11, 7, "东沙丘哨所", "legion", true), incomeCoins: 10, incomeAlloy: 2 },
  { ...site(5, 1, "深水港", "legion", true), incomeCoins: 25, incomeAlloy: 8 },
  { ...site(7, 1, "重船厂", "legion"), incomeCoins: 25, incomeAlloy: 10 },
  { ...site(8, 2, "工业枢纽", "legion", true), incomeCoins: 30, incomeAlloy: 10 },
  { ...site(11, 2, "第四加工中心", "legion"), incomeCoins: 20, incomeAlloy: 8 },
  // 反斜面上的混凝土碉堡（H 形内室、装甲钢门）和连接它们的交通壕
  ...[[5, 5], [8, 5], [11, 5]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "bunker", faction: "legion" } })),
  ...[[6, 6], [9, 6], [12, 6]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "legion" } })),
];
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 联军前进兵站: 1, 西沙丘哨所: 1, 中沙丘哨所: 1, 东沙丘哨所: 1, 深水港: 2, 重船厂: 3, 工业枢纽: 3, 第四加工中心: 2 };
// 沙丘以南是联军阵地，以北都是卢比斯的防区
const startOwner = (_col: number, row: number) => (row >= 8 ? "alliance" : "legion");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 骷髅兵团：鼹鼠站在三号坦克炮塔上指挥总攻，伊蕾娜带步兵；骷髅的 155 自行火炮在后面
const skulls = [
  u("u24-moles", "alliance_tank_3", "alliance", 7, 9, "moles"),
  u("u24-tank-1", "alliance_tank_3", "alliance", 9, 9),
  u("u24-chimera-1", "chimera_ifv", "alliance", 5, 9),
  u("u24-chimera-2", "chimera_ifv", "alliance", 11, 9),
  u("u24-irena", "exo_infantry", "alliance", 8, 10, "irena"),
  u("u24-spg", "spg_155", "alliance", 3, 10),
];
// 威兰特人远征军（联盟组织的部队，归玩家指挥）：五式外骨骼坐奇美拉突破；丛林的 K-10 重步兵也在这条线上
const expedition = [
  u("u24-exp-1", "exo_infantry", "alliance", 6, 10),
  u("u24-exp-2", "exo_infantry", "alliance", 10, 10),
  u("u24-jungle-1", "k10_heavy_infantry", "alliance", 12, 10),
];

// 三座碉堡里各一门拆下来的征服者炮塔；只有狼蛛能从地道摸到它们底下
const TURRETS = ["u24-turret-w", "u24-turret-c", "u24-turret-e"];
const turrets = [
  u(TURRETS[0], "conqueror_turret", "legion", 5, 5),
  u(TURRETS[1], "conqueror_turret", "legion", 8, 5),
  u(TURRETS[2], "conqueror_turret", "legion", 11, 5),
];
// 仆从军：交通壕和北面后备阵地（七支仆从万人队压缩成几块牌）
const SERVANT_START = ["u24-servant-w", "u24-servant-c", "u24-servant-e", "u24-servant-r1", "u24-servant-r2"];
const servants = [
  hold(u(SERVANT_START[0], "servant_troops", "legion", 6, 6), 1),
  hold(u(SERVANT_START[1], "servant_troops", "legion", 9, 6), 1),
  hold(u(SERVANT_START[2], "servant_troops", "legion", 12, 6), 1),
  hold(u(SERVANT_START[3], "servant_troops", "legion", 9, 4), 1),
  hold(u(SERVANT_START[4], "servant_troops", "legion", 13, 4), 1),
];
// 正规军：第 111 万人队守沙丘哨所，第 112、113 万人队在北线铁路，火弩在碉堡后面；卢比斯的亲卫守工业枢纽
const REGULAR_START = ["u24-111-1", "u24-111-2", "u24-111-3", "u24-111-clone", "u24-112", "u24-113", "u24-gun-1", "u24-gun-2", "u24-greyhound", "u24-port-guard"];
const LUBIS_GUARD = ["u24-guard-1", "u24-guard-2"];
const regulars = [
  hold(u(REGULAR_START[0], "exo_infantry", "legion", 5, 7), 0),
  hold(u(REGULAR_START[1], "exo_infantry", "legion", 8, 7), 0),
  hold(u(REGULAR_START[2], "exo_infantry", "legion", 11, 7), 0),
  hold(u(REGULAR_START[3], "legion_clone", "legion", 10, 6), 1),
  hold(u(REGULAR_START[4], "exo_infantry", "legion", 9, 3), 1),
  hold(u(REGULAR_START[5], "exo_infantry", "legion", 11, 3), 1),
  hold(u(REGULAR_START[6], "huonu_spg", "legion", 7, 4), 0),
  hold(u(REGULAR_START[7], "huonu_spg", "legion", 10, 4), 0),
  hold(u(REGULAR_START[8], "greyhound_recon", "legion", 4, 4), 2),
  hold(u(REGULAR_START[9], "exo_infantry", "legion", 5, 1), 0),
  hold(u(LUBIS_GUARD[0], "exo_infantry", "legion", 8, 2), 0),
  hold(u(LUBIS_GUARD[1], "exo_infantry", "legion", 9, 2), 0),
];
// 悲风氏族的灰变种人佣兵：替南方军团打仗，但不归它管，战败也不缴械
const MUTANTS = ["u24-wind-1", "u24-wind-2"];
const mutants = [
  hold(u(MUTANTS[0], "grey_mutant_merc", "mutants", 12, 3), 1),
  hold(u(MUTANTS[1], "grey_mutant_merc", "mutants", 13, 3), 1),
];

// 光荣军（克隆人）分批从北面填线，仆从军后备压上来（944）
const GLORY_1 = ["u24-glory-1", "u24-glory-2", "u24-glory-3"];
const GLORY_2 = ["u24-glory-4", "u24-glory-5", "u24-glory-6"];
const SERVANT_WAVE = ["u24-servant-w1", "u24-servant-w2"];
const SERVANTS = [...SERVANT_START, ...SERVANT_WAVE];
const REGULARS = [...REGULAR_START, ...LUBIS_GUARD, ...GLORY_1, ...GLORY_2];

// 企业第 100 山地师从东南绕上来抄侧翼（“企业雇佣兵”卡只是身份近似：100 师是企业的正规山地师，不是外包公司）
const enterprise = [
  { ...u("u24-ent-1", "enterprise_mercenary", "allies", 13, 9), aiOrder: { kind: "attack" as const, target: ax(12, 4) } },
  { ...u("u24-ent-2", "enterprise_mercenary", "allies", 14, 9), aiOrder: { kind: "attack" as const, target: ax(12, 4) } },
  { ...u("u24-ent-3", "enterprise_mercenary", "allies", 14, 10), aiOrder: { kind: "attack" as const, target: ax(11, 2) } },
];

const STAGE_24_RAVINKA_214_BASE: ScenarioDef = {
  ...blueprint212("all-24-northwind-214"), width: 16, height: 11,
  hostileFactions: ["legion", "mutants"],
  factionLabels: { legion: "南方军团拉文卡守军", mutants: "悲风氏族佣兵" },
  alliesLabel: "企业第100山地师",
  // 工业区有工厂和集中补给，重船厂和加工中心往前线调兵；炮塔不补，枢纽失守就停
  enemyProduction: [{ faction: "legion", unitIds: ["legion_clone", "servant_troops", "exo_infantry"], startingFunds: { coins: 200, alloy: 60 },
    maxAlive: 26, maxProduced: 8, fromTurn: 2, untilTurn: 13 }],
  unlockedUnitIds: ["exo_infantry", "mortar_squad"], unlockedEliteIds: [],
  allowedGeneralIds: ["moles", "irena"],
  startingResources: { coins: 240, alloy: 90, tech: 90, respawnPoints: 5 }, maxTurns: 18,
  tiles: buildScenarioGrid(16, 11, "alliance", "legion", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...skulls, ...expedition, ...turrets, ...servants, ...regulars, ...mutants],
  // 老玩家：中央碉堡前多一队光荣军；硬核：中央碉堡后多一队正规军
  difficultyUnits: {
    veteranOnly: [hold(u("vo24-1", "legion_clone", "legion", 7, 6), 1)],
    hardcore: [hold(u("h24-1", "exo_infantry", "legion", 7, 5), 0)],
  },
  objectives: [
    { id: "obj-24-ravinka", type: "capture", text: "拿下中沙丘哨所，让狼蛛炸开中央碉堡；从缺口突破，攻占深水港和工业枢纽",
      targetCoords: [PORT, HUB], afterEventIds: ["evt-24-breach", "evt-24-port", "evt-24-hub"] },
    { id: "obj-24-wind", type: "eliminate", text: "打垮不肯缴械的悲风氏族佣兵", targetUnitUids: MUTANTS, optional: true },
  ],
  introDialogues: [
    say("旁白", "214年十一月，巴托亚，拉文卡河东南岸的工业区。联军在这里被挡了一个多月。"),
    say("旁白", "卢比斯最初只有一万人，现在手里有三支正规万人队、七支仆从军和二十万光荣军。"),
    say("moles", "反斜面上那几座碉堡，炮口全对着我们。硬冲，坦克一辆也剩不下。"),
    say("irena", "狼蛛送到前沿了。拿下沙丘哨所，它们就能钻进地道。"),
    say("wenzi", "地精的轰炸机在路上，先帮你们把壕沟里的人压下去。"),
  ],
  victoryDialogues: [
    say("旁白", "悲风氏族的灰变种人佣兵不肯缴械，还开口要谈新的雇佣价钱。谈不拢，又打了起来。"),
    say("moles", "他们的巢在东北二十公里的废城里，交给丛林去清。"),
    say("旁白", "企业第100、101师在外围挡住了南方军团的援军。"),
    say("旁白", "工业区成立了自治委员会，原来的工人都安顿下来，奴隶制的规矩要一条条废掉。"),
    say("fangchang", "工厂要转产，工人要吃饭。仗打完了，难的才开始。"),
    say("旁白", "十二月，联盟通过法案接管这片工业设施，订单和资金开始流进拉文卡。"),
  ],
  events: [
    // 944：地精的 W-3 和超音速机炮扫射，把守军压回壕沟；这一轮杀不光谁
    {
      id: "evt-24-strafe", trigger: "turn", turn: 2,
      dialogues: [
        say("wenzi", "地精进场！机炮扫一遍壕沟，炸弹扔到碉堡后面！"),
        say("旁白", "守军被压回壕沟里，可反斜面上的碉堡一座也没少。"),
      ],
      bombard: { coords: [ax(6, 6), ax(9, 6), ax(12, 6), ax(10, 6), ax(9, 4), ax(13, 4)], damage: 30, targetFactions: ["legion"] },
    },
    // 944：狼蛛从哨所钻进半人高的地道，等离子刀切开碉堡的钢门，战斗部炸掉里面的炮塔（结构还在，只是炮没了）
    {
      id: "evt-24-spider-w", trigger: "capture", coord: OUTPOST_W,
      dialogues: [
        say("旁白", "八条腿的狼蛛钻进半人高的地道，用等离子刀切开了碉堡的钢门。"),
        say("旁白", "一声闷响，西边碉堡里的炮塔哑了。"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [TURRETS[0]], targetFactions: ["legion"] },
    },
    {
      id: "evt-24-spider-c", trigger: "capture", coord: OUTPOST_C,
      dialogues: [say("旁白", "中间那条地道最长。狼蛛爬到底，炸开了中央碉堡的H形内室。")],
      bombard: { coords: [], damage: 999, targetUnitUids: [TURRETS[1]], targetFactions: ["legion"] },
    },
    {
      id: "evt-24-spider-e", trigger: "capture", coord: OUTPOST_E,
      dialogues: [say("旁白", "东边的碉堡也被炸开，炮塔歪在一边冒着烟。")],
      bombard: { coords: [], damage: 999, targetUnitUids: [TURRETS[2]], targetFactions: ["legion"] },
    },
    // 944：中央碉堡炸开就有了缺口，装甲冲锋；两侧碉堡可以炸也可以绕。企业第 100 山地师绕第 112、113 万人队的侧翼
    {
      id: "evt-24-breach", trigger: "capture", coord: OUTPOST_C, afterEventIds: ["evt-24-spider-c"],
      dialogues: [
        { ...say("moles", "中间炸开了！全体坦克，从缺口冲！"), ifAlive: ["u24-moles"] },
        say("旁白", "企业第100山地师从东南绕上来，去抄第112、113万人队的侧翼。"),
      ],
      spawnUnits: enterprise,
    },
    {
      id: "evt-24-glory-1", trigger: "turn", turn: 5, unlessEventIds: ["evt-24-hub"],
      dialogues: [say("旁白", "卢比斯又填上来一批光荣军。克隆人顶着炮火往前冲。")],
      spawnUnits: [
        u(GLORY_1[0], "legion_clone", "legion", 8, 0),
        u(GLORY_1[1], "legion_clone", "legion", 9, 0),
        u(GLORY_1[2], "legion_clone", "legion", 10, 0),
      ],
    },
    {
      id: "evt-24-servant-wave", trigger: "turn", turn: 7, unlessEventIds: ["evt-24-port"],
      dialogues: [say("旁白", "两支仆从军从北面的后备阵地压了上来。")],
      spawnUnits: [
        u(SERVANT_WAVE[0], "servant_troops", "legion", 13, 1),
        u(SERVANT_WAVE[1], "servant_troops", "legion", 14, 2),
      ],
    },
    {
      id: "evt-24-glory-2", trigger: "turn", turn: 9, unlessEventIds: ["evt-24-hub"],
      dialogues: [say("旁白", "又一批光荣军填进缺口。他们不问前面死了多少人。")],
      spawnUnits: [
        u(GLORY_2[0], "legion_clone", "legion", 9, 1),
        u(GLORY_2[1], "legion_clone", "legion", 10, 1),
        u(GLORY_2[2], "legion_clone", "legion", 6, 0),
      ],
    },
    // 944：港口丢了，仆从军先扔枪
    {
      id: "evt-24-port", trigger: "capture", coord: PORT, afterEventIds: ["evt-24-breach"],
      dialogues: [
        say("旁白", "深水港拿下了。仆从军先扔下了枪，一片片举起手。"),
        { ...say("irena", "缴了械的带到后面去，别挡着坦克的路。"), ifAlive: ["u24-irena"] },
      ],
      surrenderUnitUids: SERVANTS,
    },
    // 944：亲卫打到最后，正规军陆续投降；卢比斯命亲卫放下武器，随后自尽。灰变种人佣兵不在投降名单里
    {
      id: "evt-24-hub", trigger: "capture", coord: HUB, afterEventIds: ["evt-24-port"],
      dialogues: [
        say("旁白", "工业枢纽里，卢比斯的亲卫打到了最后。正规军开始成批投降。"),
        say("旁白", "卢比斯在电台里命令亲卫放下武器，随后开枪自尽。"),
        { ...say("moles", "灰皮肤的佣兵还在东边打，他们不认这个投降。"), ifAlive: ["u24-moles", ...MUTANTS] },
      ],
      surrenderUnitUids: REGULARS,
      endProductionFactions: ["legion"],
    },
  ],
};

export const STAGE_24_TURRETS = TURRETS;
export const STAGE_24_SERVANTS = SERVANTS;
export const STAGE_24_REGULARS = REGULARS;
export const STAGE_24_MUTANTS = MUTANTS;

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_24_RAVINKA_214: ScenarioDef = dressUnits(STAGE_24_RAVINKA_214_BASE, [
  { defId: "enterprise_mercenary", art: "enterprise_mountain_infantry", label: "企业第100山地师步兵" },
]);
