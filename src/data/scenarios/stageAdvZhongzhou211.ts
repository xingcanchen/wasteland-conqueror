import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 狂潮线，嚼骨部落蛇氏族视角的逆转推演（第 199~202 章）：211 年冬，黑蛇千人队的百夫长卡带着一百五十来号人
// 占下中洲航天生态实验基地，要在这里给南下的大军建前哨；2 号楼附近卸着一千人份的补给（198），
// 上午抓到的蓝外套老白铐着关在 3 号楼里（197~198）。1 号楼三楼架着机枪，枪口对着放了哨卡的大门；东侧只有两支巡逻队（198）。
// 雪夜，A 组四十人从南坡林子里佯攻，蚊子的“暴风雨 1.0”火箭齐射；五头变异棕熊被推下南坡，撞上火墙；
// 坡上的人两次冲下去反击都被打回来；哨声一响，B 组十六支小队从东面冲上高地，三楼机枪手被夜十狙掉；
// 第二轮火箭落在往东增援的人头上；老白挣脱手铐，在 3 号楼走廊里撞见卡，把他俘虏了（200）。
// 掠夺者参战 152 人，死 94 人，其余 57 人被俘（202）。天亮时三辆镶钢板的皮卡没敢上高地；中午钢牙带人夺回的只是一座空壳（202）。
// 逆转推演：假如这一次不冲下坡，熊和预备队留给东面，看住楼里的人质呢？只打仗：守住 1 号楼和 3 号楼，撑到天亮援军开上高地。
// 地图沿用主线“断剑行动”的同一片雪原和同一座基地（中洲生态实验基地还在 (11,3)，河、桥、山、林都不动），
// 只在空地上补了 1 号楼、哨卡、坡下和东面的林子；主线 (9,2) 的宿舍楼在本关是 2 号楼（补给卸货点），
// 主线 (13,6) 的 117 号避难所原著里在地铁隧道里、早已归 404，本关画成坡上的废屋。
// 卡用自己的立绘说原著里的话。1 号楼三楼的机枪组沿用黑蛇佣兵团的数值（轻机枪，射程 2）；变异棕熊沿用异种潮的数值；都换了自己的兵牌和名字。
const MAP = [
  "MM............M.", // 0 北边是公路，天亮时援军从这里开上来
  ".......~.......M", // 1
  "....F..~.CF.U...", // 2 (9,2) 2 号楼；(12,2) 5 号楼
  "...F...~.RRC...F", // 3 (11,3) 3 号楼，地下是生态园
  ".....FRBR.C.....", // 4 (10,4) 1 号楼，三楼机枪阵地
  ".SRRRR.~..R....F", // 5 (10,5) 大门哨卡；(1,5) 404 的临时指挥所
  "......FB...R.U..", // 6 南坡
  ".......~U.F.F...", // 7 坡下的松树林：A 组佯攻
  "....C..F.F.F.FU.", // 8 (4,8) 坡下废弃小镇，夜十和方长趴在屋顶上
  "..............M.", // 9
  "................", // 10
];
const TERRAIN: Record<string, TerrainType> = { M: "mountain", "~": "river", F: "forest", U: "ruins", R: "road", B: "bridge", C: "city", S: "shelter", ".": "plains" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const BUILDING_3 = ax(11, 3);
const BUILDING_1 = ax(10, 4);
const DEPOT = ax(9, 2);
const GATE = ax(10, 5);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(11, 3, "中洲生态实验基地 · 3号楼", "raiders", true), ...noIncome },
  { ...site(10, 4, "1号楼 · 三楼机枪阵地", "raiders", true), ...noIncome, structure: { kind: "bunker", faction: "raiders" } },
  { ...site(9, 2, "2号楼 · 补给卸货点", "raiders"), ...noIncome },
  { col: 12, row: 2, terrain: "ruins", owner: "raiders", label: "5号楼" },
  { col: 10, row: 5, terrain: "road", owner: "raiders", label: "实验基地大门 · 哨卡", structure: { kind: "trench", faction: "raiders" } },
  { col: 7, row: 4, terrain: "bridge", label: "中洲雪原桥" },
  { col: 7, row: 6, terrain: "bridge", label: "南林便桥" },
  { ...site(1, 5, "404临时指挥所", "alliance", false, "shelter"), ...noIncome },
  { ...site(4, 8, "坡下废弃小镇", "alliance"), ...noIncome },
];
// 高地上的基地归掠夺者；坡下、河西和东面的林子都是 404 的人
const startOwner = (col: number, row: number) => (col >= 8 && col <= 13 && row <= 5 ? "raiders" as const : "alliance" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });

