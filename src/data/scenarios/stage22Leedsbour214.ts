import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 861 章：骷髅兵团在里德布尔南部林田缓坡突击南方军团第 34 万人队。鼹鼠座车开战不久中弹，伊蕾娜接过指挥；
// 第 34 万人队的炮兵带着“火弩”后撤，婆罗第 11 万人队约卡勒骑马来接手搜索散兵坑，骷髅装甲北进，向铁路推进。
// 803~860（天堂之战结算、西帆暴乱、天都易主、南方军团开战、燃烧伏击、日出湖失守）写进开场；
// 862~865（雄狮城陷落、列车炮、伊蕾娜放走昆西后全团覆灭、第 36 万人队清场、伊舍尔重建第 3 万人队）写进胜利对白。
// 北上南下是示意（原著没写坡向）；十几公里的搜索区压缩成一张图，雄狮城在另一条轴线上，不进图。
const MAP = [
  "..F.....R....F..", // 0 北出口(8,0)：向铁路破袭出发
  ".....F..C...F...", // 1 北侧收拢点(8,1)：第 34 万人队后勤
  ".F..C...R..C..F.", // 2 西、东炮兵阵地(4,2)/(11,2)：“火弩”炮位
  "......F.R.F.....", // 3 两翼平原，装甲可以迂回
  "........R.......", // 4 敌轻装甲在两翼
  "........C.......", // 5 散兵坑带：中央指挥所(8,5)，两翼散兵坑
  ".....F....F.....", // 6 林子：反坦克步兵
  "..F.....R....F..", // 7 缓坡：灰狗侦察车
  "........R.......", // 8 骷髅三号坦克营
  ".F......R.....F.", // 9 骷髅步兵与 FK-1
  "........C.......", // 10 补给入口(8,10)；婆罗第 11 万人队从东南角(14,10)来
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", R: "road", ".": "plains", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const CENTER = ax(8, 5);
const WEST_GUNS = ax(4, 2);
const EAST_GUNS = ax(11, 2);
const RALLY = ax(8, 1);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 10, "骷髅补给入口", "alliance"), incomeCoins: 25, incomeAlloy: 8 },
  { ...site(8, 5, "散兵坑带指挥所", "legion", true), incomeCoins: 15, incomeAlloy: 4 },
  { ...site(4, 2, "西炮兵阵地", "legion", true), incomeCoins: 20, incomeAlloy: 6 },
  { ...site(11, 2, "东炮兵阵地", "legion", true), incomeCoins: 20, incomeAlloy: 6 },
  { ...site(8, 1, "北侧收拢点", "legion", true), incomeCoins: 25, incomeAlloy: 8 },
  // 第 34 万人队的散兵坑（861：林田交界的土坑和散兵坑）
  ...[[4, 5], [6, 5], [10, 5], [12, 5]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "legion" } })),
];
// 收拢点是第 34 万人队的后勤点，补兵从这里出；炮兵阵地只是炮位
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 骷髅补给入口: 2, 散兵坑带指挥所: 1, 西炮兵阵地: 1, 东炮兵阵地: 1, 北侧收拢点: 2 };
// 骷髅从南边的林田进场，缓坡以北都是第 34 万人队的防区
const startOwner = (_col: number, row: number) => (row >= 8 ? "alliance" : "legion");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 骷髅加强团：三号坦克营打头，奇美拉和五式外骨骼两营跟进，FK-1 防空连平扫散兵坑（836、860~861）
const MOLES = "u22-moles";
const skulls = [
  u(MOLES, "alliance_tank_3", "alliance", 6, 8, "moles"),
  u("u22-tank-2", "alliance_tank_3", "alliance", 4, 8),
  u("u22-tank-3", "alliance_tank_3", "alliance", 10, 8),
  u("u22-chimera-1", "chimera_ifv", "alliance", 9, 8),
  u("u22-chimera-2", "chimera_ifv", "alliance", 11, 8),
  u("u22-irena", "exo_infantry", "alliance", 8, 9, "irena"),
  u("u22-exo-2", "exo_infantry", "alliance", 5, 9),
  u("u22-exo-3", "exo_infantry", "alliance", 10, 9),
  u("u22-fk1", "fk1_defender", "alliance", 12, 9),
  u("u22-mortar", "mortar_squad", "alliance", 7, 10),
];

