import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 774~776 章：鲨齿号击沉拉肯号，查拉斯才反应过来南海联盟的目标是北岛（774）。
// 落羽的雷霆和 P-2“闪电”从海螺号潜母弹射升空，打掉北联邦临时拼凑的 LB-1，EMP 飞弹瘫痪雷达，
// 八枚空对地导弹毁掉防空和反舰发射井；两艘驱逐舰的 150 毫米舰炮洗了一遍南岸的军港和军营（774）。
// 老白带着二十四名穿“霞光”动力装甲的燃烧兵团玩家坐四架“蝰蛇”贴着浪尖突入，二十五台动力装甲
// 落在岛屿正中央的机场：警卫连一个照面就垮了，六支小队拿下警卫所、机库和跑道（774~775）。
// 查拉斯派心腹伦迪带海军陆战队一个营（317 人、10 辆警用装甲车、试产的两辆“短吻鳄”）从西北侧反扑；
// 杀人之匕一发鸽式飞弹打爆头车，另一辆被 P-2 的机炮开了罐头（775）。两架“霸王”降落，放下八辆奇美拉和
// 近五百名外骨骼士兵，伦迪投降（775）。当晚燃烧兵团拿下总统府，查拉斯在地堡里自杀（775~776）。
// 地图：北边是总统府，西北是警局和陆战队营地，正中是公园草坪改的机场，南岸的军港和造船厂挨过舰炮。
const MAP = [
  "~~~~~~~~~~~~~~~~", // 0  外海
  "~~..F...C...F.~~", // 1  (8,1) 总统府
  "~..C...u.u....~~", // 2  (3,2) 警局和海军陆战队营地
  "~.....=.......F~", // 3
  "~.F...=..S..F..~", // 4  (9,4) 机场警卫所
  "~....=====C....~", // 5  公园草坪改的跑道，(10,5) 北岛机场
  "~..u....S....u.~", // 6  (8,6) 机库
  "~.F..u....u..F.~", // 7
  "~.uu.uu.uuu.uu.~", // 8  南岸：舰炮犁过的烂地
  "~~.uuC.uu..C.~~~", // 9  (5,9) 军用港口，(11,9) 造船厂
  "~~~~~~~~~~~~~~~~", // 10 外海
];
const TERRAIN: Record<string, TerrainType> = { "~": "river", ".": "plains", F: "forest", u: "ruins", "=": "road", C: "city", S: "shelter" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "=" ? { supplyRoad: true } : {}) })));

const AIRFIELD = ax(10, 5);
const GUARDHOUSE = ax(9, 4);
const HANGAR = ax(8, 6);
const PALACE = ax(8, 1);
const POLICE = ax(3, 2);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(10, 5, "北岛机场（跑道）", "raiders", true), ...noIncome },
  { ...site(9, 4, "机场警卫所", "raiders", true, "shelter"), ...noIncome },
  { ...site(8, 6, "机库", "raiders", true, "shelter"), ...noIncome },
  { ...site(8, 1, "总统府", "raiders", true), ...noIncome },
  { ...site(3, 2, "警局与海军陆战队营地", "raiders"), ...noIncome },
  // 南岸挨过舰炮：军港一带只剩烂地，造船厂被打偏的流弹炸开了穹顶（774）
  { ...site(5, 9, "北岛军用港口", "raiders", false, "ruins"), ...noIncome },
  { ...site(11, 9, "北岛造船厂", "raiders", false, "ruins"), ...noIncome },
];

// 蝰蛇放下动力装甲的地方：机场南侧的草坪；岛上其余地方都在北联邦手里
const landingZone = (col: number, row: number) => (row >= 6 && row <= 7 && col >= 7 && col <= 12 ? "alliance" as const : "raiders" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const rush = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: AIRFIELD } });

