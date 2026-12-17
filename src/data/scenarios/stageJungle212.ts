import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 289~291 章：212 年春，新联盟成立、兵团系统上线（286）。殷方的科考团盯上清泉市东区的 401 号避难所，
// 线索指向“清泉市第三生态保护园”——一座爬满藤蔓的巨蛋（287、289）。
// 牛马小队五个人先去探路，在安检口被一群会用弓箭和燃烧瓶的铁背猿围住，打了半小时才脱身（289）。
// 第二天，燃烧兵团和丛林兵团各出十人：三十二发迫击炮弹开路，垃圾君一声长啸吓散猴群，
// 十台 KV-1 一字排开劈进丛林；蚊子的木头飞机扫射、投下两根燃烧弹（290~291）。
// 巨蛋里的掠夺者头子图斯逼着老人孙泽文把“心灵干涉场”调到对人也起作用，自己的手下先红了眼；
// 方长他们杀到观赏区的笼子前，垃圾君在控制室按住了图斯（291）。解救 117 名奴隶，其中有避难所的居民。
// 西边是玩家集结的坍塌楼群，中间是长进城里的原始森林，东边是巨蛋。
const MAP = [
  "uu.FFuFFFuFFFu.u", // 0
  "u.FuFFFFuFFFuFF.", // 1
  "uCuFFuFFFFuFFCFu", // 2 半坍塌的高楼(1,2)　塔台(13,2)
  ".uFFFFuFFuFFFuu.", // 3
  "u.FuFFFFFFFuFuCu", // 4 控制室(14,4)
  "uCRFuFFuFFuFCRuu", // 5 坍塌的商业广场(1,5)　安检口(12,5)
  "u.uFFFuFFFFuFuCu", // 6 观赏区的笼子(14,6)
  ".uFFuFFFFuFFFuu.", // 7
  "uuFFFFuFFFFuFFFu", // 8
  "u.uFFuFFuFFFuFF.", // 9
  "uu.uFFFuFFuFFu.u", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const PLAZA = ax(1, 5);
const TOWER = ax(13, 2);
const CONTROL = ax(14, 4);
const CAGE = ax(14, 6);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 夜十趴着的半坍塌楼顶，迫击炮也藏在这栋楼里（290）
  { ...site(1, 2, "半坍塌的高楼", "alliance"), ...noIncome },
  // 头一天牛马小队摆脱猴群的地方（289）
  { ...site(1, 5, "坍塌的商业广场", "alliance"), ...noIncome },
  // 安检口的铁栅栏旁横着几具中箭的尸骨（289）
  { ...site(12, 5, "生态园安检口", "raiders"), ...noIncome },
  // 木板和钢条搭的塔台，藏在巨蛋边缘的藤蔓里（289、290）
  { ...site(13, 2, "巨蛋边缘的塔台", "raiders"), ...noIncome },
  // 图斯逼孙泽文调干涉场的地方（291）
  { ...site(14, 4, "控制室", "raiders", true), ...noIncome },
  // 玻璃钢围成的观赏区，现在关着搓药丸的奴隶（290、291）
  { ...site(14, 6, "观赏区的笼子", "raiders", true), ...noIncome },
];
// 西边的楼群是我们的集结地，林子里是猴群的地盘，巨蛋归图斯
const startOwner = (col: number) => (col <= 2 ? "alliance" : col >= 12 ? "raiders" : "mutants");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });
const tough = <T extends object>(v: T) => ({ ...v, morale: "high" as const });

