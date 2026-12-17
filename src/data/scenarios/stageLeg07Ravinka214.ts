import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 军团线第七关，军团视角（第 944 章开头的回顾）：联盟在永夜港登陆、打垮城防军和十万预备役之后，南方军团才想起坐了大半年冷板凳的
// “沙漠雄狮”卢比斯万夫长。他赶在联盟的轰炸机到来之前疏散了拉文卡工业区的关键设施，就地取材把工业区修成堡垒，
// 靠仅有的一万名士兵撑住了联盟两轮进攻，等到了后方的援军（第 112、113 万人队、七支仆从军万人队和二十万光荣军）。
// 联盟这边是骷髅兵团、丛林兵团、地精兵团和威兰特人远征军；骷髅的 155 自行火炮隔三差五打两发，地精的 W-3 几乎天天往工业区里扔炸弹。
// 这一关只打“两轮进攻、等到援军”：守满回合就算赢。一个月后的狼蛛突破、卢比斯自尽都在主线第 24 关，不写进本关。
// 地图和主线第 24 关是同一片工业区（北上西左，河在西北）；卢比斯是将领，带着亲卫队守工业枢纽（锁定），这一关没有他的原话，只在旁白里出现。
const MAP = [
  "WWWWWW......R...", // 0 拉文卡河；铁路出口(12,0)：援军从这里来
  "WWWWWC.C...UU...", // 1 深水港(5,1)、重船厂(7,1)
  "....R.U.C..C..U.", // 2 河岸公路；工业枢纽(8,2)是卢比斯的指挥所，第四加工中心(11,2)
  "....R.RRRRRRR...", // 3 北线铁路
  "..U.........U...", // 4 火弩炮位(7,4)/(10,4)
  "................", // 5 反斜面混凝土碉堡(5,5)/(8,5)/(11,5)，里面是从生产线上拆下来的征服者十号炮塔
  "................", // 6 连接碉堡的交通壕(6,6)/(9,6)/(12,6)
  ".....C..C..C....", // 7 沙丘上的三个前沿哨所
  "................", // 8 沙丘前的开阔地
  "................", // 9 骷髅兵团的坦克和奇美拉
  "........C.......", // 10 联军前进兵站(8,10)、155 自行火炮
];
const TERRAIN: Record<string, TerrainType> = { W: "river", R: "road", ".": "plains", C: "city", U: "ruins" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const OUTPOSTS = [ax(5, 7), ax(8, 7), ax(11, 7)];
const PORT = ax(5, 1);
const HUB = ax(8, 2);
const RAIL = ax(12, 0);
const BUNKERS = [ax(5, 5), ax(8, 5), ax(11, 5)];
const TRENCHES = [ax(6, 6), ax(9, 6), ax(12, 6)];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 10, "联军前进兵站", "alliance"), ...noIncome },
  { ...site(5, 7, "西沙丘哨所", "legion"), ...noIncome },
  { ...site(8, 7, "中沙丘哨所", "legion"), ...noIncome },
  { ...site(11, 7, "东沙丘哨所", "legion"), ...noIncome },
  { ...site(5, 1, "深水港", "legion", true), ...noIncome },
  { ...site(7, 1, "重船厂", "legion"), ...noIncome },
  { ...site(8, 2, "工业枢纽", "legion", true), ...noIncome },
  { ...site(11, 2, "第四加工中心", "legion"), ...noIncome },
  ...[5, 8, 11].map((col): GridBrush => ({ col, row: 5, terrain: "plains", structure: { kind: "bunker", faction: "legion" } })),
  ...[6, 9, 12].map((col): GridBrush => ({ col, row: 6, terrain: "plains", structure: { kind: "trench", faction: "legion" } })),
];
// 沙丘以南是联军阵地，以北都是卢比斯的防区
const startOwner = (_col: number, row: number) => (row >= 8 ? "alliance" as const : "legion" as const);

