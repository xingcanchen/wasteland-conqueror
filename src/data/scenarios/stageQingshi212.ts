import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 306~310 章：楚光放出“远溪镇北发现铜矿”的消息做幌子，铁路其实是给前线修的（304~306）。
// 资料片“利刃出鞘”启动，1137 名战斗玩家坐五十辆卡车北上，目标是驻着狮牙千人队的青石县（307）。
// 凌晨，鼠人玩家强人所难把燃料倒上掠夺者防区的楼顶，被哨兵发现后点火；五十二架飞机扫射，
// 曳光弹点着燃料，县城烧成火海。蚊子炸掉弹药库、扫了炮兵阵地，机翼被打断坠进城里，
// 被河树的百人队堵进死胡同，喊出“向老子的坐标开炮”（308）。
// 十辆自行火箭炮车把河树整支百人队炸上天；楚光下达 2 号作战计划：骷髅兵团的两辆防空卡车
// 冲出烟雾平射，不到五分钟拿下印刷厂；死亡兵团巷战拿下废弃居民区；丛林、风暴两路钳形攻向
// 百货中心，战地佬踹开铁门活捉狮牙（309）。燃烧兵团早已穿插到县城背后堵住溃兵（310 开头）。
// 原著对火场在城南还是城北前后写得不一致，对白里不写方位。
// 南面是森林和高架桥墩（我方临时指挥所），北面公路通往二十公里外的西洲。
const MAP = [
  "F..u...uR.u..F.F", // 0 通往西洲的公路口(8,0)
  ".u.uu..uRu..u.u.", // 1
  "u..u.u.uCu..uu.u", // 2 百货中心(8,2)：狮牙的指挥所
  ".u.uu..RRR.uCu..", // 3 弹药库(12,3)
  "u.u..uu.R.Cu.u.u", // 4 商业街路障(10,4)；蚊子坠机点(14,4)
  ".u.u.Cu.R.uu..u.", // 5 废弃居民区(5,5)：第二道防线
  "..u.uu..R..u.u..", // 6 木头掩体下的炮兵阵地(13,6)(14,6)
  "F..u...CR...u..F", // 7 印刷厂(7,7)：第一道防线，两侧是战壕
  "FF......R......F", // 8 森林和城区的交界
  "F.F.F...R..F.F.F", // 9
  "FFF.F.FCR.FF.FFF", // 10 半坍塌的高架桥墩(7,10)：临时指挥所
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const CP = ax(7, 10);
const PRINT = ax(7, 7);
const HOUSING = ax(5, 5);
const STORE = ax(8, 2);
const ROAD_N = ax(8, 0);
const DEPOT = ax(12, 3);
const BARRICADE = ax(10, 4);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 楚光站在森林边半坍塌的高架桥墩上，第一兵团在这里修了临时指挥所、架了电台（309）
  { ...site(7, 10, "高架桥墩 · 临时指挥所", "alliance", true), ...noIncome },
  // 县城边缘的印刷厂：铁手的百人队，近千米战壕、铁丝网和尖桩（309）
  site(7, 7, "印刷厂 · 第一道防线", "raiders", true),
  site(5, 5, "废弃居民区 · 第二道防线", "raiders", true),
  // 战前修的大楼，两枚航弹只刮掉一点水泥（308）
  site(8, 2, "青石县百货中心 · 狮牙指挥所", "raiders", true),
  site(12, 3, "弹药库", "raiders"),
  site(10, 4, "商业街路障", "raiders"),
  // 青石县通往西洲市区的唯一一条公路（308）
  site(8, 0, "通往西洲的公路口", "raiders"),
  { col: 14, row: 4, terrain: "ruins", label: "蚊子坠机点" },
];
// 西洲的援军一天之内就能到，战役得在中午之前打完：回合上限 9。
// 森林边归我们，县城归狮牙的千人队
const startOwner = (_col: number, row: number) => (row >= 8 ? "alliance" : "raiders");
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { "青石县百货中心 · 狮牙指挥所": 3, "印刷厂 · 第一道防线": 2 };

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 骷髅兵团：五十人，两辆焊钢板的四联装防空卡车；鼹鼠带步兵跟在车后，伊蕾娜第一个跳进战壕（309）
const MOLES = "qs-moles";
const IRENA = "qs-irena";
const skeleton = [
  u(MOLES, "aa_quad_truck", "alliance", 8, 8, "moles"),
  u("qs-aa-2", "aa_quad_truck", "alliance", 9, 8),
  u(IRENA, "graycoat_infantry", "alliance", 7, 8, "irena"),
  u("qs-skeleton", "graycoat_infantry", "alliance", 6, 8),
];
// 死亡兵团：LV10，带着新人走人海突击，负责废弃居民区的巷战（309）
const death = [
  u("qs-bianyuan", "graycoat_infantry", "alliance", 4, 8, "bianyuan"),
  u("qs-death-1", "graycoat_infantry", "alliance", 3, 8),
  u("qs-death-2", "graycoat_infantry", "alliance", 5, 8),
];
// 地精兵团炮兵组的自行火箭炮车、第一兵团的 100mm 榴弹炮和迫击炮；落羽的滑翔机还在天上（309）
const support = [
  u("qs-rocket-1", "goblin_rocket", "alliance", 9, 10),
  u("qs-rocket-2", "goblin_rocket", "alliance", 9, 9),
  u("qs-howitzer", "howitzer_100mm", "alliance", 6, 9),
  u("qs-mortar", "mortar_squad", "alliance", 7, 9),
  u("qs-luoyu", "mosquito_bomber", "alliance", 10, 9, "luoyu"),
  // 第一兵团守着临时指挥所和电台
  u("qs-first-corps", "graycoat_infantry", "alliance", 7, 10),
];

