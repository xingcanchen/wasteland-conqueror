import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, withLooks, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 465 章：军团把 G40 号防区的弹药匀给了被佯攻的 G53 号防区。钢铁之心号钻出云层，
// 十二门 155mm 一分钟一轮，五分钟向 G40-1 号阵地倾泻了至少六十发炮弹；
// 骷髅兵团上百辆坦克和上百辆装甲卡车撞上来，不到三分钟拿下第一区段，百夫长达尼尔和副官彼得森投降。
// 鼹鼠把俘虏留给身后一公里的雄狮友军，全员上车继续向前。
// 第 466 章：五架“云蜓”贴地穿过防线左翼，遥控飞弹打掉丘陵山脊上的防空阵地；
// 五十架 W-2 从钢铁之心号起飞，蚊子带 A 编队二十架打开蜂鸣器俯冲，指挥所旁两支百人队伤亡过半；
// 装甲部队离指挥所不到五公里，千夫长佩雷恩举了白旗，燃烧兵团的空降被叫停。
const MAP = [
  "......uCu.......", // 0  第40千人队指挥所(7,0)，两侧是营帐
  ".....u.R.u......", // 1
  ".......R.u......", // 2  防空阵地(9,2)
  "..M....C....M...", // 3  前方哨所(7,3)
  "MMMM.uMRMu.MMMMM", // 4  丘陵山脊：防空阵地(5,4)(9,4)，公路垭口(7,4)
  "......uR........", // 5
  "..u....R....u...", // 6
  "uuu.uuuCuuu.....", // 7  G40-2号阵地(0~2,7)  G40-1号阵地战壕(4~10,7)，防炮洞(7,7)
  ".......R........", // 8
  "...u...R...u....", // 9
  ".......C........", // 10 骷髅兵团的出发阵地(7,10)
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", R: "road", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

// 地图画面：指挥所两侧是营帐
const LOOKS = { "6,0": "tent", "8,0": "tent" } as const;

const BUNKER = ax(7, 7);
const OUTPOST = ax(7, 3);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const legionTrench = (col: number, row: number): GridBrush =>
  ({ col, row, terrain: "ruins", owner: "legion", structure: { kind: "trench", faction: "legion" } });

const brushes: GridBrush[] = [
  ...terrainBrushes,
  ...[0, 1, 2, 4, 5, 6, 8, 9, 10].map((col) => legionTrench(col, 7)),
  { ...site(7, 10, "骷髅兵团出发阵地", "alliance"), ...noIncome },
  { ...site(7, 7, "G40-1号阵地防炮洞", "legion", true), ...noIncome, structure: { kind: "bunker", faction: "legion" } },
  { ...site(7, 3, "第40千人队前方哨所", "legion", true), ...noIncome, structure: { kind: "trench", faction: "legion" } },
  { ...site(7, 0, "第40千人队指挥所", "legion"), ...noIncome },
];
// 战壕以南是联盟一夜之间开进来的出发阵地
const startOwner = (_col: number, row: number) => (row >= 8 ? "alliance" : "legion");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
// 弹药匀给了 53 号防区：克隆人背包里凑不出二十发子弹（465）
const starved = <T extends object>(v: T) => ({ ...v, morale: "low" as const });
const clone = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => starved(u(uid, "legion_clone", "legion", col, row, undefined, 1, vet));
const gray = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "graycoat_infantry", "legion", col, row, undefined, 1, vet);

