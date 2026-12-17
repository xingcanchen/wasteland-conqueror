import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, looksFromMap, withLooks, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 69~71 章：211 年秋，404 号避难所的前哨基地建在菱湖湿地公园的林子里。商人李斯特临走前提醒楚光，
// 出城高架往北有个六七十号人的掠夺者部落，叫血手氏族（69）。中午，运石头的玩家看见十个人牵着三条狗
// 沿出城高架南下；血手氏族十夫长獾带着九个亲族和心腹，朝北门外逃散的居民开枪，往围墙上扔燃烧瓶，
// 正要用炸药破门，林中一声哨响（69）。楚光动员了三十四名预备役：十五杆转轮步枪两人一杆，十五个小队
// 从东门、西门两路杀出向北门包抄，楚光带四名贡献最高的玩家从西门绕到掠夺者的侧后方；獾后撤五十米就
// 被按住，蚊子的“地狱火0.2”喷了一梭子火就自己炸了；第二声哨响，玩家冲锋，獾跪地投降（70）。
// 不到十五分钟，三十四人打成了四十五人；七人受伤、无人阵亡；掠夺者死七、俘三。牛马小队当时在城里打猎，
// 赶回来时战斗已进入尾声（70）。北门的绞架、夏盐的警告、当晚轮胎厂里熊派猹去催写进胜利对白（71）。
// 北边是出城高架和林子，南边是前哨基地：西面靠着菱湖，北墙正中是北门，门外是集市。
const MAP = [
  "FF.FF.F.R.FF.F.F", // 0 出城高架从北边过来
  ".F.F..F.R..F.FF.", // 1
  "F..FF...u..FF..F", // 2 出城高架的桥头(8,2)：掠夺者的侧后方
  ".F..F..F.F..F.F.", // 3 獾后撤集结的林间空地(8,3)
  "F.F.FF.F..F.FF.F", // 4 北门外的林子
  "~.F.....C.....FF", // 5 北门外的集市(8,5)
  "~.uuuuuuCuuuuu.F", // 6 北墙，北门(8,6)
  "~.u.....R....u..", // 7
  "~.C...C..C...C.F", // 8 西门(2,8)、武器店(6,8)、疗养院(9,8)、东门(13,8)
  "~.u..........u.F", // 9
  "~~uuuuuuuuuuuu.F", // 10 南墙
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road", "~": "river" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

// 地图画面：一圈三米高的围墙（北墙、南墙和东西两侧），北门、西门、东门是墙上的门
const LOOKS = {
  ...looksFromMap(MAP, "u", "wall", { rows: [6, 10], cols: [2, 13] }),
  "8,6": "gate", "2,8": "gate", "13,8": "gate",
} as const;

const NORTH_GATE = ax(8, 6);
const MARKET = ax(8, 5);
const BRIDGE = ax(8, 2);
const CLEARING = ax(8, 3);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 三米高的围墙，北门是木门；獾正要用炸药把它破开（69）
  { ...site(8, 6, "前哨基地北门", "alliance", true), ...noIncome },
  // 玩家们在北门口摆摊挂机，门口的木头摊位被打坏了几个（69）
  { ...site(8, 5, "北门外的集市", "alliance"), ...noIncome },
  // 掠夺者是沿着出城高架的废墟南下的；楚光带人从西门绕到他们的侧后方（70）
  { ...site(8, 2, "出城高架的桥头", "raiders", true), ...noIncome },
  // “散开后撤一百米集结！”——只来得及后撤五十米就被按在了地上（69~70）
  { ...site(8, 3, "林间空地", "raiders", true), ...noIncome },
  { ...site(2, 8, "前哨基地西门", "alliance"), ...noIncome },
  { ...site(13, 8, "前哨基地东门", "alliance"), ...noIncome },
  // 夏盐的武器店；疗养院一楼有通往地下避难所的电梯，要管理者授权（69）
  { ...site(6, 8, "夏盐的武器店", "alliance"), ...noIncome },
  { ...site(9, 8, "疗养院", "alliance"), ...noIncome },
];
// 围墙以北是掠夺者压过来的林子，围墙以内归我们
const startOwner = (_col: number, row: number) => (row <= 4 ? "raiders" : "alliance");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });

