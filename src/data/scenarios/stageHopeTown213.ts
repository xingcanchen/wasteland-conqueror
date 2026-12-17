import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 568~572 章：欧格烧了尘埃镇，带着百人队扑向东边三十公里外的希望镇。中午一支箭钉在西门的柱子上，
// 兽皮上用兽血写着“欧格，要吃人。快跑！”，镇长马贺昌下令把四个出口都堵上（569）。落羽护送吴文周的商队被困在镇上，
// 撞见了老熟人星河，两人去镇南的希望农庄找农场主孔令开要人（569~570）。变种人从林子里冲出来，孔令开的飞机一头扎进田里；
// 落羽开着另一架 W-2 带他“跑路”，掉头俯冲扫射，星河穿着落羽的 K-10 带小羽们在地面标记目标（571）。
// 燃烧兵团追着欧格的足迹赶到，从变种人背后打了进来；欧格躲开了夜十的高斯步枪，抡着链锯冲向老白，
// 被热熔切割斧一斧贯穿。上百个变种人被十几二十个人追着往南跑（572）。
// 西为欧格的人藏身的林子，中间是希望镇的西墙和西门，南边是孔令开的希望农庄和东墙边的水泥跑道。
const MAP = [
  "FFFFFFF..u.u.u..", // 0  西墙(8,0)~(8,6)，只在(8,4)开了西门
  "FFFFFF.F.u.u..u.", // 1
  "FFFF.FF...u.u.u.", // 2
  "FFFFFF...u.C.u..", // 3  希望镇镇公所(11,3)
  "FF.FFFF.RRRRR...", // 4  希望镇西门(8,4)，门里是镇上的大路
  "FFFFF.FF.u.uC.u.", // 5  镇上的火炬教会教堂(12,5)
  "FFFFFFF..u.R.u..", // 6  希望镇南门(11,6)
  "FFF.FF.....R....", // 7  镇外的纳果田(9,7)
  "FF.F.......R.R..", // 8  通往农庄的泥巴小路；东墙边的水泥跑道(13,8)~(13,10)
  "F.........uC.R..", // 9  希望农庄(11,9)
  ".............R..", // 10 栽进田里的那架 W-2(10,10)
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", R: "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const GATE = ax(8, 4);
const TOWNHALL = ax(11, 3);
const CHURCH = ax(12, 5);
const FARM = ax(11, 9);
const RUNWAY = ax(13, 9);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

// 西墙：民兵和佣兵趴在射击掩体后面，被门外的弹雨压得抬不起头（571）
const WALL_ROWS = [0, 1, 2, 3, 5, 6];
const brushes: GridBrush[] = [
  ...terrainBrushes,
  ...WALL_ROWS.map((row): GridBrush => ({ col: 8, row, terrain: "plains", structure: { kind: "trench", faction: "alliance" } })),
  // 569：废土客们很少来的西大门；那支绑着兽皮的箭就钉在门口的木柱子上
  { ...site(8, 4, "希望镇西门", "alliance", true), ...noIncome },
  // 569：镇子正中央的公所，镇上有头有脸的人围着那支箭坐了一屋子
  { ...site(11, 3, "希望镇镇公所", "alliance"), incomeCoins: 15, incomeAlloy: 0 },
  // 572：镇上有火炬教会的教堂，还种了不少纳果
  { ...site(12, 5, "镇上的火炬教会教堂", "alliance"), ...noIncome },
  { col: 11, row: 6, terrain: "road", label: "希望镇南门" },
  { col: 9, row: 7, terrain: "plains", label: "镇外的纳果田" },
  // 570：三层高的炮楼像城堡一样立在农田中间，混凝土围墙圈了好大一片地
  { ...site(11, 9, "希望农庄（孔令开的炮楼）", "alliance"), ...noIncome },
  // 571：紧挨着东墙的空地有一条水泥跑道，上面还铺着正在晒的麦子
  { col: 13, row: 9, terrain: "road", label: "农庄东墙边的水泥跑道" },
  { col: 10, row: 10, terrain: "plains", label: "栽进田里的那架W-2" },
];
// 西墙以东是希望镇和农庄；墙外的林子是欧格的人
const startOwner = (col: number) => (col >= 8 ? "alliance" : "mutants");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const toGate = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: GATE } });