// 卡的先头部队：毛皮大衣、军团的枪、焊着机枪的卡车（201），笼子里的五头变异棕熊（200）；
// 瓦努斯数到至少五挺轻机枪，“这还不算那四辆卡车上的”（202）
const KA = "azz-ka";
const MG = "azz-mg";
const TRUCKS = ["azz-truck-1", "azz-truck-2", "azz-truck-3", "azz-truck-4"];
const BEARS = ["azz-bear-1", "azz-bear-2"];
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
const raiders = [
  { ...u(KA, "raider_mob", "raiders", 11, 3, "ka", 1, 3), morale: "high" as const },
  u(MG, "black_snake_merc", "raiders", 10, 4, undefined, 1, 2),
  // 哨卡的沙袋后面和南坡边上：原著里八成的人都压在这一线
  mob("azz-gate", 10, 5), mob("azz-south-1", 9, 5), mob("azz-south-2", 11, 5),
  // 2 号楼看着补给，5 号楼在东边；东侧只有两支巡逻队（198）
  mob("azz-depot", 9, 2), mob("azz-b5", 12, 2), mob("azz-east-1", 13, 2, 1), mob("azz-east-2", 13, 4, 1),
  // 四辆卡车停在 2 号楼卸补给的地方附近
  ...([[8, 3], [10, 3], [9, 1], [12, 1]] as const).map(([col, row], i) => u(TRUCKS[i], "armed_pickup", "raiders", col, row, undefined, 1, 2)),
  u(BEARS[0], "crawler_swarm", "raiders", 11, 4), u(BEARS[1], "crawler_swarm", "raiders", 12, 4),
];

// 404：A 组四十人在南坡林子里佯攻，栓动铁管步枪和开膛者步枪，每人四十发子弹（200）
const militia = (uid: string, col: number, row: number, generalId?: string) =>
  hold(u(uid, "scavenger_militia", "alliance", col, row, generalId), 1);
const A_GROUP = ["azz-a-bianyuan", "azz-a-2", "azz-a-3", "azz-a-4"];
const aGroup = [militia(A_GROUP[0], 10, 7, "bianyuan"), militia(A_GROUP[1], 8, 7), militia(A_GROUP[2], 12, 7), militia(A_GROUP[3], 11, 8)];
// 难度越高，冲锋哨响时从林子里多冲出一支佯攻小队
const rush = (uid: string, col: number, row: number) => charge(u(uid, "scavenger_militia", "alliance", col, row), BUILDING_1);
const A_EXTRA = { veteran: rush("azz-a-v", 13, 8), hardcore: rush("azz-a-h", 9, 8) };
// 上午被俘的老白：铐在 3 号楼里，肚子上的伤口还没好（197）；挣脱之前双方都碰不到他
const LAOBAI = "azz-laobai";
const hostage = { ...u(LAOBAI, "graycoat_infantry", "alliance", 11, 2, "laobai", 0.7), dormant: true, dormantNote: "被俘 · 铐在 3 号楼里，挣脱之前双方都碰不到他" };

// B 组十六支小队、一百六十来人，镰刀突击步枪和铁拳火箭筒，从东面冲上高地（200）
const gray = (uid: string, col: number, row: number, generalId?: string) => u(uid, "graycoat_infantry", "alliance", col, row, generalId);
const QUANSHUI = "azz-b-quanshui";
const waveOne = [
  // 泉水指挥官的小队一马当先，率先攻下 3 号楼（200、203）
  charge(gray(QUANSHUI, 14, 3, "quanshui"), BUILDING_3),
  // 午夜杀鸡的小队光顾着打架（203）
  gray("azz-b-shaji", 14, 5, "shaji"),
  charge(gray("azz-b-1", 15, 2), BUILDING_3),
  charge(gray("azz-b-2", 15, 5), BUILDING_1),
];
// 后面的小队跟着压上来；尾巴骑着胸前挂钢板的大白熊肉肉（200）
const WEIBA = "azz-b-weiba";
const waveTwo = [
  charge(gray(WEIBA, 15, 3, "weiba"), BUILDING_3),
  charge(gray("azz-b-3", 15, 6), BUILDING_1),
];
// 天蒙蒙亮，三辆镶着钢板的皮卡车开了过来（202）
const RELIEF = [
  u("azz-relief-1", "armed_pickup", "raiders", 11, 0, undefined, 1, 2),
  u("azz-relief-2", "armed_pickup", "raiders", 12, 0, undefined, 1, 2),
  u("azz-relief-3", "armed_pickup", "raiders", 13, 0, undefined, 1, 2),
];

// 第一轮火箭砸在高地南沿的阵地上；第二轮落在楼前的空地上，原著里南线的人正从这里往东增援
const SALVO_1 = [ax(8, 5), ax(9, 5), GATE, ax(11, 5), ax(12, 5), ax(13, 5), ax(9, 4)];
const SALVO_2 = [ax(9, 4), ax(11, 4), ax(12, 4), ax(12, 3), ax(11, 5), ax(12, 5), ax(13, 4)];

