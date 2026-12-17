import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 317~318 章：212 年四月，勇士行动之后。
// 317：松林峪那边，死亡兵团趁迫击炮刚停冲上北侧高地，把熊牙派来挖战壕的两百多人赶下山，埋了炸药，连铲子、推车和麻袋都没收了。
// 曙光城北的武器试验场：串联破甲弹打了十二发才打穿一辆报废的征服者十号的侧面；地精科技的二号装备“弹簧刀”自杀式无人机，
// 十五公斤的负载，一头扎到混凝土靶子底下，把整座工事从地上顶了起来。楚光订了一百架。
// 318：一周过去。火炬教会的使徒乌伦带着外骨骼小队追杀伞兵，发现“三天前被他杀掉的人，今天他又见着了”。
// 白给带狙三个人在北边用 RPG 端哨所，牵制增援；蚊子的 W-2 挂着一架弹簧刀飞到头顶，控制权交给狂风。
// 强人所难（一米长的肥老鼠）钻进去确认：坦克还停在地下车库的东北角，旁边多了两辆改装过的防空卡车。
// 城南电视台旧址：三栋楼加一座双层地下车库，两三百名掠夺者，百夫长“风吼”。凌晨十二点到十二点半换班前最松懈。
// 夜十用装了消音器的半自动打掉正门和瞭望塔上的哨兵；老白和方长翻墙进去，从门卫室拿到钥匙，
// 在西侧楼地下的弹药库里放好延时炸药撤出来；狂风的无人机冲进车库，钻到坦克底盘下面引爆；
// 被炸懵的掠夺者冲向弹药库的时候，整个西侧楼被炸上了天。
// 这一关：先占下西侧楼（放炸药），再肃清车库入口（给无人机让路）——炸药没放好之前，无人机只在头顶盘旋；
// 无人机炸掉坦克的下一个回合，弹药库殉爆。坦克和防空卡车停在车库深处，不动，也不是要打的目标。
// 老玩家档：开局多两队岗哨，换班回来的、千夫长派来的各多两队，冲向弹药库的多一队；
// 硬核少带一名将领、敌军更耐打，换班回来的不再多加（制作人定“少一队”；模拟默认胜率一成二五，老玩家三成七五）。
const MAP = [
  "u.u..R..u..u.R.u", // 0
  ".u...R.u...u.R..", // 1
  "u..u.R....u..R.u", // 2
  "RRRRRRRRRRRRRRRR", // 3 电视台北侧的大街：换班的巡逻队从这儿回来
  "u.u.R.C..C..u.u.", // 4 (6,4) 西侧楼 · 地下弹药库；(9,4) 主楼 · 营房
  ".u..R..u...uC.R.", // 5 (12,5) 东侧楼
  "u...R.u..C..u.R.", // 6 (9,6) 正门 · 门卫室；(14,6) 车库深处的坦克
  ".u..R......C..R.", // 7 (11,7) 地下车库入口
  "RRRRRRRRRRRRRRRR", // 8 南侧的街
  "u.u..u.u..u.u..u", // 9 夜十趴在这排楼的楼顶
  ".u.u..u..u..u.u.", // 10 小巷：老白他们从这儿出发
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const WEST = ax(6, 4);
const MAIN = ax(9, 4);
const EAST = ax(12, 5);
const GATEHOUSE = ax(9, 6);
const GARAGE = ax(11, 7);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 318：弹药库在西侧楼的地下一层，铁门锁得严严实实
  { ...site(6, 4, "电视台西侧楼 · 地下弹药库", "raiders", true), ...noIncome },
  // 318：掠夺者的营房在主楼
  { ...site(9, 4, "电视台主楼 · 营房", "raiders"), ...noIncome, structure: { kind: "bunker", faction: "raiders" } },
  { ...site(12, 5, "电视台东侧楼", "raiders"), ...noIncome },
  // 318：唯一一把钥匙放在门卫室的抽屉里
  { ...site(9, 6, "正门 · 门卫室", "raiders"), ...noIncome },
  // 318：最东侧的双层地下车库，东北角停着一辆正在检修的征服者十号
  { ...site(11, 7, "地下车库入口", "raiders", true), ...noIncome },
];
// 电视台和周围的街区都是牙氏族的
const startOwner = () => "raiders" as const;

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const march = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
// 一周下来回收了十六只空投箱：LD-47、火箭筒、迫击炮都有了，外骨骼还是没有
const squad = (uid: string, col: number, row: number, generalId?: string, vet: 1 | 2 | 3 = 2) =>
  u(uid, "graycoat_infantry", "alliance", col, row, generalId, 1, vet);

