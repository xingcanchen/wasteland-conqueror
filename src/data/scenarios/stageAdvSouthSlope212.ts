import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 狂潮线，嚼骨部落牙氏族视角的逆转推演（第 311~313 章）：212 年 4 月初，青石县一个上午就丢了，
// 铁牙从西洲带去的五百援军也在松林峪中了埋伏。金牙在大厅里骂“废物”，千夫长熊牙上前请战“只需十日”；
// 火炬教会的使徒乌伦笑他是带部下去送命，金牙给了他十日去拿松林峪（311）。
// 第二天清晨，熊牙站在两公里外的北坡上，二十来发 100mm 炮弹砸过南坡，一支百人队分左中右三个梯队冲坡（313）。
// 燃烧兵团连夜在战壕里挖了五六米深的防炮洞，炮击一个人也没伤着；十几挺轻机枪把百人队压在坡底。
// 熊牙调迫击炮砸高地，一半落在自己人脸上；蚊子呼叫停在青石县北郊的地精兵团，五十枚 130mm 火箭弹砸在北坡上，
// 伤亡上百。参谋图门说要等载具支援，熊牙打绿色信号弹收兵；垃圾君冲下坡追砍，冲坡的百人队只剩十余人，
// 全军伤亡近两成，后撤五公里（313）。
// 逆转推演：假如熊牙照图门的意见，先等载具和更多炮火，再派人绕到南坡背后端掉那支火箭部队呢？
// 只打仗：十个回合之内拿下南坡顶上东西两段战壕，伤亡不超过两成（十三支部队至少保住十一支）。
// 地图沿用主线“松林峪南坡阻击”：地形、地名和坐标照搬，只把高地两侧的两段战壕画成要夺的据点，
// 山路口改成火箭车停的地方（原著里火箭车停在十公里外的青石县北郊，地图压缩，放在通往青石县的山路口）。
// 熊牙、图门、乌伦用自己的立绘说原话；戒烟、白银之爹这一关没有原话，只在旁白里。带铁拳和重步枪的百人队沿用黑蛇佣兵团的数值、换了自己的兵牌。
const MAP = [
  "MF.F.u.FRF.u.F.M", // 0
  "F.F..F.FCF.F..FF", // 1 北侧高地(8,1)：熊牙和图门拿着望远镜看，迫击炮队也架在这儿
  ".F.FF.F.R.FF.F.F", // 2
  "FF.F.FF.R.F.FF.F", // 3 松林
  "F.FF.F.FRF.FF.FF", // 4
  ".FF.FF.FR.FF.F.F", // 5
  "F..F..F.R.F..F..", // 6 山脚：松林的边缘
  "M...u..uCu..u..M", // 7 南坡高地(8,7)，两侧是西段(7,7)、东段(9,7)战壕
  "MM..u...R..u..MM", // 8
  "F.F.....R....F.F", // 9
  "FF.F...RCR..F.FF", // 10 山路口(8,10)：地精兵团的火箭车
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const HEIGHTS = ax(8, 7);
const WEST = ax(7, 7);
const EAST = ax(9, 7);
const NORTH = ax(8, 1);
const ROCKET_SITE = ax(8, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const trench = { structure: { kind: "trench" as const, faction: "alliance" as const } };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 连夜加固过的战壕：洞壁和洞顶用大腿粗的松木撑住（313）
  { ...site(8, 7, "南坡高地 · 战壕和防炮洞", "alliance"), ...noIncome, ...trench },
  { ...site(7, 7, "南坡顶 · 西段战壕", "alliance", true), ...noIncome, ...trench },
  { ...site(9, 7, "南坡顶 · 东段战壕", "alliance", true), ...noIncome, ...trench },
  { ...site(8, 10, "山路口 · 地精兵团火箭车", "alliance", true), ...noIncome },
  { ...site(8, 1, "北侧高地", "raiders"), ...noIncome },
];
// 南坡和它背后归燃烧兵团；松林和北坡是熊牙的来路
const startOwner = (_col: number, row: number) => (row >= 7 ? "alliance" as const : "raiders" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const tough = <T extends object>(v: T) => ({ ...v, morale: "high" as const });

// ---------- 熊牙的千人队（玩家） ----------
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
// 熊牙和参谋图门站在北坡上拿着望远镜看（313）
const XIONGYA = "xs-xiongya";
// 熊牙身后刚架好的迫击炮（313）
const MORTARS = ["xs-mortar-1", "xs-mortar-2"];
// 先冲坡的百人队：约一百二十人，分左中右三个梯队，每梯队四个十人队，借着松林往前推（313）
const ASSAULT = ["xs-as-left", "xs-as-center", "xs-as-right"];
// 后来被推下山接应的百人队：带着铁拳火箭筒和猎杀大型异种的重步枪（313）
const COVER = "xs-cover";
// 图门留了一手，没让后面的部队全部跟上来（313）
const RESERVE = ["xs-reserve-1", "xs-reserve-2", "xs-reserve-3"];
const thousand = [
  { ...tough(mob(XIONGYA, 8, 1, 3)), generalId: "xiongya" },
  u(MORTARS[0], "mortar_squad", "raiders", 7, 1), u(MORTARS[1], "mortar_squad", "raiders", 9, 1),
  tough(mob(ASSAULT[0], 4, 4, 2)), tough(mob(ASSAULT[1], 8, 4, 2)), tough(mob(ASSAULT[2], 12, 4, 2)),
  u(COVER, "black_snake_merc", "raiders", 8, 2, undefined, 1, 2),
  mob(RESERVE[0], 7, 3), mob(RESERVE[1], 9, 3), mob(RESERVE[2], 6, 2),
];
// 逆转推演：照图门说的，等载具和更多炮火开上来（313：“我们需要载具的支援”）
const TANK = "xs-tank";
const PICKUP = "xs-pickup";
const GUN = "xs-gun";
const ARMOR = [TANK, PICKUP, GUN];
const armor = [
  u(TANK, "conqueror_10", "raiders", 8, 0, undefined, 1, 2),
  u(PICKUP, "armed_pickup", "raiders", 10, 0, undefined, 1, 2),
  u(GUN, "howitzer_100mm", "raiders", 6, 0, undefined, 1, 2),
];
// 伤亡不超过两成：开局十支，加上等来的三支
const ALL = [...thousand.map((x) => x.uid), ...ARMOR];

// ---------- 燃烧兵团与白银兵团（敌方） ----------
const gray = (uid: string, col: number, row: number, generalId?: string) => u(uid, "graycoat_infantry", "alliance", col, row, generalId);
const exo = (uid: string, col: number, row: number, generalId?: string, vet: 1 | 2 | 3 = 1) => u(uid, "exo_infantry", "alliance", col, row, generalId, 1, vet);
// 二十挺轻机枪留在阵地上，每挺两个人，剩下的蹲在防炮洞口当替补（313）
const MG = ["xs-mg-west", "xs-mg-east"];
const LAOBAI = "xs-laobai";
const FANGCHANG = "xs-fangchang";
const WENZI = "xs-wenzi";
const SILVER = "xs-silver";
const YESHI = "xs-yeshi";
const KUANGFENG = "xs-kuangfeng";
const trenchLine = [
  hold(gray(MG[0], 7, 7), 0), hold(gray(MG[1], 9, 7), 0),
  // 戒烟扶着机枪守在高地顶上（313）
  hold(exo("xs-jieyan", 8, 7, undefined, 2), 0),
  hold(exo(LAOBAI, 8, 8, "laobai"), 0),
  hold(gray(FANGCHANG, 7, 8, "fangchang"), 0),
  // 蚊子趴在战壕里，拿 VM 给火箭车设坐标（313）
  hold(gray(WENZI, 9, 8, "wenzi"), 0),
  // 白银兵团在阵地上值夜，炮击时最先探出脑袋（313）
  hold(gray(SILVER, 8, 9), 0),
  // 夜十和狂风去一旁的山上找掠夺者的观察手（313）
  hold(gray(YESHI, 4, 7, "yeshi"), 1), hold(gray(KUANGFENG, 4, 8, "kuangfeng"), 1),
];
// 坡顶的人都守在自己的位置上，萌新档战壕里倒下一个就空一个。
// 老玩家和硬核：方长让剩下的人蹲在防炮洞口当替补，“外面的人倒了，后面的人再接着上来”（313）
const SUB = ["xs-sub-east", "xs-sub-west"];
const substitutes = {
  veteran: [hold(gray(SUB[0], 10, 8), 1)],
  hardcore: [hold(gray(SUB[1], 6, 7), 1)],
};
// 地精兵团的火箭炮装在电骡卡车上（313）
const ROCKETS_UIDS = ["xs-rocket-1", "xs-rocket-2"];
const rocketTrucks = [
  hold(u(ROCKETS_UIDS[0], "goblin_rocket", "alliance", 8, 10), 0),
  hold(u(ROCKETS_UIDS[1], "goblin_rocket", "alliance", 9, 10), 0),
];
// 313：除了垃圾兄。身披重甲的大蜥蜴跳出战壕，朝山坡下的松林奔去
const LAJI = "xs-lajijun";
const laji = { ...u(LAJI, "graycoat_infantry", "alliance", 7, 9, "lajijun"), aiOrder: { kind: "attack" as const, target: ax(8, 4) } };
// 313：老白接到的补给——十挺 10mm 重机枪和二十名 NPC 组成的迫击炮小队
const SUPPLY = ["xs-npc-mortar"];
const supply = [hold(u(SUPPLY[0], "mortar_squad", "alliance", 7, 10), 1)];
// 老玩家和硬核：那十挺重机枪也一起开上来
const HMG = ["xs-hmg"];
const heavyMg = { veteran: [hold(gray(HMG[0], 10, 9), 1)] };

// 逆转推演：等来的 100mm 炮火砸在坡顶的战壕和身后的交通壕上
const BARRAGE = [WEST, HEIGHTS, EAST, ax(7, 8), ax(8, 8), ax(9, 8)];
// 北坡上熊牙的阵地：五十枚 130mm 火箭弹落在松林峪北部（313）
const ROCKET_ZONE = [ax(6, 1), ax(7, 1), ax(8, 1), ax(9, 1), ax(10, 1), ax(7, 0), ax(8, 0), ax(9, 0), ax(7, 2), ax(8, 2), ax(9, 2)];

export const ADV_SS_UIDS = { XIONGYA, MORTARS, ASSAULT, COVER, RESERVE, TANK, PICKUP, GUN, ARMOR, ALL, MG, LAOBAI, FANGCHANG, WENZI, SILVER, YESHI, KUANGFENG, ROCKETS: ROCKETS_UIDS, LAJI, SUPPLY, SUB, HMG };
export const ADV_SS_COORDS = { HEIGHTS, WEST, EAST, NORTH, ROCKET_SITE, ROCKET_ZONE, MAP };

const STAGE_ADV_SOUTH_SLOPE_212_BASE: ScenarioDef = {
  ...blueprint212("adv-212-southslope"), playerFaction: "raiders", width: 16, height: 11,
  // 和主线“松林峪南坡阻击”是同一处山谷
  mapArtOrder: 7,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "新联盟燃烧兵团与白银兵团（地精兵团的火箭车）" },
  // 千人队就这些人：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["xiongya", "tumen"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "raiders", "alliance", brushes, startOwner),
  units: [...thousand, ...trenchLine, ...rocketTrucks],
  difficultyUnits: substitutes,
  objectives: [
    { id: "obj-xs-trenches", type: "capture", text: "十个回合之内，拿下南坡顶上东西两段战壕", targetCoords: [WEST, EAST] },
    { id: "obj-xs-losses", type: "protect", text: "伤亡不超过两成：十三支部队至少保住十一支", targetUnitUids: ALL, minCount: 11 },
    { id: "obj-xs-xiongya", type: "protect", text: "熊牙不能倒下", targetUnitUids: [XIONGYA] },
    { id: "obj-xs-rockets", type: "capture", text: "绕到南坡背后，端掉山路口的火箭阵地", targetCoords: [ROCKET_SITE], optional: true },
    { id: "obj-xs-laji", type: "eliminate", text: "把冲下坡的“小一号的死亡之爪”打下来", targetUnitUids: [LAJI], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从嚼骨部落牙氏族那边打，结局不照原著。"),
    say("旁白", "212年4月初，西洲。青石县一个上午就丢了，派去增援的五百人也在松林峪被打散。"),
    say("jinya", "废物！"),
    say("jinya", "一千个人，躲在县城里修了四个月的工事，结果连一上午都撑不住！"),
    say("熊牙", "鄙人愿替首领大人分忧，只需十日，我必提着那群地鼠的脑袋来见您！"),
    say("乌伦", "你这是带着你的部下去送命。"),
    say("jinya", "……给你十日，把那个什么松林峪打下来。"),
    say("旁白", "第二天清晨，熊牙站在两公里外的北坡上举着望远镜。二十来发100mm炮弹砸向南坡。"),
    say("旁白", "原著里，冲坡的百人队被压在坡底，北坡挨了一轮火箭弹，熊牙只好打绿色信号弹收兵。"),
    say("旁白", "这一次，熊牙听参谋图门的：先等载具和更多炮火开上来。"),
    say("旁白", "再派一队人绕过南坡的两翼，找到那支从远处打火箭弹的部队。"),
  ],
  victoryDialogues: [
    say("旁白", "南坡顶上的两段战壕都落进了熊牙的手里，千人队的伤亡没过两成。"),
    say("旁白", "推演到此为止。原著里，冲坡的百人队只逃回来十余人。"),
    say("旁白", "熊牙付出近两成的伤亡，放弃了北坡的阵地，向西洲方向后撤了五公里。"),
  ],
  events: [
    // 313：炮声一停，百人队往上摸；燃烧兵团的玩家从防炮洞里醒过来上线
    {
      id: "evt-xs-dawn", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "炮声一停，一支百人队分左中右三个梯队，借着松林往南坡摸了过去。"),
        say("白银之手", "大概有七八枚落在我们阵地上，不过我们躲的都很及时，没有人员伤亡！"),
        say("fangchang", "炮击停止，对方八成是打算冲了。"),
        say("laobai", "所有人，立刻前往战斗位置！准备接敌！"),
      ],
    },
    // 313：十几挺轻机枪压下来；图门看出了防炮洞
    {
      id: "evt-xs-pinned", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("laobai", "自由开火！重复一遍，自由开火！"), ifAlive: [LAOBAI] },
        say("旁白", "坡顶的十几挺轻机枪一齐响了，压得坡下的人抬不起头。"),
        say("熊牙", "这帮蠢货是没吃饭吗！"),
        say("图门", "……那些人八成是在战壕里挖了防炮洞。"),
        say("图门", "对方有着丰富的野外作战经验，这仗恐怕不好打！"),
        say("旁白", "原著里，熊牙调迫击炮砸高地，一半炮弹落在了自己人脸上。"),
      ],
    },
    // 逆转推演：载具和更多炮火开上来了
    {
      id: "evt-xs-armor", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "这一次，熊牙压住了火气。西洲的方向开来了载具，后面还拖着一门100mm炮。"),
      ],
      spawnUnits: armor,
    },
    // 逆转推演：更多炮火。这一回等坡上的人从防炮洞里钻出来、进了战壕再打
    {
      id: "evt-xs-barrage", trigger: "turn", turn: 4, whileAlive: [GUN],
      dialogues: [
        say("旁白", "西洲的100mm炮又打了一轮。这一次，炮弹专等坡上的人钻出防炮洞、进了战壕再落。"),
      ],
      bombard: { coords: BARRAGE, damage: 50, targetFactions: ["alliance"] },
    },
    // 313：五十枚 130mm 火箭弹落在松林峪北部。山路口的火箭阵地先被端掉、或两辆火箭车都被打掉，就没有这一轮
    {
      id: "evt-xs-rockets", trigger: "turn", turn: 5,
      unlessEventIds: ["evt-xs-rocketsite"],
      whileAlive: ROCKETS_UIDS,
      dialogues: [
        { ...say("wenzi", "地精兵团炮兵组注意！炮击坐标已经更新，一轮火箭齐射——"), ifAlive: [WENZI] },
        { ...say("wenzi", "给老子炸！"), ifAlive: [WENZI] },
        { ...say("旁白", "山路口的炮兵组照着北坡的坐标，打出了一轮齐射。"), ifDead: [WENZI] },
        say("旁白", "管风琴似的呼啸声里，五十枚130mm火箭弹落在了松林峪北部。"),
        say("旁白", "熊牙被冲击波掀倒在泥里，顾不上满脸的污泥。"),
        say("熊牙", "妈的，刚才那是什么？！"),
        say("图门", "火箭弹……草，他们把这玩意儿都弄出来了！"),
      ],
      bombard: { coords: ROCKET_ZONE, damage: 85, targetFactions: ["raiders"] },
    },
    // 逆转推演：火箭阵地抢先被端掉（或火箭车都被打掉），北坡上一片安静
    {
      id: "evt-xs-quiet", trigger: "turn", turn: 5,
      unlessEventIds: ["evt-xs-rockets"],
      dialogues: [
        say("旁白", "北坡上一片安静。原著里，五十枚火箭弹就是这时候落在熊牙身边的。"),
      ],
    },
    // 逆转推演：绕后的人摸到了山路口
    {
      id: "evt-xs-rocketsite", trigger: "capture", coord: ROCKET_SITE,
      dialogues: [
        say("旁白", "山路口的火箭阵地被端了。炮兵组扔下阵地，开着电骡卡车往青石县逃了。"),
      ],
      withdrawUnitUids: ROCKETS_UIDS,
      withdrawLog: "{n} 辆火箭车逃回了青石县",
    },
    // 313：除了垃圾兄。小一号的死亡之爪冲下坡
    {
      id: "evt-xs-claw", trigger: "turn", turn: 6,
      dialogues: [
        { ...say("laobai", "守住阵地！……除了垃圾兄。"), ifAlive: [LAOBAI] },
        say("lajijun", "哈哈哈！终于轮到老子上了！兄弟们，掩护我！"),
        say("旁白", "一只身披重甲的大蜥蜴跳出战壕，朝坡下的松林奔去。"),
        say("熊牙", "……刚才那是什么玩意儿。"),
        say("图门", "有点像死亡之爪……不过看起来小了一圈。"),
        say("熊牙", "快！带着你的人上去！"),
      ],
      spawnUnits: [laji],
    },
    // 313：老白的补给开上山路口。山路口已经丢了就开不上来
    {
      id: "evt-xs-supply", trigger: "turn", turn: 8,
      unlessEventIds: ["evt-xs-rocketsite"],
      dialogues: [
        say("旁白", "补给卡车开上了山路口：十挺10mm重机枪，还有二十名NPC组成的迫击炮小队。"),
      ],
      spawnUnits: supply,
      difficultySpawns: heavyMg,
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_ADV_SOUTH_SLOPE_212: ScenarioDef = dressUnits(STAGE_ADV_SOUTH_SLOPE_212_BASE, [
  { uids: [COVER], art: "raider_rocket_team", label: "铁拳火力组" },
]);
