import { coordKey, hexNeighbors } from "../../engine/hexMath";
import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 军团线，南方军团视角（第 877~880 章）：拿下阿卡勒县之后，第 30 万人队（瑞恩）带着重新整编的第 34、36、37 万人队，
// 经过近一个月的厮杀，把前线推到了距离天都仅二十公里的西北郊（877）。对面是婆罗国第 70 万人队（皮克利），两翼是第 71、72 万人队。
// 878：入夜，学院在天宫广场启动“重力井”，五艘钢铁飞艇被看不见的力量拽落，坠在军团自己的阵地上，两支万人队卷进爆炸；
// 号角号舰长约翰坐逃生舱飞向西边。联盟埋伏在郊区的 155 毫米炮和火箭炮开火，第 70 万人队冲锋，两翼的第 71、72 万人队、
// 死亡兵团和骷髅兵团一并压上；四个师外加一个加强团钳形包围了东线部队，前线从郊区的田野被赶到永流河边。副官摇醒瑞恩，瑞恩下令撤退。
// 879：小股部队留在阵地上掩护；第 311 千人队的千夫长彼得鲁克被困在一座废弃的小村庄里，想突围，骷髅兵团的坦克碾进村子，他向联盟投降。
// 880：第 30 万人队二十四小时连续奔袭，撤到阿卡勒县以西，只回来三千余人；副官报告第 307 千人队在一处树林里修整。
// 原著里军团大败；胜利条件是军团真做到的事：瑞恩的指挥车撤到西边，至少撤出三支部队（原著三千余人，约三支千人队）。
// 第 311 千人队投降是剧情（投降事件），不判负；接回第 307 千人队是次要目标。
// 不写的：瑞恩下令燃烧弹轰雄狮城、想拿天宫“瓦解当地人的抵抗意志”、对天都西郊的佯攻炮击、飞艇的炮击和满载的燃烧弹（飞艇开局即坠落）；
// 879 皮克利带警卫队围杀想投降的二十个威兰特人一段不做；村子里的瓦片房、牛棚只是地形，不放平民。
// 西退东：东边是天都西郊第 70 万人队的阵地，南边是永流河，西边缘是往阿卡勒县以西的撤退路。新画的地图，画面沿用主线“阿卡勒大捷”的永流河雨季。
// 瑞恩的指挥车沿用“鬣狗”装甲车的数值（阿卡勒那一关同样用法）；婆罗国的正规部队沿用“灰外套突击班”的数值，
// 凑数的部队沿用“西岚征召农奴兵团”的数值；金加仑港两个机步师的步兵和死亡兵团的步兵沿用“灰外套突击班”的数值；这些都换了自己的兵牌和名字；地精兵团的螺旋桨飞机暂用“蚊式”轰炸机兵牌。
// 副官、杨凯没有立绘，只在旁白里出现；瑞恩、约翰、彼得鲁克、皮克利、边缘划水和峡谷在逃鼹鼠有立绘，台词照原文。
const MAP = [
  "..F...........F.", // 0 北边：金加仑港第一机步师和黑虎军装甲师从这边压下来
  ".F.....C.....C..", // 1 废弃的小村庄(7,1)：第311千人队；第71万人队阵地(13,1)
  "..FF....F.U.....", // 2 第307千人队修整的树林(2,2)；坠毁的飞艇(10,2)
  "......F.....U...", // 3 坠毁的飞艇(12,3)
  "RRRRRRCRRRRRRRCR", // 4 往阿卡勒县的公路；第30万人队指挥部(6,4)；天都西郊第70万人队阵地(14,4)
  "..F.......U.U...", // 5 坠毁的飞艇(10,5)、(12,5)
  "...F..F....U....", // 6 坠毁的飞艇(11,6)
  ".F........U...C.", // 7 路德尔镇废墟(10,7)、第72万人队阵地(14,7)
  "WWWBWWWWWWWWBWWW", // 8 永流河
  ".F...F....F...F.", // 9 南岸：第二机步师和黑豹军装甲师从这边过河
  "F...F....F...F..", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", R: "road", ".": "plains", C: "city", W: "river", B: "bridge", U: "ruins" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" || ch === "B" ? { supplyRoad: true } : {}) })));