// 骷髅兵团：钢铁洪流里夹着约五十辆缴获的征服者十号和五号；打步战的装甲掷弹兵都是老玩家（465）
const MOLES = "g4-moles";
const skull = [
  u(MOLES, "alliance_tank_2", "alliance", 7, 9, "moles"),
  u("g4-tank-1", "alliance_tank_2", "alliance", 6, 9), u("g4-tank-2", "alliance_tank_2b", "alliance", 8, 9),
  u("g4-c10", "conqueror_10", "alliance", 6, 10), u("g4-c5", "conqueror_5", "alliance", 8, 10),
  u("g4-gren-1", "exo_infantry", "alliance", 5, 9, undefined, 1, 2), u("g4-gren-2", "exo_infantry", "alliance", 9, 9, undefined, 1, 2),
  u("g4-gren-3", "exo_infantry", "alliance", 7, 10, undefined, 1, 2),
  u("g4-truck-1", "armed_pickup", "alliance", 5, 10), u("g4-truck-2", "armed_pickup", "alliance", 9, 10),
];
// 钢铁之心号：从麦克伦手里缴获后成了联盟的主力，楚光和瓦努斯在舰桥上（465、466）
const AIRSHIP = "g4-ironheart";
const airship = u(AIRSHIP, "iron_heart_airship", "alliance", 10, 10, "chuguang");
// G40-1 号阵地：达尼尔的百人队，一百二十人，全队只有五枚铁拳（465）
const DANIEL = "g4-daniel";
const G40_1 = [DANIEL, "g4-d-1", "g4-d-2", "g4-d-3", "g4-d-4"];
const g40First = [
  hold(gray(DANIEL, 7, 7), 0),
  hold(clone(G40_1[1], 5, 7), 0), hold(clone(G40_1[2], 6, 7), 0),
  hold(clone(G40_1[3], 8, 7), 0), hold(clone(G40_1[4], 9, 7), 0),
];
// 隔壁 2 号阵地：蹲在战壕里都能感觉到大地在抖（466）
const G40_2 = ["g4-s2-1", "g4-s2-2"];
const g40Second = [clone(G40_2[0], 1, 7), clone(G40_2[1], 2, 7)];
// 丘陵山脊上的防空阵地（466）
const RIDGE_AA = ["g4-aa-1", "g4-aa-2", "g4-aa-3"];
const ridge = [
  hold(u(RIDGE_AA[0], "legion_quad_aa", "legion", 5, 4), 0), hold(u(RIDGE_AA[1], "legion_quad_aa", "legion", 9, 4), 0),
  hold(u(RIDGE_AA[2], "legion_quad_aa", "legion", 9, 2), 0),
  hold(clone("g4-pass", 7, 4), 0), hold(gray("g4-post", 7, 3), 0),
];
// 指挥所旁驻着两支百人队；千夫长佩雷恩带着亲卫队（466）
const HQ_CAMP = ["g4-hq-guard", "g4-hq-1", "g4-hq-2"];
const camp = [hold(gray(HQ_CAMP[0], 7, 1, 2), 1), clone(HQ_CAMP[1], 6, 0), clone(HQ_CAMP[2], 8, 0)];
// 佩雷恩把营地里的各级战斗单位重新组织了起来（466）
const RALLY = ["g4-rally-1", "g4-rally-2"];
const rally = [clone(RALLY[0], 6, 2), clone(RALLY[1], 8, 2)];
// 五架“云蜓”扑翼机：列装骷髅兵团，贴地穿过防线左翼（466）
const CLOUDWING = "g4-cloudwing";
const cloudwing = u(CLOUDWING, "cloudwing_gunship", "alliance", 1, 8);
// 五十架 W-2 从钢铁之心号起飞，蚊子带 A 编队二十架俯冲（466）
const WENZI = "g4-wenzi";
const W2 = [WENZI, "g4-w2-2"];
const w2 = [u(WENZI, "mosquito_bomber", "alliance", 11, 8, "wenzi"), u(W2[1], "mosquito_bomber", "alliance", 12, 9)];
// 跟在一公里后面的雄狮王国友军：看俘虏、清残敌（465）
const LIONS = ["g4-lion-1", "g4-lion-2"];
const guardBreach = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: ax(3, 7) } });
const lions = [guardBreach(u(LIONS[0], "lion_regulars", "allies", 4, 10)), guardBreach(u(LIONS[1], "lion_regulars", "allies", 3, 9))];