const LAOBAI = "sb-laobai";
const FANGCHANG = "sb-fangchang";
const YESHI = "sb-yeshi";
const KUANGFENG = "sb-kuangfeng";
const raiders = [
  // 老白带着方长沿漆黑的街道摸向电视台
  squad(LAOBAI, 5, 10, "laobai"),
  squad(FANGCHANG, 4, 9, "fangchang"),
  // 夜十匍匐在楼顶，用装着简易消音器的 LD-47j 半自动
  squad(YESHI, 7, 9, "yeshi"),
  // 狂风戴着耳机坐在小巷里，意识连在天上的无人机上
  squad(KUANGFENG, 6, 10, "kuangfeng"),
  squad("sb-squad-1", 3, 10),
  squad("sb-squad-2", 8, 10),
  u("sb-mortar", "mortar_squad", "alliance", 4, 10),
];

// 318：正门和木质瞭望塔上的两名哨兵，被夜十先打掉
const SENTRIES = ["sb-sentry-gate", "sb-sentry-tower"];
// 西侧楼：门口的守卫，加上楼两边的岗
const DEPOT_GUARDS = ["sb-depot-door", "sb-depot-n", "sb-depot-s"];
// 地下车库的东北角：检修中的征服者十号和白天刚开进去的两辆防空卡车
const TANK = "sb-tank";
const WRECKS = [TANK, "sb-aa-1", "sb-aa-2"];
const GARAGE_GUARDS = ["sb-garage-1", "sb-garage-2"];
const garrison = [
  hold(mob(SENTRIES[0], 9, 6), 0),
  hold(mob(SENTRIES[1], 7, 7), 0),
  hold(mob(DEPOT_GUARDS[0], 6, 4, 2), 0),
  hold(mob(DEPOT_GUARDS[1], 6, 3), 0),
  hold(mob(DEPOT_GUARDS[2], 6, 5), 0),
  // 主楼里是睡着的营房：惊动了才出来
  hold(mob("sb-main-1", 9, 4, 2), 1),
  hold(mob("sb-main-2", 10, 4), 1),
  hold(mob("sb-east-1", 12, 5), 1),
  hold(mob(GARAGE_GUARDS[0], 11, 7, 2), 0),
  hold(mob(GARAGE_GUARDS[1], 10, 7), 0),
  // 营地里巡逻的哨兵：老白和方长一路解决了五个
  hold(mob("sb-walk-1", 7, 5), 2),
  hold(mob("sb-walk-2", 10, 6), 2),
  // 车库深处：离入口三格，停着不动
  hold(u(TANK, "conqueror_10", "raiders", 14, 6, undefined, 0.6), 0),
  hold(u(WRECKS[1], "armed_pickup", "raiders", 14, 7), 0),
  hold(u(WRECKS[2], "armed_pickup", "raiders", 15, 6), 0),
];
const extraGuards = {
  veteranOnly: [hold(mob("sb-vo-1", 8, 5, 2), 1), hold(mob("sb-vo-2", 10, 8), 1)],
  hardcore: [hold(mob("sb-h-1", 8, 5, 2), 1), hold(mob("sb-h-2", 10, 8), 1)],
};
// 318：被北边的信号弹和枪声调走的人
const DRAWN_OFF = ["sb-main-2", "sb-east-1"];

// 换班回来的巡逻队；再晚，南部城区的千夫长也派人来了
const relief = [march(mob("sb-relief-1", 5, 3, 2), WEST), march(mob("sb-relief-2", 13, 3, 2), GARAGE)];
const reliefVeteran = [march(mob("sb-relief-v1", 0, 3, 2), WEST), march(mob("sb-relief-v2", 15, 8, 2), GARAGE)];
const reliefHardcore: typeof relief = [];
const sweep = [march(mob("sb-sweep-1", 0, 8, 2), WEST), march(mob("sb-sweep-2", 15, 3, 2), GARAGE)];
const sweepVeteran = [march(mob("sb-sweep-v1", 5, 0, 3), WEST), march(mob("sb-sweep-v2", 13, 0, 3), GARAGE)];
const sweepHardcore = [march(mob("sb-sweep-h1", 5, 0, 3), WEST), march(mob("sb-sweep-h2", 13, 0, 3), GARAGE)];
// 318：被炸懵的掠夺者来不及穿衣服就冲出主楼的营房，一群人奔向弹药库
const RUSH = ["sb-rush-1", "sb-rush-2"];
const rush = [march(mob(RUSH[0], 8, 4), WEST), march(mob(RUSH[1], 8, 5), WEST)];
const RUSH_VETERAN = ["sb-rush-v1"];
const RUSH_HARDCORE = ["sb-rush-h1"];
const rushVeteran = [march(mob(RUSH_VETERAN[0], 8, 3, 2), WEST)];
const rushHardcore = [march(mob(RUSH_HARDCORE[0], 8, 3, 2), WEST)];
const ALL_RUSH = [...RUSH, ...RUSH_VETERAN, ...RUSH_HARDCORE];

