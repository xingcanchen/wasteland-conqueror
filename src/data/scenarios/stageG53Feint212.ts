import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 459~462 章：军团退守 3 号绿洲，弹药见底。泉水的计划是先不停地佯攻，等军团露出疲态再集中装甲撕口子。
// 卧底的战地佬（“穿山甲”）当上了 G53-7 区段第 7 百人队的百夫长，整支百人队只有一挺重机枪（459~461）。
// 负债大眼带一百多人迎着机枪冲，没一个活着回去；第二天我最黑用八辆“电骡”卡车拉来一个连的萌新，
// 拿着雄狮王国三十年前的老步枪，全员阵亡在离阵地五十米的地方（459~461）。
// 一周里第 7 百人队“歼灭”了联盟整整一个千人队，格里芬下令优先给 G53 防区补弹药，还派了战地记者潘妮（461~462）。
// 萌新们拿仓库里的军火、厨房的白糖、煤气罐和化肥造了“没良心炮”，十二枚煤气罐火箭打出一轮覆盖；
// 战地佬怕阵地真被啃下来，坏了 3 号方案，亲自上去“收了那帮狗东西”（461~462）。
const MAP = [
  "................", // 0
  "..uuuuuuuuuuuu..", // 1  G53-7 区段战壕(2~13,1)，防炮洞(8,1)
  "................", // 2
  ".........u......", // 3
  "....u...........", // 4
  "........C...u...", // 5  沙丘坡下(8,5)：离阵地一公里
  "..u.............", // 6
  "...........u....", // 7
  "....u...........", // 8
  "................", // 9
  "........C.......", // 10 风暴兵团前线营地(8,10)
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const SLOPE = ax(8, 5);
const CAMP = ax(8, 10);
const DUGOUT = ax(8, 1);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const legionTrench = (col: number): GridBrush =>
  ({ col, row: 1, terrain: "ruins", owner: "legion", structure: { kind: "trench", faction: "legion" } });

const brushes: GridBrush[] = [
  ...terrainBrushes,
  ...[2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13].map(legionTrench),
  { ...site(8, 1, "G53-7号阵地防炮洞", "legion"), ...noIncome, structure: { kind: "bunker", faction: "legion" } },
  { ...site(8, 5, "沙丘坡下（离阵地一公里）", "legion", true), ...noIncome },
  // 后方的雄狮王国军火库源源不断地送来压箱底的老枪：营地每回合都能再拉一车萌新上来
  { ...site(8, 10, "风暴兵团前线营地", "alliance"), incomeCoins: 40, incomeAlloy: 0 },
];
// 沙丘坡以北是军团的戈壁滩，以南是联盟和猎鹰、蜜獾联军的营地
const startOwner = (_col: number, row: number) => (row >= 7 ? "alliance" : "legion");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const clone = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "legion_clone", "legion", col, row, undefined, 1, vet);

// 第 7 百人队：一百余名克隆人士兵蹲在战壕里，十夫长带着小队（459）
const TRENCH = ["g53-tr-1", "g53-tr-2", "g53-tr-3", "g53-tr-4", "g53-tr-5", "g53-tr-6"];
// 整支百人队唯一的一挺重机枪，盖着伪装网（459、461）
const MG = "g53-mg";
const company = [
  hold(clone(TRENCH[0], 3, 1), 0), hold(clone(TRENCH[1], 5, 1), 0), hold(clone(TRENCH[2], 7, 1), 0),
  hold(clone(TRENCH[3], 9, 1), 0), hold(clone(TRENCH[4], 11, 1), 0), hold(clone(TRENCH[5], 13, 1), 0),
  hold(u(MG, "hyena_apc", "legion", 10, 1, undefined, 1, 2), 0),
  hold(u("g53-beaufort", "legion_decurion", "legion", 8, 1), 0),
];
// 沙丘坡下的军团潜听哨
const PICKET = ["g53-pk-1", "g53-pk-2"];
const picket = [hold(clone(PICKET[0], 8, 5), 1), hold(clone(PICKET[1], 9, 4), 1)];
const pickedVeteran = [hold(clone("g53-pk-v1", 7, 4), 1)];
const pickedHardcore = [hold(clone("g53-pk-h1", 9, 5, 2), 1)];