// 燃烧兵团：四架蝰蛇放下二十五台动力装甲，分六支小队（774~775）；落羽的雷霆在头顶
const LAOBAI = "ni-laobai";
const SQUADS = ["ni-b1", "ni-b2", "ni-b3", "ni-b4", "ni-b5"];
const LUOYU = "ni-luoyu";
const burning = [
  u(LAOBAI, "power_armor", "alliance", 9, 6, "laobai", 1, 2),
  u(SQUADS[0], "power_armor", "alliance", 7, 6), u(SQUADS[1], "power_armor", "alliance", 11, 6),
  u(SQUADS[2], "power_armor", "alliance", 8, 7), u(SQUADS[3], "power_armor", "alliance", 10, 7),
  u(SQUADS[4], "power_armor", "alliance", 12, 5),
  u(LUOYU, "thunder_fighter", "alliance", 12, 7, "luoyu", 1, 2),
];
// 机场警卫连：一个照面就溃不成军（775）
const GUARDS = ["ni-g1", "ni-g2", "ni-g3", "ni-g4"];
const guards = [
  hold(u(GUARDS[0], "town_guard", "raiders", 10, 5), 0), hold(u(GUARDS[1], "town_guard", "raiders", 9, 4), 0),
  hold(u(GUARDS[2], "town_guard", "raiders", 8, 6), 0), hold(u(GUARDS[3], "town_guard", "raiders", 10, 4), 1),
];
// 伦迪带来的海军陆战队一个营：外骨骼步兵、警用防爆车，和试产的两辆“短吻鳄”（775）
const MARINES = ["ni-m1", "ni-m2", "ni-m3", "ni-m4", "ni-m5"];
const GATORS = ["ni-gator-1", "ni-gator-2"];
const marines = [
  rush(u(MARINES[0], "exo_infantry", "raiders", 2, 3)), rush(u(MARINES[1], "exo_infantry", "raiders", 4, 3)),
  rush(u(MARINES[2], "exo_infantry", "raiders", 3, 4)),
  rush(u(MARINES[3], "armed_pickup", "raiders", 2, 2)), rush(u(MARINES[4], "armed_pickup", "raiders", 4, 2)),
  rush(u(GATORS[0], "alligator_apc", "raiders", 5, 3)), rush(u(GATORS[1], "alligator_apc", "raiders", 1, 3)),
];
// 查拉斯的亲卫守着总统府（775）
const PALACE_GUARD = ["ni-p1", "ni-p2", "ni-p3"];
const palaceGuard = [
  hold(u(PALACE_GUARD[0], "exo_infantry", "raiders", 8, 1), 0),
  hold(u(PALACE_GUARD[1], "town_guard", "raiders", 7, 1), 1), hold(u(PALACE_GUARD[2], "town_guard", "raiders", 9, 1), 1),
];
// 775：两架“霸王”降落在跑道上，放下八辆奇美拉和近五百名外骨骼士兵；方长随后和老白会合
const FANGCHANG = "ni-fangchang";
const OVERLORD = ["ni-chimera-1", "ni-chimera-2", "ni-exo-1", FANGCHANG];
const overlord = [
  u(OVERLORD[0], "chimera_ifv", "alliance", 9, 5), u(OVERLORD[1], "chimera_ifv", "alliance", 11, 5),
  u(OVERLORD[2], "exo_infantry", "alliance", 8, 5), u(FANGCHANG, "exo_infantry", "alliance", 7, 5, "fangchang"),
];

// 老玩家、硬核：陆战队带的人更多，警用装甲车更多（10 辆，775）
const marinesVeteran = [rush(u("ni-mv1", "exo_infantry", "raiders", 1, 4)), rush(u("ni-mv2", "armed_pickup", "raiders", 3, 3))];
const marinesHardcore = [rush(u("ni-mh1", "exo_infantry", "raiders", 5, 4)), rush(u("ni-mh2", "armed_pickup", "raiders", 2, 4))];
// 总统府的亲卫也多一些
const palaceVeteran = [hold(u("ni-pv1", "exo_infantry", "raiders", 7, 2), 1), hold(u("ni-pv2", "exo_infantry", "raiders", 9, 2), 1),
  hold(u("ni-pv3", "exo_infantry", "raiders", 8, 2), 1), hold(u("ni-pv4", "exo_infantry", "raiders", 6, 1), 1)];
const palaceHardcore = [hold(u("ni-ph1", "exo_infantry", "raiders", 10, 1), 1), hold(u("ni-ph2", "exo_infantry", "raiders", 10, 2), 1),
  hold(u("ni-ph3", "exo_infantry", "raiders", 6, 2), 1)];

