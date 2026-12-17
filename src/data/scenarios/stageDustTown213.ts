import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 557~560 章：213 年元旦，七八百公里外的尘埃镇。镇上只有三个玩家：垃圾君、我想静静、强人所难（557）。
// 火炬教会的使徒带着一支百人队来叫门：希望镇的人、松果木农庄的四十一名民兵，还有别的聚居地的生面孔（559、561）。
// 两分钟一到，看不见的火炮把磨坊炸缺了屋顶；教徒吃了纳果、打了“圣水”，胳膊被打断也一声不吭（559）。
// 燃烧兵团的先遣队坐两架蝰蛇赶到：一组降在北边两公里的废弃伐木场，步行过来；二组在空中，两枚火箭弹落在栅栏门外，
// 曳光弹扑向门外的树林。垃圾君撞开栅栏门冲进烟雾，村民们翻过矮墙追击；披灰袍的传教士逃进林子，
// 撞上了一台扛着狙击枪的动力装甲（559~560）。教徒们战斗到只剩二十来个：击毙九十二人，俘虏十一人（560）。
// 北为伐木场和林间土路，南为尘埃镇，东南是镇外的农田。
const MAP = [
  "FFFFF.F.C..FFFFF", // 0  北边两公里的废弃伐木场(8,0)
  "FFFF..F.R.F.FFFF", // 1  伐木场南侧的空地，一组在这里降落
  "FFF.F...R..F.FFF", // 2
  "FFF..u..R.u..FFF", // 3  土坡和倒下的树干：教徒的掩体
  "FFF.F..uR.F.u.F.", // 4
  "FF..F.F.R...F...", // 5  栅栏门外的树林和土坡
  "F...........R...", // 6  一米高的矮墙，中间是两人高的栅栏门(8,6)
  "F...C..u.u..u...", // 7  风车磨坊(4,7)
  "....u..C.u..u...", // 8  镇公所(7,8)
  ".....u..u..u....", // 9
  "................", // 10 镇东的农田
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", R: "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const TOWNHALL = ax(7, 8);
const MILL = ax(4, 7);
const GATE = ax(8, 6);
const YARD = ax(8, 0);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

// 镇子北边那道一米高的矮墙：村民靠在墙后、从射击孔往外打（559）
const WALL_COLS = [4, 5, 6, 7, 9, 10, 11];
const WALL = WALL_COLS.map((col) => ax(col, 6));
const brushes: GridBrush[] = [
  ...terrainBrushes,
  ...WALL_COLS.map((col): GridBrush => ({ col, row: 6, terrain: "plains", structure: { kind: "trench", faction: "alliance" } })),
  { col: 8, row: 6, terrain: "road", label: "两人高的栅栏门" },
  // 垃圾君站在镇公所三楼的窗边看着门外（559）
  { ...site(7, 8, "尘埃镇镇公所", "alliance", true), incomeCoins: 15, incomeAlloy: 0 },
  // 垃圾君带人盖的风车磨坊，第一发炮弹就落在它的屋顶上（559）
  { ...site(4, 7, "垃圾君带人盖的风车磨坊", "alliance"), ...noIncome },
  // 一组降在伐木场南侧的空地，步行前往尘埃镇（559）
  { ...site(8, 0, "北边两公里的废弃伐木场", "torch"), ...noIncome },
];
// 矮墙以南是镇子；墙外的土坡、树林都是教徒的
const startOwner = (_col: number, row: number) => (row >= 6 ? "alliance" : "torch");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const toTown = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: TOWNHALL } });