const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
const gunmen = (uid: string, col: number, row: number, vet: 1 | 2 | 3) => u(uid, "slum_gang_gunmen", "raiders", col, row, undefined, 1, vet);
// 老玩家、硬核：西洲援军的皮卡先头沿公路赶到，狮牙的亲卫队趁势反扑
const pickup = (uid: string, col: number, row: number, vet: 1 | 2 | 3) => u(uid, "armed_pickup", "raiders", col, row, undefined, 1, vet);
// 印刷厂：铁手的百人队。两门 60mm 迫击炮在厂里，战壕里是轻机枪和铁拳（309）
const PW_MORTAR = "qs-pw-mortar";
const PW_REM = "qs-pw-rem";
const printWorks = [
  hold(gunmen("qs-pw-hq", 7, 7, 1), 0),
  hold(mob("qs-pw-3", 5, 7), 0),
  hold(mob("qs-pw-4", 10, 7), 0),
  hold(mob("qs-pw-1", 6, 7), 0),
  hold(mob("qs-pw-2", 8, 7), 0),
  hold(u(PW_MORTAR, "mortar_squad", "raiders", 7, 6), 0),
  // 拿下印刷厂时丢下武器的十二个人
  hold(mob(PW_REM, 9, 7, 1), 1, PRINT),
];
// 废弃居民区：躲在楼道和小巷里的掠夺者（309）
const housing = [
  hold(mob("qs-hs-hq", 5, 5), 0),
  hold(mob("qs-hs-1", 4, 5), 1, HOUSING),
  hold(mob("qs-hs-2", 5, 4), 1, HOUSING),
  hold(mob("qs-hs-3", 6, 6), 1, HOUSING),
  hold(gunmen("qs-hs-4", 6, 5, 1), 1, HOUSING),
  hold(mob("qs-hs-5", 4, 6), 1, HOUSING),
];
// 主干道上的路障，和商业街上的另一支百人队（309）
const streets = [
  hold(mob("qs-rd-1", 8, 5), 1),
  hold(mob("qs-rd-2", 8, 4), 1),
  hold(mob("qs-bar-1", 10, 4), 0),
  hold(mob("qs-bar-2", 11, 4), 1, BARRICADE),
  hold(mob("qs-rd-3", 7, 4), 1),
  // 架着机枪的皮卡在主干道和商业街之间来回堵口子
  hold(u("qs-pickup-1", "armed_pickup", "raiders", 9, 4, undefined, 1, 1), 2),
  // 弹药库的看守听见动静会出来看，不算死守
  hold(mob("qs-depot", 12, 3), 1),
];
// 从军团接手的 100mm 炮，两门藏在木头掩体下；空袭时阵地上一个人都没有（308）
const GUNS = ["qs-gun-1", "qs-gun-2"];
const guns = [
  hold(u(GUNS[0], "howitzer_100mm", "raiders", 13, 6), 0),
  hold(u(GUNS[1], "howitzer_100mm", "raiders", 14, 6), 0),
];
// 百货中心：狮牙没有投降，带着亲卫队顽抗（309）；北侧防线的百人队守着公路口（308）
const store = [
  hold(gunmen("qs-guard-hq", 8, 2, 3), 0),
  hold(gunmen("qs-guard-1", 7, 2, 2), 1, STORE),
  hold(gunmen("qs-guard-2", 9, 2, 2), 1, STORE),
  hold(gunmen("qs-guard-3", 8, 3, 2), 1, STORE),
  hold(u("qs-pickup-2", "armed_pickup", "raiders", 9, 3, undefined, 1, 2), 1, STORE),
  hold(mob("qs-north-1", 8, 0), 0),
  hold(mob("qs-north-2", 9, 1), 1, ROAD_N),
];