export const STAGE_NORTHISLAND_213: ScenarioDef = {
  ...blueprint212("all-213-northisland"), width: 16, height: 11,
  // 南部海域的岛屿：沿用沙洲岛那一关的画面
  mapArtOrder: 20,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "查拉斯北联邦（海军陆战队与总统府亲卫）" },
  // 空降的就是这些人：不征兵；玩家死了能从存档点回来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "luoyu", "fangchang"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 2 }, maxTurns: 9,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, landingZone),
  units: [...burning, ...guards, ...palaceGuard],
  difficultyUnits: { veteran: palaceVeteran, hardcore: palaceHardcore },
  objectives: [
    { id: "obj-ni-airfield", type: "capture", text: "拿下机场：警卫所、机库和跑道，跑道要完好无损", targetCoords: [AIRFIELD, GUARDHOUSE, HANGAR] },
    { id: "obj-ni-palace", type: "capture", text: "海军陆战队投降之后，拿下总统府", targetCoords: [PALACE], afterEventIds: ["evt-ni-surrender"] },
    { id: "obj-ni-gators", type: "eliminate", text: "海军陆战队投降之前，打掉试产的两辆“短吻鳄”两栖装甲车", targetUnitUids: GATORS, optional: true },
  ],
  introDialogues: [
    say("旁白", "213年秋。鲨齿号击沉了拉肯号。查拉斯这才反应过来：南海联盟要打的是北岛。"),
    say("旁白", "落羽的雷霆从海螺号潜母弹射升空，打掉北联邦的LB-1，一发EMP飞弹瘫痪了岛上的雷达。"),
    say("旁白", "两架P-2“闪电”毁掉了防空和反舰发射井。驱逐舰的舰炮把南岸的军港洗了一遍。"),
    say("laobai", "我们的空军兄弟已经拿下了敌人的头顶，现在轮到我们去给他们釜底抽薪！"),
    say("laobai", "目标是北岛正中央的机场，我们需要确保跑道完好无损，以及镇压一切将枪口对准你们的玩意儿！"),
    say("laobai", "记住控制交战区域，不要误伤平民！"),
    say("旁白", "四架“蝰蛇”贴着浪尖冲过南岸的浓烟。二十五台动力装甲落在了机场上。"),
  ],
  victoryDialogues: [
    say("旁白", "当晚八点十五分，燃烧兵团拿下北岛总统府，在下方的地堡里发现了查拉斯的遗体。"),
    say("旁白", "海面上，海涯号拒绝投降。鱼叉号硬吃了它的电磁炮，鲨齿号和另外两艘潜艇把它送进了海底。"),
    say("旁白", "捍卫号举起了白旗。南部海域旷日已久的内战，终于宣告结束。"),
    say("旁白", "李明辉在环形岛的港口宣布：北岛的军港、机场和造船厂向联盟永久开放。"),
  ],
  events: [
    // 775：伦迪带海军陆战队从西北侧扑向机场；老白把附近两支队伍交给杀人之匕
    {
      id: "evt-ni-marines", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "频道里有人喊：发现敌方增援，目击人数317人，还有两辆疑似装甲单位！"),
        say("laobai", "别放松警惕，战役还没结束！"),
        say("laobai", "杀匕，联邦的海军陆战队在你的西北侧……拦住他们！别让他们靠近跑道！"),
      ],
      spawnUnits: marines,
      difficultySpawns: { veteran: marinesVeteran, hardcore: marinesHardcore },
    },
    // 775：拿下机场后老白接通薯条港指挥部
    {
      id: "evt-ni-airfield", trigger: "capture", coord: AIRFIELD,
      dialogues: [
        say("laobai", "我们已经控制机场，比原定计划快了10分钟，增援还有多久？"),
        say("旁白", "薯条港的接线员回答：增援部队已经出发，距离你们还有15分钟航程。"),
        say("laobai", "让他们快一点，我担心火炬会向北岛派遣增援。"),
      ],
    },
    // 775：两架“霸王”降落，八辆奇美拉和近五百名外骨骼士兵下了飞机
    {
      id: "evt-ni-overlord", trigger: "turn", turn: 4, afterEventIds: ["evt-ni-airfield"],
      dialogues: [
        say("旁白", "两架“霸王”运输机贴着跑道停稳，放下了舱门。八辆“奇美拉”开了出来。"),
        say("旁白", "随之一同下车的，还有近五百名由外骨骼武装到牙齿的士兵。"),
      ],
      spawnUnits: overlord,
    },
    // 775：伦迪看着运输机降落，放弃了抵抗
    {
      id: "evt-ni-surrender", trigger: "turn", turn: 4, afterEventIds: ["evt-ni-overlord"],
      dialogues: [
        say("旁白", "联盟的飞机能来一次就能来第二次。伦迪挤出了一句：“……是我们输了。”"),
        say("旁白", "北联邦海军陆战队投降。整个北岛，只剩查拉斯的亲卫还在总统府负隅顽抗。"),
        say("旁白", "联盟决定不轰炸总统府，派地面部队去抓人。老白和方长会合，攻楼交给兵团里的新人。"),
      ],
      surrenderUnitUids: [...MARINES, ...GATORS, "ni-mv1", "ni-mv2", "ni-mh1", "ni-mh2"],
    },
  ],
};

export const NORTHISLAND_UIDS = { LAOBAI, SQUADS, LUOYU, GUARDS, MARINES, GATORS, PALACE_GUARD, FANGCHANG, OVERLORD };
export const NORTHISLAND_COORDS = { AIRFIELD, GUARDHOUSE, HANGAR, PALACE, POLICE };