// 镇上的人：垃圾君（穿着死亡之爪专用的“猎手”外骨骼）、我想静静和几队村民（559）
const LAJIJUN = "dt-lajijun";
const JINGJING = "dt-jingjing";
const VILLAGERS = ["dt-v1", "dt-v2", "dt-v3"];
const town = [
  u(LAJIJUN, "tamed_deathclaw", "alliance", 7, 8, "lajijun"),
  u(JINGJING, "graycoat_infantry", "alliance", 9, 7),
  u(VILLAGERS[0], "scavenger_militia", "alliance", 5, 6), u(VILLAGERS[1], "scavenger_militia", "alliance", 7, 6),
  u(VILLAGERS[2], "scavenger_militia", "alliance", 10, 6),
];
// 静静喊了一嗓子，村民们抄起家伙翻过矮墙（560）
const RALLY = ["dt-v4", "dt-v5"];
const rally = [u(RALLY[0], "scavenger_militia", "alliance", 6, 7), u(RALLY[1], "scavenger_militia", "alliance", 11, 7)];

// 燃烧兵团先遣队一组：老白带着一行九人，从伐木场走过来（559~560）
const LAOBAI = "dt-laobai";
const YESHI = "dt-yeshi";
const FANGCHANG = "dt-fangchang";
const KUANGFENG = "dt-kuangfeng";
const JIEYAN = "dt-jieyan";
const corps = [
  u(LAOBAI, "power_armor", "alliance", 7, 1, "laobai"), u(YESHI, "power_armor", "alliance", 9, 1, "yeshi"),
  u(FANGCHANG, "exo_infantry", "alliance", 7, 0, "fangchang"), u(KUANGFENG, "exo_infantry", "alliance", 9, 0, "kuangfeng"),
  u(JIEYAN, "power_armor", "alliance", 5, 1),
];

// 火炬教会的百人队：吃了纳果、打了“圣水”，有的扛农具，有的扛步枪（559）
const ZEALOTS = ["dt-z1", "dt-z2", "dt-z3", "dt-z4", "dt-z5", "dt-z6", "dt-z7", "dt-z8", "dt-z9"];
const zealots = [
  toTown(u(ZEALOTS[0], "nago_zealot", "torch", 5, 4)), toTown(u(ZEALOTS[1], "nago_zealot", "torch", 6, 5)),
  toTown(u(ZEALOTS[2], "nago_zealot", "torch", 7, 4)), toTown(u(ZEALOTS[3], "nago_zealot", "torch", 9, 4)),
  toTown(u(ZEALOTS[4], "nago_zealot", "torch", 10, 5)), toTown(u(ZEALOTS[5], "nago_zealot", "torch", 11, 4)),
  toTown(u(ZEALOTS[6], "nago_zealot", "torch", 8, 3)), toTown(u(ZEALOTS[7], "nago_zealot", "torch", 4, 5)),
  toTown(u(ZEALOTS[8], "nago_zealot", "torch", 12, 5)),
];
// 披灰袍的传教士：喊完话就退进人群，不在枪口下多待（559）
const MISSIONARY = "dt-missionary";
const missionary = { ...hold(u(MISSIONARY, "nago_zealot", "torch", 5, 2, undefined, 1, 2), 0), dormant: true, dormantNote: "剧情人物 · 喊完话就退进人群，不参与交火" };
// 老玩家、硬核：叫门的人里，希望镇和别的聚居地的生面孔更多（559）
const veteranExtra = [
  toTown(u("dt-zv1", "nago_zealot", "torch", 4, 3)), toTown(u("dt-zv2", "nago_zealot", "torch", 12, 3)),
  toTown(u("dt-zv3", "nago_zealot", "torch", 3, 3)), toTown(u("dt-zv4", "nago_zealot", "torch", 13, 5)),
];
const hardcoreExtra = [
  toTown(u("dt-zh1", "nago_zealot", "torch", 3, 4)), toTown(u("dt-zh2", "nago_zealot", "torch", 13, 4)),
  toTown(u("dt-zh3", "nago_zealot", "torch", 9, 2)), toTown(u("dt-zh4", "nago_zealot", "torch", 7, 2)),
];