// 落羽开着孔令开的第二架 W-2，后座塞着孔令开；星河穿着落羽的 K-10“铁壁”外骨骼，
// 小羽的子实体们也都穿着 K-10，跟着星河朝镇子杀过去（570~571）
const LUOYU = "hp-luoyu";
const XINGHE = "hp-xinghe";
const XIAOYU = ["hp-x1", "hp-x2"];
const farmParty = [
  u(LUOYU, "mosquito_bomber", "alliance", 13, 9, "luoyu"),
  u(XINGHE, "k10_heavy_infantry", "alliance", 10, 8),
  u(XIAOYU[0], "k10_heavy_infantry", "alliance", 9, 9), u(XIAOYU[1], "k10_heavy_infantry", "alliance", 11, 8),
];
// 希望镇的民兵、镇卫所的守卫，还有被困在镇上的佣兵和商队护卫：只守西门（571）
const TOWNSFOLK = ["hp-t1", "hp-t2", "hp-t3", "hp-t4"];
const townsfolk = [
  hold(u(TOWNSFOLK[0], "town_guard", "allies", 8, 4), 1, GATE),
  hold(u(TOWNSFOLK[1], "scavenger_militia", "allies", 8, 3), 1, GATE),
  hold(u(TOWNSFOLK[2], "scavenger_militia", "allies", 8, 5), 1, GATE),
  hold(u(TOWNSFOLK[3], "town_guard", "allies", 9, 4), 1, GATE),
];

// 欧格的百人队：欧格站在越野车上扶着机枪对着门口乱扫，喽啰们跟着嗷嗷叫（571）
const OUGE = "hp-ouge";
const OUGE_POST = ax(5, 4);
const OUGE_CAR = "hp-car";
const DECURION = "hp-decurion";
const FRONT = ["hp-m1", "hp-m2", "hp-m3", "hp-m4", "hp-m5"];
const CARS = ["hp-c1", "hp-c2"];
const RIGHT = ["hp-r1", "hp-r2"];
const REAR = ["hp-b1", "hp-b2"];
const warband = [
  // 572：欧格右臂换成了金属义体，脑袋上扣着一顶 15 毫米厚的焊接钢盔；他守在自己的越野车边上指挥
  hold(u(OUGE, "mutant_cyborg", "mutants", 5, 4, undefined, 1, 3), 2),
  u(OUGE_CAR, "mutant_technical", "mutants", 5, 5),
  // 572：戴着全封闭钢盔、身上挂着钢板的十夫长，吼叫着带喽啰们往前冲
  toGate(u(DECURION, "mutant_gunner", "mutants", 7, 4, undefined, 1, 2)),
  // 571：变种人不急着一口吞掉小镇，趴在林子边上朝门口攒射，要先用恐惧压垮守军的意志
  hold(u(FRONT[0], "mutant_gunner", "mutants", 5, 3), 1), hold(u(FRONT[1], "mutant_gunner", "mutants", 5, 2), 1),
  hold(u(FRONT[2], "mutant_gunner", "mutants", 4, 5), 1), hold(u(FRONT[3], "mutant_goblin", "mutants", 5, 6), 1),
  hold(u(FRONT[4], "mutant_goblin", "mutants", 5, 0), 1),
  hold(u(CARS[0], "mutant_technical", "mutants", 4, 2), 2), hold(u(CARS[1], "mutant_technical", "mutants", 6, 1), 2),
  // 右侧阵地：正对着从农庄那边过来的路（571）
  u(RIGHT[0], "mutant_gunner", "mutants", 6, 7), u(RIGHT[1], "mutant_gunner", "mutants", 7, 8),
  // 林子深处还跟着一些，守在欧格身后
  hold(u(REAR[0], "mutant_gunner", "mutants", 2, 3), 3, OUGE_POST), hold(u(REAR[1], "mutant_gunner", "mutants", 2, 6), 3, OUGE_POST),
];
// 老玩家、硬核：跟着十夫长扑向西门的变种人更多
const veteranExtra = [toGate(u("hp-mv1", "mutant_gunner", "mutants", 3, 2)), toGate(u("hp-mv2", "mutant_gunner", "mutants", 4, 7))];
const hardcoreExtra = [toGate(u("hp-mh1", "mutant_gunner", "mutants", 5, 1)), toGate(u("hp-mh2", "mutant_gunner", "mutants", 5, 8))];

