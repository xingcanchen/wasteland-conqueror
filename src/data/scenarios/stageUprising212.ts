import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 541~546 章：212 年冬，巨石城的筹码一天比一天不值钱，工友会的斯伯格被抓进内城、生死不明。
// 大雪里工人和市民堵满了主干道，第一千人队的千夫长伟伦下令开枪，部下们把枪口抬高了一寸，
// 第一千人队随后失去消息、倒戈，伟伦躲进了外城的仓库（541、543、546）。
// 第二千人队的百夫长乔伊奉命去找走丢的艾丽莎（墨尔文家的小女儿），却看见她张开双臂挡在“暴徒”前面，
// 他关上了步枪的保险，带着部下和工友会站在了一起，占领了巨石城之声的广播，宣布起义纲领（542~544）。
// 房明炸掉了巨石大厦；第二、第三、第四千人队也陆续哗变（543）。城门口的民兵卖起了制服，佣兵趁火打劫（543）。
// 留在城里的两百多玩家没有只看热闹：看见搞事情的佣兵、掠夺者就出手（546）。老白和狂风回来时，起义已经赢了，
// 他们的新任务是救助内城里的幸存者（543）。
// 北边是紧闭的内城大门，南边是巨壁的城门口和玩家住的远方之风大酒店；主干道从中间穿过。
const MAP = [
  "uuuuuuu.uuuuuuuu", // 0  内城大门(7,0)
  "u.C..u.R.u..C..u", // 1  靠近内城的公寓（西）(2,1)、（东）(12,1)
  "..u..u.R..u..u..", // 2
  "u..u...R...u..u.", // 3  第一千人队挡在主干道上
  ".u..u..R..u.u...", // 4
  "..u...uR...uC.u.", // 5  巨石城之声报社(12,5)
  "u...u..R..u....u", // 6  工友会的队伍
  "..u..u.R.u..u...", // 7
  ".C.u...R...u..C.", // 8  远方之风大酒店(1,8)、外城仓库(14,8)
  "u..u..uR.u..u..u", // 9
  "...u...R...u....", // 10 巨壁的城门口
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", R: "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const GATE = ax(7, 0);
const FLAT_W = ax(2, 1);
const FLAT_E = ax(12, 1);
const RADIO = ax(12, 5);
const HOTEL = ax(1, 8);
const WAREHOUSE = ax(14, 8);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 1507 名持黑卡的居民躲在里面
  { ...site(7, 0, "内城大门（紧闭）", "townguard"), ...noIncome },
  { ...site(2, 1, "靠近内城的公寓（西）", "townguard"), ...noIncome },
  { ...site(12, 1, "靠近内城的公寓（东）", "townguard"), ...noIncome },
  // 工友会占领了巨石城之声的广播，宣布起义纲领（544）
  { ...site(12, 5, "巨石城之声报社", "townguard", true), ...noIncome },
  // 玩家住的地方，正对着巨壁的大门（546）
  { ...site(1, 8, "远方之风大酒店", "alliance"), ...noIncome },
  // 伟伦穿着动力装甲躲进外城的仓库，把门堵得死死的（546）
  { ...site(14, 8, "外城仓库", "townguard"), ...noIncome },
];
// 南边酒店和城门口一带是玩家落脚的地方，主干道两侧是工友会，北边靠近内城的街区还在民兵团手里
const startOwner = (col: number, row: number) => (row >= 8 && col <= 4 ? "alliance" : row >= 6 ? "allies" : "townguard");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const asleep = <T extends object>(v: T) => ({ ...v, dormant: true });

