import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 军团线第三关，军团视角（第 468~470 章）：G40-1 号阵地沦陷的那天黄昏，总指挥部越级调来第四万人队的直属千人队，
// 由千夫长西蒙德接管 330 号高地。高地上原本只有约特的第 11 支援中队（四门四联高炮、两挺重机枪）。
// 西蒙德料到联盟会从西南侧的山丘渗透，把一门高炮挪了过去（468）。晚上八点二十二分，枪声先从东南侧响起：
// 羊又包带五百步兵佯攻，两支百人队摸到东侧、南侧山脚；照明弹升空。负债大眼的自杀式无人机敲掉三门高炮，
// 西蒙德下令打 EMP 弹，无人机下饺子似的掉在地上，部分死亡之爪失控（469）。边缘划水吹响冲锋哨，狼骑从西南坡冲上阵地，
// 战斗持续了足足一个小时，330 高地失守；死亡兵团五百佯攻步兵伤亡过六成，狼骑死了一百二十个，死爪阵亡七十八只（470）。
// 这一仗军团输了：胜利条件是原著里直属千人队真做到的事——撑满那一个小时，让对面付出代价。
const MAP = [
  "MM..M...R...MM.M", // 0 北边的公路：17 公里外是第四万人队指挥所
  "M..F.MM.R.MM..FM", // 1
  ".F..M.u.u.u.M...", // 2
  "..M..uuuCuu.M...", // 3 (8,3) 330 号高地观察哨
  ".F..u.u...u.u.F.", // 4 半坡上的散兵坑
  "F.F..........R..", // 5
  "FFF.F..F...F.R..", // 6 西南：长满沙棘草的山丘
  "FF.F.F......R...", // 7
  "F.F.F....F..R...", // 8 东南：通往公路的山脚
  ".FFF..F....R....", // 9
  "F.F.F.....R.....", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const SUMMIT = ax(8, 3);
const SW_HILL = ax(2, 7);
const SE_FOOT = ax(12, 7);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const TRENCHES: Array<[number, number]> = [[5, 3], [6, 3], [7, 3], [9, 3], [10, 3], [4, 4], [6, 4], [10, 4], [12, 4]];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  ...TRENCHES.map(([col, row]): GridBrush => ({ col, row, terrain: TERRAIN[MAP[row][col]], structure: { kind: "trench", faction: "legion" } })),
  { ...site(8, 3, "330号高地观察哨", "legion", true), ...noIncome, structure: { kind: "trench", faction: "legion" } },
  { ...site(2, 7, "西南侧山丘的反斜面", "alliance"), ...noIncome },
  { ...site(12, 7, "东南侧山脚的公路", "alliance"), ...noIncome },
];
// 高地和北边的公路归军团；南半边的山丘和山脚是对面摸上来的地方
const startOwner = (_col: number, row: number) => (row <= 4 ? "legion" as const : "alliance" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });

// 直属千人队：血统纯正的威兰特人，人手一把突击步枪、一套防弹甲，弹药是一般部队的三倍（468）
const XIMENGDE = "l3-ximengde";
const mine = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 | 3 = 2, hp = 1) => u(uid, defId, "legion", col, row, undefined, hp, vet);
const DIRECT = ["l3-direct-1", "l3-direct-2", "l3-direct-3", "l3-direct-4", "l3-direct-5", "l3-direct-6"];
const direct = [
  { ...u(XIMENGDE, "graycoat_infantry", "legion", 8, 3, "ximengde", 1, 3), morale: "high" as const },
  mine(DIRECT[0], "graycoat_infantry", 6, 3, 3), mine(DIRECT[1], "graycoat_infantry", 10, 3, 3),
  mine(DIRECT[2], "graycoat_infantry", 6, 4, 3), mine(DIRECT[3], "graycoat_infantry", 10, 4, 3),
  mine(DIRECT[4], "graycoat_infantry", 7, 3, 3), mine(DIRECT[5], "graycoat_infantry", 9, 3, 3),
];
// 约特的第 11 支援中队：四门四联高炮（一门被西蒙德挪到西南侧的突出部）、迫击炮和半山腰的工兵（468）
const AA = ["l3-aa-1", "l3-aa-2", "l3-aa-3", "l3-aa-4"];
const MORTAR = "l3-mortar";
const ENGINEERS = "l3-engineers";
const support = [
  hold(mine(AA[0], "legion_quad_aa", 4, 4, 1), 0),
  hold(mine(AA[1], "legion_quad_aa", 7, 2, 1), 0),
  hold(mine(AA[2], "legion_quad_aa", 9, 2, 1), 0),
  hold(mine(AA[3], "legion_quad_aa", 12, 4, 1), 0),
  mine(MORTAR, "mortar_squad", 8, 2),
  mine(ENGINEERS, "legion_clone", 11, 5, 1, 0.6),
];

