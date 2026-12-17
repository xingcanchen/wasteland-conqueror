import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 军团线第二关，军团视角（第 442~444 章）：格里芬亲自交代的行动。斯坦是格里芬麾下的坦克车长，
// 也是猎鹰王国直属第 1 装甲摩托千人队的指挥官：五十辆征服者五号、四十辆十号和十一号重坦、一千名摩托化步兵，
// 外加他身下这辆“徘徊者”，在十数公里宽的戈壁上张开一道巨网（442）。
// 联盟的二号坦克和五辆二号 B 型坦克歼击车（60 兆焦电磁炮）从正南捅了进来，7 小队的“猎手”“黑曜石”先后被击毁；
// 斯坦缩回车内，打开了迈斯纳效应装甲（442）。钢针打不穿它，五辆二号 B 型被这个打不穿的怪物陆续击毁（443~444）。
// 原著里斯坦最后死在鼹鼠赌中的那一炮下；这一关只打到五辆坦歼全灭——那是军团真做到的事。
// 同一场仗的联盟视角是主线“铁与血的碰撞 · 徘徊者”。
const MAP = [
  "...M.......u...u", // 0
  ".....M..........", // 1
  "..M..C...u......", // 2 (5,2) 东北沙丘的反斜面
  "...M.....u...u..", // 3
  ".M..............", // 4
  "....M....u.....u", // 5 (3,5) 徘徊者立在沙丘上
  ".M..........u...", // 6
  "...M.....u......", // 7
  "..M.......C..u..", // 8 (10,8) 被压制的散兵坑
  "C...M...........", // 9 (0,9) 西南：通往失落谷机场
  "..M......u.....u", // 10
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const EXIT = ax(0, 9);
const DUNE = ax(3, 5);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const LINE: Array<[number, number]> = [[9, 1], [9, 2], [9, 3], [9, 4], [9, 5], [9, 6], [9, 7]];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  ...LINE.map(([col, row]): GridBrush => ({ col, row, terrain: TERRAIN[MAP[row][col]], structure: { kind: "trench", faction: "legion" } })),
  { ...site(5, 2, "东北沙丘的反斜面", "legion"), ...noIncome },
  { ...site(0, 9, "西南 · 通往失落谷机场", "legion"), ...noIncome },
  { ...site(10, 8, "散兵坑", "legion"), ...noIncome, structure: { kind: "trench", faction: "legion" } },
];
// 落霞行省的戈壁滩：网张在西边；东边是骷髅兵团捅进来的地方
const startOwner = (col: number) => (col >= 12 ? "alliance" as const : "legion" as const);

// 斯坦和归他指挥的猎鹰王国第 1 装甲摩托千人队（442）：重坦一字排开埋在沙里，散兵坑填线，轻坦游在两翼
const STAN = "l2-stan";
const mine = (uid: string, defId: string, col: number, row: number, hp = 1, vet: 1 | 2 | 3 = 2) => u(uid, defId, "legion", col, row, undefined, hp, vet);
const HUNTER = "l2-hunter";
const OBSIDIAN = "l2-obsidian";
const legion = [
  u(STAN, "wanderer_tank", "legion", 3, 5, "stan", 1, 3),
  mine(HUNTER, "conqueror_10", 9, 7),
  mine(OBSIDIAN, "conqueror_11", 9, 5),
  mine("l2-heavy-3", "conqueror_11", 9, 1),
  mine("l2-heavy-4", "conqueror_10", 9, 3),
  mine("l2-pit-1", "falcon_infantry", 9, 2),
  mine("l2-pit-2", "falcon_infantry", 9, 4),
  mine("l2-pit-3", "falcon_infantry", 9, 6),
  mine("l2-heavy-5", "conqueror_10", 8, 2),
  mine("l2-heavy-6", "conqueror_10", 8, 8),
  mine("l2-light-1", "conqueror_5", 11, 0),
  mine("l2-light-2", "conqueror_5", 11, 10),
  mine("l2-light-3", "conqueror_5", 6, 5),
];

// 骷髅兵团的装甲矛头：二号坦克、鼹鼠和五辆二号 B 型坦克歼击车，后面跟着运兵卡上的步兵。
// 坦歼是从网眼里一路硬闯进来的，进图时已经挨过几轮炮
const enemy = (uid: string, defId: string, col: number, row: number, generalId?: string, vet: 1 | 2 = 2, hp = 1) => u(uid, defId, "alliance", col, row, generalId, hp, vet);
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });
const MOLES = "l2-moles";
const TDS = ["l2-td-1", "l2-td-2", "l2-td-3", "l2-td-4", "l2-td-5"];
const TANKS = ["l2-tank-1", "l2-tank-2", "l2-tank-3", "l2-tank-4", "l2-tank-5"];
const column = [
  // 二号坦克不恋战，直奔西南
  charge(enemy(TANKS[0], "alliance_tank_2", 12, 5, undefined, 1), EXIT),
  charge(enemy(TANKS[1], "alliance_tank_2", 12, 6, undefined, 1), EXIT),
  charge(enemy(TANKS[2], "alliance_tank_2", 13, 4, undefined, 1), EXIT),
  charge(enemy(TANKS[3], "alliance_tank_2", 13, 7, undefined, 1), EXIT),
  charge(enemy(TANKS[4], "alliance_tank_2", 12, 7, undefined, 1), EXIT),
  enemy(MOLES, "alliance_tank_2b", 14, 6, "moles"),
  enemy(TDS[0], "alliance_tank_2b", 14, 4, undefined, 1, 0.7),
  enemy(TDS[1], "alliance_tank_2b", 14, 5, undefined, 1, 0.7),
  enemy(TDS[2], "alliance_tank_2b", 14, 7, undefined, 1, 0.7),
  enemy(TDS[3], "alliance_tank_2b", 15, 6, undefined, 1, 0.7),
  enemy(TDS[4], "alliance_tank_2b", 15, 5, undefined, 1, 0.7),
  enemy("l2-inf-1", "exo_infantry", 15, 4),
];

