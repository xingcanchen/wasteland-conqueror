import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 276~279 章：浪潮打了快十个夜晚。死亡兵团从红河镇回来，蚊子把火箭筒卖给牛马小队和泉水，
// “飞蚊”滑翔机挂着两枚百公斤航弹停在楼顶；楚光的计划是轮番守住阵地，天亮前全线反攻（277）。
// 入夜，一辆被黏菌占据的战前坦克从浓雾里开出来，穿甲弹打不穿，两轮高爆弹炸断触须才让它趴窝；
// 灯笼大小的自爆飞虫砸上防空炮阵地，源头是坍塌天桥旁四辆爬满菌毯的卡车。楚光让炮兵徐进弹幕，
// 老白带牛马小队走小路摸过去；前线的火箭筒打不穿坦克，蚊子驾着滑翔机俯冲投弹把它炸成碎片（278）。
// 卡车被端掉，反攻的哨声响起：A连压上67号街，喷火兵跟进，65号街的孵化室被逐个烧掉；
// 女皇从钟楼里冲出来，触须被蚊子的机枪扫断，最后被一头撞进钟楼的滑翔机炸死，母巢被烧（279）。
// 北面是68号街防线和指挥所，南面是65号街钟楼；西边那条小路通到坍塌天桥。
const MAP = [
  "uuu.uu..C..uu.uu", // 0 指挥所所在的大厦(8,0)
  ".u.u...R.R...u..", // 1 大厦下的街道
  "..u..C..R..C..u.", // 2 两侧大楼里的四联装防空炮(5,2)(11,2)
  "u..uuuu.C.uuuu.u", // 3 68号街防线：防爆掩体，正中(8,3)
  "u.uMM..uRu..MM.u", // 4 堵死的楼缝；西边(1,x)是牛马小队摸熟的小路
  "u.uM..u.R.u...Mu", // 5 67号街
  "u.uM.u..R..u..Mu", // 6
  "u.C..uu.C.uu...u", // 7 坍塌天桥(2,7)，65号街主干道(8,7)
  "uu..u.RRRRR.u.uu", // 8 65号街
  "uuu.u.C.C.C.u.uu", // 9 沿街孵化室(6,9)(10,9)，钟楼(8,9)
  "uuuuu..u.u..uuuu", // 10 浓雾里的市区
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", C: "city", R: "road", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const LINE = ax(8, 3);
const AA_W = ax(5, 2);
const AA_E = ax(11, 2);
const OVERPASS = ax(2, 7);
const STREET65 = ax(8, 7);
const HIVE = ax(8, 9);
const HATCH_W = ax(6, 9);
const HATCH_E = ax(10, 9);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 楚光和军官们在楼上看无人机画面（277）
  site(8, 0, "前线指挥所", "alliance"),
  // 一侧大楼里的两座四联装防空炮，另一侧也有一处（278）
  site(5, 2, "西侧大楼 · 防空炮阵地", "alliance"),
  site(11, 2, "东侧大楼 · 防空炮阵地", "alliance"),
  site(8, 3, "68号街防线", "alliance", true),
  // 距前线约八百米，半坍塌的天桥旁停着四辆菌毯卡车（278）
  site(2, 7, "坍塌天桥 · 菌毯卡车", "mutants", true),
  site(8, 7, "65号街主干道", "mutants", true),
  // 菌毯爬到三楼的钟楼就是母巢；沿街店铺里藏着孵化室（279）
  site(8, 9, "65号街钟楼 · 母巢", "mutants", true),
  site(6, 9, "沿街孵化室（西）", "mutants"),
  site(10, 9, "沿街孵化室（东）", "mutants"),
];
// 防线以北归我们，67号街往南是浪潮
const startOwner = (_col: number, row: number) => (row <= 3 ? "alliance" : "mutants");
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { "前线指挥所": 2, "65号街钟楼 · 母巢": 3 };

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 前线：死亡兵团回来了，泉水和战地佬也在；负债大眼和工地少年与砖跟着边缘划水（278）
const front = [
  u("hv-quanshui", "exo_infantry", "alliance", 6, 3, "quanshui"),
  u("hv-bianyuan", "graycoat_infantry", "alliance", 7, 3, "bianyuan"),
  u("hv-moles", "graycoat_infantry", "alliance", 8, 3, "moles"),
  u("hv-zhandilao", "graycoat_infantry", "alliance", 9, 3, "zhandilao"),
  u("hv-irena", "graycoat_infantry", "alliance", 10, 3, "irena"),
  u("hv-deathcorps", "graycoat_infantry", "alliance", 11, 3),
];
// 牛马小队：老白、夜十、方长、垃圾君、狂风，守在阵地西头，离那条小路最近（278）
const LAOBAI = "hv-laobai";
const squad = [
  u(LAOBAI, "exo_infantry", "alliance", 2, 3, "laobai"),
  u("hv-yeshi", "graycoat_infantry", "alliance", 1, 3, "yeshi"),
  u("hv-lajijun", "graycoat_infantry", "alliance", 2, 2, "lajijun"),
  u("hv-fangchang", "graycoat_infantry", "alliance", 1, 2, "fangchang"),
  u("hv-kuangfeng", "exo_infantry", "alliance", 3, 2, "kuangfeng"),
];
// 两座四联装防空炮，和后方楼顶的迫击炮
const AA = ["hv-aa-w", "hv-aa-e"];
const support = [
  u(AA[0], "aa_quad_truck", "alliance", 5, 2),
  u(AA[1], "aa_quad_truck", "alliance", 11, 2),
  u("hv-mortar-a", "mortar_squad", "alliance", 7, 2),
  u("hv-mortar-b", "mortar_squad", "alliance", 9, 2),
];