// 三十四名预备役：十五杆转轮步枪两人一杆，另一人拿弓箭和投掷物在后排；分成十五个小队从东西两门杀出。
// 楚光拎着刚买来的栓动步枪，带四名贡献最高的玩家从西门绕向掠夺者的侧后方（70）
const CHUGUANG = "ng-chuguang";
const militia = (uid: string, col: number, row: number) => u(uid, "scavenger_militia", "alliance", col, row);
const players = [
  u(CHUGUANG, "scavenger_militia", "alliance", 3, 7, "chuguang"),
  militia("ng-west-1", 3, 9), militia("ng-west-2", 4, 8),
  militia("ng-east-1", 12, 7), militia("ng-east-2", 12, 9),
];

// 獾的十人队：十夫长獾和九个亲族、心腹，铁管步枪、转轮步枪和霰弹枪，牵着三条猎犬（69）
const HUAN = "ng-huan";
const KIN = ["ng-kin-1", "ng-kin-2", "ng-kin-3"];
const raider = (uid: string, col: number, row: number, vet: 0 | 1 | 2 = 1, hp = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, hp, vet);
// 哨声一响就后撤集结，被压在林间空地周围
const huanSquad = [
  hold({ ...raider(HUAN, 8, 4, 2), morale: "high" as const }, 1, CLEARING),
  hold(raider(KIN[0], 7, 4), 1, CLEARING),
  hold(raider(KIN[1], 9, 4), 1, CLEARING),
  hold(raider(KIN[2], 9, 3), 1, CLEARING),
];
// 难度：老玩家多一个守桥头的、一个带伤的新兵；硬核多两个守桥头的老兵；都另有一个直扑北门（原著只有十个人，这是难度层面的加码）
const VETERAN_ONLY = ["ng-vo-1", "ng-vo-2", "ng-vo-3"];
const HARDCORE = ["ng-h-1", "ng-h-2", "ng-h-3"];
const LAJIJUN = "ng-lajijun";