export const LEG02_UIDS = { STAN, HUNTER, OBSIDIAN, MOLES, TDS, TANKS };
export const LEG02_COORDS = { EXIT, DUNE };

export const STAGE_LEG02_WANDERER_212: ScenarioDef = {
  ...blueprint212("leg-02-wanderer-212"), playerFaction: "legion", width: 16, height: 11,
  // 和主线“徘徊者”是同一片戈壁
  mapArtOrder: 10,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "新联盟骷髅兵团" },
  // 戈壁上的一张网：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["stan"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 13,
  tiles: buildScenarioGrid(16, 11, "legion", "alliance", brushes, startOwner),
  units: [...legion, ...column],
  difficultyUnits: {
    veteran: [charge(enemy("l2-v-tank", "alliance_tank_2", 13, 5), EXIT)],
    hardcore: [charge(enemy("l2-h-tank", "alliance_tank_2", 13, 6), EXIT), enemy("l2-h-inf", "exo_infantry", 14, 3)],
  },
  objectives: [
    { id: "obj-l2-tds", type: "eliminate", text: "击毁五辆二号B型坦克歼击车：它们的电磁炮打得穿重坦", targetUnitUids: TDS },
    { id: "obj-l2-stan", type: "protect", text: "徘徊者不能丢：那是伟大的元帅陛下的坦克", targetUnitUids: [STAN], optional: true },
    { id: "obj-l2-tanks", type: "eliminate", text: "截住冲向机场的二号坦克：打掉三辆", targetUnitUids: TANKS.slice(0, 3), optional: true },
  ],
  introDialogues: [
    say("旁白", "落霞行省，失落谷以东的戈壁。格里芬将军亲自交代了这次行动。"),
    say("旁白", "五十辆征服者五号，四十辆十号、十一号重坦，一千名摩托化步兵，外加一辆“徘徊者”。"),
    say("旁白", "斯坦站在车顶，望远镜直指东方。十数公里宽的戈壁上，已经张开了一道巨网。"),
    say("stan", "各部注意，敌方单位正在从正南方向，向G5区域前进。"),
    say("stan", "作战开始！"),
  ],
  victoryDialogues: [
    say("旁白", "仅有的五辆二号B型坦克歼击车，最终被那个打不穿的怪物陆续击毁。"),
    say("旁白", "骷髅兵团化整为零，向西南散开。斯坦没空去确认每一辆的击毁情况。"),
    say("旁白", "东北沙丘的反斜面下，还趴着一辆没有起火的联盟坦克。"),
    say("旁白", "斯坦不知道，那辆车里还有人，正把电容器上断了的线头一根根接回去。"),
  ],
  events: [
    // 442：7 小队的“猎手”“黑曜石”先后被击毁；斯坦缩回车内，打开了迈斯纳效应装甲
    {
      id: "evt-l2-hunter", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "震耳欲聋的爆响从远方传来，一条烟柱从地平线上缓缓升起。"),
        say("旁白", "频道里有人喊：“猎手”被击毁了！那是7小队的一辆征服者十号重坦。"),
        say("旁白", "斯坦缩回车内。一阵刺耳的电流音，灰黑色的坦克表面像镀上了一层透明的薄膜。"),
        say("旁白", "那些土著们绝对不会想到，军团手中还握着这张底牌。"),
      ],
      bombard: { coords: [], damage: 110, targetUnitUids: [HUNTER, OBSIDIAN] },
    },
    // 443：钢针打不穿它
    {
      id: "evt-l2-needles", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "五声音爆，五枚二十公斤重的钢针齐齐命中徘徊者。外壳上连一丝划痕都没有。"),
        say("旁白", "炮弹根本没碰到装甲，在无限接近的距离被磁场弹飞了。"),
        say("旁白", "对面的坦克散开了：坦歼往西北，其余往西南。"),
      ],
    },
    // 444：派去打扫战场的步兵没有回音
    {
      id: "evt-l2-infantry", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "派去确认击毁情况的第十一步兵队，频道里只剩下滋滋的电流音。"),
        say("stan", "这帮废物……"),
        say("旁白", "把伟大的元帅陛下的坦克给这些废物，真是浪费。"),
      ],
    },
  ],
};