// 318：整个西侧楼都仿佛被炸飞了出去
const BLAST = [ax(6, 4), ax(5, 4), ax(7, 4), ax(6, 3), ax(7, 3), ax(6, 5), ax(5, 5), ax(5, 3), ax(7, 5)];

export const STAGE_SWITCHBLADE_212: ScenarioDef = {
  ...blueprint212("all-212-switchblade"), width: 16, height: 11,
  // 西洲市城区：和「西洲曙光」同一座城，用同一套画面
  mapArtOrder: 7,
  mapLight: "night",
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落牙氏族 · 百夫长“风吼”的电视台营地" },
  // 敌后游击：不能征兵，阵亡的玩家三天后才能再跳下来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "yeshi", "fangchang", "kuangfeng"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner),
  units: [...raiders, ...garrison],
  difficultyUnits: extraGuards,
  objectives: [
    { id: "obj-sb-depot", type: "capture", text: "摸进西侧楼，在地下的弹药库里放好炸药；起爆前别让他们把楼夺回去", targetCoords: [WEST] },
    { id: "obj-sb-garage", type: "capture", text: "肃清地下车库的入口，给弹簧刀让出一条路", targetCoords: [GARAGE] },
    { id: "obj-sb-blast", type: "eliminate", text: "炸药放好、弹簧刀炸掉坦克之后，撑到弹药库殉爆", targetUnitUids: ALL_RUSH,
      afterEventIds: ["evt-sb-blast"] },
    { id: "obj-sb-key", type: "capture", text: "摸进门卫室，拿走弹药库的钥匙", targetCoords: [GATEHOUSE], optional: true },
  ],
  introDialogues: [
    say("旁白", "松林峪北侧高地。迫击炮刚停，死亡兵团就踩着冒烟的弹坑冲上去，把挖战壕的两百多掠夺者赶下了山。"),
    say("bianyuan", "还需要说啥？埋炸药啊！"),
    say("bianyuan", "对了，把他们扔下的步枪、铲子、运土方的推车、还有装土的麻袋都带回去，咱给他们没收了！"),
    say("旁白", "曙光城北武器试验场。无后坐力炮的串联破甲弹打了足足十二发，才打穿报废征服者十号坦克的侧面。"),
    say("瓦努斯", "单纯讨论装甲厚度没有意义，破甲弹的金属射流根本破不了第二层。"),
    say("wenzi", "这是我们地精科技为征服坦克打造的二号装备——‘弹簧刀’自杀式无人机！"),
    say("旁白", "六旋翼，十五公斤负载。它贴地钻进混凝土坦克靶子底下，把整座工事从地上顶起，炸得四分五裂。"),
    say("chuguang", "哪怕是10架无人机去换他们一辆坦克。也绝对是我们更赚！"),
    say("旁白", "西洲市连日遭袭。火炬教会的乌伦一周里击毙了至少十一个伞兵。可三天前被他杀掉的人，今天他又见着了。"),
    say("乌伦", "……是双胞胎吗？"),
    say("旁白", "燃烧兵团今晚的任务：炸毁城南电视台的弹药库；用实验型弹簧刀摧毁一辆征服者十号，并给残骸拍照。"),
    say("旁白", "电视台旧址驻着两三百名掠夺者。弹药库在西侧楼地下，地下车库里检修着坦克。十二点到十二点半最松懈。"),
    say("旁白", "一只一米长的肥老鼠从巷子那头窜出来，直起身子。他是玩家强人所难，刚潜进车库探过。"),
    say("强人所难", "我去确认过了！坦克还停在地下车库的东北角，位置没有变！"),
    say("强人所难", "旁边有两辆改装过的防空卡车，估计是白天刚开进去的！"),
    say("laobai", "谢了兄弟。"),
    say("laobai", "准备行动！"),
  ],
  victoryDialogues: [
    say("旁白", "站在废墟里的百夫长想到金牙的那些刑罚，颤抖着拔出手枪，把枪眼塞进了嘴里。"),
    { ...say("yeshi", "这威力也忒猛了！"), ifAlive: [YESHI] },
    say("旁白", "肥老鼠强人所难钻进爆炸的废墟，拍回了照片：坦克底盘明显变形，两对负重轮从车体上脱落。"),
    say("旁白", "金牙暴跳如雷，派出整整五支千人队，并严令南城的千夫长：月底前肃清不了伞兵，就削成人棍喂螃蟹。"),
    say("旁白", "巡逻队从十人队变成了百人队，逐楼逐栋地搜。玩家们一点儿不慌：“说明他们急了啊！”"),
    say("旁白", "废弃商场里的行动基地不安全了。各小队化整为零，八人一队，四人一组，散进废墟、小巷和地下交通网。"),
    say("旁白", "两天后，曙光城的作战会议。"),
    say("chuguang", "两个好消息！"),
    say("chuguang", "实践证明，十五公斤战斗部对征服者十号坦克底盘的毁伤效果是足够的！"),
    say("瓦努斯", "这是两个消息？"),
    say("chuguang", "算一个。第二个消息……我认为的好消息。"),
    say("旁白", "嚼骨部落增派了更多士兵开赴前线，在距离松林峪五公里的山坳里挖了防爆洞和载具掩体。"),
    say("chuguang", "保守估计，那里有五千人！"),
    say("瓦努斯", "很像是第21万人队的作战风格……指挥官八成是迪隆。"),
    say("chuguang", "我们会在松林峪阻击牙氏族的装甲部队。"),
    say("chuguang", "那里就是他们的坟墓！"),
  ],
  events: [
    // 318：北边的牵制；弹簧刀移交；夜十打掉两名哨兵
    {
      id: "evt-sb-open", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "北部城区，白给带狙三人一发RPG轰在路障上，替南边牵制增援。岗哨里朝天升起一发绿色信号弹。"),
        say("wenzi", "喂喂喂，这里是蚊子，收到请回答！"),
        { ...say("laobai", "……燃烧兵团收到，我是老白……我们已经抵达目标位置，随时可以开始行动。"), ifAlive: [LAOBAI] },
        say("wenzi", "……无人机正在上线，控制权移交完毕，祝你们玩的开心！"),
        { ...say("kuangfeng", "……连上了。"), ifAlive: [KUANGFENG] },
      ],
    },
    // 单独一条：战报里把两名哨兵记在夜十那两枪上，而不是北边的 RPG
    {
      id: "evt-sb-sentries", trigger: "turn", turn: 1,
      dialogues: [
        { ...say("旁白", "夜十趴在楼顶，装了消音器的半自动响了两声。正门和瞭望塔上的哨兵一声没吭地倒了。"), ifAlive: [YESHI] },
        { ...say("旁白", "楼顶上，装了消音器的半自动响了两声。正门和瞭望塔上的哨兵一声没吭地倒了。"), ifDead: [YESHI] },
      ],
      bombard: { coords: [], damage: 400, targetUnitUids: SENTRIES },
    },
    // 318：北边的动静牵制了增援
    {
      id: "evt-sb-drawn", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "北边满天都是信号弹，到处都是拉闸的警报声。电视台里一部分掠夺者被调走，坐卡车往北增援。"),
      ],
      withdrawUnitUids: DRAWN_OFF,
      withdrawLog: "{n} 支队伍被北边的枪声调走了",
    },
    // 318：门卫室的钥匙
    {
      id: "evt-sb-key", trigger: "capture", coord: GATEHOUSE,
      dialogues: [
        say("旁白", "门卫趴在桌上睡着了。静步，背刺；抽屉里就是弹药库唯一的一把钥匙。"),
        say("旁白", "有了钥匙就不必硬砸铁门闹出动静。西侧楼门口的哨兵，也在无声的偷袭里倒下了。"),
      ],
      bombard: { coords: [], damage: 400, targetUnitUids: [DEPOT_GUARDS[0]] },
    },
    // 318：弹药库里
    {
      id: "evt-sb-plant", trigger: "capture", coord: WEST,
      dialogues: [
        say("旁白", "西侧楼的地下一层。上千支开膛者步枪像烧火棍似的靠在墙边，整箱整捆的弹药堆满了房间。"),
        { ...say("laobai", "这群土匪们的日子过的还挺滋润。"), ifAlive: [LAOBAI] },
        { ...say("fangchang", "……妈耶，这儿连100mm炮弹都有。"), ifAlive: [FANGCHANG] },
        { ...say("fangchang", "可惜了，要是能偷出去就好了！"), ifAlive: [FANGCHANG] },
        // 这句是回方长的：方长不在就不播
        { ...say("laobai", "哈哈，别想了，你当这游戏还有储物空间呢……赶紧干活吧，速战速决。"), ifAlive: [LAOBAI, FANGCHANG] },
        say("旁白", "混合炸药塞到弹药箱下面，延时引信设好了。趁敌营还没被惊动，接下来看无人机的。"),
      ],
    },
    // 车库入口先到手、炸药还没放好：无人机先等着
    {
      id: "evt-sb-clear", trigger: "capture", coord: GARAGE, unlessEventIds: ["evt-sb-plant"],
      dialogues: [
        say("旁白", "车库入口肃清了，弹簧刀还在头顶盘旋。先炸车库会惊动全营，得等弹药库那边放好延时炸药。"),
      ],
    },
    // 318：确认队友已经撤出、通往车库的路也肃清了，弹簧刀才俯冲；被炸懵的人冲向弹药库
    {
      id: "evt-sb-drone", trigger: "capture", coord: GARAGE, afterEventIds: ["evt-sb-plant"],
      dialogues: [
        { ...say("旁白", "炸药放好了，通往车库的路也肃清了。狂风闭上眼，弹簧刀压低高度，呼啸着冲进了地下车库的入口。"), ifAlive: [KUANGFENG] },
        { ...say("旁白", "炸药放好了，通往车库的路也肃清了。天上的弹簧刀压低高度，呼啸着冲进了地下车库的入口。"), ifDead: [KUANGFENG] },
        say("旁白", "它贴着地面钻到坦克的底盘下方。十五公斤的战斗部瞬间爆炸，威力堪比两枚155mm。"),
        say("旁白", "几十吨的坦克当场报废，旁边两辆防空卡车一并成了碎渣，四分之一的车库塌了下去。"),
        say("旁白", "整个营地的掠夺者都被炸懵了，来不及穿衣服就冲出主楼的营房。一群人奔向弹药库。"),
      ],
      bombard: { coords: [], damage: 800, targetUnitUids: WRECKS },
      spawnUnits: rush,
      difficultySpawns: { veteranOnly: rushVeteran, hardcore: rushHardcore },
    },
    // 换班的巡逻队回来了
    {
      id: "evt-sb-relief", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "十二点半。换班的巡逻队沿着北边的大街走了回来。"),
      ],
      spawnUnits: relief,
      difficultySpawns: { veteranOnly: reliefVeteran, hardcore: reliefHardcore },
    },
    {
      id: "evt-sb-sweep", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "负责南部城区的千夫长被惊动了。更多的卡车从两头的街上开了过来。"),
      ],
      spawnUnits: sweep,
      difficultySpawns: { veteranOnly: sweepVeteran, hardcore: sweepHardcore },
    },
    // 318：弹药库殉爆
    {
      id: "evt-sb-blast", trigger: "turn", afterEventIds: ["evt-sb-drone"],
      dialogues: [
        say("旁白", "没等他们跑到门卫室，火光已在眼前点亮。这一波爆炸的威力是上一波的数倍，整个西侧楼仿佛被炸飞出去。"),
        say("旁白", "殉爆的弹药如同鞭炮一样炸响，被冲击波抛上了天，将一片黑夜点成了白昼。"),
      ],
      bombard: { coords: BLAST, damage: 600, targetFactions: ["raiders"], targetUnitUids: ALL_RUSH },
    },
  ],
};

export const SWITCHBLADE_UIDS = { LAOBAI, FANGCHANG, YESHI, KUANGFENG, SENTRIES, DEPOT_GUARDS, TANK, WRECKS, GARAGE_GUARDS, DRAWN_OFF, RUSH, ALL_RUSH };
export const SWITCHBLADE_COORDS = { WEST, MAIN, EAST, GATEHOUSE, GARAGE, BLAST };