// 燃烧兵团：带尘埃镇的居民撤走后又坐蝰蛇折回来，想给午夜杀鸡他们报仇，追着变种人的足迹到了希望镇（572）
const LAOBAI = "hp-laobai";
const YESHI = "hp-yeshi";
const JIEYAN = "hp-jieyan";
const FANGCHANG = "hp-fangchang";
const KUANGFENG = "hp-kuangfeng";
const SQUADS = ["hp-s1", "hp-s2"];
const corps = [
  u(LAOBAI, "power_armor", "alliance", 1, 4, "laobai"), u(YESHI, "power_armor", "alliance", 1, 3, "yeshi"),
  u(JIEYAN, "power_armor", "alliance", 0, 3),
  u(FANGCHANG, "exo_infantry", "alliance", 0, 5, "fangchang"), u(KUANGFENG, "exo_infantry", "alliance", 0, 6, "kuangfeng"),
  u(SQUADS[0], "exo_infantry", "alliance", 1, 5), u(SQUADS[1], "exo_infantry", "alliance", 0, 4),
];

export const STAGE_HOPETOWN_213: ScenarioDef = {
  ...blueprint212("all-213-hopetown"), width: 16, height: 11,
  // 希望镇西边的林子：沿用锦河那一关的画面
  mapArtOrder: 15,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "奇部落欧格的百人队" },
  alliesLabel: "希望镇的民兵和佣兵",
  // 落羽和星河是来做任务的，燃烧兵团是追着变种人来的：都没有据点可以征兵
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["luoyu", "laobai", "yeshi", "fangchang", "kuangfeng"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner),
  units: [...farmParty, ...townsfolk, ...warband],
  difficultyUnits: { veteran: veteranExtra, hardcore: hardcoreExtra },
  objectives: [
    { id: "obj-hp-ouge", type: "eliminate", text: "干掉欧格", targetUnitUids: [OUGE] },
    { id: "obj-hp-gate", type: "survive", text: "别让变种人冲进希望镇西门", targetCoords: [GATE], wholeBattle: true },
    { id: "obj-hp-decurion", type: "eliminate", text: "打死戴全封闭钢盔的十夫长", targetUnitUids: [DECURION], optional: true },
    { id: "obj-hp-cars", type: "eliminate", text: "打掉变种人的武装越野车", targetUnitUids: CARS, optional: true },
  ],
  introDialogues: [
    say("旁白", "欧格烧了尘埃镇，带着他的百人队扑向东边三十公里外的希望镇。"),
    say("旁白", "那天中午，一支箭钉在希望镇西门的柱子上，箭上绑着一卷兽皮。"),
    say("旁白", "兽皮上用兽血写着两行歪歪扭扭的字：“欧格，要吃人。”“快跑！”"),
    say("旁白", "镇长马贺昌把四个出口都堵上了路障，想把镇上的佣兵和商队一起留下来。"),
    say("旁白", "落羽护送吴文周的商队被困在镇上，撞见了老熟人星河，两人一起去了镇南的希望农庄。"),
    say("旁白", "农场主孔令开扣着星河要接的那家人。话还没谈拢，仆人就喊着跑来：变种人打来了！"),
    say("旁白", "孔令开的飞机一头扎进了田里。落羽开出条件：我带你跑路，你把我哥们儿要的人给他。"),
    say("luoyu", "一会儿你带着小羽们杀过去……在地面帮我标记目标。"),
    say("旁白", "星河穿上落羽的K-10外骨骼，嘿嘿一笑。"),
    say("星河", "你又在开玩笑了，放心交给兄弟，你打准点儿就行。"),
    say("luoyu", "那必须的。"),
    say("旁白", "第二架W-2冲上了天。孔令开在后座欢呼，说要往南边的松果木农庄飞。"),
    say("luoyu", "你说什么？这儿风大我听不见！"),
    say("luoyu", "坐稳咯——！"),
  ],
  victoryDialogues: [
    say("旁白", "欧格重重地跪在了地上，嗜血的瞳孔渐渐涣散。战场上死一般的寂静。"),
    say("旁白", "向来追着猎物跑的变种人，反过来被十几二十个拿着枪的家伙追着往南边跑。"),
    say("旁白", "西门的掩体后面，佣兵头子握紧了拳头：“这帮家伙简直牛逼坏了！”"),
    say("旁白", "马镇长却喜忧参半：能把变种人按着脑袋锤的狠人，搞不好比变种人更难对付。"),
    say("旁白", "落羽把飞机降在小镇南边的田里。后座的孔令开已经翻了白眼，好在还有心跳。"),
    say("luoyu", "……好巧，这儿都能偶遇上。"),
    say("laobai", "是挺巧的，你是来这儿做任务？"),
    say("luoyu", "我是去松果木农庄那边接人……这任务奖励看样子不好拿啊。"),
    say("luoyu", "雇主让我跟着车队混进聚居地里面，然后趁机把他女儿给救出来。"),
    say("fangchang", "好兄弟，方便搭个顺风车不？"),
    say("fangchang", "我们需要去那个聚居地调查一些事情，关于火炬教会。"),
    say("luoyu", "刚才我们救下来的那个小镇，镇上好像就有火炬教会的教堂！"),
    say("laobai", "整个锦川行省都是这幅鬼样……不只是泛滥的纳果，还有变种人。"),
    say("laobai", "不过首先，我们得先找到我们的敌人在哪才行。"),
  ],
  events: [
    // 571：蜂鸣器拉响长鸣，W-2 从空中俯冲而下，机炮朝着小镇西边倾泻；欧格的越野车当场报废
    {
      id: "evt-hp-dive", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "空中拉响了一声刺耳的长鸣。一架顶着螺旋桨的十字架，呼啸着俯冲而下。"),
        say("旁白", "马贺昌抬头望着那架眼熟的飞机：“……孔老爷的飞机？！”"),
        say("旁白", "机炮喷出火舌，一道道曳光朝着小镇的西边倾斜而下，机头又潇洒地拉起。"),
        say("旁白", "后座的孔令开声嘶力竭：“你在干什么？！你疯了吗？？”"),
        say("luoyu", "哈哈哈！刺激！"),
        say("旁白", "欧格从报废的越野车残骸旁边爬起，死死地盯着天上的那个家伙。"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [OUGE_CAR] },
    },
    // 571：星河带着小羽们从农庄那边打了右侧阵地一个措手不及；欧格派去支援的十人队挨了一轮机炮
    {
      id: "evt-hp-flank", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "闪烁的枪焰从一侧传来，变种人右侧的小队被打了个措手不及。"),
        say("旁白", "一轮机炮像长了眼睛似的，精准地泼在了顶上去的变种人头顶。"),
      ],
      bombard: { coords: [], damage: 70, targetUnitUids: RIGHT },
    },
    // 572：燃烧兵团从变种人背后打了进来
    {
      id: "evt-hp-rear", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "又是一轮密集的枪响从变种人的后方传来，森林中响起了阵阵惨叫。"),
        say("laobai", "这兄弟开的可以啊。"),
        say("kuangfeng", "八成是自己人。"),
        say("yeshi", "卧槽？落羽兄弟？"),
        say("戒烟", "他咋在这儿？"),
        say("fangchang", "估计是做支线吧，佣兵公会刚出来的时候更新了不少任务。"),
        say("laobai", "不管为啥在这儿，既然我们的敌人是一样的，那就是队友了！"),
        say("laobai", "准备战斗！"),
        say("旁白", "通讯频道里响彻着兴奋的吼声：“给鸡兄报仇！”"),
      ],
      spawnUnits: corps,
    },
    // 572：欧格暴怒，躲开了夜十的高斯步枪和落羽的机炮，抡着链锯冲向老白的动力装甲
    {
      id: "evt-hp-rage", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "欧格右臂的金属部件剧烈抖动。"), say("ouge", "要把你们剁碎了做成馅饼！"),
        say("fangchang", "夜十！"),
        say("yeshi", "明白！"),
        say("旁白", "数马赫的质量弹射向那颗绿油油的脑袋。那变种人身子一晃，闪身躲开了。"),
        say("yeshi", "不是……这特么都能躲开？！"),
        say("fangchang", "……子弹时间？"),
        say("旁白", "欧格认出了那台动力装甲：他的兄长，就是死在这种铁疙瘩的手上！"),
        say("laobai", "交给我。"),
      ],
    },
  ],
};

export const HOPETOWN_UIDS = { LUOYU, XINGHE, XIAOYU, TOWNSFOLK, OUGE, OUGE_CAR, DECURION, FRONT, CARS, RIGHT, REAR, LAOBAI, YESHI, JIEYAN, FANGCHANG, KUANGFENG, SQUADS, GATE, TOWNHALL, CHURCH, FARM, RUNWAY };