// 死亡兵团：东南侧的佯攻和两支摸到山脚的百人队先开火（468）
const enemy = (uid: string, defId: string, col: number, row: number, generalId?: string, vet: 1 | 2 | 3 = 2) => u(uid, defId, "alliance", col, row, generalId, 1, vet);
const FEINT = ["l3-feint-1", "l3-feint-2", "l3-feint-3"];
const opening = [
  // 东南侧山丘上的散兵坑：轻机枪和步枪对着高地扫射
  hold(enemy(FEINT[0], "exo_infantry", 13, 6), 1),
  hold(enemy(FEINT[1], "exo_infantry", 14, 7), 1),
  hold(enemy(FEINT[2], "exo_infantry", 13, 8), 1),
  // 两支百人队摸到东侧、南侧山脚，和岗哨、工兵交上了火
  charge(enemy("l3-east", "exo_infantry", 13, 4, undefined, 1), SUMMIT),
  charge(enemy("l3-south", "exo_infantry", 9, 6, undefined, 1), SUMMIT),
];
// 469：边缘划水吹响冲锋哨，狼骑从西南坡冲上阵地
const BIANYUAN = "l3-bianyuan";
// EMP 让一部分死亡之爪失控，饲主只能忍痛补掉：冲上来的狼骑并不满编
const RIDERS = [BIANYUAN, "l3-rider-1", "l3-rider-2"];
const wolfRiders = [
  charge({ ...enemy(BIANYUAN, "tamed_deathclaw", 2, 7, "bianyuan"), hp: 210 }, SUMMIT),
  charge({ ...enemy(RIDERS[1], "tamed_deathclaw", 1, 6, undefined, 1), hp: 170 }, SUMMIT),
  charge({ ...enemy(RIDERS[2], "tamed_deathclaw", 3, 8, undefined, 1), hp: 170 }, SUMMIT),
];
// 469：听到冲锋的哨声，佯攻的步兵也冲了上来；后面蹬三轮的弟兄们陆续赶到
const secondWave = [charge(enemy("l3-wave-1", "exo_infantry", 14, 5), SUMMIT), charge(enemy("l3-wave-2", "exo_infantry", 11, 9), SUMMIT)];

export const LEG03_UIDS = { XIMENGDE, DIRECT, AA, MORTAR, ENGINEERS, FEINT, BIANYUAN, RIDERS, WAVE: secondWave.map(x => x.uid) };
export const LEG03_COORDS = { SUMMIT, SW_HILL, SE_FOOT };