const crawler = (uid: string, col: number, row: number, hp = 1) => u(uid, "crawler_swarm", "mutants", col, row, undefined, hp);
// 浓雾里一波接一波的啃食者
const swarm = [
  crawler("hv-c1", 5, 5), crawler("hv-c2", 7, 5), crawler("hv-c3", 9, 5), crawler("hv-c4", 11, 5),
  crawler("hv-c5", 6, 6), crawler("hv-c6", 10, 6),
  // 孵化室和钟楼门口的守卫
  hold(crawler("hv-hg-1", 7, 9), 1, HIVE), hold(crawler("hv-hg-2", 9, 9), 1, HIVE),
];
// 四辆菌毯卡车停在天桥旁一动不动，货箱里不断射出自爆飞虫；啃食者排队爬进车厢给它当原料（278）
const TRUCKS = ["hv-truck-1", "hv-truck-2", "hv-truck-3", "hv-truck-4"];
const truck = (uid: string, col: number, row: number) => hold(u(uid, "spore_launcher_truck", "mutants", col, row), 0);
const battery = [
  truck(TRUCKS[0], 2, 7), truck(TRUCKS[1], 3, 7), truck(TRUCKS[2], 2, 8), truck(TRUCKS[3], 3, 8),
  hold(crawler("hv-tg-1", 2, 6), 1, OVERPASS), hold(crawler("hv-tg-2", 4, 7), 1, OVERPASS),
];

// 278：一辆近十米长的“坦克”从市中心开出来，爬到离阵地两百米处
const SLIME = "hv-slime-tank";
// 279：女皇从钟楼里冲出来，卵里钻出没孵化完的啃食者
const QUEEN = "hv-queen";
const queen = [
  hold(u(QUEEN, "hive_queen", "mutants", 8, 9), 0),
  crawler("hv-unhatched-1", 7, 8, 0.5), crawler("hv-unhatched-2", 9, 8, 0.5),
];