// 风暴兵团的萌新：Beta0.4 版本进来的新人，枪是雄狮王国三十年前的库存，两发能响一枪（460）
const ROOKIES = ["g53-rk-1", "g53-rk-2", "g53-rk-3", "g53-rk-4"];
const rookies = [
  u(ROOKIES[0], "scavenger_militia", "alliance", 6, 9), u(ROOKIES[1], "scavenger_militia", "alliance", 7, 9),
  u(ROOKIES[2], "scavenger_militia", "alliance", 9, 9), u(ROOKIES[3], "scavenger_militia", "alliance", 10, 9),
];
// 八辆“电骡”卡车拉来的一个连（460）
const TRUCKS = ["g53-truck-1", "g53-truck-2", "g53-truck-3", "g53-truck-4"];
const trucks = [
  u(TRUCKS[0], "armed_pickup", "alliance", 5, 10), u(TRUCKS[1], "armed_pickup", "alliance", 11, 10),
  u(TRUCKS[2], "scavenger_militia", "alliance", 6, 10), u(TRUCKS[3], "scavenger_militia", "alliance", 10, 10),
];
// 没良心炮：十几支三角架，钢管笔直朝向军团的阵地（461~462）
const LAUNCHERS = ["g53-gas-1", "g53-gas-2"];
const launchers = [u(LAUNCHERS[0], "mortar_squad", "alliance", 7, 8), u(LAUNCHERS[1], "mortar_squad", "alliance", 9, 8)];
// 格里芬下令优先满足 G53 防区的弹药，千人队匀过来两支小队（461）
const resupply = [hold(clone("g53-rs-1", 4, 1), 0), hold(clone("g53-rs-2", 12, 1), 0)];
// 穿山甲亲自上去“收了那帮狗东西”（462）
const PANGOLIN = "g53-pangolin";
const SORTIE = [PANGOLIN, "g53-so-1", "g53-so-2", "g53-so-3"];
const atSlope = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: SLOPE } });
const sortie = [
  atSlope(u(PANGOLIN, "exo_infantry", "legion", 8, 3, undefined, 1, 3)),
  atSlope(clone(SORTIE[1], 7, 3)), atSlope(clone(SORTIE[2], 9, 3)), atSlope(clone(SORTIE[3], 6, 3)),
];
// 老玩家、硬核：穿山甲带出来的人更多（千人队匀过来的老兵），硬核在老玩家之外再加
const sortieVeteran = [
  atSlope(clone("g53-so-v1", 10, 3, 2)), atSlope(clone("g53-so-v2", 5, 3, 2)), atSlope(clone("g53-so-v3", 11, 3, 2)),
  atSlope(u("g53-so-v4", "exo_infantry", "legion", 8, 2, undefined, 1, 2)),
];
const sortieHardcore = [atSlope(clone("g53-so-h1", 12, 3, 2)), atSlope(clone("g53-so-h2", 4, 3, 2)), atSlope(u("g53-so-h3", "exo_infantry", "legion", 7, 2, undefined, 1, 2))];

const TRENCH_LINE = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((col) => ax(col, 1));

