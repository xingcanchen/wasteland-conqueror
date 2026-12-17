import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 军团线，南方军团视角（第 851~854 章）：214 年 3 月中，婆罗行省北方进入雨季。古里昂让阿克巴在西帆港登基，
// 以西岚王庭的名义向婆罗国索要军事通行权（848、851）。第 17 万人队（万夫长奥莱特）奉命切下狮州的西北角，
// 开辟从西帆港通往北方三州的走廊；矛头是罗斯的第 171 机械化千人队，“号角”号飞艇支援（851）。
// 851：902 毫米重炮和 100 毫米炮轰了十分钟，号角号把杜姆特的百人队连同阵地抹掉，伊舍尔令第 111 千人队向东南撤；
// 罗斯令第一装甲百人队、第二步兵百人队推进，婆罗国几次反扑都败下阵来。
// 851~852：上百架 W-2 扑向西帆港，号角号掉头回防；W-2 虚晃一枪，撞毁了港口北边的车站和铁路，前线补给断了。
// 853：婆罗国第一、第二万人队的防线被分割包围，第 171 千人队率先进入苏拉克县（之后罗斯枪毙“天王军”一段不做，关卡在此之前结束）。
// 854：第 172 千人队填进第一万人队丢下的战壕，挨了月族人抵抗军二十四门 155 毫米炮十二轮齐射；第 17 万人队的反制炮击扑空。
// 原著里军团赢了：正常打赢，打穿西北段防线、拿下苏拉克县城和西侧海岸。
// 851 章步兵对战壕里的伤员补枪、853 章枪毙被绑的人、西帆港揪人处决，一律不做；向地主征粮不提。
// 北上南下：南边缘是西帆港北边的车站，西边是海；东北角是狗州西南部与狮州交界的山林（月族人抵抗军的炮在那边，压缩进图里只当炮击方向）。
// 第 171 千人队的装甲运兵车沿用“猛兽”轮式步兵战车的数值；婆罗国穿上灰军服的部队沿用“灰外套突击班”的数值，
// 没配齐装备、凑数的部队沿用“西岚征召农奴兵团”的数值；月族人抵抗军的侦察兵（穿外骨骼）沿用“外骨骼突击队”的数值。这几种都换了自己的兵牌和名字。
// 奥莱特、罗斯、伊舍尔、杜姆特、麦克伦都用自己的立绘说原话。
const MAP = [
  "WW...FR...FFMMFF", // 0 往北是狗州；东北角是狗州西南部与狮州交界的山林
  "W.....R...F.FMMF", // 1
  "WC...CR......FMF", // 2 狮州西北角海岸线(1,2)、苏拉克县城(5,2)
  "W..F..R...F..F.F", // 3
  "W.....R...C.....", // 4 婆罗国第一万人队的战壕阵地(10,4)；西边是第二万人队
  "W..F..R.F.......", // 5
  "W.....R......F..", // 6 田野
  "W.F...R.C.......", // 7 西北段防线第111千人队阵地(8,7)：伊舍尔的防炮洞
  "W.....R.........", // 8 第111千人队的战壕
  "W.....R.....F...", // 9 第17万人队在田野边缘
  "W...C.R.........", // 10 西帆港北边的车站(4,10)
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", M: "mountain", R: "road", ".": "plains", C: "city", W: "river" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const LINE = ax(8, 7);
const SULAK = ax(5, 2);
const COAST = ax(1, 2);
const TRENCH = ax(10, 4);
const STATION = ax(4, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const trench = (col: number, row: number): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "alliance" } });
// 第 111 千人队的战壕（851）和第一、第二万人队的战壕（853~854）
const TRENCHES_111 = [[3, 8], [5, 8], [7, 8], [9, 8], [11, 8]];
const TRENCHES_LINE2 = [[3, 4], [5, 4], [9, 5], [11, 4]];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 7, "西北段防线第111千人队阵地", "alliance", true), ...noIncome },
  { ...site(5, 2, "苏拉克县城", "alliance", true), ...noIncome },
  { ...site(1, 2, "狮州西北角海岸线", "alliance", true), ...noIncome },
  { ...site(10, 4, "婆罗国第一万人队的战壕阵地", "alliance"), ...noIncome },
  { ...site(4, 10, "西帆港北边的车站", "legion"), ...noIncome },
  ...[...TRENCHES_111, ...TRENCHES_LINE2].map(([col, row]) => trench(col, row)),
];
// 南边两排是第 17 万人队出发的田野边缘，往北都是婆罗国的地盘
const startOwner = (_col: number, row: number) => (row >= 9 ? "legion" as const : "alliance" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const mine = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "legion", col, row, undefined, 1, 2);
const foe = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 = 1) => u(uid, defId, "alliance", col, row, undefined, 1, vet);

