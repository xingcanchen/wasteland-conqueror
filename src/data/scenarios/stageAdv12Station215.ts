import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第十二关，天人视角的逆转推演（第 1049~1050 章）：“天雷”照过地表之后，五百艘“信天翁”载着燃烧兵团杀上了拉格朗日点。
// 电子战造出的假目标骗过了点防御的第一轮齐射，登陆艇抛舱、切开外壳钻了进来（1049）。
// 天人唤醒了仿生兵、战斗装甲和造船厂的机器人；方长从正面一舱一舱推到机房门前，老白带精英绕到机房正上方，
// 用拆下来的电池熔穿穹顶，把病毒插进了主控机架（1050）。逆转推演：这一次，主控机架守住了。
// 只打仗：舱室布局和主线第 27 关是同一张图；黑色格（river）是密封舱体和舱外虚空，谁也走不进去。
const MAP = [
  "~~~~~~~~~~~~~~~~", // 0 舱外虚空
  "~~~~~~~~~.R...~~", // 1 上层服务通道：老白和两队精英从这里切进来
  "~~~~~~~~~.C..~~~", // 2 电池收集舱(10,2)
  "~~~~~~~~~.CU.~~~", // 3 机房正上方(10,3)，(11,3)是合金隔断
  "~~~~~~~~~RR...~~", // 4 机房上层
  "~~~~~..RC.RC..~~", // 5 服务器大厅：正面终端(8,5)、主控机架(11,5)
  "~~~~..UCU.~~~~~~", // 6 前机房(7,6)，两侧合金隔断
  "~~.RRCR..~~~~~~~", // 7 分区隔离终端(5,7)
  "~..R..~~~~~~~~~~", // 8 燃烧兵团登陆后的集结区
  "~..C..~~~~~~~~~~", // 9 登陆补给舱(3,9)
  "~~~~~~~~~~~~~~~~", // 10 舱外虚空
];
const TERRAIN: Record<string, TerrainType> = { "~": "river", R: "road", ".": "plains", C: "city", U: "ruins" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const RACK = ax(11, 5);
const TERMINAL = ax(8, 5);
const BATTERY = ax(10, 2);
const ROOF = ax(10, 3);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(3, 9, "燃烧兵团的登陆补给舱", "alliance"), ...noIncome },
  { ...site(5, 7, "分区隔离终端", "celestials"), ...noIncome },
  { ...site(7, 6, "前机房", "celestials"), ...noIncome },
  { ...site(8, 5, "正面终端", "celestials"), ...noIncome },
  { ...site(10, 2, "电池收集舱", "celestials"), ...noIncome },
  { ...site(10, 3, "机房顶上的检修阵地", "celestials"), ...noIncome },
  { ...site(11, 5, "主控服务器机房", "celestials", true), ...noIncome },
];
// 登陆区和上层服务通道是燃烧兵团切进来的地方，其余舱室还在天人手里
const startOwner = (col: number, row: number) => (row >= 8 || row === 1 || (row === 7 && col <= 3) ? "alliance" as const : "celestials" as const);

// 守军：军用仿生兵、人形战斗装甲，外加解除了安全协议的造船厂机器人（1049~1050）
const mech = (uid: string, col: number, row: number) => u(uid, "celestial_mech", "celestials", col, row, undefined, 1, 2);
const android = (uid: string, col: number, row: number, hp = 1) => u(uid, "celestial_android", "celestials", col, row, undefined, hp, 2);
// 圣子王奕的意识装在一具军用仿生壳里，端着步枪守在机房（1050）
const SHENGZI = "a12-shengzi";
const defenders = [
  // 上层：电池收集舱旁的杂役机器人，机房顶上的守卫
  android("a12-drudge-1", 9, 2, 0.6), android("a12-drudge-2", 12, 2, 0.6),
  mech("a12-up-mech-1", 9, 3), android("a12-up-1", 12, 3), mech("a12-up-mech-2", 10, 4),
  // 服务器大厅
  mech("a12-hall-mech-1", 7, 5), android(SHENGZI, 9, 5), android("a12-rack", 11, 5),
  // 前机房
  mech("a12-fr-mech-1", 5, 6), android("a12-fr", 7, 6),
  // 分区隔离终端
  android("a12-pt", 5, 7), android("a12-pt-2", 7, 7),
];
// 1049：天人又唤醒了一批造船厂的机器人，连烹饪机器人和导购员都解除了安全协议
const WOKEN = [android("a12-woken-1", 13, 4, 0.6), android("a12-woken-2", 13, 5, 0.6)];