// 第 111 万人队：卢比斯手上仅有的一万人。碉堡里是拆下来的征服者炮塔，炮位上是火弩
const mine = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "legion", col, row, undefined, 1, 2);
const TURRETS = ["l7-turret-w", "l7-turret-c", "l7-turret-e"];
const GUARD = "l7-guard";
const legion = [
  mine(TURRETS[0], "conqueror_turret", 5, 5), mine(TURRETS[1], "conqueror_turret", 8, 5), mine(TURRETS[2], "conqueror_turret", 11, 5),
  mine("l7-111-1", "exo_infantry", 5, 7), mine("l7-111-2", "exo_infantry", 8, 7), mine("l7-111-3", "exo_infantry", 11, 7),
  mine("l7-trench-1", "graycoat_infantry", 6, 6), mine("l7-trench-2", "graycoat_infantry", 9, 6), mine("l7-trench-3", "graycoat_infantry", 12, 6),
  mine("l7-huonu-1", "huonu_spg", 7, 4), mine("l7-huonu-2", "huonu_spg", 10, 4),
  mine("l7-greyhound", "greyhound_recon", 4, 4),
  // 卢比斯的亲卫队守着工业枢纽
  { ...mine(GUARD, "exo_infantry", 8, 2), generalId: "lubisi" },
];

// 第一轮进攻：骷髅兵团的坦克和奇美拉打头，鼹鼠站在坦克炮塔里指挥；丛林的重步兵和威兰特人远征军跟在后面
const foe = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "alliance", col, row, undefined, 1, 2);
const MOLES = "l7-moles";
const firstWave = [
  u(MOLES, "alliance_tank_3", "alliance", 7, 9, "moles", 1, 2),
  foe("l7-tank-1", "alliance_tank_3", 9, 9),
  foe("l7-chimera-1", "chimera_ifv", 5, 9), foe("l7-chimera-2", "chimera_ifv", 11, 9),
  foe("l7-exp-1", "exo_infantry", 6, 10), foe("l7-exp-2", "exo_infantry", 10, 10),
  foe("l7-jungle-1", "k10_heavy_infantry", 12, 10),
  foe("l7-spg", "spg_155", 3, 10),
];
// 第二轮进攻
const SECOND = [
  foe("l7-tank-2", "alliance_tank_3", 8, 10),
  foe("l7-chimera-3", "chimera_ifv", 13, 10),
  foe("l7-exp-3", "exo_infantry", 4, 10), foe("l7-exp-4", "exo_infantry", 14, 9),
  foe("l7-jungle-2", "k10_heavy_infantry", 2, 10),
];
// 援军：第 112、113 万人队和光荣军，从北线铁路下来
const RELIEF = [
  mine("l7-112", "exo_infantry", 12, 1), mine("l7-113", "exo_infantry", 13, 1),
  mine("l7-glory-1", "legion_clone", 12, 0), mine("l7-glory-2", "legion_clone", 13, 0), mine("l7-glory-3", "legion_clone", 14, 1),
];
const REAR = MAP.flatMap((line, row) => (row >= 1 && row <= 4 ? [...line].map((_ch, col) => ax(col, row)) : []));

export const LEG07_UIDS = { TURRETS, GUARD, MOLES, SECOND: SECOND.map((x) => x.uid), RELIEF: RELIEF.map((x) => x.uid) };
export const LEG07_COORDS = { OUTPOSTS, PORT, HUB, RAIL, BUNKERS, TRENCHES, REAR };