const SHAJI = "jg-shaji";
const LAOBAI = "jg-laobai";
const FANGCHANG = "jg-fangchang";
const KUANGFENG = "jg-kuangfeng";
const LAJI = "jg-lajijun";
const YESHI = "jg-yeshi";
// 丛林兵团十台 KV-1：团长午夜杀鸡拎单手斧和喷子，其余九人一人一挺 LD-47 轻机枪，全员力量系（290~291）
const JUNGLE_CORPS = [SHAJI, "jg-kv-1", "jg-kv-2", "jg-kv-3"];
const jungleCorps = [
  u(SHAJI, "exo_infantry", "alliance", 2, 5, "shaji"),
  u(JUNGLE_CORPS[1], "exo_infantry", "alliance", 2, 4),
  u(JUNGLE_CORPS[2], "exo_infantry", "alliance", 2, 6),
  u(JUNGLE_CORPS[3], "exo_infantry", "alliance", 1, 5),
];
// 燃烧兵团十人，多兵种混搭：老白挂了八百发弹药，方长和狂风换上冲锋枪准备扫楼，
// 戒烟穿重装 KV-1，西红柿炒蛋跟队；垃圾君“不是人”；夜十留在楼顶掩护（290~291）
const burning = [
  u(LAOBAI, "exo_infantry", "alliance", 1, 4, "laobai"),
  u(FANGCHANG, "graycoat_infantry", "alliance", 1, 6, "fangchang"),
  u(KUANGFENG, "graycoat_infantry", "alliance", 0, 4, "kuangfeng"),
  u(LAJI, "graycoat_infantry", "alliance", 2, 3, "lajijun"),
  u("jg-jieyan", "exo_infantry", "alliance", 2, 7, undefined, 1, 2),
  u("jg-chaodan", "graycoat_infantry", "alliance", 0, 6),
  u(YESHI, "graycoat_infantry", "alliance", 1, 2, "yeshi"),
];

// 铁背猿：身长一米五，背上一层黑鳞，会用弓箭、钢筋短矛和燃烧瓶（289）
const ape = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "ironback_ape", "mutants", col, row, undefined, 1, vet);
// 林子里的猴群。最前面两群被垃圾君的长啸吓散（291）
const SCARED = ["jg-ape-1", "jg-ape-2"];
const APES = [...SCARED, "jg-ape-3", "jg-ape-4", "jg-ape-5", "jg-ape-6", "jg-ape-7", "jg-ape-8", "jg-ape-9"];
const apes = [
  ape(APES[0], 4, 4), ape(APES[1], 4, 6),
  ape(APES[2], 5, 2), ape(APES[3], 6, 5), ape(APES[4], 5, 8),
  ape(APES[5], 8, 3), ape(APES[6], 8, 7), ape(APES[7], 10, 5),
  // 回合上限放宽到 13 之后，南边林子里多一群（制作人要求适度加兵）
  ape(APES[8], 7, 9),
];
// 291：干涉场把猴群重新稳住，眼睛染上血红，一波接一波冲上来
const FRENZY = ["jg-frenzy-1", "jg-frenzy-2", "jg-frenzy-3"];
const frenzy = [
  tough(charge(ape(FRENZY[0], 9, 4, 2), PLAZA)),
  tough(charge(ape(FRENZY[1], 9, 6, 2), PLAZA)),
  tough(charge(ape(FRENZY[2], 11, 5, 2), PLAZA)),
];
const frenzyVeteran = [tough(charge(ape("jg-frenzy-v1", 10, 3, 2), PLAZA)), tough(charge(ape("jg-frenzy-v2", 10, 7, 2), PLAZA))];
const frenzyHardcore = [tough(charge(ape("jg-frenzy-h1", 11, 3, 2), PLAZA))];

const extraApes = {
  veteranOnly: [ape("jg-vo-1", 6, 3), ape("jg-vo-2", 6, 7), ape("jg-vo-3", 10, 4)],
  hardcore: [ape("jg-h-1", 6, 3)],
};
// 干涉场一停，林子里剩下的猴群全都一哄而散
const ALL_APES = [...APES, ...FRENZY, ...[...frenzyVeteran, ...frenzyHardcore, ...extraApes.veteranOnly, ...extraApes.hardcore].map((x) => x.uid)];