export const STAGE_NORTH_GATE_211: ScenarioDef = {
  ...blueprint212("all-211-northgate"), width: 16, height: 11,
  // 菱湖湿地公园：和血手之乱是同一片林子
  mapArtOrder: 1,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "血手氏族 · 獾的十人队" },
  // 前哨基地门口的一场遭遇战：不征兵、不复活，掠夺者也只来了这一队
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["chuguang", "lajijun"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: withLooks(buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner), LOOKS),
  units: [...players, ...huanSquad],
  difficultyUnits: {
    veteranOnly: [
      hold(raider(VETERAN_ONLY[0], 9, 2), 1, BRIDGE),
      hold(raider(VETERAN_ONLY[1], 7, 2, 0, 0.9), 1, BRIDGE),
      charge(raider(VETERAN_ONLY[2], 11, 4), NORTH_GATE),
    ],
    hardcore: [
      hold(raider(HARDCORE[0], 7, 2, 2), 1, BRIDGE),
      hold(raider(HARDCORE[1], 9, 2, 2), 1, BRIDGE),
      charge(raider(HARDCORE[2], 11, 4), NORTH_GATE),
    ],
  },
  objectives: [
    { id: "obj-ng-gate", type: "survive", wholeBattle: true, text: "北门不能丢（失守即失败）", targetCoords: [NORTH_GATE] },
    { id: "obj-ng-bridge", type: "capture", text: "从西门绕到掠夺者的侧后方：占住出城高架的桥头", targetCoords: [BRIDGE] },
    { id: "obj-ng-clearing", type: "capture", text: "蚊子的火点着林子之后，冲进林间空地", targetCoords: [CLEARING],
      afterEventIds: ["evt-ng-wenzi"] },
    { id: "obj-ng-kin", type: "eliminate", text: "獾投降之前，打掉他的亲族小队",
      targetUnitUids: [...KIN, ...VETERAN_ONLY, ...HARDCORE], optional: true },
    { id: "obj-ng-market", type: "capture", text: "夺回北门外被打烂的集市", targetCoords: [MARKET], optional: true },
  ],
  introDialogues: [
    say("旁白", "211年秋，404号避难所在菱湖湿地公园的林子里建起了前哨基地，玩家们白天砍树、打猎、摆摊。"),
    say("旁白", "商人李斯特带着商队临走前，又想起了什么。"),
    say("李斯特", "对了，我听说出城高架往北有个掠夺者部落，好像是叫血手氏族，有那么六七十号人。"),
    say("李斯特", "在这里安家可不是个好主意……总之小心为妙。后会有期！"),
    say("旁白", "中午，从工地运石头的几名玩家丢下矿车躲到路边，看着一伙人沿出城高架的废墟往南走来。"),
    say("工地少年与砖", "十个人，还牵着三条狗……我总感觉他们不像是善茬。"),
    say("bianyuan", "我也是这感觉……他们有点儿像掠夺者。"),
    say("旁白", "有玩家小声嘀咕：“淦，真刷攻城事件了？！狗策划在论坛买房了？？”"),
    say("负债大眼", "老砖，你去报信。汇报有价值情报是有奖励的，你忘了吗？"),
    say("工地少年与砖", "掠夺者！有掠夺者攻过来了！"),
    say("chuguang", "让前哨基地附近所有居民回来！快去！"),
    say("旁白", "楚光把打瞌睡的夏盐扛到疗养院电梯旁，放了下来。"),
    say("chuguang", "一会儿要是打到门口，你就进电梯里等着……如果我没有来，你也别出声，安静藏着。"),
    say("旁白", "话音未落，远处传来啪的一声枪响，紧接着又是两声。"),
  ],
  victoryDialogues: [
    say("旁白", "战斗不到十五分钟就结束了。附近的玩家不断赶来，参战人数从三十四人涨到了四十五人。"),
    say("旁白", "七名玩家受伤，一个没死。十个掠夺者当场打死五个，两个重伤咽了气，三个被俘。"),
    say("旁白", "这一仗打掉两百多发子弹，抵得上一次贸易的量。缴获里有十条枪，还有两支脏兮兮的针管——兴奋剂。"),
    say("旁白", "牛马小队当时在城里打猎，听到枪声赶回来时，战斗已经进入尾声。"),
    say("fangchang", "尊敬的管理者大人，北部的掠夺者已经发现了我们，我的建议是乘胜追击！"),
    say("chuguang", "我们现在还不具备主动出击的条件。"),
    say("chuguang", "目前我们的策略仍然是以防守为主，骚扰为辅。"),
    say("chuguang", "我有一股强烈的预感，即将到来的大雪将为我们提供一个完美的契机。"),
    say("chuguang", "诸位，战争已经开始了！"),
    say("旁白", "北门前立起了绞架。獾站在板凳上苦苦求饶。"),
    say("獾", "求求你，不要杀我，你想知道什么我都告诉你了，你说了会放过我的！"),
    say("chuguang", "去地狱忏悔吧。"),
    say("獾", "你这个人渣！骗子！等着吧，首领会为我复仇，他会将你吊死在路灯上……"),
    say("旁白", "懒得听废话的楚光，一脚踹倒了板凳。"),
    say("xiayan", "你最好小心点，这次来的人可能不多，但他们并没有表面上看起来那么弱。"),
    say("旁白", "夏盐接着说：有个商人雇了二十名佣兵去找血手氏族报仇，只逃回来一个，还断了条胳膊。"),
    say("旁白", "当晚，废弃轮胎厂。血手氏族的首领熊斜靠在椅子上，看着匍匐在台阶下的男人。"),
    say("xiong", "獾那边的情况怎么样了，战利品都押回来了么？"),
    say("旁白", "——还没有消息。"),
    say("旁白", "熊让台阶下的猹派人去催，心里犯嘀咕：三十人的幸存者据点，怎么折腾了这么久还没回来？"),
  ],
  events: [
    // 69：獾的十人队压到北门外，朝逃散的居民开枪，燃烧瓶落满围墙上的掩体，正要用炸药破门
    {
      id: "evt-ng-raid", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "獾的十人队散成一列压向北门，边嚷边朝逃散的居民开枪。门口的木头摊位被打坏了几个。"),
        say("旁白", "獾是血手氏族的十夫长，手下九人大多是他的亲族和心腹。有个瘦高的手下怪笑：“看来进去有乐子找了！”"),
        say("旁白", "燃烧瓶接连砸在三米高的围墙上，掩体后却空无一人。獾见状，正要让手下用炸药破开木门。"),
        say("chuguang", "各小队注意，你们面对的是这片废土上最穷凶恶极之徒，不必手下留情！"),
        say("旁白", "三十名玩家两人一杆转轮步枪，搭档拿弓箭和投掷物，分成十五队从东西两门杀出，约好以哨声为号。"),
        say("旁白", "楚光拎着刚买来的栓动步枪，带四名贡献最高的玩家从西门出去，绕向掠夺者的侧后方。"),
      ],
      seizeTiles: { coords: [MARKET], faction: "raiders" },
    },
    // 69~70：林中一声哨响，枪声从两侧炸开；獾下令后撤一百米集结，只退了五十米就被按住
    {
      id: "evt-ng-whistle", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "林中响起一声尖锐的哨声。几乎同时，密集的枪声从两侧炸开，子弹贴着头皮乱飞。"),
        say("chuguang", "自由开火！重复一遍，自由开火！打到他们跪在地上求饶！"),
        { ...say("旁白", "獾赶紧卧倒在树桩后，声嘶力竭地呐喊。"), ifAlive: [HUAN] },
        { ...say("獾", "全体隐蔽！散开后撤一百米集结！！快！！！"), ifAlive: [HUAN] },
        say("旁白", "玩家们互相喊：“拉枪线，别站着不动打！现在是中午，他们逆光！”“左侧包抄，右侧打烟！”"),
        say("旁白", "“你喊这么大声不怕被听见？”“听个屁，他们又听不懂！”“卧槽，好有道理！”"),
        say("旁白", "掠夺者只来得及后撤五十米，就被死死按在掩体后面：“他们到底有多少人？？？”"),
      ],
      bombard: { coords: [], damage: 15, targetUnitUids: [HUAN, ...KIN] },
    },
    // 70：枪声朝着侧后方移动，獾意识到要被三面围住，给铁管步枪装上了刺刀
    {
      id: "evt-ng-flank", trigger: "capture", coord: BRIDGE,
      dialogues: [
        say("旁白", "枪声明显朝着掠夺者的侧后方移动，越来越近。再不杀出去，他们就要被三面围住。"),
        say("旁白", "掠夺者乱喊：“敌人在我们的两翼！他们在试图包围我们！”“就这些懦夫们，还敢包围我们？！”"),
        { ...say("旁白", "獾双目赤红，咬紧牙关，给手中的铁管步枪装上了刺刀。"), ifAlive: [HUAN] },
        { ...say("獾", "草！跟他们拼了！"), ifAlive: [HUAN] },
      ],
    },
    // 70：蚊子的“地狱火0.2”喷了一梭子火，引燃枯枝落叶，随后自己炸了
    {
      id: "evt-ng-wenzi", trigger: "turn", afterEventIds: ["evt-ng-flank"],
      dialogues: [
        say("旁白", "不远处的掩体后，有人架起一只用木桶和铁管拼成的大喷壶，喷口对准了掠夺者。"),
        say("wenzi", "哈哈哈哈！感受老子的火热吧！"),
        say("旁白", "火蛇喷进掠夺者阵地中央，点着了周围的枯枝落叶。浓烟滚滚，熏得他们几乎无法瞄准。"),
        say("旁白", "蚊子的“地狱火0.2”只喷了一梭子，火就顺着燃料烧了回去。他扔下喷火器撒腿就跑，身后轰的一声。"),
      ],
      bombard: { coords: [CLEARING, ax(7, 3), ax(9, 3), ax(8, 4), ax(9, 4), ax(7, 2), ax(8, 2)], damage: 35, targetFactions: ["raiders"] },
    },
    // 70：听到枪声，附近的玩家不断赶来，很有默契地加入围剿；垃圾君也在里面
    {
      id: "evt-ng-more", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "听到基地这边的枪声，附近的玩家不断赶来，很有默契地加入了对掠夺者的围剿。"),
        say("旁白", "人群里还有一条绿皮大蜥蜴——垃圾君。"),
      ],
      spawnUnits: [
        militia("ng-more-1", 1, 6),
        militia("ng-more-2", 14, 5),
        u(LAJIJUN, "scavenger_militia", "alliance", 14, 7, "lajijun"),
      ],
    },
    // 70：第二声哨响，玩家冲出掩体；三条猎犬一死一跑一被打死，獾丢下武器跪地投降
    {
      id: "evt-ng-charge", trigger: "capture", coord: CLEARING, afterEventIds: ["evt-ng-wenzi"],
      dialogues: [
        say("旁白", "响亮的哨声再度吹响。玩家们嗷嗷叫着冲出掩体，拿着标枪、斧头甚至砖头杀进了浓烟。"),
        { ...say("旁白", "三条猎犬，一条被垃圾君咬死，一条直接被它吓跑，另一条逃窜时被乱枪打死。"), ifAlive: [LAJIJUN] },
        { ...say("旁白", "獾颤抖着丢下武器，跪在地上举起双手。"), ifAlive: [HUAN] },
        { ...say("獾", "住手！我求求你们！我们投降！"), ifAlive: [HUAN] },
        { ...say("旁白", "剩下的掠夺者颤抖着丢下武器，跪在地上举起了双手。"), ifDead: [HUAN] },
      ],
      surrenderFactions: ["raiders"],
    },
  ],
};

export const NORTH_GATE_UIDS = { CHUGUANG, HUAN, KIN, VETERAN_ONLY, HARDCORE, LAJIJUN };
