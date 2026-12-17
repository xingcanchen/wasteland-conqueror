import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 592~596 章：松果木农庄那一夜之后的午后，灰绿色的浓雾突然弥漫开来，一千多平方公里，落羽说那是孢子（592）。
// 昨晚丢了半截胳膊的库鲁装上了教会给的机械手臂，带着一支千人队借着雾摸出锦河城区，要给伽恩带回五万颗脑袋（592）。
// 方长借了铁塔李锦荣、肖岳的摩托往西侦察，“托梦”把坐标报给钢铁之心号；楚光下令左舷炮位和舰首主炮开火（593~594）。
// 400mm 火箭增程弹和徐进弹幕洗过旷野之后，丛林兵团一百二十名重步兵坐直升机赶到，从北边走出浓雾；
// 库鲁朝他们吼“联盟的首领——”，午夜杀鸡回他“一条野狗，也配做管理者大人的对手”（594）。
// 能见度不足十数米，双方撞在一起肉搏，库鲁被链锯锯成两截，剩下的变种人往城区溃逃；丛林兵团剩下九十七人（595~596）。
// 北边是丛林兵团走出来的林子，西边是锦河城区，往东二十五公里是松果木农庄；南边缓坡上的废弃木屋是方长三人趴着看的地方。
const MAP = [
  "FFF....FF...FF.u", // 0  北边的林子；希望镇猎人刘有熊爬上的废弃水箱(15,0)
  "FF..........F...", // 1
  "F...............", // 2  丛林兵团的阵地(8,2)
  "................", // 3
  "u...............", // 4
  "uRRRR...........", // 5  从锦河城区(0,5)出来的土路
  "u...RRRRRRRRRRRR", // 6  一路往东，通往二十五公里外的松果木农庄(15,6)
  "u...............", // 7
  "uu..........M...", // 8
  "uu.........MMu..", // 9  缓坡上的废弃木屋(13,9)
  "uuu........M....", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", R: "road", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const LINE = ax(8, 2);
const CITY = ax(0, 5);
const FARM_ROAD = ax(15, 6);
const TOWER = ax(15, 0);
const CABIN = ax(13, 9);
const CRATER = ax(3, 8);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 595：丛林兵团坐直升机部署在旷野上，变种人像一只大碗扣向这片狭窄的阵地
  { ...site(8, 2, "丛林兵团的阵地", "alliance", true), ...noIncome },
  // 592：库鲁的千人队借着雾摸出锦河城区
  { ...site(0, 5, "锦河市城区方向", "mutants", false), ...noIncome },
  { col: 15, row: 6, terrain: "road", label: "往东二十五公里是松果木农庄" },
  // 595：从希望镇赶来的猎人刘有熊爬上了孤零零立在废弃建筑旁的塔式水箱
  { col: 15, row: 0, terrain: "ruins", label: "废弃的塔式水箱" },
  // 594：李锦荣和肖岳趴在缓坡的反斜面上，方长靠着摩托打盹儿
  { col: 13, row: 9, terrain: "ruins", label: "缓坡上的废弃木屋" },
  { col: 3, row: 8, terrain: "plains", label: "400mm炮弹砸出的焦土" },
];
// 北边和东边在联盟手里，雾里的旷野是变种人的
const startOwner = (col: number, row: number) => (row <= 3 || col >= 13 ? "alliance" : "mutants");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const toLine = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: LINE } });

// 丛林兵团：一百二十名玩家穿着 K-10“铁壁”重型外骨骼，端着 XB-1“咆哮者”爆弹枪，身上清一色挂着伐木斧；
// 午夜杀鸡的 19mm 枪管直接焊在胳膊上，左臂是链锯（594~595）。伏地劳模、皮城伞兵、小书虫各带一队
const SHAJI = "fg-shaji";
const LAOMO = "fg-laomo";
const PICHENG = "fg-picheng";
const SHUCHONG = "fg-shuchong";
const SQUADS = ["fg-j1", "fg-j2", "fg-j3"];
const corps = [
  u(SHAJI, "jungle_corps", "alliance", 8, 3, "shaji"),
  u(LAOMO, "k10_heavy_infantry", "alliance", 7, 3), u(PICHENG, "k10_heavy_infantry", "alliance", 9, 3),
  u(SHUCHONG, "k10_heavy_infantry", "alliance", 8, 2),
  u(SQUADS[0], "k10_heavy_infantry", "alliance", 6, 2), u(SQUADS[1], "k10_heavy_infantry", "alliance", 10, 2),
  u(SQUADS[2], "k10_heavy_infantry", "alliance", 9, 1),
];