// 二组的蝰蛇：两枚火箭弹落在栅栏门外的阵地上，曳光弹扑向门外的树林（559）
const BEFORE_GATE = [ax(6, 5), ax(7, 5), ax(8, 5), ax(9, 5), ax(7, 4), ax(8, 4), ax(9, 4)];
const WOODS = [3, 4, 5].flatMap((row) => [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((col) => ax(col, row)));
// 看不见的火炮：没什么准头，对矮墙附近的民兵伤害不大，炸的是镇上的屋子（559）
const HOUSES = [MILL, ax(4, 8), ax(9, 8), ax(5, 9), ax(8, 9), ax(11, 9), ...WALL];

export const STAGE_DUST_TOWN_213: ScenarioDef = {
  ...blueprint212("all-213-dusttown"), width: 16, height: 11,
  // 锦河市北郊的林地和农田：沿用锦河那一关的画面
  mapArtOrder: 15,
  hostileFactions: ["torch"],
  factionLabels: { torch: "火炬教会的使徒和纳果教徒" },
  // 镇上的村民能再编几队民兵；这里还没有存档点，玩家倒下回不来
  unlockedUnitIds: ["scavenger_militia"], unlockedEliteIds: [],
  allowedGeneralIds: ["lajijun", "laobai", "yeshi", "fangchang", "kuangfeng"],
  startingResources: { coins: 100, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 6,
  tiles: buildScenarioGrid(16, 11, "alliance", "torch", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 1 as const } : t)),
  units: [...town, ...zealots, missionary],
  difficultyUnits: { veteran: veteranExtra, hardcore: hardcoreExtra },
  objectives: [
    { id: "obj-dt-town", type: "survive", text: "尘埃镇不能丢：守住镇公所", targetCoords: [TOWNHALL], wholeBattle: true },
    { id: "obj-dt-zealots", type: "eliminate", text: "打垮来叫门的教徒", targetUnitUids: ZEALOTS },
    { id: "obj-dt-mill", type: "survive", text: "守住垃圾君带人盖的风车磨坊", targetCoords: [MILL], optional: true },
  ],
  introDialogues: [
    say("旁白", "废土纪元213年1月1日。联盟的广播断断续续地传到了七八百公里外的尘埃镇。"),
    say("旁白", "尘埃镇在锦河市遗址的边缘，镇上只有三个玩家：垃圾君、我想静静和强人所难。"),
    say("旁白", "强人所难盯着的希望镇来了几个神棍，袍子上画着两个倒立的三角形：火炬教会。"),
    say("chuguang", "通知燃烧兵团，让他们集合至少一支百人队在巨石城待命，"),
    say("chuguang", "三天之内出发前往锦川行省锦河市！"),
    say("小柒", "收到！"),
    say("旁白", "老白带着先遣队坐上两架蝰蛇。下午两点，薄雾里浮现出锦河市的轮廓。"),
    say("laobai", "尘埃镇附近发现武装分子，规模在一支百人队左右……"),
    say("kuangfeng", "要放出无人机吗？"),
    say("laobai", "一组跟我降落在伐木场南侧的空地，步行前往尘埃镇。"),
    say("laobai", "二组在空中待命，打开武器保险，随时准备支援。"),
    say("旁白", "同一时间，尘埃镇的栅栏门外黑压压站着一群人，有的扛农具，有的扛步枪。"),
    say("旁白", "披长袍的传教士要镇上的人向圣子献上膝盖：“我只给你们两分钟的时间考虑。”"),
    say("lajijun", "老子不瞎……妈的，那个希望镇怎么会有这么多人？"),
  ],
  victoryDialogues: [
    say("旁白", "战斗很快结束了。教徒们愣是打到只剩二十来个，其中一半缺胳膊少腿。"),
    say("lajijun", "靠！让那BOSS跑了！"),
    { ...say("laobai", "他跑不了。"), ifAlive: [LAOBAI] },
    say("旁白", "燃烧兵团从旁边的树林里走了出来。那个披灰袍的传教士被拎着，踉踉跄跄。"),
    { ...say("yeshi", "这玩意儿也叫BOSS？充其量一个精英怪吧。"), ifAlive: [YESHI] },
    say("旁白", "传教士叫张正阳，是火炬教会的使徒。派他来的是锦河市的先行者罗乾。"),
    say("旁白", "罗乾躲在叫“圣域”的地方发号施令；整个锦河市，只剩尘埃镇没有追随圣子。"),
    say("旁白", "教徒们吃了纳果，又被注射了“圣水”：半梦半醒，不知疼痛，完全服从命令。"),
    { ...say("fangchang", "那个‘奇’，和你们是一伙的吧。"), ifAlive: [FANGCHANG] },
    say("旁白", "张正阳点了头：那个变种人部落，是整个锦河市教区最早加入他们的。"),
    { ...say("laobai", "问题在于浪潮……我们能分出的人手恐怕不多。"), ifAlive: [LAOBAI] },
    say("旁白", "战报：击毙九十二名教徒，俘虏十一人；九名村民伤亡，玩家无一人伤亡。"),
    say("旁白", "燃烧兵团动员镇上的居民，在小镇外围部署更多的防御工事和陷阱。"),
    say("chuguang", "这时间卡的也太巧了。"),
  ],
  events: [
    // 559：两分钟一到，看不见的火炮炸缺了磨坊的屋顶；教徒借着土坡和树干扫射
    {
      id: "evt-dt-shell", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "“嗖”的一声，磨坊的屋顶炸开了火光，浓烟吞没了风车。看不见炮是从哪儿打来的。"),
        say("旁白", "传教士放下撩起的袖口，看了一眼腕表：“时间到了。”"),
        say("lajijun", "干特么的！"),
        say("lajijun", "给老子打！"),
      ],
      bombard: { coords: HOUSES, damage: 10, targetFactions: ["alliance"] },
    },
    // 559：教徒被打断了胳膊也一声不吭；老白的声音从通讯频道里传来，二组的蝰蛇开火
    {
      id: "evt-dt-rockets", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "一名教徒被机枪打断了胳膊，却一声没吭，黝黑的脸上反而露出了病态的潮红。"),
        say("lajijun", "卧槽！这群疯子嗑药了！"),
        say("laobai", "你们那边什么情况？怎么打起来了？"),
        say("lajijun", "好兄弟！快拉兄弟一把！"),
        say("laobai", "红名？"),
        say("lajijun", "那必须的啊！他们先动的手！"),
        say("旁白", "两枚火箭弹落在栅栏门外的阵地上，离开掩体往前推的十几个人被火光吞没。"),
        say("旁白", "一组在伐木场南侧的空地降落，正步行赶来。"),
      ],
      bombard: { coords: BEFORE_GATE, damage: 45, targetFactions: ["torch"] },
      spawnUnits: corps,
    },
    // 559~560：曳光弹扑向门外的树林；垃圾君撞开栅栏门冲进烟雾，传教士没命似的逃进林子
    {
      id: "evt-dt-hunt", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "橙黄色的曳光像骤雨一样，朝着栅栏门外的树林扑了上去。"),
        say("lajijun", "猎杀时刻到了！"),
        say("旁白", "那个披灰袍的传教士一边叫着“魔鬼！魔鬼！”，一边没命似的逃向了一旁的林子。"),
      ],
      bombard: { coords: WOODS, damage: 15, targetFactions: ["torch"] },
      withdrawUnitUids: [MISSIONARY], withdrawLog: "披灰袍的传教士逃进了林子",
    },
    // 560：静静朝村民们喊了一嗓子，所有人翻过矮墙追了出去
    {
      id: "evt-dt-rally", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "我想静静朝村民们喊了起来。"),
        say("我想静静", "大角鹿神已经对那些狂妄的家伙降下了神罚！"),
        say("旁白", "最后一点胆小和怯懦也从村民们眼里一扫而空，所有人抄起家伙翻过了矮墙。"),
      ],
      spawnUnits: rally,
    },
  ],
};

export const DUST_TOWN_UIDS = { LAJIJUN, JINGJING, VILLAGERS, RALLY, LAOBAI, YESHI, FANGCHANG, KUANGFENG, JIEYAN, ZEALOTS, MISSIONARY, TOWNHALL, MILL, GATE, YARD };