// 279：反攻开始。A连一百二十人打头，KV-1外骨骼开路，喷火兵十人队跟在后面准备烧母巢
const ACOMPANY = ["hv-a-exo-1", "hv-a-exo-2", "hv-a-rifles", "hv-flamers"];
const aCompany = [
  u(ACOMPANY[0], "exo_infantry", "alliance", 7, 1),
  u(ACOMPANY[1], "exo_infantry", "alliance", 9, 1),
  u(ACOMPANY[2], "graycoat_infantry", "alliance", 8, 1),
  u(ACOMPANY[3], "graycoat_infantry", "alliance", 8, 2),
];

// 滑翔机俯冲扫过的67号街，和航弹落点周围半条街
const TANK_STREET = [ax(7, 4), ax(9, 4), ax(7, 5), ax(8, 5), ax(9, 5), ax(7, 6), ax(8, 6), ax(9, 6)];
const STRAFE_67 = [ax(4, 5), ax(5, 5), ax(6, 5), ax(7, 5), ax(9, 5), ax(10, 5), ax(11, 5), ax(12, 5), ax(5, 6), ax(6, 6), ax(10, 6), ax(12, 6)];
// 徐进弹幕：炸死排队往卡车里钻的啃食者，卡车本身没伤着（278）
const BARRAGE = [ax(1, 6), ax(2, 6), ax(4, 6), ax(4, 7), ax(1, 8), ax(4, 8), ax(1, 9), ax(3, 9)];

