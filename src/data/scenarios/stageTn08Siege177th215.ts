import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 企业外传，企业视角（第 949 章）：经过一个月的鏖战，企业第 100 师和第 101 师重挫了南方军团派往前线的部队，
// 并在三日的围困之后全歼了南方军团第 177 万人队。这支部队新组建不久，平均年龄不过十八岁，还有十一二岁的孩子。
// 战俘被火车送去拉文卡工业区；联军推到了赤道线上，海上有南海联盟舰队支援，天上有战斗机。正常打赢。
// 原著只写了结果：做成围困三天、逼他们放下武器，不设“全部消灭”的目标。唐风（已是营长）没有立绘，只在旁白里出现。
// 两个师的步兵沿用企业佣兵的数值、换了自己的兵牌（主线拉文卡一关同样）。
const MAP = [
  "..u...=....u..WW", // 0 北面：南方军团援兵来的路
  ".F..u.=.u..F..WW", // 1
  "..u...C...u...WW", // 2 (6,2) 北面的公路口
  ".u..u.=.u..u..WW", // 3
  "..F..uuuu..F.WWW", // 4
  ".uC..uCuu..C.WWW", // 5 (2,5) 西面的高地、(6,5) 镇中心、(11,5) 东面的海边
  "..F..uuuu..F.WWW", // 6
  ".u..u.=.u..u..WW", // 7
  "..u...=...u...WW", // 8
  ".F..u.C.u..F..WW", // 9 (6,9) 火车站
  "......=.......WW", // 10
];
const TERRAIN: Record<string, TerrainType> = { W: "river", u: "ruins", ".": "plains", "=": "road", C: "city", F: "forest" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const NORTH = ax(6, 2);
const WEST = ax(2, 5);
const EAST = ax(11, 5);
const RING = [NORTH, WEST, EAST];
const TOWN = ax(6, 5);
const STATION = ax(6, 9);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(6, 2, "北面的公路口", "enterprise", true), ...noIncome },
  { ...site(2, 5, "西面的高地", "enterprise", true), ...noIncome },
  { ...site(11, 5, "东面的海边", "enterprise", true), ...noIncome },
  { ...site(6, 5, "第177万人队困守的镇子", "legion"), ...noIncome },
  { ...site(6, 9, "火车站", "enterprise", true), ...noIncome },
  // 围了一个月：三处阵地前都挖好了战壕
  ...[[3, 5], [1, 4], [5, 3], [10, 5]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "enterprise" } })),
];
// 镇子和北面援兵来的路归南方军团，其余是企业两个师围起来的
const inTown = (col: number, row: number) => row >= 4 && row <= 6 && col >= 5 && col <= 8;
const startOwner = (col: number, row: number) => (inTown(col, row) || row === 0 ? "legion" as const : "enterprise" as const);

// 企业第 100、101 师：三面围住镇子，火车站在南边
const mine = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "enterprise", col, row, undefined, 1, 2);
const divisions = [
  mine("tn8-north-1", "enterprise_mercenary", 6, 2), mine("tn8-north-2", "enterprise_mercenary", 5, 2),
  mine("tn8-west-1", "enterprise_mercenary", 2, 5), mine("tn8-west-2", "enterprise_mercenary", 2, 4),
  mine("tn8-east-1", "enterprise_mercenary", 11, 5), mine("tn8-east-2", "enterprise_mercenary", 11, 6),
  mine("tn8-south-1", "enterprise_mercenary", 6, 8), mine("tn8-mortar", "mortar_squad", 6, 9),
  mine("tn8-cloudwing", "cloudwing_gunship", 8, 8),
];

// 第 177 万人队：新组建不久的部队，大部分缩在镇子里，有一支往外冲
const foe = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "legion", col, row, undefined, 1, 1);
const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const trapped = [
  hold(foe("tn8-town-exo", "exo_infantry", 6, 5), 0), foe("tn8-town-mortar", "mortar_squad", 7, 5),
  hold(foe("tn8-town-tank", "conqueror_5", 6, 4), 1),
  hold(foe("tn8-gc-1", "graycoat_infantry", 5, 4), 1), hold(foe("tn8-gc-2", "graycoat_infantry", 8, 4), 1), hold(foe("tn8-gc-3", "graycoat_infantry", 5, 6), 1),
  hold(foe("tn8-gc-4", "graycoat_infantry", 8, 6), 1), foe("tn8-gc-5", "graycoat_infantry", 7, 6),
];
// 南方军团派来的援兵从西北面压上来，想把第 177 万人队接出去
const toWest = { kind: "attack" as const, target: WEST };
const RELIEF = [
  { ...foe("tn8-relief-1", "graycoat_infantry", 0, 0), aiOrder: toWest },
  { ...foe("tn8-relief-3", "graycoat_infantry", 1, 0), aiOrder: toWest },
  { ...foe("tn8-relief-2", "graycoat_infantry", 2, 0), aiOrder: toWest },
];
const TOWN_TILES = MAP.flatMap((line, row) => [...line].flatMap((_ch, col) => (inTown(col, row) ? [ax(col, row)] : [])));