// 库鲁的千人队：大多经过义体改造，端着重机枪、背着臼炮和装满手榴弹的木筐（595）
const KURU = "fg-kuru";
const KURU_POST = ax(6, 7);
// 594：400mm 火箭增程弹落进行军的队伍里
const COLUMN = ["fg-c1", "fg-c2", "fg-c3"];
// 594：徐进弹幕向西推进两公里，后面的几队也被炮火洗了一遍
const REAR = ["fg-r1", "fg-r2"];
// 595：雾里冲出来的“精英怪”——义体变种人，一手焊着炮管、一手拎着钉头锤，身上的义体都不带重样
const ELITES = ["fg-e1", "fg-e2"];
const FRONT = ["fg-f1", "fg-f2", "fg-f3", "fg-f4"];
const warband = [
  // 592：昨晚丢了半截胳膊，教会给他装上机械手臂，又往身体里植入了大量义体；他守着队伍中间，让喽啰们压上去
  hold(u(KURU, "mutant_cyborg", "mutants", 6, 7, undefined, 0.85, 3), 3),
  u(COLUMN[0], "mutant_gunner", "mutants", 3, 8), u(COLUMN[1], "mutant_technical", "mutants", 4, 9),
  u(COLUMN[2], "mutant_gunner", "mutants", 2, 7),
  hold(u(REAR[0], "mutant_gunner", "mutants", 4, 6), 3, KURU_POST), hold(u(REAR[1], "mutant_gunner", "mutants", 2, 5), 3, KURU_POST),
  toLine(u(ELITES[0], "mutant_cyborg", "mutants", 6, 5, undefined, 1, 2)),
  toLine(u(FRONT[0], "mutant_gunner", "mutants", 5, 4)), toLine(u(FRONT[1], "mutant_gunner", "mutants", 9, 5)),
  toLine(u(FRONT[2], "mutant_goblin", "mutants", 11, 5)), toLine(u(FRONT[3], "mutant_gunner", "mutants", 7, 5)),
];
// 595：从战场各处聚拢过来的变种人，像一只大碗扣向联盟的阵地
const BOWL = ["fg-b1", "fg-b2", "fg-b3", "fg-b4"];
const bowl = [
  toLine(u(BOWL[0], "mutant_gunner", "mutants", 3, 2)), toLine(u(BOWL[1], "mutant_gunner", "mutants", 2, 4)),
  toLine(u(BOWL[2], "mutant_gunner", "mutants", 13, 4)), toLine(u(BOWL[3], "mutant_goblin", "mutants", 14, 3)),
];
const melee = [toLine(u(ELITES[1], "mutant_cyborg", "mutants", 10, 6, undefined, 1, 2))];
// 老玩家、硬核：雾里扑上来的更多
const veteranExtra = [toLine(u("fg-mv1", "mutant_gunner", "mutants", 4, 4)), toLine(u("fg-mv2", "mutant_gunner", "mutants", 11, 4))];
const hardcoreExtra = [toLine(u("fg-mh1", "mutant_gunner", "mutants", 5, 5)), toLine(u("fg-mh2", "mutant_gunner", "mutants", 12, 5))];