// 老玩家、硬核：佩雷恩手里能重新组织起来的人更多，隔壁几个区段的百人队也离开战壕往公路上堵。
// 两档敌军都是 28 队（制作人定的兵量，不靠提质）：老玩家多 veteranUnits，硬核换成更硬的 hardcoreUnits，两档都多两队第 3 回合的增援。
const tough = <T extends object>(v: T) => ({ ...v, morale: "high" as const });
const veteranUnits = [
  hold(tough(gray("g4-v-1", 7, 5, 3)), 0), hold(gray("g4-v-2", 6, 5, 2), 1),
  hold(clone("g4-v-3", 4, 4, 2), 0), hold(clone("g4-v-4", 10, 4, 2), 0),
  hold(gray("g4-v-5", 8, 3, 2), 1), hold(gray("g4-v-6", 6, 3, 2), 1),
  hold(tough(gray("g4-v-7", 7, 2, 3)), 1),
  clone("g4-v-8", 0, 6, 2), clone("g4-v-9", 1, 6, 2),
];
const hardcoreUnits = [
  hold(tough(gray("g4-h-1", 7, 6, 3)), 0), hold(tough(gray("g4-h-2", 5, 5, 3)), 1), hold(tough(gray("g4-h-3", 9, 5, 3)), 1),
  hold(gray("g4-h-4", 6, 6, 3), 1), hold(gray("g4-h-5", 8, 6, 3), 1), hold(gray("g4-h-6", 4, 5, 3), 1), hold(gray("g4-h-7", 10, 5, 3), 1),
  hold(tough(gray("g4-h-8", 6, 1, 3)), 1), hold(gray("g4-h-9", 8, 5, 2), 1),
];
// 第 3 回合佩雷恩重新组织起来的人（老玩家、硬核都有）
const rallyVeteran = [gray("g4-rv-1", 5, 2, 2), gray("g4-rv-2", 8, 1, 2)];

const whiteFlag = ["evt-g4-flag"];