// 留在城里的玩家：夜十和几支小队；老白、狂风下线去官网，第三回合回来（543）
const YESHI = "up-yeshi";
const PLAYERS = ["up-p1", "up-p2", "up-p3"];
const players = [
  u(YESHI, "exo_infantry", "alliance", 2, 8, "yeshi"),
  u(PLAYERS[0], "exo_infantry", "alliance", 1, 8), u(PLAYERS[1], "exo_infantry", "alliance", 2, 7), u(PLAYERS[2], "exo_infantry", "alliance", 0, 9),
];
const LAOBAI = "up-laobai";
const KUANGFENG = "up-kuangfeng";
const back = [u(LAOBAI, "power_armor", "alliance", 1, 9, "laobai"), u(KUANGFENG, "exo_infantry", "alliance", 2, 9, "kuangfeng")];

// 工友会：工人和同情斯伯格的市民，堵满了主干道（541）
const WORKERS = ["up-w1", "up-w2", "up-w3", "up-w4"];
const workers = [
  u(WORKERS[0], "scavenger_militia", "allies", 6, 6), u(WORKERS[1], "scavenger_militia", "allies", 8, 6),
  u(WORKERS[2], "scavenger_militia", "allies", 6, 7), u(WORKERS[3], "scavenger_militia", "allies", 8, 7),
];
// 第一千人队：伟伦穿着动力装甲挡在前面；士兵们宁可面对浪潮，也不想和朝夕相处的人动手（541、543）
const WEILUN = "up-weilun";
const FIRST = ["up-m1", "up-m2", "up-m3"];
const firstCohort = [
  { ...asleep(u(WEILUN, "power_armor", "townguard", 7, 3)), dormantNote: "千夫长伟伦 · 挡在第一千人队前面，不参与交火" },
  asleep(u(FIRST[0], "boulder_exo_militia", "townguard", 6, 3)), asleep(u(FIRST[1], "boulder_exo_militia", "townguard", 8, 3)),
  asleep(u(FIRST[2], "boulder_exo_militia", "townguard", 7, 2)),
];
// 第二千人队的百夫长乔伊带着部下去找艾丽莎（542）
const JOEY = ["up-joey", "up-j1", "up-j2"];
const joey = [
  asleep(u(JOEY[0], "boulder_exo_militia", "townguard", 7, 1, undefined, 1, 2)),
  asleep(u(JOEY[1], "boulder_exo_militia", "townguard", 6, 1)), asleep(u(JOEY[2], "boulder_exo_militia", "townguard", 8, 1)),
];
// 趁火打劫的佣兵和掠夺者，盯上了靠近内城的公寓（541、546）
const LOOTERS = ["up-lw1", "up-lw2", "up-lw3", "up-le1", "up-le2", "up-le3"];
const looters = [
  hold(u(LOOTERS[0], "black_snake_merc", "raiders", 2, 2, undefined, 1, 2), 1, FLAT_W),
  hold(u(LOOTERS[1], "raider_mob", "raiders", 1, 2), 1, FLAT_W), hold(u(LOOTERS[2], "raider_mob", "raiders", 3, 1), 1, FLAT_W),
  hold(u(LOOTERS[3], "black_snake_merc", "raiders", 12, 2, undefined, 1, 2), 1, FLAT_E),
  hold(u(LOOTERS[4], "black_snake_merc", "raiders", 11, 1), 1, FLAT_E), hold(u(LOOTERS[5], "raider_mob", "raiders", 13, 2), 1, FLAT_E),
];
const lootersVeteran = [hold(u("up-lv1", "raider_mob", "raiders", 1, 1), 1, FLAT_W), hold(u("up-lv2", "raider_mob", "raiders", 13, 1), 1, FLAT_E)];
const lootersHardcore = [hold(u("up-lh1", "black_snake_merc", "raiders", 3, 2), 1, FLAT_W), hold(u("up-lh2", "black_snake_merc", "raiders", 11, 2), 1, FLAT_E)];
// 城门口：给够第纳尔，佣兵也能领一套民兵团的制服进来（543）
const UNIFORM = ["up-u1", "up-u2", "up-u3"];
const toHotel = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: HOTEL } });
const uniform = [
  toHotel(u(UNIFORM[0], "boulder_exo_militia", "raiders", 6, 10)), toHotel(u(UNIFORM[1], "boulder_exo_militia", "raiders", 8, 10)),
  toHotel(u(UNIFORM[2], "black_snake_merc", "raiders", 7, 10)),
];