const cr = (list: number[][]) => list.map(([col, row]) => ax(col, row));
const HQ = ax(6, 4);
const VILLAGE = ax(7, 1);
const FRONT_70 = ax(14, 4);
const WOODS_307 = ax(2, 2);
const LUDER = ax(10, 7);
// 往西撤：经阿卡勒县撤到阿卡勒县以西（南岸不算撤退路）
const EXITS = [0, 1, 2, 3, 4, 5, 6, 7].map((row) => ax(0, row));
// 五艘飞艇坠在军团自己的前沿阵地上（878）
const WRECKS = cr([[10, 2], [12, 3], [10, 5], [12, 5], [11, 6]]);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 878：“趁联盟还没杀到这儿”——瑞恩的指挥车停在这里
  { ...site(6, 4, "第30万人队指挥部", "legion", true), ...noIncome },
  { ...site(7, 1, "废弃的小村庄", "legion"), ...noIncome },
  { ...site(14, 4, "天都西郊 · 第70万人队阵地", "alliance"), ...noIncome },
  { ...site(13, 1, "第71万人队阵地", "alliance"), ...noIncome },
  { ...site(14, 7, "第72万人队阵地", "alliance"), ...noIncome },
  { col: 10, row: 7, terrain: "ruins", owner: "legion", label: "路德尔镇废墟" },
  { col: 2, row: 2, terrain: "forest", owner: "legion", label: "第307千人队修整的树林" },
  ...WRECKS.map((c): GridBrush => ({ col: c.q + (c.r - (c.r & 1)) / 2, row: c.r, terrain: "ruins", owner: "legion", label: "坠毁的飞艇" })),
  ...EXITS.map((c, i): GridBrush => ({ col: 0, row: c.r, terrain: MAP[c.r][0] === "R" ? "road" : "plains", owner: "legion",
    label: i === 4 ? "西撤 · 往阿卡勒县以西" : "西撤", isKeyObjective: true, ...(i === 4 ? { supplyRoad: true } : {}) })),
];
// 东边三列是天都西郊（第70、71、72万人队的阵地），永流河南岸是联盟的，北边一线田野也在联盟手里（北钳从这边压下来）；其余是军团推上来的阵地
const startOwner = (col: number, row: number) => (col >= 13 || row >= 9 || row === 0 ? "alliance" as const : "legion" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const mine = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 = 2) => u(uid, defId, "legion", col, row, undefined, 1, vet);
const foe = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 = 1) => u(uid, defId, "alliance", col, row, undefined, 1, vet);

// 东线部队：第30万人队和重新整编的第34、36、37万人队。征服者十号、轻坦和装甲车，外骨骼和重型防弹甲的威兰特人士兵，光荣军，火炮（877）
const RYAN = "tdu-ryan";
const TANKS = ["tdu-tank-1", "tdu-tank-2", "tdu-tank-3"];
const IFVS = ["tdu-ifv-1", "tdu-ifv-2"];
const GREYHOUND = "tdu-greyhound";
const EXO = ["tdu-exo-1", "tdu-exo-2", "tdu-exo-3"];
const GLORY = ["tdu-glory-1", "tdu-glory-2", "tdu-glory-3"];
const SPG = "tdu-spg";
const MAIN = [...TANKS, ...IFVS, GREYHOUND, ...EXO, ...GLORY, SPG];
// 前沿（飞艇坠在这一片）：两辆征服者十号、两队外骨骼步兵、两队光荣军；后面是指挥部周围的部队
const eastFront = [
  { ...mine(RYAN, "hyena_apc", 6, 4), generalId: "ruien" },
  mine(TANKS[0], "conqueror_10", 11, 4), mine(TANKS[1], "conqueror_10", 10, 3), mine(EXO[0], "exo_infantry", 12, 4),
  mine(EXO[1], "exo_infantry", 11, 5), mine(GLORY[0], "legion_clone", 11, 2, 1), mine(GLORY[1], "legion_clone", 12, 6, 1),
  mine(TANKS[2], "conqueror_10", 8, 6), mine(IFVS[0], "beast_ifv", 8, 4), mine(IFVS[1], "beast_ifv", 7, 5),
  mine(GREYHOUND, "greyhound_recon", 7, 3), mine(EXO[2], "exo_infantry", 6, 3), mine(GLORY[2], "legion_clone", 5, 5, 1),
  mine(SPG, "huonu_spg", 5, 3),
];