// 第 17 万人队：第 171 机械化千人队的第一装甲百人队（十辆坦克）、第二步兵百人队和跟在坦克后面的十人小队，
// 装甲运兵车；一排排 100 毫米火炮；“号角”号飞艇（851、853）
const TANKS = ["sul-tank-1", "sul-tank-2", "sul-tank-3"];
const INFANTRY = ["sul-inf-1", "sul-inf-2"];
const APC = "sul-apc";
const GUNS = ["sul-gun-1", "sul-gun-2"];
const HORN = "sul-horn";
const the17th = [
  { ...mine(TANKS[0], "conqueror_10", 5, 9), generalId: "luosi" }, mine(TANKS[1], "conqueror_10", 7, 9), mine(TANKS[2], "conqueror_10", 9, 9),
  mine(INFANTRY[0], "exo_infantry", 4, 9), mine(INFANTRY[1], "exo_infantry", 8, 9),
  mine(APC, "beast_ifv", 6, 10),
  mine(GUNS[0], "howitzer_100mm", 3, 10), mine(GUNS[1], "howitzer_100mm", 5, 10),
  mine(HORN, "iron_heart_airship", 6, 9),
];
// 854：第 172 千人队填进第一万人队丢下的战壕
const THE_172ND = ["sul-172-1", "sul-172-2", "sul-172-3"];
const the172nd = [mine(THE_172ND[0], "exo_infantry", 10, 4), mine(THE_172ND[1], "exo_infantry", 9, 4), mine(THE_172ND[2], "exo_infantry", 9, 3)];

// 婆罗国第 111 千人队守西北段防线（伊舍尔）：杜姆特的百人队在最前线（851）
const DUMT = "sul-dumt";
const FRONT = ["sul-front-1", "sul-front-2"];
const ISCHER = "sul-ischer";
const REAR_111 = ["sul-111-mortar", "sul-111-west", "sul-111-east"];
const the111th = [
  hold(foe(DUMT, "graycoat_infantry", 7, 8), 0), hold(foe(FRONT[0], "graycoat_infantry", 5, 8), 0), hold(foe(FRONT[1], "graycoat_infantry", 9, 8), 0),
  hold(foe(REAR_111[1], "xilan_conscript", 3, 8), 0), hold(foe(REAR_111[2], "xilan_conscript", 11, 8), 0),
  hold(foe(ISCHER, "graycoat_infantry", 8, 7), 0), hold(foe(REAR_111[0], "mortar_squad", 10, 7), 0),
];
const LINE_111 = MAP.flatMap((line, row) => (row === 7 || row === 8 ? [...line].flatMap((_ch, col) => (col >= 2 && col <= 12 ? [ax(col, row)] : [])) : []));

// 婆罗国第二万人队挡在苏拉克县前面，一支守着海岸；苏拉克县城里没有守军（853：进县时没有遭到任何抵抗）
const SECOND = ["sul-2nd-1", "sul-2nd-2", "sul-2nd-3", "sul-2nd-4", "sul-2nd-mortar"];
const COAST_GUARD = "sul-2nd-coast";
const the2nd = [
  hold(foe(SECOND[0], "xilan_conscript", 2, 4), 1), hold(foe(SECOND[1], "graycoat_infantry", 3, 4), 1),
  hold(foe(SECOND[2], "graycoat_infantry", 5, 4), 1), hold(foe(SECOND[3], "xilan_conscript", 7, 4), 1),
  hold(foe(SECOND[4], "mortar_squad", 4, 3), 1), hold(foe(COAST_GUARD, "xilan_conscript", 1, 2), 0),
];
// 婆罗国第一万人队守着东边的战壕阵地（854：第 172 千人队后来填进去的就是这里）
const FIRST = ["sul-1st-1", "sul-1st-2", "sul-1st-3", "sul-1st-mortar"];
const the1st = [
  hold(foe(FIRST[0], "graycoat_infantry", 9, 5), 1), hold(foe(FIRST[1], "graycoat_infantry", 11, 4), 1),
  hold(foe(FIRST[2], "xilan_conscript", 10, 5), 1), hold(foe(FIRST[3], "mortar_squad", 11, 3), 1),
];
// 851：婆罗国组织的几次反扑，从东边扑上来
const COUNTER = ["sul-counter-1", "sul-counter-2", "sul-counter-3", "sul-counter-4"];
const counter = [
  foe(COUNTER[0], "graycoat_infantry", 15, 5), foe(COUNTER[1], "xilan_conscript", 14, 6),
  foe(COUNTER[2], "graycoat_infantry", 15, 7), foe(COUNTER[3], "xilan_conscript", 14, 8),
];
// 854：在附近给月族人抵抗军的炮兵报点的侦察兵
const MOON_SCOUT = "sul-moon-scout";
const moonScouts = [foe(MOON_SCOUT, "exo_infantry", 12, 3, 2)];