// 第 34 万人队（吉普森）：散兵约三千、52 门“火弩”、侦察车和轻装甲，配属光荣军克隆人（857、861）
const GUNS = ["u22-huonu-w", "u22-huonu-e"];
const TRENCH_HP = 0.85;
const legion = [
  // 散兵坑带
  hold(u("u22-trench-1", "exo_infantry", "legion", 4, 5, undefined, TRENCH_HP), 1),
  hold(u("u22-trench-2", "exo_infantry", "legion", 6, 5, undefined, TRENCH_HP), 1),
  hold(u("u22-trench-cp", "legion_clone", "legion", 8, 5), 0),
  hold(u("u22-trench-3", "exo_infantry", "legion", 10, 5, undefined, TRENCH_HP), 1),
  hold(u("u22-trench-4", "exo_infantry", "legion", 12, 5, undefined, TRENCH_HP), 1),
  // 林子里的反坦克步兵
  hold(u("u22-at-w", "exo_infantry", "legion", 5, 6), 1),
  hold(u("u22-at-e", "exo_infantry", "legion", 10, 6), 1),
  // 灰狗侦察车在缓坡上接敌
  u("u22-greyhound-w", "greyhound_recon", "legion", 6, 7),
  u("u22-greyhound-e", "greyhound_recon", "legion", 9, 7),
  // 两翼轻装甲
  u("u22-light-w", "conqueror_5", "legion", 3, 4),
  u("u22-light-e", "conqueror_5", "legion", 12, 4),
  // 炮兵阵地与收拢点
  hold(u(GUNS[0], "huonu_spg", "legion", 4, 2), 0),
  hold(u(GUNS[1], "huonu_spg", "legion", 11, 2), 0),
  // 收拢点本身空着，补上来的散兵从这里出
  hold(u("u22-rally-1", "legion_clone", "legion", 9, 1), 0),
  hold(u("u22-rally-2", "exo_infantry", "legion", 7, 1), 0),
];

// 861：落羽的雷霆编队在头顶和佩刀缠斗，护着伤机返航前压低扫了一轮
const LUOYU = "u22-luoyu";
const luoyuFlight = [u(LUOYU, "thunder_fighter", "alliance", 7, 9, "luoyu")];

// 861：第 34 万人队的后援从北面压下来（指挥通信让散兵重新组织起反击）
const RELIEF = ["u22-relief-1", "u22-relief-2", "u22-relief-3", "u22-relief-4", "u22-relief-car", "u22-relief-tank"];
const relief = [
  u(RELIEF[0], "legion_clone", "legion", 7, 0),
  u(RELIEF[1], "legion_clone", "legion", 9, 0),
  u(RELIEF[2], "exo_infantry", "legion", 6, 1),
  u(RELIEF[3], "exo_infantry", "legion", 10, 1),
  u(RELIEF[4], "greyhound_recon", "legion", 3, 1),
  u(RELIEF[5], "conqueror_5", "legion", 13, 1),
];

// 861：婆罗第 11 万人队约卡勒骑马来接任务，分散的游击队从东南角上来接手搜索散兵坑
const yokale = [
  { ...u("u22-11th-1", "exo_infantry", "allies", 14, 10), aiOrder: { kind: "attack" as const, target: EAST_GUNS } },
  { ...u("u22-11th-2", "xilan_conscript", "allies", 15, 9), aiOrder: { kind: "attack" as const, target: ax(12, 5) } },
  { ...u("u22-11th-3", "exo_infantry", "allies", 13, 10), aiOrder: { kind: "attack" as const, target: ax(10, 5) } },
];