// 第311千人队（彼得鲁克）守着北边那座废弃的小村庄（879）：友军
const PETRUK = "tdu-petruk";
const THE_311 = [PETRUK, "tdu-311-west", "tdu-311-east"];
const the311th = [
  hold(u(PETRUK, "exo_infantry", "allies", 7, 1, undefined, 1, 2), 1),
  hold(u(THE_311[1], "graycoat_infantry", "allies", 6, 1, undefined, 1, 2), 1),
  hold(u(THE_311[2], "graycoat_infantry", "allies", 8, 1, undefined, 1, 2), 1),
];

// 婆罗国第70万人队（皮克利）：残砖败瓦的屋子下堆着沙袋、院子里挖着散兵坑（878）
const SEVENTIETH = ["tdu-70-1", "tdu-70-2", "tdu-70-3", "tdu-70-4", "tdu-70-hq", "tdu-70-mortar"];
const the70th = [
  foe(SEVENTIETH[0], "graycoat_infantry", 14, 3), foe(SEVENTIETH[1], "xilan_conscript", 14, 5),
  foe(SEVENTIETH[2], "xilan_conscript", 14, 2), foe(SEVENTIETH[3], "graycoat_infantry", 15, 5),
  hold(foe(SEVENTIETH[4], "graycoat_infantry", 14, 4), 1), hold(foe(SEVENTIETH[5], "mortar_squad", 15, 3), 1),
];
// 埋伏在郊区的155毫米火炮（878）
const GUNS_155 = ["tdu-155-north", "tdu-155-south"];
const guns155 = [hold(foe(GUNS_155[0], "field_gun_155", 15, 1, 2), 0), hold(foe(GUNS_155[1], "field_gun_155", 15, 6, 2), 0)];

// 878：第70万人队冲锋，两翼的第71、72万人队、死亡兵团和骷髅兵团一并压上
const BIANYUAN = "tdu-bianyuan";
const FLANKS = ["tdu-71", "tdu-72"];
const DEATH = [BIANYUAN, "tdu-death-1"];
const SKULL_2B = "tdu-skull-2b";
const assault = [
  foe(FLANKS[0], "graycoat_infantry", 13, 1), foe(FLANKS[1], "graycoat_infantry", 14, 7),
  u(BIANYUAN, "exo_infantry", "alliance", 15, 4, "bianyuan", 1, 2), foe(DEATH[1], "graycoat_infantry", 15, 2, 2),
  foe(SKULL_2B, "alliance_tank_2b", 15, 7, 2),
];

// 878：四个师外加一个加强团呈钳形包围。北钳：金加仑港第一机步师、黑虎军第一装甲师；南钳：第二机步师、黑豹军第一装甲师
const NORTH_ARM = ["tdu-n-chimera", "tdu-n-inf"];
const SOUTH_ARM = ["tdu-s-chimera", "tdu-s-inf"];
const pincers = [
  foe(NORTH_ARM[0], "chimera_ifv", 4, 0, 2), foe(NORTH_ARM[1], "graycoat_infantry", 5, 1, 2),
  foe(SOUTH_ARM[0], "chimera_ifv", 2, 9, 2), foe(SOUTH_ARM[1], "graycoat_infantry", 5, 9, 2),
];