// 炮击范围
const STATION_AREA = [STATION, ax(3, 9), ax(4, 9), ax(3, 10), ax(5, 10)];
const TRENCH_AREA = [TRENCH, ax(9, 3), ax(10, 3), ax(9, 4), ax(11, 4), ax(9, 5), ax(10, 5)];
const NE_WOODS = [ax(10, 0), ax(11, 0), ax(14, 0), ax(15, 0), ax(10, 1), ax(12, 1), ax(15, 1), ax(13, 2), ax(15, 2), ax(13, 3), ax(15, 3)];

export const LEG_SULAK_UIDS = { TANKS, INFANTRY, APC, GUNS, HORN, THE_172ND, DUMT, FRONT, ISCHER, REAR_111, SECOND, COAST_GUARD, FIRST, COUNTER, MOON_SCOUT };
export const LEG_SULAK_COORDS = { LINE, SULAK, COAST, TRENCH, STATION, LINE_111, STATION_AREA, TRENCH_AREA, NE_WOODS };

const STAGE_LEG_SULAK_214_BASE: ScenarioDef = {
  ...blueprint212("leg-214-sulak"), playerFaction: "legion", width: 16, height: 11,
  // 和主线“里德布尔突击”同在狮州、同一个雨季
  mapArtOrder: 22,
  hostileFactions: ["alliance"],
  factionLabels: { legion: "南方军团第17万人队（奥莱特）", alliance: "婆罗国陆军与月族人抵抗军" },
  // 不宣而战的突击：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["aoleite", "luosi"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "legion", "alliance", brushes, startOwner),
  units: [...the17th, ...the111th, ...the2nd, ...the1st],
  // 难度加兵：第二万人队的人马更多，挤在苏拉克县城周围和海岸上（县城本身照原著不设守军）
  difficultyUnits: {
    veteran: [
      hold(foe("sul-v-1", "graycoat_infantry", 4, 2), 1), hold(foe("sul-v-2", "graycoat_infantry", 6, 2), 1),
      hold(foe("sul-v-3", "xilan_conscript", 2, 2), 1), hold(foe("sul-v-4", "graycoat_infantry", 1, 3), 1),
      hold(foe("sul-v-5", "graycoat_infantry", 4, 5), 1), hold(foe("sul-v-6", "graycoat_infantry", 6, 4), 1),
    ],
    hardcore: [
      hold(foe("sul-h-1", "graycoat_infantry", 5, 3), 1), hold(foe("sul-h-2", "graycoat_infantry", 5, 1), 1),
      hold(foe("sul-h-3", "graycoat_infantry", 1, 1), 1), hold(foe("sul-h-4", "mortar_squad", 2, 3), 1),
      hold(foe("sul-h-5", "graycoat_infantry", 8, 4), 1), hold(foe("sul-h-6", "xilan_conscript", 3, 5), 1),
    ],
  },
  objectives: [
    { id: "obj-sul-break", type: "capture", text: "打穿西北段防线，拿下苏拉克县城和狮州西北角的海岸线",
      targetCoords: [LINE, SULAK, COAST], afterEventIds: ["evt-sul-moon"] },
    { id: "obj-sul-172", type: "capture", text: "第172千人队挨过月族人抵抗军的十二轮炮击，守住第一万人队丢下的战壕",
      targetCoords: [TRENCH], afterEventIds: ["evt-sul-moon"], optional: true },
    { id: "obj-sul-counter", type: "eliminate", text: "像原著里那样，打退婆罗国组织的几次反扑", targetUnitUids: COUNTER, optional: true },
  ],
  introDialogues: [
    say("旁白", "214年3月中，婆罗行省北方进入了雨季。"),
    say("旁白", "古里昂将军让阿克巴在西帆港登基，以西岚王庭的名义向婆罗国索要军事通行权。"),
    say("旁白", "第17万人队的任务，是切下狮州的西北角，开辟一条从西帆港前往北方三州的走廊。"),
    say("旁白", "担任进攻矛头的是罗斯率领的第171机械化千人队，由“号角”号飞艇担任支援。"),
    say("旁白", "万夫长奥莱特坐镇指挥部，东方军团的麦克伦就站在他旁边。"),
  ],
  victoryDialogues: [
    say("旁白", "开战不到一天，南方军团就已经拿下了狮州整个西北角的海岸线。"),
    say("旁白", "第17万人队向前突进得太快，后方又遭遇了空袭，很多支援都还没有跟上。"),
    say("旁白", "他们只能从突进转为巩固阵地，在苏拉克县稍作修整，等后勤跟上再继续前进。"),
    say("旁白", "当天，金加仑港的《幸存者日报》加急了一份号外：《悍然入侵！南方军团不宣而战！》"),
  ],
  events: [
    // 851：902 毫米重炮和一排排 100 毫米炮覆盖了西北段防线的全部纵深，炮击持续十分钟，守军死伤过半
    {
      id: "evt-sul-guns", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "西帆港方向传来一声爆响。在902毫米重炮面前，婆罗国士兵挖的战壕就像牙签一样。"),
        say("旁白", "一排排100毫米火炮跟着咆哮，炮击持续了足足十分钟，阵地上的士兵死伤过半。"),
        say("旁白", "百夫长杜姆特拾起了落在一旁的步枪。"),
        say("杜姆特", "所有人准备战斗！绝不让那群大鼻子再从我们手中抢走一寸土地！"),
      ],
      bombard: { coords: LINE_111, damage: 70, targetFactions: ["alliance"] },
    },
    // 851：号角号撕开云层，杜姆特和他的百人队连同阵地被抹去；伊舍尔下令撤出阵地；罗斯令装甲和步兵推进
    {
      id: "evt-sul-horn", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("旁白", "云层中的闷响越来越近。那不是雷霆，而是一艘展翅飞翔的巨鲸——“号角”号。"), ifAlive: [HORN] },
        { ...say("旁白", "杜姆特和他的百人队，便连同身旁的阵地一起被从大地上抹去了。"), ifAlive: [DUMT] },
        { ...say("伊舍尔", "各部听令！立刻撤出阵地！向东南方向转移！"), ifAlive: [ISCHER] },
        say("罗斯", "第一装甲百人队和第二步兵百人队向前推进！"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [DUMT, ...FRONT], targetFactions: ["alliance"] },
      withdrawUnitUids: [ISCHER, ...REAR_111],
      withdrawLog: "第111千人队 {n} 支部队撤出阵地，向东南方向转移",
    },
    // 851：婆罗国组织了数次进攻，都在水平与垂直火力下败下阵来；指挥部里奥莱特和麦克伦的对话
    {
      id: "evt-sul-counter", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "战线几乎是以分钟为单位向前推进着。婆罗国组织了数次进攻，从东边扑了上来。"),
        say("旁白", "坐在指挥部里，奥莱特俯视着地图，脸上带着愉快的笑容。"),
        say("奥莱特", "毫无悬念的战斗……他们还不如那群拿着铁棍打仗的家伙。"),
        say("mcclen", "我的想法和你差不多，这里的土著确实不怎么样，不过现在说赢还太早了点。"),
      ],
      spawnUnits: counter,
      // 老玩家多一队反扑的步兵，硬核再多两队
      difficultySpawns: {
        veteran: [foe("sul-counter-v", "graycoat_infantry", 15, 6)],
        hardcore: [foe("sul-counter-h1", "graycoat_infantry", 13, 7), foe("sul-counter-h2", "xilan_conscript", 15, 4)],
      },
    },
    // 851~852：上百架 W-2 扑向西帆港，号角号调头回防；W-2 虚晃一枪，撞毁车站和铁路，前线补给断了（853）
    {
      id: "evt-sul-raid", trigger: "turn", turn: 4,
      dialogues: [
        say("mcclen", "联盟的使者就在天都，我不认为他们会装作没有看见。"),
        say("奥莱特", "呵呵，联盟……那就让他们来好了，我会让他们知道爱管闲事的代价。"),
        say("旁白", "上百架W-2攻击机从东边扑向西帆港。“号角”号停止了对前线的支援，调头回防。"),
        say("旁白", "W-2虚晃了一枪，朝着港口北边的车站和铁路扑了上去，一架接一架撞了下去。"),
        say("旁白", "后勤补给线遭到了联盟空军的突袭，原计划送往前线的物资无法按时抵达。"),
      ],
      withdrawUnitUids: [HORN],
      withdrawLog: "“号角”号调转航向，回防西帆港",
      bombard: { coords: STATION_AREA, damage: 50, targetFactions: ["legion"] },
    },
    // 853：第一、第二万人队的防线先挨炮击，又被装甲前锋分割包围；854：第一万人队丢下战壕撤走，第 172 千人队填了进去
    {
      id: "evt-sul-split", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "婆罗国第一、第二万人队的防线就像纸糊的一样，先是被炮击轰的找不着北。"),
        say("旁白", "接着又被担任前锋的装甲部队分割包围。南方军团最擅长使用的便是炮兵。"),
        say("旁白", "婆罗国第一万人队前脚刚从战壕撤离，第172千人队后脚便填了进去。"),
      ],
      withdrawUnitUids: FIRST,
      withdrawLog: "婆罗国第一万人队 {n} 支部队丢下战壕撤走",
      spawnUnits: the172nd,
      seizeTiles: { coords: [TRENCH], faction: "legion" },
      bombard: { coords: [], damage: 40, targetUnitUids: [...SECOND, COAST_GUARD], targetFactions: ["alliance"] },
    },
    // 854：狗州西南部的山林里，月族人抵抗军二十四门 155 毫米炮打了十二轮，第 172 千人队被压在战壕里
    {
      id: "evt-sul-moon", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "狗州西南部与狮州交界的山林中，二十四门155毫米火炮同时发出了怒吼。"),
        say("旁白", "随着这十二轮火力的倾泻，第172千人队的攻势陷入了停滞，被压在了战壕里。"),
        say("旁白", "这是南方军团的前线部队从上岸到现在，所遭遇到的最大的阻力。"),
      ],
      bombard: { coords: TRENCH_AREA, damage: 70, targetFactions: ["legion"] },
      spawnUnits: moonScouts,
      // 老玩家多一队月族人抵抗军的侦察兵，硬核再多一队
      difficultySpawns: { veteran: [foe("sul-moon-v", "exo_infantry", 12, 4, 2)], hardcore: [foe("sul-moon-h", "exo_infantry", 13, 4, 2)] },
    },
    // 854：第 17 万人队部署炮兵反制，可对方已经停火转移了；挨炸的百夫长带着还能动的人去找场子
    {
      id: "evt-sul-counterfire", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "第17万人队立刻部署了炮兵反制。然而在反制炮击开始之前，对方已经停火转移了。"),
        say("旁白", "挨炸的百夫长从战壕里爬了出来：“还能动的跟老子起来！跟着老子去干特么的！”"),
      ],
      bombard: { coords: NE_WOODS, damage: 60, targetFactions: ["alliance"] },
    },
    // 851：西北段防线被打穿
    {
      id: "evt-sul-line", trigger: "capture", coord: LINE,
      dialogues: [say("旁白", "一辆辆坦克畅通无阻地越过了婆罗国陆军的防线，朝着北方三州的狗州突进。")],
    },
    // 853：率先进入苏拉克县的是罗斯的第 171 千人队
    {
      id: "evt-sul-town", trigger: "capture", coord: SULAK,
      dialogues: [
        say("旁白", "率先进入苏拉克县的，是由罗斯千夫长指挥的第171千人队。"),
        say("旁白", "在婆罗行省本地文化中，“苏拉克”是狮子的脑袋的意思。"),
      ],
    },
    // 853：苏拉克县适合作前线补给的中转地，可以在西侧的海岸线上修一座临时港口
    {
      id: "evt-sul-coast", trigger: "capture", coord: COAST,
      dialogues: [say("旁白", "罗斯盘算着，或许可以在西侧的海岸线上修建一座临时港口，分散西帆港的后勤压力。")],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_LEG_SULAK_214: ScenarioDef = dressUnits(STAGE_LEG_SULAK_214_BASE, [
  { uids: [MOON_SCOUT], art: "moon_scout", label: "月族侦察兵" },
  { defId: "graycoat_infantry", faction: "alliance", art: "boluo_regular", label: "婆罗国正规军" },
  { defId: "xilan_conscript", faction: "alliance", art: "boluo_levy", label: "婆罗国凑数部队" },
  { defId: "beast_ifv", faction: "legion", art: "legion_apc", label: "装甲运兵车" },
]);