export const STAGE_22_LEEDSBOUR_214: ScenarioDef = {
  ...blueprint212("all-22-leedsbour-214"), width: 16, height: 11,
  hostileFactions: ["legion"],
  factionLabels: { legion: "南方军团第34万人队" },
  alliesLabel: "婆罗国第11万人队",
  // 第 34 万人队从收拢点补散兵和克隆人；“火弩”不补
  enemyProduction: [{ faction: "legion", unitIds: ["exo_infantry", "legion_clone", "conqueror_5"], startingFunds: { coins: 260, alloy: 90 },
    maxAlive: 18, maxProduced: 8, fromTurn: 3, untilTurn: 12 }],
  unlockedUnitIds: ["exo_infantry", "mortar_squad"], unlockedEliteIds: [],
  allowedGeneralIds: ["moles", "irena", "luoyu"],
  startingResources: { coins: 240, alloy: 90, tech: 90, respawnPoints: 5 }, maxTurns: 14,
  tiles: buildScenarioGrid(16, 11, "alliance", "legion", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...skulls, ...legion],
  // 难度加兵（两组不同场）：老玩家散兵坑带后面多一队外骨骼；硬核血量另有加码，北出口多一队克隆人守路
  difficultyUnits: {
    veteranOnly: [hold(u("vo22-1", "exo_infantry", "legion", 7, 4), 1)],
    hardcore: [hold(u("h22-1", "legion_clone", "legion", 8, 0), 0)],
  },
  objectives: [
    { id: "obj-22-rail", type: "capture", text: "突破散兵坑带，拿下两处炮兵阵地和北侧收拢点，打开去铁路的通路",
      targetCoords: [WEST_GUNS, EAST_GUNS, RALLY], afterEventIds: ["evt-22-guns-out"] },
    { id: "obj-22-relief", type: "eliminate", text: "打垮第34万人队从北面压下来的后援", targetUnitUids: RELIEF, optional: true },
  ],
  introDialogues: [
    say("旁白", "214年春，婆罗。巫驮病死，南方军团借口提前开战，五支万人队压向狮州。"),
    say("旁白", "燃烧兵团在林子里伏击了第301千人队的装甲矛头，老白带着战利品撤走了。"),
    say("旁白", "日出湖西岸三支婆罗万人队没守住，第3万人队的梅塔尔留下断后，再没回来。"),
    say("moles", "骷髅全体注意，三号车打头，奇美拉跟上！目标，第34万人队的散兵坑！"),
    say("irena", "四营收到。FK-1把坑里的人往外扫，我们跟着车进去。"),
    say("wenzi", "天上交给地精。匕首敢来，就让它们尝尝雷霆。"),
  ],
  victoryDialogues: [
    say("旁白", "第34万人队的炮兵撤走了，骷髅的装甲一路向北，开到了铁路边上。"),
    say("旁白", "同一天，号角号飞艇烧了雄狮城南部。婆罗狮州总指挥尤多诺和城里军民一起死在火里。"),
    say("旁白", "骷髅炸掉了运902毫米列车炮的铁路，后勤线被切断了一截。"),
    say("旁白", "最后只剩伊蕾娜一个人。他放走了俘虏昆西，发出最后一份电报，随后被白磷炮弹吞没。"),
    say("fangchang", "收到伊蕾娜的最后一份电报了……骷髅兵团，全团覆没。"),
    say("旁白", "第36万人队开进来清场，拉西的月族抵抗军主动后撤。婆罗国让伊舍尔重建第3万人队。"),
  ],
  events: [
    // 861：开战不久，一发 200mm 炮弹砸中鼹鼠的座车，伊蕾娜接过指挥
    {
      id: "evt-22-moles", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("旁白", "一发200毫米炮弹砸中了鼹鼠的座车，炮塔整个掀了起来。"), ifAlive: [MOLES] },
        { ...say("旁白", "火弩的炮弹又砸了下来，可鼹鼠早不在这儿了。"), ifDead: [MOLES] },
        { ...say("irena", "团长的车没了！全团听我指挥，继续往前压！"), ifAlive: ["u22-irena"] },
        { ...say("旁白", "伊蕾娜的四营还在后面，各营自己顶了上去。"), ifDead: ["u22-irena"] },
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [MOLES] },
    },
    // 861：头顶 200 架对 200 架，四架雷霆对六架佩刀；落羽击落两架，护着伤机压低扫了一轮
    {
      id: "evt-22-air", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "头顶上，蚊式和匕首各两百多架绞在一起，四架雷霆对上了六架佩刀。"),
        say("luoyu", "我击落两架！僚机挂彩了，我护着他从散兵坑上空掠过再回去。"),
      ],
      spawnUnits: luoyuFlight,
    },
    {
      id: "evt-22-air-home", trigger: "turn", turn: 6,
      dialogues: [{ ...say("luoyu", "油不够了，护着僚机返航！"), ifAlive: [LUOYU] }],
      withdrawUnitUids: [LUOYU],
    },
    // 861：第 34 万人队有指挥通信，散兵重新组织起来，后援从北面压下
    {
      id: "evt-22-relief", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "第34万人队的通信还在，后援从北面压了下来，打算把骷髅顶回林子里。"),
        { ...say("irena", "他们还在组织反击。FK-1别停，把坑扫干净！"), ifAlive: ["u22-irena"] },
      ],
      spawnUnits: relief,
    },
    // 861：散兵坑带被撕开，第 34 万人队的炮兵带着“火弩”往北撤了（不是缴获，炮跑掉了）
    {
      id: "evt-22-guns-out", trigger: "capture", coord: CENTER,
      dialogues: [
        say("旁白", "散兵坑带被撕开了。第34万人队的炮兵挂上“火弩”，往北撤了。"),
        { ...say("irena", "炮跑了！别追远，先把炮位和收拢点拿下！"), ifAlive: ["u22-irena"] },
      ],
      withdrawUnitUids: GUNS,
    },
    // 861：约卡勒骑马来接任务，婆罗第 11 万人队接手搜索散兵坑，骷髅装甲北进
    {
      id: "evt-22-yokale", trigger: "capture", coord: CENTER,
      dialogues: [
        // 约卡勒还没有立绘，他的话由旁白转述
        say("旁白", "婆罗国第11万人队的约卡勒骑马赶来接手，搜坑的活归他们，骷髅的车往北开。"),
        { ...say("irena", "好！东边的坑交给你们，骷髅北进！"), ifAlive: ["u22-irena"] },
      ],
      spawnUnits: yokale,
    },
    // 861：蚊子带 39 架战机压低扫了第 34 万人队的后援车队（这次没带航弹，只有机炮）
    {
      id: "evt-22-mosquito", trigger: "turn", turn: 8,
      dialogues: [
        say("wenzi", "地精三十九架，压低！扫他们的后援！"),
        say("旁白", "战机没带航弹，只用机炮扫了一遍，北面的车队冒起黑烟。"),
      ],
      bombard: { coords: [], damage: 45, targetUnitUids: RELIEF, targetFactions: ["legion"] },
    },
  ],
};

export const STAGE_22_RELIEF = RELIEF;