// 879：婆罗国士兵穷追不舍，联盟空军紧追着第311千人队不放
const VILLAGE_FOES = ["tdu-village-n", "tdu-village-s", "tdu-goblin-plane"];
const encircle = [
  foe(VILLAGE_FOES[0], "graycoat_infantry", 7, 0), foe(VILLAGE_FOES[1], "xilan_conscript", 7, 2),
  foe(VILLAGE_FOES[2], "mosquito_bomber", 9, 1, 2),
];
// 879：鼹鼠的坦克推倒院墙碾进村子
const MOLES = "tdu-moles";
const molesTank = [u(MOLES, "alliance_tank_3", "alliance", 8, 0, "moles", 1, 2)];

// 880：第307千人队在一处树林里修整，像一群惊弓之鸟
const THE_307 = ["tdu-307-1", "tdu-307-2"];
const the307th = [u(THE_307[0], "exo_infantry", "legion", 2, 2, undefined, 0.6, 1), u(THE_307[1], "graycoat_infantry", "legion", 3, 2, undefined, 0.6, 1)];

// 880：联合部队的围追堵截
const PURSUIT = ["tdu-pursuit-1", "tdu-pursuit-2"];
const pursuit = [foe(PURSUIT[0], "chimera_ifv", 15, 0, 2), foe(PURSUIT[1], "graycoat_infantry", 14, 1)];

// 爆炸范围：坠毁处和周边一圈（878：两支万人队卷进爆炸）
const BLAST = [...new Map(WRECKS.flatMap((c) => [c, ...hexNeighbors(c)]).map((c) => [coordKey(c.q, c.r), c])).values()];
// 联盟炮群覆盖的前沿阵地
const FRONT_LINE = MAP.flatMap((line, row) => (row >= 1 && row <= 7 ? [...line].flatMap((_ch, col) => (col >= 11 && col <= 12 ? [ax(col, row)] : [])) : []));

export const LEG_TIANDU_UIDS = { RYAN, TANKS, IFVS, GREYHOUND, EXO, GLORY, SPG, MAIN, PETRUK, THE_311, SEVENTIETH, GUNS_155,
  FLANKS, DEATH, BIANYUAN, SKULL_2B, NORTH_ARM, SOUTH_ARM, VILLAGE_FOES, MOLES, THE_307, PURSUIT };
export const LEG_TIANDU_COORDS = { HQ, VILLAGE, FRONT_70, WOODS_307, LUDER, EXITS, WRECKS, BLAST, FRONT_LINE };