export const STAGE_G40_BLITZ_212: ScenarioDef = {
  ...blueprint212("all-212-g40blitz"), width: 16, height: 11,
  mapArtOrder: 11,
  hostileFactions: ["legion"],
  factionLabels: { legion: "军团第40千人队" },
  alliesLabel: "雄狮王国友军",
  // 深入敌后的装甲矛头：不能征兵，也没有复活点
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["moles", "wenzi", "chuguang"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 6,
  tiles: withLooks(buildScenarioGrid(16, 11, "alliance", "legion", brushes, startOwner), LOOKS),
  units: [...skull, airship, ...g40First, ...g40Second, ...ridge, ...camp],
  difficultyUnits: { veteran: [], veteranOnly: veteranUnits, hardcore: hardcoreUnits },
  objectives: [
    { id: "obj-g4-trench", type: "capture", text: "撕开G40-1号阵地：拿下防炮洞", targetCoords: [BUNKER] },
    { id: "obj-g4-post", type: "capture", text: "空袭之后，冲到第40千人队指挥所前的哨所",
      targetCoords: [OUTPOST], afterEventIds: ["evt-g4-raid"] },
    { id: "obj-g4-aa", type: "eliminate", text: "冲到第40千人队前方哨所之前，打哑山脊上的防空阵地", targetUnitUids: RIDGE_AA, optional: true },
  ],
  introDialogues: [
    say("旁白", "落霞行省，G40号防区。军团把这里的弹药匀给了G53号防区——那里被联盟佯攻了半个月。"),
    say("旁白", "军团把联盟的卧底穿山甲吹成了战神，今天广播却没提他。百夫长达尼尔和副官彼得森就着肉汤分杜松子酒。"),
    say("达尼尔", "看来那群野蛮人也会害怕。"),
    say("旁白", "可他的克隆兵凑不出二十发子弹，百人队只有五枚铁拳。"),
    say("旁白", "从这里进攻，补给线要拉长两百公里，39号和41号阵地还会像口袋一样合拢。军团认定没人会来。"),
    say("旁白", "泉水指挥官偏偏选了这里。联盟没留退路，由玩家组成的装甲前锋骷髅兵团更没想过踩刹车。"),
  ],
  victoryDialogues: [
    say("瓦努斯", "他们投降了。"),
    say("chuguang", "行动比计划还要顺利。我们的士兵比预期中提前一个小时完成了目标。"),
    say("旁白", "燃烧兵团五百精锐还坐在二十架“蜻蜓”运输机里。没等他们跳伞，第40千人队已经举了白旗。"),
    say("旁白", "老玩家记得的是一年前悍不畏死的克隆兵团。克隆团还是那个克隆团，拥有十数个兵团的联盟已经今非昔比。"),
    say("瓦努斯", "我们不妨再大胆一点：将装甲部队向前推进一百公里，配合空降部队突袭第4万人队的指挥部。"),
    say("chuguang", "我也是这么想的。通知死亡兵团那边，他们可以行动了。"),
    say("小柒", "好嘞！"),
    say("旁白", "军团第4万人队的万夫长索夫特，敲了敲地图上的330高地。"),
    say("soft", "务必将这条拱进来的虫子，给我掐死在这条公路上！"),
  ],
  events: [
    // 465：钢铁之心号钻出云层
    {
      id: "evt-g4-shell", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "联盟从军团夺来的钢铁之心号钻出云层，利刃般悬在空中。"),
        say("达尼尔", "敌方飞艇！所有人！隐蔽！"),
        say("旁白", "十二枚155mm炮弹砸在G40-1号阵地上。三十余人当场毙命，一百二十人的百人队一半没了战斗力。"),
        say("旁白", "一名十夫长抬着头：“这是100mm火炮？！”“联盟的人改装了那艘飞艇！更换了口径更大的火炮——”"),
        say("旁白", "一分钟一轮，足足五分钟。达尼尔抓起了电台。"),
        say("达尼尔", "联盟正在攻击我们的阵地，我们需要增援——！"),
        say("旁白", "对面只有持续不断的忙音。"),
        say("旁白", "尘埃里露出上百辆坦克和上百辆焊着钢板的卡车。"),
        say("彼得森", "妈的……他们是把所有坦克都开到了咱们这儿吗？！"),
        say("moles", "清理战壕和防炮洞！找到军团的指挥所！看见电台和地图的准没错！"),
      ],
      bombard: { coords: [], damage: 60, targetFactions: ["legion"], targetUnitUids: G40_1 },
    },
    // 466：云蜓贴地穿过左翼，遥控飞弹落在山脊的防空阵地上
    {
      id: "evt-g4-cloudwing", trigger: "turn", turn: 2, unlessEventIds: whiteFlag,
      dialogues: [
        say("旁白", "五架“云蜓”扑翼机贴着地面穿过防线左翼。炮火底下的阵地没人看见它们，后方的雷达毫无准备。"),
        say("旁白", "等它们出现在雷达上，遥控飞弹已经落在丘陵山脊的防空阵地上，火光吞没了防空炮和沙袋。"),
        say("旁白", "军团在这片天上只剩一架“佩刀”战斗机。联盟的落羽开着改装过的“凌云”去拖住它。"),
      ],
      bombard: { coords: [], damage: 100, targetFactions: ["legion"], targetUnitUids: RIDGE_AA },
      spawnUnits: [cloudwing],
    },
    // 466：W-2 从钢铁之心号起飞；指挥所乱成一团
    {
      id: "evt-g4-w2", trigger: "turn", turn: 3, unlessEventIds: whiteFlag,
      dialogues: [
        say("旁白", "五十架W-2“蚊式”攻击机陆续从钢铁之心号起飞，护着载有燃烧兵团的运输机越过防线。"),
        say("旁白", "营地里有人仰着头喊：“飞机！联盟的飞机！”“怎么会有这么多！”“我们的飞机呢？！”"),
        say("旁白", "千夫长佩雷恩揪住了副官的衣领。"),
        say("佩雷恩", "我们的防空炮呢！还有前线的十支千人队！为什么一点消息都没有！"),
        say("佩雷恩", "告诉达尼尔，让他不惜一切代价务必守住！就算守不住，也至少给我撑住半小时！"),
        say("旁白", "他向万人队呼叫增援，随后带着亲卫队，把营地里的各级战斗单位重新组织起来。"),
      ],
      spawnUnits: [...w2, ...rally],
      difficultySpawns: { veteran: rallyVeteran, hardcore: [] },
    },
    // 466：蚊子带 A 编队俯冲
    {
      id: "evt-g4-raid", trigger: "turn", turn: 4,
      dialogues: [
        { ...say("wenzi", "B编队继续护航，A编队的弟兄们跟我上！"), ifAlive: [WENZI] },
        { ...say("wenzi", "把蜂鸣器都给爷打开！他们的防空警报声太小，一听就没吃饱！咱给他们加点料哈哈！"), ifAlive: [WENZI] },
        say("旁白", "二十架“蚊式”脱离编队调头俯冲。长鸣像死神的号角，二十枚一百公斤的航弹坠下，营帐化作火海。"),
        say("旁白", "仅仅一轮空袭，驻扎在指挥所附近的两支百人队便已伤亡过半。"),
      ],
      bombard: { coords: [], damage: 60, targetFactions: ["legion"], targetUnitUids: HQ_CAMP },
    },
    // 465：防炮洞里的两个百夫长投降，俘虏留给雄狮友军
    {
      id: "evt-g4-breach", trigger: "capture", coord: BUNKER,
      dialogues: [
        say("irena", "喂，里面还有活人吗？没活人我们就扔燃烧瓶了。"),
        { ...say("旁白", "“别！别开枪！我们投降！”达尼尔和彼得森连滚带爬跑出来，抱着头蹲在墙角。"), ifAlive: [DANIEL] },
        { ...say("精灵王富贵", "好家伙，俩百夫长一正一副蹲一起了。"), ifAlive: [DANIEL] },
        say("moles", "俘虏留在原地，所有步兵上车！这里留给友军，我们继续向前！动作快！"),
        say("旁白", "雄狮王国的友军就在身后一公里。被扔下的俘虏一脸懵：前后不到十分钟，一切都结束了。"),
        { ...say("彼得森", "……这些人真的是土著吗？"), ifAlive: [DANIEL] },
        { ...say("达尼尔", "如果一切顺利，我们用不了多久就能回家了。"), ifAlive: [DANIEL] },
      ],
      surrenderUnitUids: G40_1,
      surrenderLog: "{n} 支G40-1号阵地的守军放下武器",
      spawnUnits: lions,
    },
    // 466：装甲部队离指挥所不到五公里，佩雷恩举白旗
    {
      id: "evt-g4-flag", trigger: "capture", coord: OUTPOST, afterEventIds: ["evt-g4-raid"],
      dialogues: [
        say("旁白", "钢铁之心号飞临战场上空，像一片乌云。佩雷恩望着头顶缓缓走过的炮管，灵魂都在颤抖。"),
        say("旁白", "副官拄枪走来：“一支装甲部队正从G40-1号防线向我们的方向前进……距离我们只剩不到五公里。”"),
        say("旁白", "“长官……我们现在该怎么办？”佩雷恩垂下了肩膀。"),
        say("佩雷恩", "……先救治伤员。"),
        say("旁白", "指挥所升起了白旗。"),
        say("旁白", "他输得莫名其妙。这真的是那个被穿山甲百人队轻松歼灭了三千人的联盟吗？！"),
      ],
      surrenderFactions: ["legion"],
      surrenderLog: "{n} 支第40千人队的部队举了白旗",
    },
  ],
};

export const G40_BLITZ_UIDS = { MOLES, AIRSHIP, DANIEL, G40_1, G40_2, RIDGE_AA, HQ_CAMP, RALLY, CLOUDWING, WENZI, W2, LIONS };