export const TN08_UIDS = { RELIEF: RELIEF.map((x) => x.uid) };
export const TN08_COORDS = { NORTH, WEST, EAST, RING, TOWN, STATION, TOWN_TILES };

const STAGE_TN08_SIEGE177TH_215_BASE: ScenarioDef = {
  ...blueprint212("tn-08-177th-215"), playerFaction: "enterprise", width: 16, height: 11,
  // 和拉文卡同在南方军团的殖民地
  mapArtOrder: 24,
  hostileFactions: ["legion"],
  factionLabels: { enterprise: "企业第100、101师", legion: "南方军团第177万人队与援兵" },
  // 围困三天：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "enterprise", "legion", brushes, startOwner),
  units: [...divisions, ...trapped],
  difficultyUnits: {
    veteran: [hold(foe("tn8-v-1", "graycoat_infantry", 7, 4), 1)],
    hardcore: [hold(foe("tn8-h-1", "graycoat_infantry", 6, 6), 1), hold(foe("tn8-h-2", "graycoat_infantry", 5, 5), 1)],
  },
  objectives: [
    { id: "obj-tn8-ring", type: "survive", text: "把第177万人队围在镇子里：北、西、东三处阵地一处都不能丢", targetCoords: RING, untilEventIds: ["evt-tn8-surrender"] },
    { id: "obj-tn8-station", type: "survive", text: "火车站也不能丢：战俘要坐火车送去拉文卡", targetCoords: [STATION], untilEventIds: ["evt-tn8-surrender"], optional: true },
    { id: "obj-tn8-relief", type: "eliminate", text: "镇子里的军团投降之前，打退西北面压上来的援兵", targetUnitUids: RELIEF.map((x) => x.uid), optional: true },
  ],
  introDialogues: [
    say("旁白", "南方军团的殖民地。企业第100师和第101师在这里打了一个月。"),
    say("旁白", "南方军团派往前线的部队被他们重挫，第177万人队被围在了海边的一座镇子里。"),
    say("旁白", "这是一条沿着海岸线的狭长土地。海上有南海联盟的舰队，天上有战斗机。"),
  ],
  victoryDialogues: [
    say("旁白", "围到第三天，第177万人队放下了武器。"),
    say("旁白", "这支部队新组建不久，平均年龄不过十八岁，里面还有十一二岁的孩子。"),
    say("旁白", "当上营长的唐风看着蹲在墙角的少年们，想起了十峰山上的自己。"),
    say("旁白", "他说错不在这些孩子，错的是给孩子们洗脑的家伙。战俘坐火车送去了拉文卡。"),
    say("旁白", "南方军团的殖民地解放了一半。联军推到了赤道线上，马上就要进入北半球。"),
  ],
  events: [
    {
      id: "evt-tn8-guns", trigger: "turn", turn: 2,
      dialogues: [say("旁白", "海上的南海联盟舰队打来几轮舰炮，落在镇子里。")],
      bombard: { coords: TOWN_TILES, damage: 25, targetFactions: ["legion"] },
    },
    {
      id: "evt-tn8-relief", trigger: "turn", turn: 4,
      dialogues: [say("旁白", "南方军团的援兵从西北面压了上来，想把第177万人队接出去。")],
      spawnUnits: RELIEF,
      difficultySpawns: { veteran: [{ ...foe("tn8-v-2", "graycoat_infantry", 3, 0), aiOrder: toWest }] },
    },
    // 949：三日的围困之后，第 177 万人队投降
    {
      id: "evt-tn8-surrender", trigger: "turn", turn: 7,
      dialogues: [say("旁白", "第三天，镇子里的枪声停了。")],
      surrenderFactions: ["legion"],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_TN08_SIEGE177TH_215: ScenarioDef = dressUnits(STAGE_TN08_SIEGE177TH_215_BASE, [
  { defId: "enterprise_mercenary", art: "enterprise_mountain_infantry", label: "企业山地师步兵" },
]);