export const ADV_ZZ_UIDS = {
  KA, MG, TRUCKS, BEARS, LAOBAI, QUANSHUI, WEIBA, A_GROUP,
  A_EXTRA: [A_EXTRA.veteran.uid, A_EXTRA.hardcore.uid],
  WAVE_ONE: waveOne.map((x) => x.uid), WAVE_TWO: waveTwo.map((x) => x.uid), RELIEF: RELIEF.map((x) => x.uid),
};
export const ADV_ZZ_COORDS = { BUILDING_1, BUILDING_3, DEPOT, GATE, SALVO_1, SALVO_2, MAP };

const STAGE_ADV_ZHONGZHOU_211_BASE: ScenarioDef = {
  ...blueprint212("adv-211-zhongzhou"), playerFaction: "raiders", width: 16, height: 11,
  // 和主线“断剑行动”是同一片雪原、同一座基地
  mapArtOrder: 3,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "404避难所的玩家（南坡佯攻组、东面突击组）" },
  // 先头部队就这些人：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["ka"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "raiders", "alliance", brushes, startOwner),
  units: [...raiders, ...aGroup, hostage],
  objectives: [
    { id: "obj-azz-hold", type: "survive", text: "守住1号楼机枪阵地和3号楼，撑到天亮援军开上高地", targetCoords: [BUILDING_1, BUILDING_3], untilEventIds: ["evt-azz-dawn"] },
    { id: "obj-azz-ka", type: "protect", text: "卡不能倒下", targetUnitUids: [KA] },
    { id: "obj-azz-depot", type: "survive", text: "守住2号楼里那一千人份的补给", targetCoords: [DEPOT], untilEventIds: ["evt-azz-dawn"], optional: true },
    { id: "obj-azz-trucks", type: "protect", text: "四辆焊着机枪的卡车一辆也别丢", targetUnitUids: TRUCKS, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从嚼骨部落蛇氏族那边打，结局不照原著。"),
    say("旁白", "211年冬，雪夜。清泉市北郊，中洲航天生态实验基地。"),
    say("旁白", "黑蛇千人队的百夫长卡，带着一百五十来号人占下了这座高地，要在这里建前哨。"),
    say("旁白", "他们穿着毛皮大衣，扛的却是军团的枪，卡车顶上焊着机枪。"),
    say("旁白", "2号楼里囤着够一千人吃的补给。上午抓到的那个蓝外套，铐着关在3号楼里。"),
    say("旁白", "原著里，南坡枪声一响，掠夺者全压在南线，两次冲下坡反击；东面一吹哨就垮了。"),
    say("旁白", "这一次：不冲下坡，熊和预备队留给东面，看住楼里的人质，撑到天亮。"),
  ],
  victoryDialogues: [
    say("旁白", "天亮了。1号楼和3号楼，都还在卡的手里。"),
    say("旁白", "这一次，卡说对了：撑过了今夜，援军真的来了。"),
    say("旁白", "推演到此为止。原著里，这一仗只打了一小时十五分钟。"),
    say("旁白", "掠夺者参战152人，死94人，其余57人被俘，卡也在其中。"),
    say("旁白", "天亮时开来的三辆皮卡没敢上高地。中午钢牙带人夺回的，只是一座空壳。"),
  ],
  events: [
    // 199~200：捡柴的掠夺者摸到了 A 组的刺刀，佯攻提前打响；第一轮火箭齐射，鬣狗身上的炸药被引爆
    {
      id: "evt-azz-open", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "南坡林子里，出去捡柴的掠夺者一把摸到了刺刀。枪声顷刻响成一片。"),
        say("chuguang", "给我狠狠地打！"),
        say("wenzi", "什么喀秋莎，老子这叫暴风雨1.0！"),
        say("旁白", "火箭砸上高地。鬣狗身上绑的炸药被弹片引爆，牵绳的人当场被炸死。"),
        say("旁白", "身后的掠夺者声音发颤：“难道是巨石城的人？！”"),
        { ...say("旁白", "卡沉吟片刻，摇了摇头。"), ifAlive: [KA] },
        { ...say("卡", "不像……你听他们的枪声。"), ifAlive: [KA] },
        { ...say("旁白", "“开膛者步枪？”卡点了点头，眼中闪过一丝厉色。"), ifAlive: [KA] },
        { ...say("卡", "应该是清泉市北郊的幸存者。"), ifAlive: [KA] },
        { ...say("卡", "传我命令，所有人务全力守住阵地！"), ifAlive: [KA] },
        { ...say("卡", "援军会在天亮之前赶到，只要撑过了今夜，胜利就是属于我们的！"), ifAlive: [KA] },
      ],
      bombard: { coords: SALVO_1, damage: 25, targetFactions: ["raiders"] },
    },
    // 200：五头变异棕熊被牵到战场边上
    {
      id: "evt-azz-bears", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "五头变异棕熊被锁在铁笼里，冲着枪声咆哮，拇指粗的钢筋吱呀作响。"),
        say("旁白", "原著里，笼子这时被推下了南坡。熊撞上火墙掉头乱窜，被打死了两只。"),
        say("旁白", "这一次，熊先留着，留给真正要命的那一边。"),
      ],
    },
    // 200：A 组死死咬在林子里，东侧仍是一片风平浪静
    {
      id: "evt-azz-quiet", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "南坡下那伙人打得很凶，却死死钉在林子里，始终不往坡上压。"),
        say("旁白", "东面的林子里，仍是一片风平浪静。"),
      ],
    },
    // 200：哨声一响，B 组从东面冲上高地；1 号楼三楼的机枪手被夜十狙掉
    {
      id: "evt-azz-whistle", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "刺耳的哨声从东面林子里响起。冲锋的吼声排山倒海般涌上高地。"),
        say("旁白", "“杀啊！”“乌拉！”“兄弟们，冲啊！”“抢点！抢点！”"),
        say("旁白", "1号楼三楼的机枪手刚调转枪口，脑袋上便爆出一串血雾，歪倒在沙袋上。"),
        say("yeshi", "两个！二十分到手！话说这游戏爆头有额外加分吗？"),
      ],
      spawnUnits: waveOne,
      difficultySpawns: {
        veteran: [charge(gray("azz-b-v", 14, 2), BUILDING_3)],
        hardcore: [charge(gray("azz-b-h", 14, 4), BUILDING_1)],
      },
      bombard: { coords: [BUILDING_1], damage: 40, targetFactions: ["raiders"] },
    },
    // 200：第二轮火箭落在楼前的空地上
    {
      id: "evt-azz-salvo-2", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "第二轮火箭来了。蜂鸣器尖啸着，砸在实验基地前的空地上。"),
        say("旁白", "原著里，南线的人正穿过这片空地往东增援。被炸死的不多，吓破胆的不计其数。"),
      ],
      bombard: { coords: SALVO_2, damage: 30, targetFactions: ["raiders"] },
    },
    // 200：老白挣脱手铐，捡起开膛者步枪走出了门
    {
      id: "evt-azz-laobai", trigger: "turn", turn: 5,
      dialogues: [
        say("laobai", "卧槽……这动静闹得有够大的。"),
        say("旁白", "老白用被单罩住冲进门的两个掠夺者，放倒他们，打断了手铐的锁链。"),
        say("旁白", "他捡起一支开膛者步枪，走出了门。"),
      ],
      defectToFaction: "alliance", defectUnitUids: [LAOBAI], defectAiOrder: { kind: "attack", target: BUILDING_3 },
    },
    // 200：后面的小队跟着压上来，尾巴骑着大白熊冲在前面
    {
      id: "evt-azz-wave-2", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "东面的林子里又冲出几支小队。最前面那个，骑在一头挂着钢板的大白熊背上。"),
        say("weiba", "驾！肉肉快冲啊！队友们都上去了，再不冲我们要落后了！"),
      ],
      spawnUnits: waveTwo,
    },
    // 200：冲锋哨又响了，佯攻组也冲了上来
    {
      id: "evt-azz-south-charge", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "冲锋哨又响了：南坡下的佯攻组也冲了上来。"),
        say("旁白", "他们每人只领到四十发子弹，刺刀上抹着泥。"),
      ],
      defectToFaction: "alliance", defectUnitUids: A_GROUP,
      defectAiOrder: { kind: "attack", target: BUILDING_1 },
      difficultySpawns: { veteran: [A_EXTRA.veteran], hardcore: [A_EXTRA.hardcore] },
    },
    {
      id: "evt-azz-predawn", trigger: "turn", turn: 9,
      dialogues: [say("旁白", "雪小了。东边的天色，开始一点点发白。")],
    },
    // 202：天蒙蒙亮，三辆镶着钢板的皮卡车开了过来
    {
      id: "evt-azz-dawn", trigger: "turn", turn: 10,
      dialogues: [
        say("旁白", "天蒙蒙亮起。引擎轰鸣，三辆镶着钢板的皮卡车开上了高地。"),
        say("旁白", "援军到了。"),
      ],
      spawnUnits: RELIEF,
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_ADV_ZHONGZHOU_211: ScenarioDef = dressUnits(STAGE_ADV_ZHONGZHOU_211_BASE, [
  { uids: [MG], art: "raider_mg_team", label: "机枪组" },
  { uids: BEARS, art: "mutant_bear", label: "变异棕熊" },
]);
