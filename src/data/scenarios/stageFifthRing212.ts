import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 257~259 章：212 年初春，鼹鼠和边缘划水带二十名觉醒者押军火去了红河镇（257）。
// 同一天，牛马小队护着商队从巨石城回来，在四环线边缘被二十来个“掠夺者”堵过一次；
// 幕后是佣兵乌仇——有人出五千筹码要他抓两个北郊的“蓝外套”（258）。
// 两小时后商队再去巨石城，护卫换成尾巴、斯斯、藤藤、芝麻糊和骑着肉肉的鸦鸦。
// 离 1101 号街商业综合体不到两百米，乌仇亲自带二十名佣兵压上来；夜十偷偷跟来，在高楼上打冷枪（258）。
// 战场中央冒出一副两米五的盔甲问“怎么去北郊”，被机枪扫进土坑；贝特街警卫三十余人从背后杀到，
// 乌仇狂化，斯斯从背后一刺刀捅穿；老白、方长在写字楼里救下夜十；楚光和夏盐在一公里外看着（259）。
// 西边是商业综合体，东边是商队躲进去的小巷，南边是夜十架枪的百层写字楼。
const MAP = [
  "uu.u..u..u.uu.uu", // 0
  "u..u..u.....u..u", // 1
  "..u...u..u...u..", // 2
  ".u..u....u.u..u.", // 3
  "..u.uu.u.....uu.", // 4 综合体门前的废墟
  "RRRRCRRRRRRRCRRR", // 5 1101号街：商业综合体(4,5)，商队躲进的小巷(12,5)
  ".uu.uu..u..u.uu.", // 6
  "..u......u....u.", // 7
  ".u...u.u...u..u.", // 8
  "u..u....C..u...u", // 9 百层写字楼(8,9)
  "uu..u.u...u..uuu", // 10
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const COMPLEX = ax(4, 5);
const ALLEY = ax(12, 5);
const TOWER = ax(8, 9);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 半坍塌的商场，“可是个打家劫舍的好地方”；机枪架在它的窗口上（258）
  { ...site(4, 5, "1101号街商业综合体", "raiders", true), ...noIncome },
  // 商队把双头牛赶进去的小巷，货都在这里（258）
  { ...site(12, 5, "商队躲进的小巷", "alliance", true), ...noIncome },
  // 战场南侧上百层的写字楼，二十层以下的啃食者被牛马小队清过（258）
  { ...site(8, 9, "百层写字楼", "alliance", true), ...noIncome },
];
// 街东头是商队，其余都是佣兵压过来的废墟；写字楼归我们（上面按格子另写）
const startOwner = (col: number) => (col >= 10 ? "alliance" : "raiders");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });
const tough = <T extends object>(v: T) => ({ ...v, morale: "high" as const });

const WEIBA = "wr-weiba";
const SISI = "wr-sisi";
const YAYA = "wr-yaya";
const ZHIMA = "wr-zhima";
const KAIYA = "wr-kaiya";
const YESHI = "wr-yeshi";
// “五人一熊”加三个本地人：尾巴、斯斯两个觉醒者打前，鸦鸦穿着三百公斤板甲骑在白熊肉肉背上，
// 藤藤和新人芝麻糊守在商队旁边（258）
const caravan = [
  u(WEIBA, "graycoat_infantry", "alliance", 11, 4, "weiba"),
  u(SISI, "graycoat_infantry", "alliance", 11, 6, "sisi"),
  u(YAYA, "graycoat_infantry", "alliance", 12, 4, undefined, 1, 2),
  u(ZHIMA, "scavenger_militia", "alliance", 13, 5),
  // 警卫徐顺、护卫王忠守着小巷口
  u("wr-guard", "town_guard", "alliance", 12, 5),
  // 护卫凯亚出去牵牛，两条胳膊本来就挂着彩（258）
  u(KAIYA, "town_guard", "alliance", 10, 5, undefined, 0.7),
];

// 乌仇的二十名佣兵分成两队，穿着防弹衣（258~259）
const merc = (uid: string, col: number, row: number) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, 2);
const MG = "wr-mg";
const mercs = [
  // 综合体窗口的机枪
  hold(merc(MG, 4, 5), 0),
  merc("wr-n1", 6, 4), merc("wr-n2", 5, 3), merc("wr-n3", 7, 3),
  merc("wr-s1", 6, 6), merc("wr-s2", 5, 7), merc("wr-s3", 7, 7),
];

// 258~259：乌仇分出五个人去围写字楼上的狙击手，其中一个是觉醒者
const TOWER_SQUAD = ["wr-t1", "wr-t2"];
const towerSquad = [charge(merc(TOWER_SQUAD[0], 5, 9), TOWER), charge(merc(TOWER_SQUAD[1], 6, 10), TOWER)];
const towerVeteran = [charge(merc("wr-tv-1", 4, 8), TOWER)];
const towerHardcore = [charge(merc("wr-th-1", 4, 9), TOWER)];