export const STAGE_HIVE_212: ScenarioDef = {
  ...blueprint212("all-212-hive"), width: 16, height: 11,
  // 和65号街阻击战同一片街区
  mapArtOrder: 6,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "清泉母巢变异体浪潮" },
  // 后方还有四百人的预备队；新运来的两百台休眠舱就摆在前线指挥所（277、279）
  unlockedUnitIds: ["graycoat_infantry", "scavenger_militia", "exo_infantry", "mortar_squad"],
  unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "yeshi", "lajijun", "fangchang", "kuangfeng", "quanshui", "bianyuan", "moles", "zhandilao", "irena"],
  startingResources: { coins: 260, alloy: 50, tech: 15, respawnPoints: 8 }, maxTurns: 15,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  // 牛马小队排在最前：老玩家、硬核默认带上场的就是这一关的主角
  units: [...squad, ...front, ...support, ...swarm, ...battery],
  // 母巢一刻不停地生产，孵化室里的“新生儿”源源不断（279）
  enemyProduction: [{ faction: "mutants", unitIds: ["crawler_swarm"], startingFunds: { coins: 50, alloy: 0 },
    incomeMultiplier: 0.5, maxAlive: 24, maxProduced: 14, fromTurn: 2 }],
  difficultyUnits: {
    veteranOnly: [crawler("hv-vb-1", 4, 5), crawler("hv-vb-2", 12, 5), crawler("hv-vb-3", 4, 8)],
    // 硬核：天桥旁多一队守着卡车的啃食者
    hardcore: [crawler("hv-hb-1", 4, 5), crawler("hv-hb-2", 12, 5), crawler("hv-hb-3", 4, 8), crawler("hv-hb-4", 13, 6),
      hold(crawler("hv-hb-5", 1, 8), 1, OVERPASS), crawler("hv-hb-6", 14, 7)],
  },
  objectives: [
    { id: "obj-hv-line", type: "survive", text: "守住68号街防线（失守即失败），直到反攻的哨声吹响",
      targetCoords: [LINE], untilEventIds: ["evt-hv-whistle"] },
    { id: "obj-hv-overpass", type: "capture", text: "牛马小队走小路摸到坍塌天桥，端掉菌毯卡车", targetCoords: [OVERPASS] },
    { id: "obj-hv-hive", type: "capture", text: "反攻65号街：拿下主干道，攻进钟楼烧掉母巢",
      targetCoords: [STREET65, HIVE], afterEventIds: ["evt-hv-crash"] },
    { id: "obj-hv-aa", type: "survive", text: "两座防空炮阵地都守到反攻", targetCoords: [AA_W, AA_E],
      untilEventIds: ["evt-hv-whistle"], optional: true },
    { id: "obj-hv-hatch", type: "capture", text: "烧掉65号街沿街的两处孵化室", targetCoords: [HATCH_W, HATCH_E], optional: true },
  ],
  introDialogues: [
    say("旁白", "清泉市北郊的异种“浪潮”已持续近十夜。死亡兵团的玩家们从红河镇赶回，灰外套上还沾着血。"),
    say("旁白", "蚊子把85mm火箭筒卖给老白的牛马小队和泉水。“飞蚊”木制滑翔机挂着两枚百公斤航弹，停在楼顶。"),
    say("旁白", "前线指挥所运来两百台休眠舱。两架蜂鸟无人机盯着南边浓雾，那里是母巢与女皇盘踞的65号街钟楼。"),
    say("chuguang", "今晚轮番守住68号街防线，一直守到天亮前。哨声一响，全线反攻。"),
    say("瓦努斯", "你这是把全部家底都搬出来了？"),
    say("chuguang", "这才哪到哪？"),
    say("旁白", "入夜，灰绿色的孢子雾里亮起一片红光。三颗照明弹升空，马克沁开始咆哮。"),
  ],
  victoryDialogues: [
    say("旁白", "远处的天边泛起了鱼肚白。一桶桶燃料被送进钟楼，大火彻底吞没了母巢和鼓动的卵块。"),
    say("旁白", "钟楼下的玩家们发出欢呼。自开服以来，千人规模的战役还是头一回。"),
    say("旁白", "不少人站在燃烧的钟楼前和战友合影，能拍照的耳机在大家手里传来传去。"),
    say("旁白", "楚光望着燃烧的钟楼。他们战胜了浪潮，终于在清泉市北郊站稳了脚跟。"),
    say("旁白", "西三环的巨石城也许是个威胁，但眼下没有敌意。他抬眼望向北方。"),
    say("旁白", "如果巨石城和大裂谷都无意结束河谷行省的动荡，那这件事注定要由他来完成。"),
    say("旁白", "淡蓝色的窗口浮现：浪潮将在7日内结束。恭喜你，年轻的管理者……"),
  ],
  events: [
    // 278：浓雾里亮起红光，啃食者从路口、小巷和沿街门面里涌出来
    {
      id: "evt-hv-night", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "异种从路口、小巷和沿街的门面里涌出来，扑向防线。机枪手扶稳了水冷马克沁。"),
        say("laobai", "都别省子弹！今晚它们是铁了心要把阵地撕碎！"),
      ],
      spawnUnits: [crawler("hv-w1-a", 7, 7), crawler("hv-w1-b", 9, 7), crawler("hv-w1-c", 12, 7)],
    },
    // 278：爆炸震散孢子云，一辆近十米长、没有炮塔也没有履带的坦克爬到了两百米外
    {
      id: "evt-hv-tank", trigger: "turn", turn: 2,
      dialogues: [
        say("wenzi", "卧槽？！那是什么鬼玩意儿？！"),
        say("旁白", "雾里出现一辆近十米长的“坦克”：通体漆黑，没炮塔没履带，爬满暗红黏菌，靠底盘触须蠕动。"),
        say("瓦努斯", "……那是人联的坦克？我没见过，但它显然是从市中心开出来的。"),
        say("旁白", "楚光用高斯步枪打了一发。“长钉”以五倍音速命中前装甲，却像被什么弹开了，毫发无伤。"),
        say("旁白", "两座四联装防空炮压低炮口，八十枚20mm穿甲燃烧弹泼了过去——还是没打穿。"),
        say("yeshi", "背景板里的战力巅峰……照设定，这玩意儿才是“现代坦克”吧？"),
      ],
      spawnUnits: [hold(u(SLIME, "slime_tank", "mutants", 8, 5), 0), crawler("hv-w2-a", 5, 7), crawler("hv-w2-b", 13, 7)],
    },
    // 278：穿甲没用，换高爆弹炸它的底盘；触须被炸断，坦克一歪趴了窝
    {
      id: "evt-hv-he", trigger: "turn", turn: 3,
      dialogues: [
        { ...say("laobai", "穿甲没用，得上高爆弹！你们看它的底盘！"), ifAlive: [SLIME] },
        { ...say("旁白", "第二轮齐射换了高爆弹。弹片刮掉大半黏菌，底盘下的触须被炸成两截，坦克一歪趴了窝。"), ifAlive: [SLIME] },
        { ...say("旁白", "蠕虫似的红色菌块从小巷里钻出来，往坦克底下爬——它们在“修履带”。"), ifAlive: [SLIME] },
        say("旁白", "浪潮毫不停歇地发起新一轮攻势。防空炮持续打出高爆弹，死死封住前方街面。"),
      ],
      bombard: { coords: TANK_STREET, damage: 40, targetFactions: ["mutants"] },
      spawnUnits: [crawler("hv-w3-a", 5, 8), crawler("hv-w3-b", 11, 8), crawler("hv-w3-c", 3, 9)],
      difficultySpawns: { hardcore: [crawler("hv-h3-a", 7, 7), crawler("hv-h3-b", 9, 7)] },
    },
    // 278：灯笼大小的自爆飞虫砸上防空炮阵地；无人机顺着找到天桥旁的四辆卡车，楚光下令徐进弹幕
    {
      id: "evt-hv-drones", trigger: "turn", turn: 4, unlessEventIds: ["evt-hv-overpass"],
      dialogues: [
        say("旁白", "一只只灯笼大小的飞虫呼啸砸向防空炮阵地。爆炸声接二连三，防空炮瞬间熄火。"),
        say("lajijun", "殉爆者？！……不，不像！"),
        say("fangchang", "两侧长着肉翅，飞的时候还在调方向……这玩意儿会修正弹道？！"),
        say("旁白", "防空阵地传来急呼：“还剩三个……不，只剩我和另一名队友！”"),
        say("旁白", "蜂鸟顺着来路飞去：八百米外的半塌天桥旁，四辆爬满菌毯的卡车正往天上发射飞虫。"),
        say("瓦努斯", "那是繁荣纪元的移动式无人机基站，好像是物流配送用的……异种居然还有炮兵？！"),
        say("旁白", "老白胳膊上的VM一震，弹出任务：在弹幕掩护下前进，摧毁敌方炮兵阵地！"),
        say("laobai", "新任务！小队员，跟着我！走之前发现的那条小路！"),
      ],
      bombard: { coords: [AA_W, AA_E, ax(7, 3), ax(9, 3)], damage: 45, targetFactions: ["alliance"] },
      // 一支十人队补上牛马小队空出来的防区
      spawnUnits: [u("hv-relief", "graycoat_infantry", "alliance", 3, 3)],
    },
    // 278：十二门88mm迫击炮分出一半，朝天桥方向徐进弹幕
    {
      id: "evt-hv-barrage", trigger: "turn", turn: 4, unlessEventIds: ["evt-hv-overpass"],
      // 炮兵 A、B 组都没了就没有这一轮徐进弹幕
      whileAlive: ["hv-mortar-a", "hv-mortar-b"],
      dialogues: [
        say("chuguang", "炮兵A、B组，修正炮击坐标！徐进弹幕向西南方，五轮炮击，为地面部队扫清障碍！"),
        say("旁白", "炮弹没伤着那四辆卡车，却炸死了大片排队往车厢里钻的啃食者，飞虫的发射慢了下来。"),
      ],
      bombard: { coords: BARRAGE, damage: 40, targetFactions: ["mutants"] },
    },
    // 278：卡车还在一边吞啃食者一边发射飞虫
    {
      id: "evt-hv-drones-2", trigger: "turn", turn: 5, unlessEventIds: ["evt-hv-overpass"],
      dialogues: [
        say("旁白", "啃食者和肉红色的蠕虫不停爬进卡车车厢。一声打嗝似的长鸣，又是二十多只飞虫射向天空。"),
      ],
      bombard: { coords: [AA_W, AA_E], damage: 30, targetFactions: ["alliance"] },
    },
    // 278：前线的火箭筒也打不穿那辆坦克
    {
      id: "evt-hv-node", trigger: "turn", turn: 5,
      dialogues: [
        { ...say("bianyuan", "那坦克八成是节点生物！得想办法把它端掉，不然得跟它们打到天亮！"), ifAlive: [SLIME] },
        { ...say("负债大眼", "类似“腐朽骑士”，能支配附近的子实体！我在官网上看人讨论过。"), ifAlive: [SLIME] },
        { ...say("旁白", "精灵王富贵开着热学视觉，一发破甲弹轰在坦克装甲上。菌毯剥落，金属射流没能穿透。"), ifAlive: [SLIME] },
        { ...say("quanshui", "别浪费弹药了，我试过，根本没用！"), ifAlive: [SLIME] },
        { ...say("zhandilao", "五发RPG都没冒烟！这护甲也太特么离谱了！"), ifAlive: [SLIME] },
        { ...say("bianyuan", "那坦克被我们啃掉了！浪潮没了指挥，阵脚已经乱了！"), ifDead: [SLIME] },
      ],
      spawnUnits: [crawler("hv-w5-a", 6, 7), crawler("hv-w5-b", 13, 8)],
    },
    // 278：蚊子驾着滑翔机从楼顶俯冲，两枚百公斤航弹砸在坦克最薄的顶部
    {
      id: "evt-hv-bomb", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "头顶传来防空警报般的刺耳尖啸。一架翼展近十米的螺旋桨滑翔机正朝这边笔直下坠。"),
        say("irena", "那是……蚊子？"),
        say("负债大眼", "机腹下面挂着那么大两枚航弹……他想干什么？！"),
        say("wenzi", "哈哈哈哈！你们蚊子爷爷来了！草——给爷起！"),
        { ...say("wenzi", "人头——是老子的！"), ifAlive: [SLIME] },
        { ...say("旁白", "两枚百公斤航弹砸在坦克最薄的顶部。火光冲天，坦克和黏菌连同半条街的异种炸成碎片。"), ifAlive: [SLIME] },
        { ...say("旁白", "坦克已被摧毁，两枚航弹砸进67号街的敌群，半条街的异种瞬间炸成碎片。"), ifDead: [SLIME] },
        say("wenzi", "……得亏老子选的是敏捷！"),
        say("moles", "草……"),
        say("bianyuan", "老子还以为被献祭了。"),
      ],
      // 航弹的当量连同半条街的异种一起炸碎
      bombard: { coords: TANK_STREET, damage: 999, targetFactions: ["mutants"], targetUnitUids: [SLIME] },
    },
    // 279：卡车想往后撤，一发火箭弹追上去轰在驾驶舱上——驾驶员的位置就是它的弱点
    {
      id: "evt-hv-overpass", trigger: "capture", coord: OVERPASS,
      dialogues: [
        say("旁白", "剩下的卡车想往后撤。一发火箭弹追上去，轰在驾驶舱上——驾驶员的位置就是它的弱点。"),
        say("yeshi", "奈斯！"),
        say("laobai", "敌方炮兵阵地已摧毁！"),
        say("旁白", "车厢里的菌块停止蠕动，钻进货箱的啃食者纷纷扑了出来，直冲牛马小队。"),
        say("lajijun", "彻底疯狂！"),
      ],
      bombard: { coords: [], damage: 400, targetFactions: ["mutants"], targetUnitUids: TRUCKS },
    },
    // 278~279：节点生物死了，炮兵阵地也没了，浪潮开始褪去；冲锋的哨声响起
    {
      id: "evt-hv-whistle", trigger: "capture", coord: OVERPASS, afterEventIds: ["evt-hv-bomb"],
      dialogues: [
        say("旁白", "浪潮正在退去。反攻的哨声准时响起，VM上弹出了新任务：决战时刻！"),
        say("laobai", "兄弟们守住！反攻的哨声已经吹响！我们的援军很快就到！"),
        say("旁白", "A连一百二十人打头阵，二十多台KV-1外骨骼开路，喷火兵十人队背着“地狱火1.0”紧随其后。"),
        say("wenzi", "哈哈哈哈，这也太特么爽了！"),
        say("旁白", "滑翔机贴着天桥掠过，两挺7mm机枪在街上扫出两道火线。挤在街角的啃食者像割麦子一样倒下。"),
      ],
      spawnUnits: aCompany,
      bombard: { coords: STRAFE_67, damage: 45, targetFactions: ["mutants"] },
    },
    // 279：三个连压过65号街主干道，钟楼里一声爆炸，女皇冲了出来
    {
      id: "evt-hv-queen", trigger: "capture", coord: STREET65, afterEventIds: ["evt-hv-whistle"],
      dialogues: [
        say("旁白", "65号街的菌毯在火焰里烧成焦炭。钟楼里忽然一声爆炸，一道数米高的身影走出了浓烟。"),
        say("quanshui", "就是它！那个女皇！重步兵跟我上前，盾墙防御！力量系架枪换穿甲弹，听我命令准备——"),
        say("旁白", "十几根触须如闪电般刺来，抽在KV-1举起的钢板上。蚊子的滑翔机俯冲下来，把触须扫成了碎片。"),
        say("quanshui", "总感觉……有些弱？"),
        say("旁白", "女皇吃痛后退。一颗颗猩红的卵掉在台阶上，钻出缺手缺腿的啃食者，扑了过来。"),
      ],
      spawnUnits: queen,
      bombard: { coords: [], damage: 90, targetFactions: ["mutants"], targetUnitUids: [QUEEN] },
    },
    // 279：玩家们正要冲上台阶，滑翔机一头扎进钟楼正门，撞在女皇胸前炸开
    {
      id: "evt-hv-crash", trigger: "turn", afterEventIds: ["evt-hv-queen"],
      dialogues: [
        say("旁白", "冲在最前面的战地佬听见了熟悉的怪叫——"),
        say("wenzi", "哈哈哈哈！人头！我的！"),
        { ...say("旁白", "滑翔机一头扎进钟楼正门，机头直挺挺撞在女皇胸前，把她按倒拖出好几米，接着轰然炸开。"), ifAlive: [QUEEN] },
        { ...say("旁白", "女皇已经倒下了。滑翔机还是一头扎进钟楼正门，在大厅里轰然炸开。"), ifDead: [QUEEN] },
        say("旁白", "木头碎片磕在头盔上，穿着KV-1的玩家我最黑终于回过神来。"),
        say("我最黑", "固态氢不是安全的吗……"),
        say("zhandilao", "……也许是在电池里插了根雷管？"),
        say("quanshui", "毕竟是蚊子嘛……"),
        say("bianyuan", "嗯……如果飞机上都是有用的功能，我反而会觉得奇怪。"),
        { ...say("旁白", "全服公告：“女皇”被“WC真有蚊子”首次击杀！该成就将被录入名人堂！"), ifAlive: [QUEEN] },
      ],
      bombard: { coords: [], damage: 999, targetFactions: ["mutants"], targetUnitUids: [QUEEN] },
    },
    // 279：母巢失去了最后的屏障，燃料被送进钟楼
    {
      id: "evt-hv-burn", trigger: "capture", coord: HIVE, afterEventIds: ["evt-hv-crash"],
      dialogues: [
        say("旁白", "全服公告：任务“决战时刻”已完成。我们战胜了浪潮，胜利属于我们！"),
      ],
    },
  ],
};

export const HIVE_UIDS = { LAOBAI, SLIME, QUEEN, TRUCKS, AA, ACOMPANY };