const STAGE_LEG_TIANDU_214_BASE: ScenarioDef = {
  ...blueprint212("leg-214-tiandu"), playerFaction: "legion", width: 16, height: 11,
  // 天都西郊在永流河边、阿卡勒县以东，同一个雨季：画面沿用主线“阿卡勒大捷”
  mapArtOrder: 23,
  hostileFactions: ["alliance"],
  factionLabels: { legion: "南方军团东线部队（瑞恩）", alliance: "婆罗国第70、71、72万人队与联盟钳形包围的部队" },
  alliesLabel: "南方军团第311千人队（彼得鲁克）",
  // 一场溃败中的突围：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["ruien"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "legion", "alliance", brushes, startOwner),
  units: [...eastFront, ...the311th, ...the70th, ...guns155],
  // 难度加兵：老玩家起永流河南岸西段多四队婆罗国士兵，过桥来堵撤退路；硬核南岸中段再多两队
  difficultyUnits: {
    veteran: [
      foe("tdu-v-1", "graycoat_infantry", 1, 9), foe("tdu-v-2", "graycoat_infantry", 3, 10),
      foe("tdu-v-3", "graycoat_infantry", 0, 10), foe("tdu-v-4", "xilan_conscript", 2, 10),
    ],
    hardcore: [foe("tdu-h-1", "graycoat_infantry", 5, 10, 2), foe("tdu-h-2", "graycoat_infantry", 7, 10, 2)],
  },
  objectives: [
    { id: "obj-tdu-hold", type: "survive", text: "撤退命令下达之前，别让联盟杀到指挥车这儿：守住第30万人队指挥部",
      targetCoords: [HQ], untilEventIds: ["evt-tdu-retreat"] },
    { id: "obj-tdu-alive", type: "protect", text: "瑞恩的指挥车不能被打掉，他不能落到婆罗人手里", targetUnitUids: [RYAN] },
    { id: "obj-tdu-ryan", type: "evacuate", text: "撤退命令下达后，护送瑞恩的指挥车向西撤到阿卡勒县以西",
      targetUnitUids: [RYAN], targetCoords: EXITS, afterEventIds: ["evt-tdu-retreat"] },
    { id: "obj-tdu-main", type: "evacuate", text: "至少三支部队跟着突出包围（原著里只撤回来三千余人）",
      targetUnitUids: MAIN, targetCoords: EXITS, afterEventIds: ["evt-tdu-retreat"], minCount: 3 },
    { id: "obj-tdu-307", type: "evacuate", text: "第307千人队有消息之后，把在树林里修整的他们也接出去",
      targetUnitUids: THE_307, targetCoords: EXITS, afterEventIds: ["evt-tdu-307"], optional: true },
  ],
  introDialogues: [
    say("旁白", "214年，婆罗行省的雨季。在阿卡勒县耽搁了将近半个月之后，南方军团终于拿下了那里。"),
    say("旁白", "五艘飞艇收起锚链朝着天都挺进，近八百辆“征服者”十号犹如一道移动的城墙！"),
    say("旁白", "经过近一个月的厮杀，他们将前线推到了距离天都仅有二十公里远的西北部郊区。"),
    say("旁白", "驻扎在对面的是婆罗国第70万人队，指挥官是皮克利万夫长。"),
    say("旁白", "坐在指挥车上，瑞恩万夫长透过全息屏幕眺望着近在咫尺的天都。"),
    say("旁白", "他的部队只要再往前一步，婆罗国的都城便会易主。"),
  ],
  victoryDialogues: [
    say("旁白", "溃败的第30万人队经过二十四小时连续不断地长途奔袭，撤到了阿卡勒县的西边。"),
    say("旁白", "然而今非昔比，当初杀气腾腾向东进军的弟兄，却只有三千余人撤了回来。"),
    say("旁白", "仅这一场战役，南方军团的伤亡便超过四万人。"),
    say("旁白", "两支仆从军万人队带着三万名光荣军士兵，正在朝着这边赶来。"),
    say("旁白", "瑞恩冲着垂头丧气的士兵们吼了起来。"),
    say("瑞恩", "给我把你们的头抬起来！"),
    say("瑞恩", "……看看你们现在的样子，就像一群斗败了的公鸡，我真为你们感到羞耻！"),
    say("瑞恩", "我们没有输！"),
  ],
  events: [
    // 877~878：学院在天宫广场启动“重力井”，五艘飞艇被拽落，坠在军团自己的阵地上；约翰坐逃生舱飞向西边
    {
      id: "evt-tdu-gravity", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "天宫广场的科研船里，学院研究员杨凯把“重力井”的能量条拖到了100%。"),
        say("旁白", "号角号的舰桥上，所有没绑安全带的东西忽然全都失重似的飘了起来。"),
        say("瑞恩", "号角号！！你们在干什么！！！"),
        say("约翰", "我，我不知道！？"),
        say("旁白", "看着那五座从天穹坠落的堡垒，瑞恩目眦欲裂。"),
        say("瑞恩", "不！！！"),
        say("旁白", "钢铁堡垒坠落在泥泞的旷野上，炙热的火柱窜上云霄，飞艇下方的阵地跟着遭了殃。"),
        say("旁白", "约翰被副官架进逃生舱，一道橙黄色的火焰推着逃生舱飞向了遥远的西边。"),
      ],
      bombard: { coords: BLAST, damage: 45, targetFactions: ["legion"] },
    },
    // 878：155 毫米炮和火箭炮开火，皮克利带第70万人队冲锋，两翼的第71、72万人队、死亡兵团和骷髅兵团一并压上
    {
      id: "evt-tdu-assault", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "南方军团的阵地彻底乱成了一团。"),
        say("旁白", "埋伏在郊区的155毫米火炮以及多管火箭炮，已经对准了他们。"),
        say("bianyuan", "接下来……是时候结束这场战斗了。"),
        say("旁白", "远处的废墟中响起了一声嘹亮的号角，紧接着是山呼海啸的哨声。"),
        say("旁白", "皮克利拔出了配枪。"),
        say("皮克利", "弟兄们！复仇的时候到了！跟老子上！！！"),
        say("旁白", "驻扎阵地两侧的71、72万人队也一并发起了冲锋！包括枕戈以待的骷髅兵团！"),
      ],
      spawnUnits: assault,
      // 老玩家起第72万人队多一队、骷髅兵团多一辆三号坦克
      difficultySpawns: { veteran: [foe("tdu-72-v", "graycoat_infantry", 14, 6), foe("tdu-skull-v", "alliance_tank_3", 14, 0, 2)] },
      bombard: { coords: FRONT_LINE, damage: 30, targetFactions: ["legion"] },
    },
    // 878：六十兆焦的炮弹轰飞征服者十号的炮塔；前线被赶到永流河边；四个师外加一个加强团呈钳形包围
    {
      id: "evt-tdu-river", trigger: "turn", turn: 3,
      dialogues: [
        { ...say("旁白", "一辆征服者十号一边开火一边后撤，没开出多远，便被一发六十兆焦的炮弹轰飞了炮塔。"), ifAlive: [TANKS[0]] },
        say("旁白", "对炮兵威胁最大的飞艇已经不存在了，地精兵团的炮兵能够尽情地释放他们的炮火！"),
        say("旁白", "第30万人队已经从郊区的田野被赶到了永流河的边上，包括重新整编的第34、36、37万人队！"),
        say("旁白", "四个师外加一个加强团的兵力，已经呈钳形包围了军团的东线部队。"),
        say("旁白", "而正面战场，还有婆罗国的近十五支万人队严阵以待。"),
      ],
      spawnUnits: pincers,
      // 老玩家起两路钳子各多一辆三号坦克（装甲师）和一辆“奇美拉”，北钳再多一队步兵
      difficultySpawns: {
        veteran: [
          foe("tdu-n-tank-v", "alliance_tank_3", 6, 0, 2), foe("tdu-n-inf-v", "graycoat_infantry", 5, 0, 2), foe("tdu-s-tank-v", "alliance_tank_3", 4, 10, 2),
          foe("tdu-n-chimera-v", "chimera_ifv", 3, 0, 2), foe("tdu-s-chimera-v", "chimera_ifv", 6, 10, 2),
        ],
      },
      bombard: { coords: [], damage: 100, targetUnitUids: [TANKS[0]] },
    },
    // 878：副官把瑞恩摇醒，瑞恩下令撤退
    {
      id: "evt-tdu-retreat", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "听着前线不断传来的悲报，瑞恩的瞳孔只剩下一片黯然的死灰色。"),
        say("旁白", "副官抓住他的肩膀，用力摇醒了他：“将军！撤退吧！趁联盟还没杀到这儿！我们还有机会！！”"),
        say("旁白", "瑞恩最终还是认清了现实，拿起通讯器，从干枯的嘴里挤出了“撤退”这个词。"),
        say("旁白", "至少，他不能落到婆罗人手里……"),
      ],
      // 老玩家起钳子收口更快：北边和南岸各多一队堵在西撤的路上；硬核北边再多一辆“奇美拉”
      difficultySpawns: {
        veteran: [foe("tdu-n-block-v", "alliance_tank_3", 2, 0, 2), foe("tdu-s-block-v", "chimera_ifv", 3, 9, 2)],
        hardcore: [foe("tdu-n-block-h", "chimera_ifv", 1, 0, 2)],
      },
    },
    // 879：第311千人队被困在废弃的小村庄里，头顶是地精兵团的螺旋桨飞机，彼得鲁克想突围
    {
      id: "evt-tdu-311", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "撤退并不意味着投降，从爆炸中心撤出的威兰特人士兵更没有放弃抵抗。"),
        say("旁白", "一座废弃的小村庄内，第311千人队的千夫长彼得鲁克惊魂未定。"),
        { ...say("旁白", "头顶传来螺旋桨的呼啸，一梭子弹雨压垮了窗外的瓦片房，里面的士兵一个也没逃出来。"), ifAlive: [THE_311[2]] },
        { ...say("旁白", "副官颤抖着呻吟了一声：“该死！外面到处都是人！”"), ifAlive: [PETRUK] },
        { ...say("彼得鲁克", "留下来只能等死！我们必须想办法从这里突围！"), ifAlive: [PETRUK] },
      ],
      spawnUnits: encircle,
      bombard: { coords: [], damage: 999, targetUnitUids: [THE_311[2]] },
    },
    // 879：鼹鼠的坦克碾进村子，彼得鲁克向联盟投降
    {
      id: "evt-tdu-surrender", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "远处的民房和院墙轰然崩塌，钢铁装甲和履带直接从正面碾了进来。"),
        say("moles", "前面的人听着，放下武器投降。"),
        say("moles", "这是你们最后的机会，我给你们三秒钟的时间考虑。"),
        { ...say("旁白", "还没等他数到一，彼得鲁克便把手枪丢在了地上。"), ifAlive: [PETRUK] },
        { ...say("彼得鲁克", "我投降！"), ifAlive: [PETRUK] },
        { ...say("旁白", "向联盟的部队投降，总好过被婆罗国的士兵俘虏。"), ifAlive: [PETRUK] },
        { ...say("moles", "哥们儿，碰上我们算你走运了。"), ifAlive: [PETRUK] },
      ],
      spawnUnits: molesTank,
      surrenderUnitUids: THE_311,
      surrenderLog: "第311千人队 {n} 支部队向联盟投降",
      seizeTiles: { coords: [VILLAGE], faction: "alliance" },
    },
    // 880：副官报告第307千人队在一处树林里修整
    {
      id: "evt-tdu-307", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "副官从外面拉开车门：“第307千人队有消息了，他们在一处树林里修整……”"),
        say("旁白", "副官骂道：“妈的，这帮家伙就像一群惊弓之鸟，差点儿向我们开枪。”"),
      ],
      spawnUnits: the307th,
    },
    // 879~880：大火烧了一整晚；天亮之后，联合部队还在围追堵截
    {
      id: "evt-tdu-dawn", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "燃烧在旷野上的大火足足烧了一整晚，直到黎明的日出才意犹未尽的停下。"),
        say("旁白", "溃败的第30万人队，仍在联合部队的围追堵截下向西奔袭。"),
      ],
      spawnUnits: pursuit,
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_LEG_TIANDU_214: ScenarioDef = dressUnits(STAGE_LEG_TIANDU_214_BASE, [
  { uids: [RYAN], art: "legion_command_car", label: "瑞恩的指挥车" },
  { uids: ["tdu-death-1"], art: "alliance_infantry", label: "死亡兵团步兵" },
  { uids: ["tdu-n-inf", "tdu-s-inf"], art: "alliance_infantry", label: "金加仑机步师步兵" },
  { defId: "graycoat_infantry", faction: "alliance", art: "boluo_regular", label: "婆罗国正规军" },
  { defId: "xilan_conscript", faction: "alliance", art: "boluo_levy", label: "婆罗国凑数部队" },
]);
