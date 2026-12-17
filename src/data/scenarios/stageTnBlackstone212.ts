import type { ScenarioDef, TerrainType } from "../../engine/types";
import { hexDistance } from "../../engine/hexMath";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 企业外传，企业视角（第 502~503 章）：212 年深秋，落霞行省停火之后，企业第二十六突击队出勤快整整一年，横跨数千公里的废土来到大荒漠，
// 要接开拓者号失踪的员工回家。前方一公里的旧工业城废墟里盘踞着约两千只“黑石”变种人，无人机在部落的牧场里看到了被关押的幸存者（502）。
// 联盟的钢铁之心号半小时后赶到，请突击队把变种人引到开阔一点的区域；云松选中两栋靠在一起的废旧大楼当炮击落点（502）。
// 交火之后变种人一波波从废墟里涌出来，动力装甲顶在前排；等大部分变种人聚到炮击坐标周围，钢铁之心号开炮，两栋大楼垮塌，
// 断成数截的巨墙把战场从中间切开（503）。联盟三十架滑翔机降进寨子、占下牧场，钢铁之心号又打了第二轮；不到二十分钟战斗结束，
// 燃烧兵团和云松先后进了祭坛，云松确认这里没有他们要找的人（503）。照原著打赢：守住阵线撑到炮击，再拿下祭坛；不设“全歼两千变种人”。
// 祭坛这里改由突击队来拿：滑翔机空降兵守在牧场和寨子南边，不替玩家占祭坛。麦克伦（裁决者号上观战）和老白有立绘，用原话。
// 联盟的炮击和燃烧兵团的滑翔机都不归玩家指挥，按回合由剧情送到；大楼垮塌成墙没有现成的地形机制，用“炮击之后寨子里不再往外涌兵”近似。
// 牧场里被关押者的遭遇不写，只写“解救被关押的幸存者”；幸存者是平民，不做兵牌。云松、苏明、阿德里亚、顾伟用自己的立绘说原话；无人机操作员没有立绘，只在旁白里转述原话。
// 兵牌：第26突击队的动力装甲沿用开拓者号陆战队动力装甲的数值（同是企业的动力装甲）；外骨骼士兵用外骨骼突击队；
// 仿生人士兵沿用企业G9“黑天鹅”特战班的数值（X-16 仿生人是唯一的单兵，不能成批上场）；侦察无人机没有兵牌，只在旁白里出现。
// “黑石”变种人（灰黑色皮肤，拿半自动、全自动枪械、链锯和巨锤）沿用绿皮变种人猎手的数值。这三种都换了自己的兵牌和名字。
// 十台动力装甲、三十套外骨骼、不到三十名仿生人士兵压缩成三、三、二支；两千只变种人压缩成二十来支。
// 西边是部落占着的旧厂房（寨子、牧场、祭坛），中间是开阔的废墟带和两栋斜靠的旧大楼，东边是突击队沿着混凝土公路过来的方向。
const MAP = [
  "uuuuu.u...u.u..u", // 0
  "uuuuC.u..u...u.u", // 1 (4,1) 牧场
  "u.uu.u....u..u..", // 2
  "uu.uu.u.....u.u.", // 3
  "u.uu.u..u..u..u.", // 4 (8,4) 斜靠的旧大楼（北）
  "uuC.uCRRRRCRRRRR", // 5 (2,5) 祭坛、(5,5) 工厂废墟、(10,5) 第26突击队的阵线；混凝土公路从东边过来
  "u.uu.u..u..u..u.", // 6 (8,6) 斜靠的旧大楼（南）
  "uu.uu.u.....u.u.", // 7
  "u.uu.u....u..u..", // 8
  "uuuu..u..u...u.u", // 9
  "uuuuu.u...u.u..u", // 10
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", R: "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const ALTAR = ax(2, 5);
const RANCH = ax(4, 1);
const FACTORY = ax(5, 5);
const LINE = ax(10, 5);
const TOWERS = [ax(8, 4), ax(8, 6)];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(2, 5, "黑石部落的祭坛", "mutants", true), ...noIncome },
  { ...site(4, 1, "关押幸存者的牧场", "mutants"), ...noIncome },
  { ...site(5, 5, "工厂废墟", "mutants"), ...noIncome },
  { ...site(10, 5, "第26突击队的阵线", "enterprise", true), ...noIncome },
  { col: 8, row: 4, terrain: "ruins", label: "斜靠的旧大楼（北）" },
  { col: 8, row: 6, terrain: "ruins", label: "斜靠的旧大楼（南）" },
  { col: 1, row: 2, terrain: "ruins", label: "角斗场" },
  { col: 1, row: 8, terrain: "ruins", label: "铁匠部" },
  { col: 13, row: 5, terrain: "road", label: "废弃工厂门口" },
];
// 东边是突击队过来的方向，往西都是部落的地盘
const startOwner = (col: number, _row: number) => (col >= 10 ? "enterprise" as const : "mutants" as const);