export const STAGE_G53_FEINT_212: ScenarioDef = {
  ...blueprint212("all-212-g53feint"), width: 16, height: 11,
  mapArtOrder: 11,
  hostileFactions: ["legion"],
  factionLabels: { legion: "军团第7百人队（百夫长“穿山甲”）" },
  // 萌新管够：营地能用雄狮王国的旧库存再拉一车人上来
  unlockedUnitIds: ["scavenger_militia"], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 60, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "alliance", "legion", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 1 as const } : t)),
  units: [...company, ...picket, ...rookies, ...launchers],
  difficultyUnits: { veteran: pickedVeteran, hardcore: pickedHardcore },
  objectives: [
    { id: "obj-g53-slope", type: "capture", text: "把煤气罐火箭架到沙丘坡下，天黑时坡下还得在我们手里",
      targetCoords: [SLOPE], afterEventIds: ["evt-g53-dusk"] },
    { id: "obj-g53-mg", type: "eliminate", text: "下次得想办法整个土炮，至少把那挺机枪端掉", targetUnitUids: [MG], optional: true },
  ],
  introDialogues: [
    say("旁白", "212年秋。军团退守3号绿洲，十万步兵铺在几十公里长的战线上，弹药却见了底。"),
    say("旁白", "泉水的计划是先不停地佯攻，等军团露出疲态，再集中装甲在防线上撕开一道口子。"),
    say("旁白", "卧底的战地佬当上了G53-7区段第7百人队的百夫长。整支百人队，只有一挺重机枪。"),
    say("旁白", "第一个冲上去的是负债大眼。一百多人迎着机枪冲锋，没有一个活着回去。"),
    say("负债大眼", "慢慢来，不要着急，以后送死的机会多着呢，下一波该风暴兵团了。（得意）"),
    say("旁白", "风暴兵团刚招了一大批萌新。泉水把带新人上前线的差事，推给了我最黑。"),
    say("quanshui", "让你带着萌新冲，又不是让你跟着萌新一起冲……等他们死完了，你自个儿撤回来不就行了。"),
  ],
  victoryDialogues: [
    say("旁白", "短短一周，穿山甲的第7百人队“歼灭”了联盟足足一个千人队。战壕外的尸体做不了假。"),
    say("旁白", "格里芬下令：务必优先满足G53防区的弹药。千人队的弹药，一车一车地往这边送。"),
    say("旁白", "G53-7号防区的事迹传遍了军团。有人猜，那里是联盟下一阶段进攻的突破口。"),
    say("旁白", "可联盟死咬着G53-7不放，又不肯投入更多兵力。进攻的人，装备一次比一次拉胯。"),
    say("小柒", "主人，感觉您安排在军团的卧底好像有危险诶……要不要我提醒他们一下？"),
    say("chuguang", "不必，随他们去吧。那家伙没那么容易死，战场上手下留情显得太假了。"),
    say("旁白", "穿山甲得到了军功，萌新得到了成长，友军清掉了压箱底的库存，联盟得到了军团的弹药情报。"),
    say("旁白", "G40号防区的弹药，已经匀给了G53。钢铁之心号和骷髅兵团等的，就是这一天。"),
  ],
  events: [
    // 459：负债大眼的一百多人，倒在机枪阵地前
    {
      id: "evt-g53-first", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "戈壁滩上全是空地。没有装甲和炮火掩护，露头的那一刻就注定了结局。"),
        say("旁白", "穿山甲在机枪位上打红了眼。他是卧底，不管干什么，都是为了联盟。"),
      ],
    },
    // 460：八辆“电骡”卡车拉来一个连的萌新；我最黑只带了一把手枪
    {
      id: "evt-g53-rookies", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "八辆“电骡”卡车开到前线。一百二十把老步枪，萌新们抢到手就嗷嗷往车上冲。"),
        say("旁白", "带队的我最黑只拍了拍腰包里的左轮。"),
        say("我最黑", "我这儿有的，步枪你们用着，我用手枪就够了。"),
        say("旁白", "萌新们看他的眼神，就像看一个T0强者。他没说，自己一会儿压根不上。"),
      ],
      spawnUnits: trucks,
    },
    // 461：格里芬下令优先给 G53 防区补弹药
    {
      id: "evt-g53-ammo", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "“G53号防区昨天又歼灭了一支百人队！”消息传回了军团的指挥部。"),
        say("旁白", "格里芬下令优先满足G53防区的弹药，千人队那边匀过来两支小队。"),
      ],
      spawnUnits: resupply,
    },
    // 462：十二枚煤气罐火箭打出一轮覆盖；战地记者潘妮被穿山甲拽倒在地上
    {
      id: "evt-g53-rockets", trigger: "capture", coord: SLOPE,
      dialogues: [
        say("旁白", "十几支三角架立在沙丘坡下。一发校准，十二枚煤气罐火箭打出了火箭炮覆盖的气势。"),
        say("旁白", "“牛逼！这特么才叫打仗好吗？”萌新阿捏挥着拳头。手握棋盘啧了一声：“可惜没什么准头。”"),
        say("旁白", "阵地上，格里芬派来的战地记者潘妮被穿山甲一把拽倒。爆炸声比100mm火炮还响。"),
        say("zhandilao", "煤气罐炸弹，威力确实不小，不过没什么准头……我们也不是头一回遇到了。"),
      ],
      bombard: { coords: TRENCH_LINE, damage: 30, targetFactions: ["legion"] },
    },
    // 462：穿山甲怕阵地真被啃下来，坏了 3 号方案，亲自上去“收了那帮狗东西”
    {
      id: "evt-g53-sortie", trigger: "turn", afterEventIds: ["evt-g53-rockets"],
      dialogues: [
        say("旁白", "这帮新人打上头了，连“饱和火力”都整出来了。战地佬心里慌得一批。"),
        say("旁白", "53号防区不是联盟的重点。现在拿下他的阵地，对战局没有任何帮助，反而会因小失大。"),
        say("zhandilao", "你等我一会儿，我去收了那帮狗东西。"),
        say("旁白", "为了联盟！为了管理者陛下！他捡起步枪和帽子，带着克隆人冲向沙丘坡。"),
      ],
      spawnUnits: sortie,
      difficultySpawns: { veteran: sortieVeteran, hardcore: sortieHardcore },
    },
    {
      id: "evt-g53-dusk", trigger: "turn", turn: 9,
      dialogues: [
        say("旁白", "天快黑了。老玩家把萌新扔在这儿就走了，没有食物、淡水和向导。"),
        say("旁白", "“总之，我们先挖战——”话没说完，入土为安已经把刺刀插上了枪管。"),
      ],
    },
  ],
};

export const G53_UIDS = { TRENCH, MG, PICKET, ROOKIES, TRUCKS, LAUNCHERS, PANGOLIN, SORTIE, SLOPE, CAMP, DUGOUT, TRENCH_LINE };