export const STAGE_FOG_213: ScenarioDef = {
  ...blueprint212("all-213-fog"), width: 16, height: 11,
  // 锦河城区西边的旷野：沿用锦河那一关的画面
  mapArtOrder: 15,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "奇部落库鲁的千人队" },
  // 丛林兵团坐直升机赶到，没有后续兵源
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["shaji"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner),
  units: [...corps, ...warband],
  difficultyUnits: { veteran: veteranExtra, hardcore: hardcoreExtra },
  objectives: [
    { id: "obj-fg-kuru", type: "eliminate", text: "在雾里砍倒千夫长库鲁", targetUnitUids: [KURU] },
    { id: "obj-fg-line", type: "survive", text: "别让变种人冲垮丛林兵团的阵地", targetCoords: [LINE], wholeBattle: true },
    { id: "obj-fg-elites", type: "eliminate", text: "放倒雾里冲出来的义体变种人", targetUnitUids: ELITES, optional: true },
    { id: "obj-fg-bowl", type: "eliminate", text: "打掉从两翼包上来的变种人", targetUnitUids: BOWL, optional: true },
  ],
  introDialogues: [
    say("旁白", "松果木农庄那一夜之后的午后，灰绿色的浓雾突然弥漫开来，一瞬间吞没了整个庄园。"),
    say("旁白", "钢铁之心号从天上看：雾区大概一千多平方公里，他们正好在正中心。"),
    say("luoyu", "……是孢子。"),
    say("luoyu", "和变种黏菌的孢子很相似……是小羽告诉我的。"),
    say("laobai", "情况有变，我们得将关键NPC和设备暂时从这儿撤离。"),
    say("旁白", "别馆一声爆响。光学迷彩里的行刑者“山隼”冲着带抗体的小羊开了枪，茵茵用后背挡了下来。"),
    say("旁白", "好狗扑上去抱住山隼，拉响了外骨骼上最后一枚塑胶炸弹：“一起下地狱去吧！”"),
    say("旁白", "雾里，昨晚丢了半截胳膊的库鲁装上了教会给的机械手臂，带着一支千人队摸出了城区。"),
    say("旁白", "库鲁举起斧枪怒吼：“库鲁说，剁碎了那些两脚的牲口——一个不留！”"),
    say("旁白", "方长借了铁塔李锦荣和肖岳的摩托往西摸，在二十五公里外撞见了变种人的大部队。"),
    say("李锦荣", "那个数量……就算通知了又怎样？"),
    say("旁白", "方长靠着摩托“睡”了过去。官网论坛上，风清把坐标带回了钢铁之心号。"),
    say("chuguang", "左舷炮位与舰首主炮进行火力准备，瞄准（X-233、Y-365）坐标区域。"),
    say("chuguang", "向正西方向修正五百米，徐进弹幕向西推进两公里。"),
  ],
  victoryDialogues: [
    say("旁白", "链锯捅穿了库鲁的胸口。他抬起僵硬的脖子：“你叫什么名字？”"),
    say("旁白", "头盔的缝隙里飘出一句沉闷的回答：“二十一个。”"),
    say("旁白", "千夫长被锯成了两截。剩下的变种人再也架不住恐慌，没命似的往城区逃。"),
    say("shaji", "碾碎它们！"),
    say("旁白", "来时一百二十人，现在还剩九十七人。变种人死了五六百个，一个也没跑掉。"),
    say("伏地劳模", "咋样兄弟？多少个？"),
    say("shaji", "刚好破纪录。"),
    say("fangchang", "……看来鸡兄那边已经搞定了。"),
    say("旁白", "肖岳咽了口唾沫：“那个……那些人就是燃烧兵团吗？”"),
    say("fangchang", "你说他们啊……那帮家伙是丛林兵团的弟兄，虽然也是一帮狠人就是了。"),
    say("旁白", "水箱上的刘有熊听见一个苍老的声音问他为什么信火炬。那声音说，他叫罗乾。"),
    say("旁白", "钢铁之心号的医务室门口。茵茵下飞机的时候已经没了心跳。"),
    say("寒霜", "抱歉……我们尽力了。"),
    say("chuguang", "不必自责……我们已经把能做的事情都做了。"),
    say("旁白", "日蚀走出医务室：“她死了。”顿了一下，“不过还活着。”"),
  ],
  events: [
    // 594：一枚 400mm 火箭增程弹落进行军的队伍，树木被连根拔起，土坡被削成平地
    {
      id: "evt-fg-shell", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "警报停下的第三秒，一道粗如长龙的火舌从钢铁之心号的主炮喷了出去。"),
        say("fangchang", "联盟的支援很快就到，我们只需要站在这里看着就好。"),
        say("旁白", "一道粗长的烟柱凿穿迷雾，橙红色的火焰像一束盛开的曼陀罗。李锦荣看呆了。"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: COLUMN },
    },
    // 594：一串串炮火紧锣密鼓地洗过旷野；库鲁朝雾里吼，丛林兵团从北边走了出来
    {
      id: "evt-fg-creep", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "很快又是一轮炮火，徐进弹幕一路向西推了过去。库鲁从焦黑的泥里爬了起来。"),
        say("旁白", "库鲁吼道：“来吧！联盟的首领——让老子瞧瞧你到底有什么本事！”"),
        say("shaji", "一条野狗，也配做管理者大人的对手。"),
        say("shaji", "睁大你的狗眼。你的对手是老子！"),
      ],
      bombard: { coords: [], damage: 45, targetUnitUids: [...REAR, KURU] },
    },
    // 595：活下来的五百多个变种人散在数公里宽的战线上，从四面八方聚拢过来
    {
      id: "evt-fg-charge", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "挑衅被扔了回来，库鲁发出一声兽吼。雾里的变种人捡起武器，从四面八方聚拢过来。"),
        say("shaji", "兄弟们！"),
        say("shaji", "杀——！"),
        say("旁白", "“杀！！！”“为了联盟！”一百多名穿着重型外骨骼的玩家同时开火。"),
      ],
      spawnUnits: bowl,
    },
    // 595：能见度不足十数米，双方撞在一起；爆弹枪卡了壳，斧子、锤子和链锯更好使
    {
      id: "evt-fg-melee", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "能见度不足十数米，双方撞在了一起。伏地劳模的爆弹枪“咔”的一声卡了壳。"),
        say("旁白", "他扔下枪抡起斧子，面前又冲出来一个精英怪：“妈耶……这帮牲口还有多少！？”"),
        say("旁白", "小队语音：“任务简报上说有五百到六百。”"),
        say("shaji", "哈哈，彻底疯狂！"),
      ],
      spawnUnits: melee,
    },
    // 595：罗乾站在圣域里，透过凡人的双眼看着这片战场
    {
      id: "evt-fg-sanctum", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "圣域里，罗乾透过凡人的双眼看着这片战场：这是何等的野蛮……何等的丑陋……"),
        say("旁白", "一个威严的声音闯了进来：“我们哪里也不去，我们就在人间重建我们自己的国！”"),
      ],
    },
  ],
};

export const FOG_UIDS = { SHAJI, LAOMO, PICHENG, SHUCHONG, SQUADS, KURU, COLUMN, REAR, ELITES, FRONT, BOWL, LINE, CITY, FARM_ROAD, TOWER, CABIN, CRATER };