// 第26突击队：动力装甲在前排，仿生人士兵紧随其后，接着是外骨骼士兵（503）
const mine = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "enterprise", col, row, undefined, 1, 2);
const ARMOR = ["bs-armor-1", "bs-armor-2", "bs-armor-3"];
const EXO = ["bs-exo-1", "bs-exo-2", "bs-exo-3"];
const ANDROIDS = ["bs-android-1", "bs-android-2"];
const squad = [
  mine(ARMOR[0], "pioneer_power_armor", 10, 4), mine(ARMOR[1], "pioneer_power_armor", 10, 5), mine(ARMOR[2], "pioneer_power_armor", 10, 6),
  mine(ANDROIDS[0], "g9_blackswan", 11, 4), mine(ANDROIDS[1], "g9_blackswan", 11, 6),
  mine(EXO[0], "exo_infantry", 11, 5), mine(EXO[1], "exo_infantry", 12, 4), mine(EXO[2], "exo_infantry", 12, 6),
];

// “黑石”变种人
const foe = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, "mutant_hunter", "mutants", col, row, undefined, 1, vet);
const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
// 废墟带上的哨兵和前出的变种人：一交火就扑上来
const FRONT = [foe("bs-front-1", 7, 3), foe("bs-front-2", 7, 7), foe("bs-front-3", 6, 4), foe("bs-front-4", 6, 6), foe("bs-front-5", 5, 2), foe("bs-front-6", 5, 8)];
// 寨子里的变种人守着自己的窝：祭坛前端着步枪的守卫、牧场边上的看守
const ALTAR_GUARD = "bs-altar-guard";
const CAMP = [
  hold(foe(ALTAR_GUARD, 2, 5, 3), 0),
  hold(foe("bs-camp-1", 1, 4), 1), hold(foe("bs-camp-2", 1, 6), 1),
  hold(foe("bs-camp-3", 3, 2), 1), hold(foe("bs-camp-4", 3, 8), 2),
];
// 502~503：变种人从工厂废墟里一波波涌出来
const WAVE1 = [foe("bs-wave1-1", 5, 5), foe("bs-wave1-2", 4, 4), foe("bs-wave1-3", 4, 6), foe("bs-wave1-4", 3, 5)];
const WAVE2 = [foe("bs-wave2-1", 5, 3), foe("bs-wave2-2", 5, 7), foe("bs-wave2-3", 4, 3), foe("bs-wave2-4", 4, 7)];
// 老玩家、硬核：废墟带上多出来的变种人，每一波也多涌出一两支
const VETERAN = [foe("bs-v-1", 6, 2), foe("bs-v-2", 6, 8)];
const HARDCORE = [foe("bs-h-1", 7, 1), foe("bs-h-2", 7, 9)];
const WAVE1_EXTRA = { veteran: [foe("bs-v-w1", 4, 5)], hardcore: [foe("bs-h-w1", 6, 5)] };
const WAVE2_EXTRA = { veteran: [foe("bs-v-w2", 3, 4)], hardcore: [foe("bs-h-w2", 3, 6)] };

// 503：三十架滑翔机降进寨子，燃烧兵团的玩家从机舱里杀出来；一队守着牧场，一队在寨子南边（友军，不碰祭坛）
const glider = (uid: string, col: number, row: number, anchor: { q: number; r: number }) =>
  ({ ...u(uid, "glider_airborne", "allies", col, row, undefined, 1, 2), anchor: { ...anchor, radius: 2 } });
const SOUTH_CAMP = ax(2, 9);
const GLIDERS = [
  glider("bs-glider-1", 3, 1, RANCH), glider("bs-glider-2", 2, 2, RANCH),
  glider("bs-glider-3", 2, 8, SOUTH_CAMP), glider("bs-glider-4", 1, 9, SOUTH_CAMP),
];

const cells = (pred: (col: number, row: number) => boolean) =>
  MAP.flatMap((line, row) => [...line].flatMap((_ch, col) => (pred(col, row) ? [ax(col, row)] : [])));
// 炮击坐标：两栋斜靠的大楼前后那片开阔的废墟带
const SHELL_ZONE = cells((col, row) => col >= 5 && col <= 9 && row >= 2 && row <= 8);
// 大楼垮塌：楼本身和紧挨着的格子
const COLLAPSE = cells((col, row) => TOWERS.some((t) => hexDistance(t, ax(col, row)) <= 1));
// 第二轮炮击：燃烧兵团报上来的寨子坐标
const CAMP_ZONE = cells((col) => col <= 5);