// 燃烧兵团：老白在上层，方长在正面，狂风的分队第二回合赶来
const LAOBAI = "a12-laobai";
const FANGCHANG = "a12-fangchang";
const KUANGFENG = "a12-kuangfeng";
const shock = (uid: string, col: number, row: number, generalId?: string) => u(uid, "orbital_shock", "alliance", col, row, generalId, 1, 2);
const armor = (uid: string, col: number, row: number) => u(uid, "power_armor", "alliance", col, row, undefined, 1, 2);
const burning = [
  shock(LAOBAI, 11, 1, "laobai"), shock("a12-upper-1", 10, 1), armor("a12-upper-2", 12, 1),
  // 正面：墙角老六那几队打头，方长压阵
  shock("a12-vanguard", 2, 7), shock(FANGCHANG, 3, 8, "fangchang"),
  armor("a12-assault-1", 1, 8), shock("a12-assault-2", 4, 8), armor("a12-assault-3", 5, 8),
  armor("a12-reserve-1", 2, 9), armor("a12-reserve-2", 4, 9),
];
const KUANGFENG_SQUAD = [shock(KUANGFENG, 1, 9, "kuangfeng"), armor("a12-gale-1", 3, 9)];
// 1050：老白的精英把电池攒在机房正上方，熔穿穹顶跳了下来
const DROP = [shock("a12-drop-1", 11, 4), armor("a12-drop-2", 9, 4)];
// 1050：后续赶来的增援把天人的反攻一次次打了回去
const SECOND = [shock("a12-second-1", 2, 8), armor("a12-second-2", 5, 9), armor("a12-second-3", 3, 7)];
const LAST = [shock("a12-last-1", 13, 1), armor("a12-last-2", 4, 7), armor("a12-last-3", 12, 4)];

export const ADV12_UIDS = {
  SHENGZI, LAOBAI, FANGCHANG, KUANGFENG,
  WOKEN: WOKEN.map((x) => x.uid), KUANGFENG_SQUAD: KUANGFENG_SQUAD.map((x) => x.uid), DROP: DROP.map((x) => x.uid),
  SECOND: SECOND.map((x) => x.uid), LAST: LAST.map((x) => x.uid),
};
export const ADV12_COORDS = { RACK, TERMINAL, BATTERY, ROOF };