// 259：贝特街的警卫三十余人，黑色大衣、自动武器，原是这一带的老猎人；余熊带头从佣兵背后杀到
const BETTE = ["wr-bette-1", "wr-bette-2", "wr-bette-3"];
const bette = [
  u(BETTE[0], "town_guard", "alliance", 0, 4),
  u(BETTE[1], "town_guard", "alliance", 0, 5),
  u(BETTE[2], "town_guard", "alliance", 0, 6),
];

// 259：老白和方长早就到了，一直在旁边看；上楼的佣兵被他们堵在安全通道里
const RESCUE = ["wr-laobai", "wr-fangchang"];
const rescue = [
  u(RESCUE[0], "graycoat_infantry", "alliance", 9, 9, "laobai"),
  u(RESCUE[1], "graycoat_infantry", "alliance", 8, 10, "fangchang"),
];

// 259：被前后夹击的乌仇狂化，肌肉暴涨、六亲不认，扯下路灯柱朝尾巴冲过去
const UCHOU = "wr-uchou";
const berserk = [tough(charge(u(UCHOU, "berserk_mercenary", "raiders", 3, 5, undefined, 1, 3), ALLEY))];

export const STAGE_FIFTH_RING_212: ScenarioDef = {
  ...blueprint212("all-212-fifthring"), width: 16, height: 11,
  // 清泉市北郊往城里去的废墟，和贝特街、湿地公园是同一片地方
  mapArtOrder: 2,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "乌仇的佣兵" },
  // 一场遭遇战：谁也没有后方，都不造兵
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["weiba", "sisi", "yeshi", "laobai", "fangchang"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner),
  units: [...caravan, ...mercs],
  difficultyUnits: {
    veteranOnly: [merc("wr-vo-1", 3, 4), merc("wr-vo-2", 3, 6), merc("wr-vo-3", 8, 2)],
    hardcore: [merc("wr-h-1", 3, 4), merc("wr-h-2", 3, 6)],
  },
  objectives: [
    { id: "obj-wr-alley", type: "survive", text: "守住商队躲进的小巷（失守即失败），直到援军从背后合围",
      targetCoords: [ALLEY], untilEventIds: ["evt-wr-rear"] },
    { id: "obj-wr-boss", type: "eliminate", text: "放倒狂化的乌仇", targetUnitUids: [UCHOU] },
    { id: "obj-wr-tower", type: "survive", text: "夜十守住百层写字楼，直到老白和方长赶到", targetCoords: [TOWER],
      untilEventIds: ["evt-wr-stairs"], optional: true },
    { id: "obj-wr-complex", type: "capture", text: "拿下商业综合体，端掉那挺机枪", targetCoords: [COMPLEX], optional: true },
  ],
  introDialogues: [
    say("旁白", "212年初春，雪快化完了。鼹鼠和边缘划水带着二十名觉醒者，押着十车军火去了红河镇。"),
    say("旁白", "同一天中午，牛马小队四名觉醒者护着商队从巨石城回来，在四环线边缘遇袭。夜十肩膀中了一枪。"),
    say("laobai", "回来的时候被掠夺者盯上了，大概二十来号人吧，不过问题不大。"),
    say("fangchang", "搞不好我们进去的时候，他们就已经盯上我们了。"),
    say("旁白", "404把精神叶卖进巨石城，被人盯上了。有人出五千筹码雇佣兵乌仇，抓两个北郊的“蓝外套”。"),
    say("旁白", "堵路的炮灰是他雇的，不到十五分钟死了一半。乌仇抓起了步枪。"),
    say("乌仇", "把弟兄们都叫上。老子这次亲自带队！"),
    say("旁白", "两小时后，商队再去巨石城。护卫换成觉醒者尾巴、斯斯，以及藤藤、新人芝麻糊和骑白熊肉肉的鸦鸦。"),
    say("旁白", "鸦鸦是感知系觉醒者，穿着蚊子做的三百公斤板甲，自己站不起来，只好让肉肉驮着。"),
    say("旁白", "狙击手沙齿放下了望远镜。"),
    say("沙齿", "这伙人和我们之前遇到的不同，那四个觉醒者不在队伍里面！"),
    say("旁白", "乌仇一算，自己的人足足是对面的两倍。"),
    say("旁白", "五环线1101号街，离商业综合体不到两百米。骑在熊背上的鸦鸦忽然开口。"),
    say("鸦鸦", "一定得从这儿过去吗？"),
    say("鸦鸦", "这个距离有点模糊……但应该不会错。有人在那——"),
  ],
  victoryDialogues: [
    say("旁白", "鸦鸦像坦克一样撞出烟雾，被路灯柱抽飞了。芝麻糊闭着眼朝乌仇打空了一梭子。"),
    { ...say("芝麻糊", "啊呀呀——！"), ifAlive: [ZHIMA] },
    { ...say("旁白", "乌仇肩膀血肉模糊，路灯柱正要砸下去，一把刺刀从他胸口钻了出来。站在他背后的是斯斯。"), ifAlive: [SISI] },
    { ...say("weiba", "斯！嘿嘿，还行还行，虽然差一点就回去OB了！"), ifAlive: [WEIBA, SISI] },
    { ...say("sisi", "多亏了阿尾吸引火力，不过……下次别冲这么快了。"), ifAlive: [WEIBA, SISI] },
    { ...say("fangchang", "我总感觉，这伙人不像是掠夺者。"), ifAlive: [RESCUE[1]] },
    { ...say("laobai", "我估计是佣兵，他们的作战风格和我们之前在花园街地铁站入口碰到的那伙人很像。"), ifAlive: [RESCUE[0]] },
    { ...say("yeshi", "呃……我突然想起来还没存档。"), ifAlive: [YESHI, RESCUE[0]] },
    { ...say("laobai", "就这。"), ifAlive: [YESHI, RESCUE[0]] },
    say("旁白", "一公里外，夏盐扛着步枪走下银行大厦的楼梯，吹了声口哨。"),
    say("xiayan", "搞定了。"),
    say("xiayan", "话说回来，你要是这么担心，干嘛不派个更靠谱的人？"),
    say("chuguang", "她们并不弱，她们会棘手的问题，其它T2小队碰上了一样会棘手，该团灭一样会团灭。"),
    say("chuguang", "之前牛马小队遭遇的袭击更像是一次试探。计划不是什么时候都能赶上变化的。"),
    say("旁白", "栽进土坑的那副盔甲是谁、为什么打听北郊，这时候还没有人知道。"),
  ],
  events: [
    // 258：机枪开火，一头双头牛当场打死，凯亚大腿中枪被钉在街上；二十名佣兵分两队压向小巷
    {
      id: "evt-wr-ambush", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "正西的高楼上一声枪响。领队钱莱着急地推了护卫凯亚一把。"),
        say("钱莱", "不管特么的是哪一伙人，把牛牵进来！快去！"),
        say("旁白", "那可是价值十几万筹码的货！"),
        say("旁白", "综合体的窗口一挺机枪开了火。一头双头牛当场被打死，凯亚大腿中枪，趴在街心的混凝土渣后面。"),
        { ...say("凯亚", "妈的，我特么被架住了！"), ifAlive: [KAIYA] },
        say("旁白", "护卫王忠扔出烟雾弹。二十名佣兵分两队压向小巷。"),
        say("sisi", "他们大概是想包围我们，我们得在此之前打出去。阿尾，一会儿可别冲得太快。"),
        say("weiba", "别怕，有尾巴在呢！斯，要上了喔！"),
      ],
      bombard: { coords: [], damage: 40, targetUnitUids: [KAIYA] },
    },
    // 258：夜十先打掉了沙齿，又打哑了机枪；骑摩托绕到南侧的百层写字楼二十层
    {
      id: "evt-wr-yeshi", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "又一声枪响，机枪熄了火。"),
        say("乌仇", "狙击手！散开隐蔽，小心正西方向的大楼！"),
        say("yeshi", "两个。"),
        say("旁白", "第一枪打掉的是沙齿——乌仇还以为是他擅自开了火。夜十肩上缠着绷带，没去存档，偷偷跟了一路。"),
        say("旁白", "他骑上摩托绕到战场南侧，爬上那栋百层写字楼的二十层，重新架起了狙击枪。"),
      ],
      bombard: { coords: [], damage: 70, targetUnitUids: [MG] },
      spawnUnits: [u(YESHI, "graycoat_infantry", "alliance", 8, 9, "yeshi")],
    },
    // 258~259：一副两米五的盔甲走到战场中央问路，被机枪扫进土坑
    {
      id: "evt-wr-armor", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "战场中央不知何时多了个两米五高、全身钢板的人影。双方的枪声都顿了一下。"),
        say("旁白", "盔甲下面飘出幽灵般的声音：“怎么去北郊。”"),
        { ...say("鸦鸦", "它好像不是人。"), ifAlive: [YAYA] },
        say("旁白", "乌仇还没拿定主意，手下的机枪已经扫了过去。那铁疙瘩身中二十多枪，一声不吭栽进了土坑。"),
        { ...say("weiba", "giao！"), ifAlive: [WEIBA] },
        say("乌仇", "给我打！"),
      ],
    },
    // 258~259：一发火箭弹轰进写字楼，五个佣兵围向夜十；鸦鸦被手雷震倒，起不来
    {
      id: "evt-wr-tower", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "一发火箭弹钻进写字楼的窗户，在天花板上炸开。五个佣兵散开，朝写字楼下围了过来。"),
        { ...say("yeshi", "妈耶，老子刚买到手还没捂热的装备，不至于吧！"), ifAlive: [YESHI] },
        { ...say("旁白", "小巷那边，鸦鸦甩出的手雷飞了五十米。对面回敬了两颗，她仰面倒在地上，怎么也撑不起来。"), ifAlive: [YAYA] },
        { ...say("鸦鸦", "谁，谁来拉我一把鸭！可恶……这龟壳太重了！"), ifAlive: [YAYA] },
        { ...say("旁白", "她咬着牙想：再信蚊子老娘是狗！芝麻糊顶着子弹跑了过去。"), ifAlive: [YAYA] },
      ],
      bombard: { coords: [TOWER], damage: 30, targetFactions: ["alliance"] },
      spawnUnits: towerSquad,
      difficultySpawns: { veteranOnly: towerVeteran, hardcore: towerHardcore },
    },
    // 259：摸到楼下的佣兵被远处一枪放倒——夏盐在一公里外的银行大厦上
    {
      id: "evt-wr-xiayan", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "远处又是一声枪响，摸到写字楼门口的佣兵倒下一个。听起来像LD-47j。"),
        { ...say("yeshi", "不管是谁，这枪声肯定是友军的！"), ifAlive: [YESHI] },
        say("旁白", "一公里外的银行大厦上，夏盐放下了半自动步枪。楼下的街上，停着一台湛蓝色的动力装甲。"),
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: [TOWER_SQUAD[0]] },
    },
    // 259：乌仇正想撤，贝特街的警卫从背后杀到；尾巴第一个冲进烟雾
    {
      id: "evt-wr-rear", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "乌仇算了算：不到半小时，八个人没了战斗力。他刚想撤，身后忽然枪声大作。"),
        say("旁白", "三十多个穿黑大衣的人从佣兵背后杀出。带头冲锋的余熊扫出一梭子。"),
        say("余熊", "围住他们！别让这些土匪们跑了！"),
        { ...say("sisi", "应该是贝特街，他们喊的是人联语。"), ifAlive: [SISI] },
        { ...say("weiba", "喔喔喔！乌拉！"), ifAlive: [WEIBA] },
        { ...say("sisi", "阿尾等一下——算了，一起吧。"), ifAlive: [WEIBA, SISI] },
        { ...say("旁白", "鸦鸦拳头磕了一下胸甲，朝芝麻糊一点头，合上了头盔的面罩。"), ifAlive: [YAYA] },
        { ...say("鸦鸦", "一会儿跟紧我嗷！"), ifAlive: [YAYA] },
        { ...say("芝麻糊", "嗷，嗷！"), ifAlive: [YAYA, ZHIMA] },
      ],
      spawnUnits: bette,
    },
    // 259：上楼的佣兵被老白和方长堵在安全通道里
    {
      id: "evt-wr-stairs", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "写字楼的安全通道里响起一阵枪声和爆炸。等一切平息，走上来的是老白和方长。"),
        { ...say("yeshi", "卧槽！老白？！淦……你咋跟来了。"), ifAlive: [YESHI] },
        { ...say("laobai", "保险关了，小心走火了。"), ifAlive: [YESHI] },
        { ...say("fangchang", "这不是给你机会装逼吗？省得你特么又怪老子抢你人头。"), ifAlive: [YESHI] },
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: TOWER_SQUAD },
      spawnUnits: rescue,
    },
    // 259：手下一个接一个倒下，乌仇狂化
    {
      id: "evt-wr-berserk", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "手下一个接一个倒下，乌仇目眦欲裂。"),
        say("乌仇", "老子要把你们的脑袋给剁下来！"),
        say("旁白", "他浑身肌肉暴涨，防弹衣都鼓了一圈。佣兵们纷纷躲开——老大一狂化，就六亲不认。"),
        { ...say("weiba", "喔，你就是BOSS！"), ifAlive: [WEIBA] },
        say("旁白", "他拎起半吨重的混凝土块挡住子弹，又把它抡了出去，随手扯下一根路灯柱。"),
        { ...say("weiba", "我giao！这力量也太乱来了吧？！"), ifAlive: [WEIBA] },
      ],
      spawnUnits: berserk,
    },
  ],
};

export const FIFTH_RING_UIDS = { WEIBA, SISI, YAYA, KAIYA, YESHI, MG, UCHOU, TOWER_SQUAD, BETTE, RESCUE };