// 308~309：奉命救火的河树带整支百人队去堵落单的飞行员
const HESHU = ["qs-heshu-1", "qs-heshu-2", "qs-heshu-3"];
const heshu = [
  hold(mob(HESHU[0], 13, 4), 0),
  hold(mob(HESHU[1], 13, 5), 0),
  hold(mob(HESHU[2], 14, 5), 0),
];

// 309：印刷厂拿下后，丛林兵团沿主干道、风暴兵团走另一路，钳形攻向百货中心。
// 尾巴、斯斯的白熊骑士团混在泉水的队伍里
const ZHANDILAO = "qs-zhandilao";
const SISI = "qs-sisi";
const PINCER = ["qs-shaji", "qs-jungle", "qs-quanshui", ZHANDILAO, SISI, "qs-storm"];
const pincer = [
  u(PINCER[0], "exo_infantry", "alliance", 3, 9, "shaji"),
  u(PINCER[1], "exo_infantry", "alliance", 3, 10),
  u(PINCER[2], "exo_infantry", "alliance", 12, 9, "quanshui"),
  u(ZHANDILAO, "graycoat_infantry", "alliance", 12, 10, "zhandilao"),
  u(SISI, "exo_infantry", "alliance", 10, 8, "sisi"),
  u(PINCER[5], "graycoat_infantry", "alliance", 11, 8),
];

// 309~310：燃烧兵团早已穿插到县城背后，切断狮牙千人队的退路、防备援军
const LAOBAI = "qs-laobai";
const FANGCHANG = "qs-fangchang";
const YESHI = "qs-yeshi";
const BURNING = [LAOBAI, FANGCHANG, YESHI, "qs-lajijun"];
const burning = [
  u(LAOBAI, "exo_infantry", "alliance", 13, 0, "laobai"),
  u(FANGCHANG, "exo_infantry", "alliance", 14, 1, "fangchang"),
  u(YESHI, "graycoat_infantry", "alliance", 15, 0, "yeshi"),
  u(BURNING[3], "exo_infantry", "alliance", 15, 1, "lajijun"),
];

// 楼顶的燃料被曳光弹点着的那几片街区
const FIRE = [ax(4, 5), ax(5, 5), ax(5, 4), ax(6, 6), ax(8, 5), ax(8, 4), ax(10, 4), ax(11, 4), ax(8, 3), ax(9, 2)];
// 航弹灌进弹药库，殉爆的弹片扫过半条街
const DEPOT_BLAST = [DEPOT, ax(11, 3), ax(13, 3), ax(12, 2), ax(13, 2)];
// 半径六百米内落下至少五十枚 130mm 火箭弹
const ROCKETS = [ax(12, 4), ax(13, 4), ax(14, 4), ax(15, 4), ax(13, 5), ax(14, 5), ax(15, 5), ax(13, 3), ax(14, 3)];
// 印刷厂两侧的战壕
const TRENCH = [PRINT, ax(6, 7), ax(8, 7), ax(9, 7), ax(7, 6)];