// 图斯手下约五十名掠夺者，铁管步枪、铅弹，平时靠大力丸过日子（290、291）
const thug = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
// 塔台上的斥候：开打时已经被夜十打穿了脑袋（290）
const SENTRY = "jg-sentry";
// 守笼子的独眼昆可（290、291）
const KUNKE = "jg-kunke";
const gang = [
  hold(thug(SENTRY, 13, 2), 0),
  hold(thug("jg-gate", 12, 5, 2), 0),
  hold(thug("jg-hall-1", 13, 4), 1),
  hold(thug("jg-hall-2", 13, 6), 1),
  hold(thug("jg-control", 14, 4, 2), 0),
  hold(thug(KUNKE, 14, 6, 2), 0),
  // 回合上限放宽到 13 之后，巨蛋东侧多一队（制作人要求适度加兵）
  hold(thug("jg-hall-3", 15, 5), 1),
];
// 291：干涉场调到对人起作用，巨蛋里的掠夺者眼睛一片血红，见人就杀
const BERSERK = ["jg-berserk-1", "jg-berserk-2"];
const berserk = [
  tough(charge(thug(BERSERK[0], 12, 4, 2), PLAZA)),
  tough(charge(thug(BERSERK[1], 12, 6, 2), PLAZA)),
];
const berserkVeteran = [tough(charge(thug("jg-berserk-v1", 13, 5, 2), PLAZA))];
const berserkHardcore = [tough(charge(thug("jg-berserk-h1", 13, 3, 2), PLAZA))];

// 蚊子往南偏了三十米投弹：红烟标出来的那一片林子（291）
const NAPALM = [ax(8, 5), ax(9, 5), ax(9, 6), ax(8, 6), ax(10, 6), ax(9, 7), ax(10, 5), ax(8, 7)];
// 三十二发 88mm 迫击炮弹散布在巨蛋西边的林子里（290）
const BARRAGE = [ax(5, 2), ax(6, 5), ax(5, 8), ax(8, 3), ax(8, 7), ax(10, 5), ax(7, 4), ax(7, 6), ax(9, 5), ax(6, 3), ax(6, 7)];