export const STAGE_LEG03_HILL330_212: ScenarioDef = {
  ...blueprint212("leg-03-hill330-212"), playerFaction: "legion", width: 16, height: 11,
  // 和主线“G40防线与330高地”是同一片山区
  mapArtOrder: 11,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "新联盟死亡兵团" },
  // 一夜的守山：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["ximengde"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 6,
  tiles: buildScenarioGrid(16, 11, "legion", "alliance", brushes, startOwner),
  units: [...direct, ...support, ...opening],
  difficultyUnits: {
    veteran: [charge(enemy("l3-v-1", "exo_infantry", 14, 6), SUMMIT)],
    hardcore: [charge(enemy("l3-h-1", "exo_infantry", 8, 7), SUMMIT), hold(enemy("l3-h-2", "exo_infantry", 15, 7), 1)],
  },
  objectives: [
    { id: "obj-l3-summit", type: "survive", text: "守住330号高地观察哨，撑满这一个小时", targetCoords: [SUMMIT] },
    { id: "obj-l3-feint", type: "eliminate", text: "让东南侧佯攻的步兵付出代价：打掉两队", targetUnitUids: FEINT.slice(0, 2), optional: true },
    { id: "obj-l3-ximengde", type: "protect", text: "西蒙德撑到最后", targetUnitUids: [XIMENGDE], optional: true },
  ],
  introDialogues: [
    say("旁白", "330号高地，黄昏刚刚落下。G40-1号阵地已经沦陷，最晚48小时，联盟的坦克就会开到山脚下。"),
    say("旁白", "三十辆轻型卡车开上阵地：直属千人队人手一把自动步枪，人均一套防弹甲。"),
    say("ximengde", "总指挥部的命令，让我前往330号高地，接管这里的防御。"),
    say("ximengde", "西南侧阵地存在防御缺口，拆一门防空炮放到那里。"),
    say("ximengde", "330号高地决定了他们能走多远。让你的人做好心理准备，今晚八成会有场硬仗。"),
  ],
  victoryDialogues: [
    say("旁白", "这场仗持续了足足一个小时。"),
    say("旁白", "高地最后还是丢了。可死亡兵团五百名佯攻的步兵，伤亡过了六成。"),
    say("旁白", "五百狼骑死了一百二十个，死亡之爪阵亡七十八只。"),
    say("旁白", "同一时间，第四万人队的指挥所被伞兵端了。索夫特到最后也没想明白，进攻330号高地的到底是谁。"),
    say("旁白", "答案是一群从一百五十公里外的戈壁上走过来的人。"),
  ],
  events: [
    // 468：晚上八点二十二分，枪声先从东南侧响起；照明弹升空
    {
      id: "evt-l3-flare", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "宁静的夜晚被一声枪响打破。半山腰的工兵中枪倒地，密集的枪声在东南侧响成一片。"),
        say("ximengde", "竟然是东南方向！第1支援中队发射照明弹！"),
        say("旁白", "十数枚照明弹升上天空。东南侧的山丘上趴着一道道人影，两支百人队已经摸到了东侧和南侧的山脚。"),
        say("ximengde", "给我狠狠地打！告诉他们什么才叫真正的王牌！"),
      ],
    },
    // 469：自杀式无人机敲掉三门高炮；西蒙德下令打 EMP 弹
    {
      id: "evt-l3-drones", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "一架无人机收束了机翼，从天而降。防空炮连同旁边的三名士兵，一并被火光吞了进去。"),
        say("旁白", "很快又是两座防空炮被送走，整个高地上只剩下了最后一座。"),
        say("ximengde", "用EMP弹！管不了那么多了！"),
        say("旁白", "一声短促的嗡鸣贯穿了整个战场。高地坠入黑暗，低空的无人机下饺子似的落在地上。"),
        say("旁白", "对面死亡之爪后颈的神经连接装置也挨了一下，有几只当场失控。"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: AA.slice(0, 3) },
    },
    // 469：边缘划水吹响冲锋哨，狼骑从西南坡冲上来；佯攻的步兵跟着冲锋
    {
      id: "evt-l3-riders", trigger: "turn", turn: 3,
      dialogues: [
        say("bianyuan", "高地就在前面！冲上去！！！"),
        say("旁白", "刺耳的冲锋哨响彻阵地。死亡之爪驮着外骨骼骑兵，从西南坡冲了上来。"),
        say("旁白", "战壕里的威兰特士兵瞪大了眼睛：那是生活在沼泽和雨林里的恶魔，竟然被当成了坐骑。"),
      ],
      spawnUnits: wolfRiders,
      difficultySpawns: {
        veteran: [charge(enemy("l3-v-rider", "tamed_deathclaw", 2, 9), SUMMIT)],
        hardcore: [charge(enemy("l3-h-rider", "tamed_deathclaw", 0, 7), SUMMIT)],
      },
    },
    {
      id: "evt-l3-wave", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "听到冲锋的哨声，原本佯攻的步兵也朝着陷入混乱的阵地冲了上来。"),
        say("旁白", "双方贴近到能看清对方鼻孔的距离，争夺着每一条战壕、每一块岩石、每一个沙袋。"),
      ],
      spawnUnits: secondWave,
    },
    // 469：阿坎特的五十架“鹰式”赶到，却在高地北边撞上了联盟的飞机
    {
      id: "evt-l3-air", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "高地北部的夜空中，猎鹰王国第一飞行中队的五十架“鹰式”现出了身形。"),
        say("旁白", "阵地上一片混乱，地面部队像聋子一样对呼叫毫无反应。南边的云层下，联盟的飞机也来了。"),
        say("旁白", "空战还没分出胜负，地上的直属千人队只能靠自己。"),
      ],
    },
  ],
};