export const STAGE_LEG07_RAVINKA_214: ScenarioDef = {
  ...blueprint212("leg-07-ravinka-214"), playerFaction: "legion", width: 16, height: 11,
  // 和主线第 24 关是同一片工业区
  mapArtOrder: 24,
  hostileFactions: ["alliance"],
  factionLabels: { legion: "南方军团第111万人队（卢比斯）", alliance: "骷髅兵团、丛林兵团与威兰特人远征军" },
  // 就地取材修好的堡垒：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["lubisi"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 9,
  tiles: buildScenarioGrid(16, 11, "legion", "alliance", brushes, startOwner),
  units: [...legion, ...firstWave],
  difficultyUnits: {
    veteran: [foe("l7-v-1", "exo_infantry", 4, 9)],
    hardcore: [foe("l7-h-1", "chimera_ifv", 13, 9), foe("l7-h-2", "exo_infantry", 2, 9)],
  },
  objectives: [
    { id: "obj-l7-hold", type: "survive", text: "顶住联盟的两轮进攻，守住工业枢纽和深水港，等到援军", targetCoords: [HUB, PORT], untilEventIds: ["evt-l7-relief"] },
    { id: "obj-l7-outposts", type: "survive", text: "三座沙丘哨所一座也不丢", targetCoords: OUTPOSTS, untilEventIds: ["evt-l7-relief"], optional: true },
    { id: "obj-l7-turrets", type: "protect", text: "碉堡里的三门征服者炮塔都要留下", targetUnitUids: TURRETS, optional: true },
  ],
  introDialogues: [
    say("旁白", "巴托亚，拉文卡河东南岸的工业区。南方军团近三分之一的产值出在这里。"),
    say("旁白", "联盟在永夜港登陆之后，军团才想起坐了大半年冷板凳的“沙漠雄狮”——卢比斯万夫长。"),
    say("旁白", "他赶在轰炸机到来之前疏散了关键设施，就地取材，把工业区修成了堡垒。"),
    say("旁白", "混凝土碉堡修在沙丘的反斜面，里面是从生产线上拆下来的征服者炮塔。"),
    say("旁白", "可他手上只有一万人。援军还在路上。"),
  ],
  victoryDialogues: [
    say("旁白", "第112、113万人队顺着铁路开进了工业区，七支仆从军和二十万光荣军跟在后面。"),
    say("旁白", "靠着一万人，卢比斯撑住了联盟的两轮进攻。"),
    { ...say("moles", "这次确实撞上了个狠角色。"), ifAlive: [MOLES] },
    say("旁白", "拉文卡工业区在他的指挥下又撑了整整一个月，丝毫没有露出颓势。"),
  ],
  events: [
    // 地精的 W-3 几乎天天往工业区里扔炸弹
    {
      id: "evt-l7-bomb-1", trigger: "turn", turn: 2,
      dialogues: [say("旁白", "地精兵团的W-3从头顶飞过，炸弹落进了工业区。好在要紧的设施早就搬走了。")],
      bombard: { coords: REAR, damage: 25, targetFactions: ["legion"] },
    },
    // 骷髅的 155 自行火炮隔三差五打两发
    {
      id: "evt-l7-shell", trigger: "turn", turn: 3, whileAlive: ["l7-spg"],
      dialogues: [say("旁白", "骷髅兵团的155毫米自行火炮砸在沙丘上。碉堡修在反斜面，大半炮弹落了空。")],
      bombard: { coords: [...OUTPOSTS, ...TRENCHES], damage: 20, targetFactions: ["legion"] },
    },
    {
      id: "evt-l7-second", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "联盟重整了队伍，第二轮进攻压了上来。"),
        { ...say("moles", "第一轮没啃动。再来一次，盯着中间那座碉堡打。"), ifAlive: [MOLES] },
      ],
      spawnUnits: SECOND,
      difficultySpawns: {
        veteran: [foe("l7-v-2", "exo_infantry", 6, 8)],
        hardcore: [foe("l7-h-3", "alliance_tank_3", 10, 8), foe("l7-h-4", "exo_infantry", 12, 8)],
      },
    },
    {
      id: "evt-l7-bomb-2", trigger: "turn", turn: 6,
      dialogues: [say("旁白", "W-3又来了一趟。")],
      bombard: { coords: REAR, damage: 25, targetFactions: ["legion"] },
    },
    {
      id: "evt-l7-relief", trigger: "turn", turn: 8,
      dialogues: [
        say("旁白", "北线铁路上传来汽笛声。第112、113万人队的军列开进了工业区。"),
        say("旁白", "援军到了。"),
      ],
      spawnUnits: RELIEF,
    },
  ],
};