export const TNBS_UIDS = {
  ARMOR, EXO, ANDROIDS, ALTAR_GUARD,
  FRONT: FRONT.map((x) => x.uid), CAMP: CAMP.map((x) => x.uid), WAVE1: WAVE1.map((x) => x.uid), WAVE2: WAVE2.map((x) => x.uid),
  GLIDERS: GLIDERS.map((x) => x.uid),
};
export const TNBS_COORDS = { ALTAR, RANCH, FACTORY, LINE, TOWERS, SHELL_ZONE, COLLAPSE, CAMP_ZONE };

const STAGE_TN_BLACKSTONE_212_BASE: ScenarioDef = {
  ...blueprint212("tn-212-blackstone"), playerFaction: "enterprise", width: 16, height: 11,
  // 大荒漠在落霞行省西边，紧挨着猎鹰王国的 2 号绿洲：沿用主线猎鹰王都那一关的画面（212 年秋的沙漠）
  mapArtOrder: 13,
  hostileFactions: ["mutants"],
  factionLabels: { enterprise: "企业第二十六突击队", mutants: "“黑石”变种人部落" },
  alliesLabel: "联盟燃烧兵团",
  // 突击队就这么些人（二十多名士兵留在营地）：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["yunsong", "suming"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "enterprise", "mutants", brushes, startOwner),
  units: [...squad, ...FRONT, ...CAMP],
  difficultyUnits: { veteran: VETERAN, hardcore: HARDCORE },
  objectives: [
    { id: "obj-bs-line", type: "survive", text: "把变种人引进两栋斜靠的旧大楼前的炮击区，守住阵线，撑到钢铁之心号炮击", targetCoords: [LINE], untilEventIds: ["evt-bs-shell"] },
    { id: "obj-bs-altar", type: "capture", text: "等联盟的滑翔机降进寨子，打进部落中心，拿下祭坛", targetCoords: [ALTAR], afterEventIds: ["evt-bs-gliders"] },
    { id: "obj-bs-armor", type: "protect", text: "动力装甲一台不丢", targetUnitUids: ARMOR, optional: true },
    { id: "obj-bs-ranch", type: "capture", text: "赶在联盟的滑翔机之前摸进牧场，解救被关押的幸存者", targetCoords: [RANCH], afterEventIds: ["evt-bs-ranch"], optional: true },
  ],
  introDialogues: [
    say("旁白", "212年深秋。企业第二十六突击队出勤快整整一年，横跨数千公里的废土来到大荒漠。"),
    say("旁白", "他们来接开拓者号失踪的员工回家。前方的旧厂房里，盘踞着约两千只“黑石”变种人。"),
    say("旁白", "无人机飞到部落上空，在牧场的笼子里发现了被关押的幸存者。"),
    say("顾伟", "这帮畜生！"),
    say("云松", "它们本来就是畜生，你什么时候觉得它们不是了。"),
    say("云松", "我们需要先确认营地中没有我们的人，然后才能决定是用斧子还是手术刀。"),
    say("旁白", "联盟的钢铁之心号还有半小时到达：“如果方便的话，请帮我们把它们引到开阔一点的区域。”"),
    say("旁白", "云松看向不远处两栋靠在一起的废旧大楼。无论是作为炮击落点，还是作为坟墓，都不错。"),
    say("云松", "收到，交给我们。"),
    say("旁白", "结束通讯之后，他朝身后的士兵们挥了挥手。"),
    say("云松", "准备干活儿。"),
    say("旁白", "动力装甲分散在前排担任前锋，仿生人士兵紧随其后，接着是穿着外骨骼的士兵。"),
  ],
  victoryDialogues: [
    say("旁白", "激烈的战斗只持续了不到二十分钟，部落内外只剩下零星的枪声和力竭的嘶吼。"),
    say("旁白", "祭坛的石墙上篆刻着一个符号，和火炬教会的标志一模一样。"),
    say("旁白", "这里隔着死亡海岸足有数千公里，火炬教会的标志怎么会出现在这里？"),
    say("云松", "我刚才搜索过了，这里没有我们要找的人。"),
    say("云松", "你们打算如何处理这些还有外面那些……被救下来的幸存者？"),
    say("laobai", "大概还是老规矩，等她们治疗完毕之后送到流民之家。"),
    say("旁白", "那是联盟类似救助站一样的地方。"),
    say("云松", "这里就交给你们了。"),
    say("旁白", "开拓者号和0号避难所的入口就在附近不远。云松带着士兵们打扫战场，等企业高层抵达。"),
  ],
  events: [
    // 503：交火，变种人从工厂废墟里涌出来；云松扔下高斯步枪拔刀肉搏
    {
      id: "evt-bs-wave1", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "一道道橙黄色的曳光在废墟间穿梭。变种人从工厂废墟里涌了出来。"),
        say("旁白", "变种人嚎叫着：“揍扁他们！”"),
        say("旁白", "云松抛下高斯步枪，拔出弯刀劈开迎面砸来的短斧，又捡起枪边退边打。"),
      ],
      spawnUnits: WAVE1,
      difficultySpawns: WAVE1_EXTRA,
    },
    // 503：地上躺了两百多具尸体，变种人却仿佛没有尽头
    {
      id: "evt-bs-wave2", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "地上已经躺了两百多具尸体，从废墟中涌出的变种人却仿佛没有尽头。"),
        say("旁白", "苏明扔掉过热的枪管，插上了新的。"),
        say("苏明", "妈的……这帮家伙真的只有两千只？"),
        say("旁白", "无人机操作员：“大概？这种事情谁说得好……”"),
      ],
      spawnUnits: WAVE2,
      difficultySpawns: WAVE2_EXTRA,
    },
    // 503：大部分变种人聚到炮击坐标周围，钢铁之心号开炮
    {
      id: "evt-bs-shell", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "无人机操作员吼道：“大部分敌方单位均已聚集在炮击坐标周围！现在是最佳时机！”"),
        say("旁白", "通讯频道中传来冷静的回答：“支援请求已经发送！”"),
        say("旁白", "炮弹如雨点般落在两栋斜歪的大厦之间，瞬间将百余名变种人吞没了进去。"),
      ],
      bombard: { coords: SHELL_ZONE, damage: 60, targetFactions: ["mutants"] },
    },
    // 503：两栋大楼先后垮塌，断成数截的巨墙切开了战场，冲在前面的变种人没了后路
    {
      id: "evt-bs-collapse", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "两栋大厦先后垮塌，断成数截的巨墙从中间切开了战场，堵死了变种人的后路。"),
        say("旁白", "扛着高斯步枪的苏明兴奋地挥了下拳头。"),
        say("苏明", "打得漂亮！"),
      ],
      bombard: { coords: COLLAPSE, damage: 100, targetFactions: ["mutants"] },
    },
    // 503：联盟的滑翔机来了，第26突击队转守为攻
    {
      id: "evt-bs-gliders", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "空中的嗡鸣声越来越近，一架架沙漠色的十字架出现在第26突击队的头顶。"),
        say("顾伟", "那是什么？"),
        say("云松", "联盟的滑翔机，他们把清剿变种人巢穴的活儿接过去了。"),
        say("旁白", "三十架滑翔机扎进了部落的寨子，燃烧兵团的玩家们从机舱里杀了出来。"),
        say("旁白", "第26突击队立刻转守为攻，趁变种人的伤口还没愈合，冲上去补刀。"),
      ],
      spawnUnits: GLIDERS,
    },
    // 503：一架滑翔机落在牧场中，联盟的士兵占下牧场（突击队已经先摸进去了就不再写）
    {
      id: "evt-bs-ranch-allies", trigger: "turn", turn: 5, unlessEventIds: ["evt-bs-ranch"],
      dialogues: [say("旁白", "一架滑翔机落在了牧场中。联盟的士兵占领了牧场，救下了被关押的幸存者。")],
      seizeTiles: { coords: [RANCH], faction: "allies" },
    },
    // 次要目标：抢在滑翔机之前摸进牧场
    {
      id: "evt-bs-ranch", trigger: "capture", coord: RANCH, unlessEventIds: ["evt-bs-gliders"],
      dialogues: [say("旁白", "第26突击队抢在联盟之前摸进了牧场，打开了关押幸存者的铁笼。")],
    },
    // 503：裁决者号上的军团观战者；钢铁之心号按燃烧兵团报上来的坐标打第二轮
    {
      id: "evt-bs-shell2", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "钢铁之心号身后不远，军团的裁决者号上，阿德里亚和麦克伦在舰桥里观战。"),
        say("阿德里亚", "企业的实力倒是不弱，我还以为他们的陆战部队都是一群软脚虾。"),
        say("mcclen", "毕竟是他们弄出来的烂摊子，他们不擅长谁擅长。"),
        say("旁白", "钢铁之心号针对燃烧兵团提供的坐标，展开了第二轮炮击。"),
      ],
      bombard: { coords: CAMP_ZONE, damage: 50, targetFactions: ["mutants"] },
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_TN_BLACKSTONE_212: ScenarioDef = dressUnits(STAGE_TN_BLACKSTONE_212_BASE, [
  { uids: ARMOR, art: "e26_power_armor", label: "第26突击队动力装甲" },
  { uids: ANDROIDS, art: "e26_android", label: "仿生人士兵" },
  { defId: "mutant_hunter", faction: "mutants", art: "blackstone_mutant", label: "“黑石”变种人" },
]);