export const STAGE_ADV12_STATION_215: ScenarioDef = {
  ...blueprint212("adv-12-station-215"), playerFaction: "celestials", width: 16, height: 11,
  // 和主线第 27 关是同一座空间站
  mapArtOrder: 27,
  hostileFactions: ["alliance"],
  factionLabels: { celestials: "天人与空间站守卫", alliance: "燃烧兵团登陆部队" },
  // 守军就这么多，舱室里没有兵营：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 9,
  tiles: buildScenarioGrid(16, 11, "celestials", "alliance", brushes, startOwner),
  units: [...defenders, ...burning],
  difficultyUnits: {
    veteran: [armor("a12-v-1", 13, 1)],
    hardcore: [armor("a12-h-1", 9, 1), armor("a12-h-2", 3, 7)],
  },
  objectives: [
    { id: "obj-a12-rack", type: "survive", text: "守住主控服务器机房，别让病毒插进机架", targetCoords: [RACK] },
    { id: "obj-a12-shengzi", type: "protect", text: "圣子的仿生壳别倒在机房门前", targetUnitUids: [SHENGZI], optional: true },
    { id: "obj-a12-terminal", type: "survive", text: "正面终端也别丢", targetCoords: [TERMINAL], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从天人那一边打，结局不照原著。"),
    say("旁白", "地面上，13号避难所的仗已近尾声。五百艘“信天翁”登陆艇扑向了拉格朗日点。"),
    say("旁白", "空间站的磁轨炮一轮齐射，弹雨却从艇阵里直穿过去——那是电子战造出的假目标。"),
    say("旁白", "真艇贴近后抛出乘员舱，吸在外壳上。燃烧兵团用焊枪切开陶钢，钻了进来。"),
    say("旁白", "天人抽空了舱里的空气，唤醒了仿生兵、战斗装甲和造船厂的机器人。"),
    say("旁白", "主控服务器的机架就是天人的大脑。守住机房。"),
  ],
  victoryDialogues: [
    say("旁白", "机房的门还关着。主控机架上的指示灯，一盏都没灭。"),
    say("旁白", "“信天翁”没有返航的功能。没冲进机房的燃烧玩家，困在了外面的舱室里。"),
    { ...say("shengzi", "……所以，战斗下去的意义，就是这个吗。"), ifAlive: [SHENGZI] },
  ],
  events: [
    {
      id: "evt-a12-kuangfeng", trigger: "turn", turn: 2,
      dialogues: [
        say("fangchang", "我们已经到了机房附近，它们比想象中顽强……我们需要增援！"),
        say("kuangfeng", "方长那边需要增援，我们动作还得再快一点！"),
      ],
      spawnUnits: KUANGFENG_SQUAD,
    },
    {
      id: "evt-a12-woken", trigger: "turn", turn: 3,
      dialogues: [say("旁白", "天人又唤醒了两台造船厂的机器人。一台拎着锅铲，一台还穿着导购的制服。")],
      spawnUnits: WOKEN,
    },
    // 1050：老白带人把没炸的机器人身上的电池全拆下来，攒在机房正上方
    {
      id: "evt-a12-battery", trigger: "turn", turn: 4,
      dialogues: [
        say("laobai", "方长正面拖住它们，我带人绕到机房正上方，直接从头顶杀下去！"),
        say("旁白", "老白的人在拆机器人身上的化学电池。太空用的电池自带氧化剂，攒在一起就是燃烧弹。"),
        say("旁白", "登陆区又进来一拨燃烧玩家，顺着方长打开的路往里压。"),
      ],
      spawnUnits: SECOND,
    },
    // 1050：电池在机房正上方引爆，熔穿穹顶，精英跳了下来
    {
      id: "evt-a12-melt", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "“轰！”机房的合金穹顶被烧穿一个洞，燃烧的氧化物像瀑布一样泻了下来。"),
        say("旁白", "燃烧兵团的精英跟着浓烟跳了下来。离机架太近，机器人投鼠忌器，不敢开枪。"),
      ],
      spawnUnits: DROP,
      bombard: { coords: [ax(10, 4), ax(11, 4), ax(12, 4), ax(10, 5), ax(12, 5)], damage: 90, targetFactions: ["celestials"] },
      difficultySpawns: {
        veteran: [armor("a12-v-2", 2, 8)],
        hardcore: [armor("a12-h-3", 5, 9), armor("a12-h-4", 13, 1)],
      },
    },
    {
      id: "evt-a12-last", trigger: "turn", turn: 8,
      dialogues: [
        say("fangchang", "稳点打，别倒在黎明前。这应该是新纪元前的最后一场硬仗了。"),
        say("旁白", "燃烧兵团的弹药和氧气都快见底了。他们把能动的人全压了上来。"),
      ],
      spawnUnits: LAST,
    },
  ],
};