export const STAGE_JUNGLE_212: ScenarioDef = {
  ...blueprint212("all-212-jungle"), width: 16, height: 11,
  // 清泉市东区“绿色爬满了每一条街”：借用瑞谷那套浓绿的阔叶林画面，不用北郊秋天的黄叶
  mapArtOrder: 8,
  // 制作人选的“跨格大地标”画法：第三生态保护园的巨蛋整座压在东边三列五行上，塔台立在它北边；
  // 蚊子的木头飞机掠过林子上空。贴图是本地出图（Krea2）抠的透明底图。
  mapLandmarks: [
    { image: "assets/map-props/landmarks/jungle_watchtower.png", col: 13, row: 2, dy: 0.45, width: 0.75 },
    {
      image: "assets/map-props/landmarks/jungle_dome.png", col: 14, row: 5, dx: 0.2, dy: 2.7, width: 4.4, shadow: 0.5,
      clearCells: [[13, 2], ...[3, 4, 5, 6, 7].flatMap((r) => [13, 14, 15].map((c): [number, number] => [c, r]))],
    },
    { image: "assets/map-props/landmarks/mosquito_wood_plane.png", col: 9, row: 3, width: 1.6, flying: true },
  ],
  hostileFactions: ["mutants", "raiders"],
  factionLabels: { mutants: "被干涉场驱使的铁背猿", raiders: "图斯的掠夺者" },
  // 离曙光城二十多公里的密林：不能征兵。阵亡的玩家三天后才复活，这一仗里回不来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["shaji", "laobai", "fangchang", "kuangfeng", "lajijun", "yeshi"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 13,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner),
  units: [...jungleCorps, ...burning, ...apes, ...gang],
  difficultyUnits: {
    veteranOnly: [...extraApes.veteranOnly, hold(thug("jg-vo-4", 13, 5), 1)],
    hardcore: [...extraApes.hardcore, hold(thug("jg-h-3", 13, 5), 1)],
  },
  objectives: [
    { id: "obj-jg-cage", type: "capture", text: "杀进观赏区，打开关着奴隶的笼子", targetCoords: [CAGE] },
    { id: "obj-jg-control", type: "capture", text: "拿下控制室，让那该死的声音停下", targetCoords: [CONTROL] },
    { id: "obj-jg-frenzy", type: "eliminate", text: "赶在拿下控制室之前，把红了眼的猴群杀干净（声音一停猴群就散，逃散的不算）", targetUnitUids: FRENZY,
      afterEventIds: ["evt-jg-frenzy"], optional: true },
    { id: "obj-jg-tower", type: "capture", text: "端掉巨蛋边缘的塔台", targetCoords: [TOWER], optional: true },
  ],
  introDialogues: [
    say("旁白", "212年春，新联盟成立，曙光城定为首府。同一天“兵团系统”上线，老玩家们纷纷拉起自己的队伍。"),
    say("旁白", "殷方科考团在找五十年前开放的401号避难所，线索指向清泉市东区的“巨蛋”——第三生态保护园。"),
    say("旁白", "东区是长进城里的原始森林。牛马小队五人先去探路，在巨蛋安检口捡到画着火炬的铁牌，冷箭就到了。"),
    say("yeshi", "四面八方都是！"),
    say("旁白", "围上来的是一群背上长鳞片的猿猴，拿着弓箭、钢筋短矛和燃烧瓶。五人苦战近半小时才杀出重围。"),
    say("fangchang", "应该把垃圾君喊上的。"),
    say("laobai", "对方数量太多，我们人手不够，今天就先撤退吧。"),
    say("旁白", "论坛图鉴多了一条“铁背猿”。老白发帖摇人，丛林兵团的午夜杀鸡第一个举手。"),
    say("shaji", "举手！丛林兵团申请出战！"),
    say("laobai", "稳！就你们了！"),
    say("旁白", "第二天，二十名玩家分成两支十人队摸进东区。牛马小队扩编的燃烧兵团与丛林兵团，迎来兵团首战。"),
    say("fangchang", "那些猴子连燃烧瓶都有，瓶子可以捡，但燃料总不可能是那些猴子们自己做的。"),
  ],
  victoryDialogues: [
    say("旁白", "长久农庄外，蚊子的木头飞机颠了几个来回，居然停稳了。他抱着小弟们嚷：“老子活着回来了！”"),
    say("chuguang", "……敏捷系的版本答案原来是开飞机。"),
    say("小柒", "主人！您的玩家已经成功控制了清泉市第三生态保护园。"),
    say("小柒", "那里藏着约莫五十名掠夺者，他们用某种技术控制了铁背猿，让猴子替他们采制药用的大脑菇。"),
    say("chuguang", "他们还有这技术？！"),
    say("小柒", "您的玩家们还解救了117名奴隶……这些里面有一部分人是避难所的居民。"),
    say("chuguang", "让燃烧兵团和丛林兵团在原地待命，救助被解救的奴隶，看紧那些掠夺者俘虏。"),
    { ...say("shaji", "尊敬的管理者大人！区域内的掠夺者已经肃清，第三生态保护园已经在您的控制之下！"), ifAlive: [SHAJI] },
    say("旁白", "笼子里的避难所居民、那台机器、那枚火炬铁牌——401号避难所的事，才刚露出一个角。"),
  ],
  events: [
    // 290：十六轮齐射，三十二发 88mm 迫击炮弹散布在林子里；图斯在对讲机里喊敌袭
    {
      id: "evt-jg-barrage", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "接二连三的爆炸在巨蛋周围响起。十六轮齐射，三十二发88mm迫击炮弹，狂风用无人机修正落点。"),
        say("旁白", "巨蛋里，掠夺者头子图斯抓起了对讲机。"),
        say("图斯", "绝不能让他们抢走我们的宝贝！"),
        say("旁白", "他的“宝贝”是十箱大力丸和笼子里搓药丸的奴隶。外面的猴子，靠一台机器的“心灵干涉场”使唤。"),
      ],
      bombard: { coords: BARRAGE, damage: 30, targetFactions: ["mutants"] },
    },
    // 290：塔台上的斥候和跑上天台查看的心腹，都被夜十放倒
    {
      id: "evt-jg-sentry", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "巨蛋边缘的塔台上，掠夺者斥候脑袋开了洞。跑上天台查看的心腹刚转身，胸口也挨了一枪。"),
        { ...say("yeshi", "两个……草！还真让方长老哥给猜对了。"), ifAlive: [YESHI] },
        { ...say("laobai", "那些猴子明明只在森林里活动，却在我们靠近生态园的时候突然动手，总有种刻意的感觉。"), ifAlive: [LAOBAI] },
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [SENTRY] },
    },
    // 291：垃圾君一声长啸，树杈上的铁背猿四散逃离；丛林兵团十台 KV-1 劈开一条血路
    {
      id: "evt-jg-roar", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("lajijun", "杀戮时间到了！"), ifAlive: [LAJI] },
        { ...say("旁白", "垃圾君从半坍塌的楼上一跃而下，长啸着钻进丛林。上位异种的威压让铁背猿吓破了胆，四散逃开。"), ifAlive: [LAJI] },
        { ...say("yeshi", "卧槽！隐藏技能？！"), ifAlive: [LAJI, YESHI] },
        { ...say("fangchang", "战吼，附加恐惧debuff，对低等异种有奇效？"), ifAlive: [LAJI, FANGCHANG] },
        { ...say("laobai", "走吧，别让垃圾君一个人把怪全刷完了，夜十留在这儿掩护，其他人跟我上！"), ifAlive: [LAJI, LAOBAI] },
        say("旁白", "午夜杀鸡带着十台KV-1一字排开，清一色的外骨骼。九挺轻机枪齐射，像钢斧在林子里劈开一条血路。"),
      ],
      withdrawUnitUids: SCARED,
      withdrawLog: "{n} 群铁背猿被吓得四散逃开",
    },
    // 291：干涉场把猴群重新稳住，一波接一波冲上来
    {
      id: "evt-jg-frenzy", trigger: "turn", turn: 3, unlessEventIds: ["evt-jg-control"],
      dialogues: [
        say("旁白", "退下去的猴群忽然停住了。一双双眼睛染上血红，又一波接一波地扑回来——干涉场在赶它们。"),
        say("旁白", "弓箭、标枪、燃烧瓶、土手雷。几只铁背猿抱住KV-1的装甲乱砍，丛林兵团亮出了短斧。"),
        { ...say("fangchang", "这些猴子比想象中的还要顽强。"), ifAlive: [FANGCHANG] },
        { ...say("laobai", "让蚊子上吧，省得一会儿这家伙埋汰咱们不给他机会。"), ifAlive: [LAOBAI] },
      ],
      spawnUnits: frenzy,
      difficultySpawns: { veteranOnly: frenzyVeteran, hardcore: frenzyHardcore },
    },
    // 291：戒烟扔红烟，蚊子扫射后投下两根燃烧弹，往南偏了三十米
    {
      id: "evt-jg-napalm", trigger: "turn", turn: 4, unlessEventIds: ["evt-jg-control"],
      dialogues: [
        say("旁白", "戒烟扯开拉环，把一支冒红烟的纸筒扔进猴群。天上传来螺旋桨的尖啸。"),
        say("wenzi", "哈哈哈——薯条们！你们的蚊子爷爷来了！"),
        say("旁白", "机枪扫过树梢，两根半米长的圆管脱离机翼，在林子里铺开一片酒红色的火海。"),
        say("wenzi", "兄弟们，剩下的交给你们了……对了，我特意往南偏了三十米，应该没误伤友军吧？"),
        { ...say("fangchang", "没有，干得漂亮！"), ifAlive: [FANGCHANG] },
        say("wenzi", "嘿嘿，谢谢夸奖！我溜了……妈的，我还没降落过这玩意儿，希望别出岔子。"),
      ],
      bombard: { coords: NAPALM, damage: 80, targetFactions: ["mutants"] },
    },
    // 291：图斯逼孙泽文把干涉场调到对人也起作用；力量系的丛林兵团最先恍惚，掠夺者自己先红了眼
    {
      id: "evt-jg-field", trigger: "turn", turn: 5, unlessEventIds: ["evt-jg-control"],
      dialogues: [
        say("旁白", "图斯看见了飞机。他把避难所出身的老人孙泽文拖进控制室，左轮顶住脑门：把干涉场调到对人也起作用！"),
        say("旁白", "“你疯了吗？！你自己也是人！”老人盯着枪口，最后还是颤抖着点了头。"),
        { ...say("shaji", "我的错觉吗？脑子里有人在唱歌。"), ifAlive: [SHAJI] },
        { ...say("laobai", "像是电流的噪声……这恐怕不是服务器波动那么简单。"), ifAlive: [LAOBAI] },
        { ...say("lajijun", "你们到底在说什么？什么恍惚……我怎么没感觉到。"), ifAlive: [LAJI] },
        { ...say("kuangfeng", "垃圾君没有反应，估计这东西只能针对特定的物种……"), ifAlive: [LAJI, KUANGFENG] },
        { ...say("fangchang", "将使用对象改成了人么？难怪猴子们没撤退了。"), ifAlive: [FANGCHANG] },
        { ...say("shaji", "兄弟们，干翻他们！让那该死的声音停下！"), ifAlive: [SHAJI] },
        { ...say("laobai", "怕个锤子，干就完事儿了！"), ifAlive: [LAOBAI] },
        say("旁白", "巨蛋里的掠夺者也红了眼，见人就杀，不分敌我。劝降无效，两支兵团只能一间一间打过去。"),
      ],
      bombard: { coords: [], damage: 20, targetUnitUids: JUNGLE_CORPS },
      spawnUnits: berserk,
      difficultySpawns: { veteranOnly: berserkVeteran, hardcore: berserkHardcore },
    },
    // 291：观赏区的笼子，奴隶们的“格子间”
    {
      id: "evt-jg-cage", trigger: "capture", coord: CAGE,
      dialogues: [
        say("旁白", "一楼深处的观赏区，最大的玻璃笼子里摆满工作台，瘦骨嶙峋的奴隶横七竖八躺了一地。"),
        say("戒烟", "我靠，连牢房都给改成格子间了。"),
        say("旁白", "图斯的独眼心腹昆可已经被打成了筛子。"),
        { ...say("fangchang", "那些掠夺者，在哪？"), ifAlive: [FANGCHANG] },
        say("旁白", "趴在地上的老奴隶像是没听懂，嘴里只是不停地念叨：“快……让他们停下……”"),
      ],
    },
    // 291：控制室里图斯被按住，干涉场停了；猴群一哄而散，剩下的掠夺者成了俘虏
    {
      id: "evt-jg-control", trigger: "capture", coord: CONTROL,
      dialogues: [
        say("旁白", "压在所有人头顶的那股劲儿忽然一松，像被风吹散的乌云。脑子里的歌声停了。"),
        { ...say("旁白", "广播里响起一个沙哑又兴奋的嗓门。"), ifAlive: [LAJI] },
        { ...say("lajijun", "兄弟们！你们还好吗？BOSS已经被老子控制住了！"), ifAlive: [LAJI] },
        { ...say("lajijun", "你们脑袋要是还疼就和本大爷说一声，老子把他头拧下来！"), ifAlive: [LAJI] },
        { ...say("旁白", "控制室里，图斯被按在了地上，那台机器停了。"), ifDead: [LAJI] },
      ],
      surrenderFactions: ["raiders"],
      surrenderLog: "{n} 队掠夺者清醒过来，扔下了枪",
      withdrawUnitUids: ALL_APES,
      withdrawLog: "干涉场停了，{n} 群铁背猿一哄而散",
    },
  ],
};

export const JUNGLE_UIDS = { SHAJI, LAOBAI, FANGCHANG, KUANGFENG, LAJI, YESHI, JUNGLE_CORPS, SCARED, APES, FRENZY, SENTRY, KUNKE, BERSERK };