export const STAGE_UPRISING_212: ScenarioDef = {
  ...blueprint212("all-212-uprising"), width: 16, height: 11,
  // 巨壁外的大雪：沿用巨石城那一关的画面
  mapArtOrder: 14,
  hostileFactions: ["raiders", "townguard"],
  factionLabels: { raiders: "趁火打劫的佣兵和掠夺者", townguard: "巨石城民兵团（第一、第二千人队）" },
  alliesLabel: "工友会与倒戈的民兵",
  // 玩家这一次没有站在舞台的中央：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["yeshi", "laobai", "kuangfeng"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 9,
  tiles: buildScenarioGrid(16, 11, "alliance", "townguard", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 1 as const } : t)),
  units: [...players, ...workers, ...firstCohort, ...looters],
  difficultyUnits: { veteran: lootersVeteran, hardcore: lootersHardcore },
  objectives: [
    { id: "obj-up-looters", type: "eliminate", text: "拦下冲着内城边上公寓去的佣兵和掠夺者", targetUnitUids: LOOTERS },
    { id: "obj-up-radio", type: "capture", text: "和倒戈的乔伊、工友会一起拿下巨石城之声报社", targetCoords: [RADIO], afterEventIds: ["evt-up-joey"] },
    { id: "obj-up-uniform", type: "eliminate", text: "揪出花钱买了民兵制服的佣兵", targetUnitUids: UNIFORM, optional: true },
    { id: "obj-up-weilun", type: "capture", text: "找到下落不明的伟伦", targetCoords: [WAREHOUSE], optional: true },
  ],
  introDialogues: [
    say("旁白", "212年冬。巨石城的筹码一天比一天不值钱，工友会的斯伯格被抓进内城，生死不明。"),
    say("旁白", "大雪里，工人和市民堵满了主干道：“把斯伯格交出来！”“我们决不放弃任何一个工友！”"),
    say("旁白", "第一千人队的千夫长伟伦穿着动力装甲挡在前面，冷汗直冒。士兵们的钱包每天都在缩水。"),
    say("旁白", "想趁火打劫的佣兵在煽风点火，夹起尾巴做人的掠夺者盯上了靠近内城的公寓。"),
    say("旁白", "留在城里的两百多玩家没有只看热闹。看见搞事情的佣兵、掠夺者，他们不会坐视不管。"),
  ],
  victoryDialogues: [
    say("旁白", "后半夜，斯伯格在震耳欲聋的呐喊中，被内城的“投降派”释放了。"),
    say("旁白", "民兵团面对佣兵时意外地能打，面对同胞时却抬高了枪口。持黑卡的内城居民一共1507人。"),
    say("kuangfeng", "他们还是有希望的。"),
    say("laobai", "那就让他们谈去吧，我们有新任务了。准备救助里面的幸存者。"),
    say("kuangfeng", "嗯，我们赢了，但那些普通的幸存者是无辜的。"),
    say("旁白", "联盟的救助站在巨壁内侧支起了一口口大锅。斯伯格带着工友会的故事去了联盟。"),
    say("chuguang", "哪里的事，我们都是人联的后裔，何况我们隔着这么近。"),
  ],
  events: [
    // 541、546：伟伦下令开枪，部下们把枪口抬高了一寸，抗议的居民仍然死了一些人；第一千人队随后倒戈，伟伦下落不明
    {
      id: "evt-up-fire", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "伟伦打开扬声器：“外城的居民们，你们冷静一点！”人群回他：“去死吧！穿着铠甲的猪！”"),
        say("旁白", "伟伦下令开枪。部下们把枪口抬高了一寸，抗议的居民还是倒下了一些。"),
        say("旁白", "随后第一千人队失去了消息。士兵们宁可面对黏菌，也不想和朝夕相处的人动手。"),
        say("旁白", "第二千人队的百夫长乔伊接到命令：墨尔文家的小女儿走丢了，务必把她平安带回。"),
      ],
      bombard: { coords: [], damage: 25, targetUnitUids: WORKERS },
      defectUnitUids: FIRST, defectToFaction: "allies",
      withdrawUnitUids: [WEILUN], withdrawLog: "千夫长伟伦下落不明",
      spawnUnits: joey,
    },
    // 543：老白和狂风从官网回来
    {
      id: "evt-up-back", trigger: "turn", turn: 3,
      dialogues: [
        { ...say("yeshi", "卧槽，你什么时候来了。"), ifAlive: [YESHI] },
        say("laobai", "我也回来了，感知力退步了啊，兄弟。"),
      ],
      spawnUnits: back,
    },
    // 543：艾丽莎张开双臂挡在“暴徒”前面；乔伊关上了步枪的保险，带着部下和工友会站在了一起
    {
      id: "evt-up-joey", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "无人机锁定了艾丽莎：她和一群衣衫褴褛的人站在一起。乔伊放了几声空枪示威。"),
        say("旁白", "艾丽莎张开双臂，挡在了所有人前面：“他们不是暴徒！”然后跪在了雪地上。"),
        say("旁白", "乔伊关上了步枪的保险。他的部下们放下枪口，和工友会站到了一起。"),
      ],
      defectUnitUids: JOEY, defectToFaction: "allies",
    },
    // 543：城门口的民兵开始卖他们的制服
    {
      id: "evt-up-uniform", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "城门口的民兵开始卖最后一样东西：给够第纳尔，就能领一套民兵团的制服进城。"),
        say("旁白", "城主大人会为他们兜底，反正他们也不想在这儿待了。废土这么大，换个地方继续吃人。"),
      ],
      spawnUnits: uniform,
    },
    // 543：房明炸掉了巨石大厦；第二、第三、第四千人队的部分编制也陆续哗变
    {
      id: "evt-up-tower", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "内城深处一声巨响。屹立了两个世纪的巨石大厦塌了，老爷们的黑卡成了一张废卡。"),
        say("旁白", "有玩家在论坛上直播：第一千人队已经倒戈，第二、第三、第四千人队也陆续哗变。"),
      ],
    },
    // 544：工友会占领了巨石城之声的广播，宣布了起义纲领
    {
      id: "evt-up-radio", trigger: "capture", coord: RADIO, afterEventIds: ["evt-up-joey"],
      dialogues: [
        say("旁白", "工友会占领了巨石城之声的广播。站长豪斯瑟瑟发抖地看着和“暴徒”站在一起的乔伊。"),
        say("旁白", "洛维特在广播里宣布了起义纲领：内城必须释放斯伯格。艾丽莎想起了联盟的“根本法”。"),
        say("旁白", "工友会和民兵团商议，联合市政厅成立了“危机应对办公室”。营养膏厂重新开工。"),
      ],
    },
    // 546：伟伦躲进了外城的仓库，民兵们顺着动力装甲的定位信息找到了他
    {
      id: "evt-up-weilun", trigger: "capture", coord: WAREHOUSE,
      dialogues: [
        say("旁白", "伟伦被找到了。他穿着动力装甲躲进外城的仓库，把门堵得死死的，打算等风头过去。"),
        say("旁白", "他是第一个下令开枪的人。五个千夫长，只剩下他一个还活着。"),
      ],
    },
  ],
};

export const UPRISING_UIDS = { YESHI, PLAYERS, LAOBAI, KUANGFENG, WORKERS, WEILUN, FIRST, JOEY, LOOTERS, UNIFORM, GATE, FLAT_W, FLAT_E, RADIO, HOTEL, WAREHOUSE };