export const STAGE_QINGSHI_212: ScenarioDef = {
  ...blueprint212("all-212-qingshi"), width: 16, height: 11,
  // 青石县在西洲南边二十公里，和北伐西洲同一片地区
  mapArtOrder: 7,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落牙氏族 · 狮牙千人队" },
  // 离远溪镇的存档点八十公里，图上没有避难所：不能复活。
  // 适度开放征兵：临时指挥所和打下的据点能再补几队步兵（一千多名玩家里还没压上来的）；只有开局这点银币和合金，敌方不变
  unlockedUnitIds: ["graycoat_infantry", "scavenger_militia"], unlockedEliteIds: [],
  allowedGeneralIds: ["moles", "irena", "bianyuan", "luoyu", "shaji", "quanshui", "zhandilao", "sisi", "laobai", "fangchang", "yeshi", "lajijun"],
  startingResources: { coins: 200, alloy: 30, tech: 10, respawnPoints: 0 }, maxTurns: 9,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  // 骷髅兵团排在最前：老玩家、硬核默认带上场的就是打头阵的鼹鼠和伊蕾娜
  units: [...skeleton, ...death, ...support, ...printWorks, ...housing, ...streets, ...guns, ...store],
  // 分散在其他街区的掠夺者陆续往指挥所靠拢（308：保住分散在其他地区的弹药库和火力点）
  enemyProduction: [{ faction: "raiders", unitIds: ["raider_mob"], startingFunds: { coins: 120, alloy: 0 },
    incomeMultiplier: 0.5, maxAlive: 34, maxProduced: 10, fromTurn: 3 }],
  difficultyUnits: {
    // 跟着狮牙从河谷行省中部一路打过来的老兵：守在三道防线的工事里，不出来送死
    veteran: [
      hold(gunmen("qs-vb-1", 8, 6, 2), 1, PRINT), hold(gunmen("qs-vb-2", 4, 4, 2), 1, HOUSING),
      hold(gunmen("qs-vb-3", 6, 4, 2), 1, HOUSING), hold(gunmen("qs-vb-4", 7, 3, 2), 1, STORE),
      hold(gunmen("qs-vb-5", 7, 5, 2), 1),
      hold(u("qs-vb-6", "armed_pickup", "raiders", 10, 3, undefined, 1, 2), 2),
    ],
    // 硬核：居民区和百货中心各多一层亲卫队
    hardcore: [
      hold(gunmen("qs-hb-1", 5, 6, 3), 1, HOUSING), hold(gunmen("qs-hb-2", 6, 3, 3), 1),
      hold(gunmen("qs-hb-3", 7, 1, 3), 1, STORE), hold(gunmen("qs-hb-4", 9, 5, 3), 1), hold(gunmen("qs-hb-5", 10, 2, 3), 1),
    ],
  },
  objectives: [
    { id: "obj-qs-cp", type: "survive", text: "守住高架桥墩下的临时指挥所（失守即失败），直到狮牙就擒",
      targetCoords: [CP], untilEventIds: ["evt-qs-lion"] },
    { id: "obj-qs-print", type: "capture", text: "拿下印刷厂，砸开第一道防线", targetCoords: [PRINT] },
    { id: "obj-qs-housing", type: "capture", text: "巷战拿下废弃居民区，突破第二道防线", targetCoords: [HOUSING] },
    { id: "obj-qs-store", type: "capture", text: "两路攻进百货中心，活捉狮牙",
      targetCoords: [STORE], afterEventIds: ["evt-qs-lion"] },
    { id: "obj-qs-road", type: "capture", text: "燃烧兵团拿下通往西洲的公路口，切断退路", targetCoords: [ROAD_N], optional: true },
    { id: "obj-qs-barricade", type: "capture", text: "风暴兵团冲开商业街路障", targetCoords: [BARRICADE], optional: true },
  ],
  introDialogues: [
    say("旁白", "212年4月初。“远溪镇北发现百万吨铜矿”的消息传遍河谷，红河镇的铜价应声而落。"),
    say("旁白", "铜矿是幌子。新联盟往北铺的那条铁路，运的是前线要用的弹药和补给。"),
    say("旁白", "远溪镇再往北八十公里是青石县，驻着嚼骨部落牙氏族千夫长狮牙的千人队。"),
    say("旁白", "狮牙的参谋伯尼出身军团。几个月来他让人砍树挖战壕，南北两面都修了火力点。"),
    say("旁白", "青石县北边不到二十公里是西洲市，数万牙氏族正密谋南下，援军一天内就能赶到。"),
    say("旁白", "全服公告：资料片“利刃出鞘”正式启动！我们会在他们动手之前，将威胁扼杀在萌芽！"),
    say("chuguang", "即使敌众我寡！即使一千对阵三万！我们依然永不撤退！永不谈判！永不妥协！"),
    say("chuguang", "直到他们在我们的炮火声中落荒而逃，双手举过头顶求饶——前进！"),
    say("旁白", "1137名战斗玩家登上五十辆卡车。机场上，地精兵团的飞机一架接一架升空。"),
    say("旁白", "凌晨的青石县。一只半人高的肥老鼠哼着跑调的歌，把燃料倒在掠夺者防区的楼顶上。"),
    say("旁白", "他是鼠人玩家强人所难。一个半月里，他把飞行员蚊子空投的两千多罐燃料一罐罐运进城。"),
    say("旁白", "哨兵循着臭味摸上楼顶，一枪打穿了他的胸口。他打光子弹，用发抖的手划着了火柴。"),
    say("旁白", "“哈哈哈哈！人类玩意儿——Die！”火焰吞没了整片楼顶。天边传来了尖啸。"),
  ],
  victoryDialogues: [
    say("瓦努斯", "比作战计划预期的还要快三个小时……你的居民们的战斗力简直让人难以置信。"),
    say("瓦努斯", "我们在中午之前结束了战役，西洲的牙氏族本部恐怕还没收到消息。"),
    say("chuguang", "那正好。我们可以将战线再往前推进十公里。"),
    say("瓦努斯", "这会不会太激进了？如果对方反应够快，恐怕不会给我们留太多时间挖工事。"),
    say("chuguang", "那正好打他们个措手不及！"),
    say("旁白", "青石县往北十公里有一处山坳，防线正好建在南侧的高地上。那里叫松林峪。"),
    say("旁白", "废墟里，夜十找到了被埋住的蚊子。老白和垃圾君上前，掀开了数吨重的混凝土块。"),
    say("wenzi", "妈耶……你们可算来了，我在论坛上摇了半天人，连个鬼都没有。"),
    say("laobai", "行了，还活着你就偷着乐吧。这时候去论坛摇人，能摇到那才叫有鬼了！"),
    say("yeshi", "你不是吹你的飞机开得贼溜吗？咋掉下来了？"),
    say("wenzi", "哎，没办法！马有失蹄，人有失手。倒是你的狗鼻子挺灵，这都给我找出来了。"),
    say("yeshi", "那必须的！我这狗鼻子，闻臭狗屎老准了。"),
    say("kuangfeng", "……你俩还是别互相伤害了。"),
    say("旁白", "同一时间，近二十公里外，铁牙带着从西洲请来的五百援军正往南赶，南边传来滚雷般的轰鸣。"),
    say("铁牙", "所有人加快脚步！"),
  ],
  events: [
    // 308：曳光弹点着了楼顶的燃料；伯尼稳住狮牙，让机枪对空、分一支百人队救火
    {
      id: "evt-qs-fire", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "五十二架飞机呼啸扑来。曳光弹点着了楼顶的燃料，大片城区转眼烧成火海。"),
        say("wenzi", "自由开火！重复一遍，自由开火！"),
        say("狮牙", "那该死的飞机到底是从哪来的？！"),
        say("伯尼", "让您的手下就近寻找掩体躲避……所有地面机枪阵地无论口径，一律调转枪口对空射击！"),
        say("伯尼", "另外，您需要立刻分出一支百人队，尽全力将火势控制在南部！"),
        say("伯尼", "只要坚守到援军抵达，胜利就是属于我们的！"),
      ],
      bombard: { coords: FIRE, damage: 30, targetFactions: ["raiders"] },
    },
    // 308：对空火力变密，蚊子让编队散开；他炸了弹药库，又扫了一遍没人的炮兵阵地
    {
      id: "evt-qs-depot", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "地面的机枪全抬了起来，火网骤然变密。两架飞机拖着黑烟栽了下去。"),
        say("wenzi", "兄弟们！散开！"),
        say("wenzi", "好兄弟！本大爷会为你们报仇的！"),
        say("旁白", "蚊子压低高度冲向地图上标记的弹药库，一枚百公斤航弹灌进了半塌的混凝土墙。"),
        say("wenzi", "哈哈哈！新年快乐！"),
        say("旁白", "他又俯冲下去，把藏在木头掩体下的两门100mm炮扫了个遍，免得一会儿有人上去开炮。"),
      ],
      bombard: { coords: DEPOT_BLAST, damage: 400, targetFactions: ["raiders"], targetUnitUids: GUNS },
    },
    // 308：机翼被窗口里的机枪打断，蚊子坠进城里，被河树的百人队堵进死胡同
    {
      id: "evt-qs-crash", trigger: "turn", turn: 1, unlessEventIds: ["evt-qs-lion"],
      dialogues: [
        say("旁白", "黑黢黢的窗口忽然喷出机枪火舌。左侧机翼断成两截，飞机翻滚着撞进一栋二层楼。"),
        say("wenzi", "妈耶……这也太刺激了。"),
        say("旁白", "奉命救火的百夫长河树扔下火场，带整支百人队扑向坠机点。"),
        say("河树", "给老子抓活的！"),
        say("旁白", "蚊子被堵进一条死胡同。冲锋枪只有一个弹夹，很快打空了。"),
        say("wenzi", "卧槽！你们倒是救火啊！这么多人不救火，追我一个开飞机的有毛用！"),
      ],
      spawnUnits: heshu,
    },
    // 308~309：十辆自行火箭炮车一轮齐射，河树和他的整支百人队被炸上了天
    {
      id: "evt-qs-rockets", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "远处传来密集的爆炸声。蚊子瞟了眼VM上的时间，脸上浮起一丝狂喜。"),
        say("wenzi", "地精兵团炮兵组！向老子的坐标开炮！"),
        say("旁白", "十辆自行火箭炮车一轮齐射。半径六百米内，落下了至少五十枚130mm火箭弹。"),
        say("旁白", "河树和他的整支百人队，连同脚下的街道一起被炸上了天。"),
        say("luoyu", "我去……这威力也太刑了吧！本来还想去捞一下蚊子教练，现在看来用不着了。"),
        say("伯尼", "没事……这种级别的火力不可能持久。"),
        say("伯尼", "只要他们不是挤在一起被炸了个正着，最多减员三成……四成顶天了。"),
        say("旁白", "他不知道，去救火的那支百人队已经没了。"),
      ],
      bombard: { coords: ROCKETS, damage: 400, targetFactions: ["raiders"], targetUnitUids: HESHU },
    },
    // 309：楚光在高架桥墩上下达 2 号作战计划
    {
      id: "evt-qs-plan", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "森林边半塌的高架桥墩上，楚光身穿动力装甲，用两架蜂鸟无人机俯瞰全场。"),
        say("瓦努斯", "震撼人心的火力……"),
        say("chuguang", "前面的阵地眼熟不？"),
        say("瓦努斯", "……像是远征军第21万人队的指挥风格，他们擅长挖掘战壕，修筑前线工事。"),
        say("chuguang", "看来马上就要见到老熟人了。小柒，将2号作战计划更新在各兵团的VM上！"),
        say("chuguang", "嚼骨部落的堡垒就在前面，让我们去砸烂他们的门牙。全军——前进！"),
        say("旁白", "“为了联盟！”“曙光城万岁！”“管理者牛逼！”有人吹起了自己做的冲锋号。"),
      ],
      // 四枚百公斤航弹和 24 发 100mm 榴弹：厂里的迫击炮阵地和楼顶重机枪直接被扬了
      bombard: { coords: [], damage: 400, targetFactions: ["raiders"], targetUnitUids: [PW_MORTAR] },
    },
    // 309：又一轮迫击炮和烟雾弹，骷髅兵团的两辆防空卡车冲出烟雾，横过车身平射
    {
      id: "evt-qs-prep", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "县城边缘的印刷厂是第一道防线：铁手的百人队，近千米战壕，铁丝网和尖桩。"),
        say("旁白", "四枚百公斤航弹和24发100mm榴弹先落下，摧毁了厂里的迫击炮和楼顶重机枪。"),
        say("旁白", "又一轮迫击炮弹砸下，烟雾裹住战场。骷髅兵团两辆焊钢板的卡车冲出烟雾，横过车身。"),
        { ...say("moles", "炮手上高爆！瞄准他们的机枪，给老子打！"), ifAlive: [MOLES] },
        say("旁白", "两台放平的四联装防空炮喷出火舌。上百枚20mm高爆弹把蛇形的战壕变成了地狱。"),
        { ...say("moles", "兄弟们！冲了！"), ifAlive: [MOLES] },
      ],
      bombard: { coords: TRENCH, damage: 45, targetFactions: ["raiders"] },
    },
    // 309~310：燃烧兵团穿插到位
    {
      id: "evt-qs-burning", trigger: "turn", turn: 4, unlessEventIds: ["evt-qs-lion"],
      dialogues: [
        say("旁白", "县城背后，燃烧兵团早已穿插到位。他们要切断狮牙千人队的退路，防备敌军的增援。"),
        say("旁白", "全服战力最高的几个人都在里面。就算被援军和千人队前后夹击，他们也有自信从容应对。"),
      ],
      spawnUnits: burning,
      difficultySpawns: {
        veteran: [pickup("qs-v-bn-1", 7, 0, 2), pickup("qs-v-bn-2", 9, 0, 2), pickup("qs-v-bn-3", 6, 0, 2)],
        veteranOnly: [pickup("qs-vo-bn-1", 5, 0, 2), pickup("qs-vo-bn-2", 10, 0, 2)],
      },
    },
    // 309：不到五分钟拿下印刷厂，俘虏十二人；丛林、风暴兵团进城
    {
      id: "evt-qs-print", trigger: "capture", coord: PRINT, afterEventIds: ["evt-qs-prep"],
      dialogues: [
        say("旁白", "百夫长铁手被当场炸死。守军射出的铁拳只飞了两百五十多米就栽地，残兵丢下阵地逃窜。"),
        { ...say("irena", "缴枪不——很好，双手抱头蹲下。"), ifAlive: [IRENA] },
        say("旁白", "不到五分钟，第一道防线告破，俘虏十二人。对玩家来说，抓俘虏的分数比击杀高。"),
        say("旁白", "精灵王富贵一瘸一拐地跳进了战壕。"),
        say("精灵王富贵", "草，老子一枪都没放就结束了，腿上还挨了一发！"),
        { ...say("moles", "印刷厂已经拿下了！新的任务是就地休整，顺便替友军看好通往青石县的南大门！"), ifAlive: [MOLES] },
        { ...say("moles", "哪有那么快，哪次战役不是延后一天才结算。但我感觉这次的MVP肯定稳了！"), ifAlive: [MOLES] },
        say("旁白", "丛林兵团沿主干道推进，风暴兵团走另一路，两支队伍钳形攻向百货中心。"),
        say("shaji", "疯狂！彻底疯狂！"),
      ],
      difficultySpawns: {
        veteran: [pickup("qs-v-pr-1", 9, 6, 2), pickup("qs-v-pr-2", 9, 5, 2), mob("qs-v-pr-3", 6, 3, 3)],
        veteranOnly: [pickup("qs-vo-pr-1", 5, 3, 2), mob("qs-vo-pr-2", 10, 5, 3)],
        hardcore: [pickup("qs-h-pr-1", 5, 3, 3), mob("qs-h-pr-3", 10, 5, 3)],
      },
      surrenderUnitUids: [PW_REM],
      surrenderLog: "{n} 支掠夺者丢下武器，双手抱头蹲在战壕里",
      spawnUnits: pincer,
    },
    // 309：死亡兵团巷战拿下第二道防线；飞机开始返航
    {
      id: "evt-qs-housing", trigger: "capture", coord: HOUSING, afterEventIds: ["evt-qs-print"],
      dialogues: [
        say("旁白", "死亡兵团冲进废弃居民区。重型外骨骼和装甲卡车进不了废墟，清扫只能靠轻步兵。"),
        say("旁白", "躲在楼道和小巷里的掠夺者像绝境里的困兽，被一个接一个找了出来。"),
        { ...say("moles", "……丛林兵团开始推进了，看来第二道防线已经被死亡兵团拿下了。"), ifAlive: [MOLES] },
        { ...say("精灵王富贵", "话说我们的飞机开始返航了。"), ifAlive: [MOLES, IRENA] },
        { ...say("irena", "他们能平安降落吗？"), ifAlive: [MOLES, IRENA] },
        { ...say("moles", "哈哈，我看悬！"), ifAlive: [MOLES, IRENA] },
      ],
      difficultySpawns: {
        veteran: [pickup("qs-v-hs-1", 6, 1, 2), mob("qs-v-hs-2", 5, 2, 3), mob("qs-v-hs-3", 11, 3, 3)],
        veteranOnly: [pickup("qs-vo-hs-1", 10, 1, 2)],
        hardcore: [pickup("qs-h-hs-1", 10, 1, 3), mob("qs-h-hs-2", 6, 2, 3)],
      },
    },
    // 309：掠夺者放出变异棕熊，被白熊骑士团的肉肉一巴掌按在墙上
    {
      id: "evt-qs-bear", trigger: "capture", coord: BARRICADE, afterEventIds: ["evt-qs-print"],
      dialogues: [
        say("旁白", "风暴兵团一个排凿穿了路障后的百人队。掠夺者放出了还没驯化的变异棕熊。"),
        say("旁白", "棕熊还没吼出声，就被一头披着重型钢甲的大白熊一巴掌按在墙上——那是白熊骑士团的玩家肉肉。"),
        say("旁白", "肉肉着急地看向了身旁的队友们。"),
        say("肉肉", "我我我，接下来该怎么办？！"),
        { ...say("weiba", "它搞不好是爱上你了。……噫！不是很合理吗？"), ifAlive: [SISI] },
        { ...say("sisi", "Emmm……总之它投降了，我们不杀战俘。决定了，以后它就是肉肉骑士团的第二头坐骑了！"), ifAlive: [SISI] },
        { ...say("weiba", "喔！肉肉干得漂亮！俘虏了一头大家伙，这次看谁还敢说我们是气氛组！"), ifAlive: [SISI] },
        { ...say("旁白", "棕熊愣在那儿没再反抗。白熊骑士团决定不杀战俘，把它牵了回去。"), ifDead: [SISI] },
      ],
    },
    // 310：溃兵撞上燃烧兵团的埋伏
    {
      id: "evt-qs-road", trigger: "capture", coord: ROAD_N, afterEventIds: ["evt-qs-burning"],
      dialogues: [
        say("旁白", "公路口，溃退的掠夺者撞上燃烧兵团。街道两侧玩家齐齐开火，转眼躺下上百具尸体。"),
        { ...say("fangchang", "……一共二十三个，还有一部分躲进了城区的居民楼，大概是打算和我们打游击。"), ifAlive: [FANGCHANG] },
        { ...say("laobai", "他们藏不住的，交给感知系的弟兄们处理好了。"), ifAlive: [LAOBAI] },
        { ...say("yeshi", "我发现只有这时候我才有点用处。"), ifAlive: [YESHI] },
      ],
    },
    // 309：两路会师，战地佬一脚蹬开铁门，狮牙和头目们全部被活捉
    {
      id: "evt-qs-lion", trigger: "capture", coord: STORE, afterEventIds: ["evt-qs-housing"],
      dialogues: [
        say("旁白", "丛林兵团追着溃兵杀到百货中心，和风暴兵团会师。狮牙没有投降，带亲卫队负隅顽抗。"),
        { ...say("旁白", "战地佬一脚蹬开紧闭的铁门，带人冲进了狮牙的藏身处。"), ifAlive: [ZHANDILAO] },
        { ...say("zhandilao", "都别动！双手抱头！"), ifAlive: [ZHANDILAO] },
        { ...say("旁白", "玩家们一脚蹬开紧闭的铁门，冲进了狮牙的藏身处：“都别动！双手抱头！”"), ifDead: [ZHANDILAO] },
        say("旁白", "狮牙和一众头目被按在桌上、墙边，脸上写满挫败。青石县的枪声停了。"),
      ],
      surrenderFactions: ["raiders"],
      surrenderLog: "{n} 支掠夺者扔下武器投降",
      endProductionFactions: ["raiders"],
    },
  ],
};

export const QINGSHI_UIDS = { MOLES, IRENA, PW_MORTAR, PW_REM, GUNS, HESHU, PINCER, ZHANDILAO, SISI, BURNING, LAOBAI, FANGCHANG, YESHI };
