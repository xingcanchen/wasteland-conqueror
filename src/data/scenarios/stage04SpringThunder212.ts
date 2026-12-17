import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 北侧敌纵队向南进入公路口；西北树林为溃逃方向。格位与距离为示意压缩。
const brushes: GridBrush[] = [
  site(1, 7, "长久农庄指挥所", "alliance", true),
  site(11, 7, "省际公路口", "alliance", true),
  site(11, 1, "黑蛇辎重车队", "raiders", true),
  site(11, 2, "两门100毫米榴弹炮缴获点", "raiders", true),
  site(7, 1, "西北密林林缘哨点", "raiders"),
  site(14, 1, "生态实验基地高地（未进攻）", "raiders", false, "ruins"),
  ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15].map((col): GridBrush =>
    ({ col, row: 7, terrain: "road", owner: "alliance", supplyRoad: true })),
  ...[[5, 1], [6, 1], [5, 2], [6, 2], [7, 2], [4, 3], [5, 3], [13, 7], [14, 7], [13, 8]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "forest" })),
  { col: 15, row: 0, terrain: "mountain" },
];

export const STAGE_04_SPRINGTHUNDER_212: ScenarioDef = {
  ...blueprint212("all-04-springthunder-212"), width: 16, height: 11,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落 · 蛇氏族" },
  enemyProduction: [{ faction: "raiders", unitIds: ["raider_mob","armed_pickup"],
    startingFunds: { coins: 350, alloy: 80 }, incomeMultiplier: 1, maxAlive: 20, maxProduced: 10 }],
  unlockedUnitIds: ["scavenger_militia", "graycoat_infantry", "armed_pickup", "goblin_rocket", "aa_quad_truck"],
  unlockedEliteIds: [],
  allowedGeneralIds: ["bianyuan", "quanshui", "wenzi", "moles", "irena", "yeshi", "shaji", "weiba", "sisi"],
  startingResources: { coins: 280, alloy: 65, tech: 30, respawnPoints: 8 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, (_col, row) => row >= 6 ? "alliance" : "raiders"),
  difficultyUnits: {
    veteran: [
      u("u-04-v-1", "armed_pickup", "raiders", 11, 4),
      u("u-04-v-2", "armed_pickup", "raiders", 13, 4),
      u("u-04-v-3", "armed_pickup", "raiders", 9, 3),
      u("u-04-v-4", "raider_mob", "raiders", 13, 3),
      u("u-04-v-5", "raider_mob", "raiders", 10, 2),
      u("u-04-v-11", "armed_pickup", "raiders", 14, 3),
    ],
    hardcore: [],
  },
  units: [
    u("u-04-bianyuan", "graycoat_infantry", "alliance", 12, 6, "bianyuan"),
    u("u-04-moles", "graycoat_infantry", "alliance", 10, 6, "moles"),
    u("u-04-irena", "graycoat_infantry", "alliance", 8, 6, "irena"),
    u("u-04-yeshi", "graycoat_infantry", "alliance", 15, 3, "yeshi"),
    u("u-04-wenzi", "goblin_rocket", "alliance", 10, 9, "wenzi"),
    u("u-04-shaji", "graycoat_infantry", "alliance", 13, 6, "shaji"),
    u("u-04-rearguard", "scavenger_militia", "alliance", 1, 7),
    // 第238章确认十号坦克；骑枪断履后的残血，爬虫事件给予致命打击。
    u("u-04-tank", "conqueror_10", "raiders", 11, 3, undefined, 0.2),
    u("u-04-heishe", "armed_pickup", "raiders", 12, 2, "heishe"),
    u("u-04-pickup-1", "armed_pickup", "raiders", 10, 4),
    u("u-04-pickup-2", "armed_pickup", "raiders", 12, 4),
    // 两门炮全程一炮未发：作为待缴获阵地标记，不部署可射击的炮兵单位。
    u("u-04-wedes", "raider_mob", "raiders", 11, 2, "wedes"),
    u("u-04-baggage", "raider_mob", "raiders", 11, 1),
    u("u-04-flank-1", "raider_mob", "raiders", 10, 3),
    u("u-04-flank-2", "raider_mob", "raiders", 13, 2),
    u("u-04-flank-3", "raider_mob", "raiders", 12, 0),
  ],
  objectives: [
    { id: "obj-04-road", type: "capture", text: "控制省际公路口并保住长久农庄", targetCoords: [ax(11, 7), ax(1, 7)] },
    { id: "obj-04-baggage", type: "capture", text: "缴获辎重与两门未开火的100毫米炮", targetCoords: [ax(11, 1), ax(11, 2)] },
    { id: "obj-04-armor", type: "eliminate", text: "摧毁黑蛇纵队的坦克与前出装甲皮卡", targetUnitUids: ["u-04-tank", "u-04-pickup-1", "u-04-pickup-2"] },
    { id: "obj-04-forest", type: "capture", text: "追入西北密林截断溃兵退路", targetCoords: [ax(7, 1)], optional: true },
  ],
  introDialogues: [
    say("yeshi", "目标已经通过A标记区，正往南压向省际公路，最前面有一辆坦克探路！"),
    say("bianyuan", "哥几个隐蔽好，这雪坡就是战场正中心！砖兄，等会先拿骑枪敲断那辆坦克履带。"),
    say("wedes", "千夫长，雪太厚坦克跟不上，只带四支百人队冒进——这不是打仗，这是赌博。"),
    say("chuguang", "绝不能放敌军冲上省际公路口！全员依托伏击阵地阻击，截断他们的纵队。"),
  ],
  victoryDialogues: [
    { ...say("wedes", "没想到能在这里重逢，瓦努斯……能用这种火力和调度打垮我们，黑蛇输的不冤。"), ifAlive: ["u-04-wedes"] },
    say("chuguang", "东北威胁已解除，缴获的两门大炮也归农庄了。接下来，该看向正北20公里的远溪镇了。"),
    say("全服公告", "“春雷”行动取得胜利！404号避难所守住省际公路，俘敌257人并缴获大批辎重。"),
  ],
  events: [
    { id: "evt-04-E1", trigger: "turn", turn: 1, dialogues: [
        say("工地少年与砖", "坦克断履！老子打中了！那铁疙瘩趴窝在雪地里动不了，快集火补刀！"),
        say("bianyuan", "干得漂亮！别挤在路口吃炮弹，先绕开前出皮卡火力，集火敲掉这辆瘫痪坦克！"),
      ] },
    { id: "evt-04-E2", trigger: "turn", turn: 2,
      bombard: { coords: [ax(11, 3), ax(11, 4)], damage: 800, targetFactions: ["raiders"], targetUnitUids: ["u-04-tank"] },
      dialogues: [
        say("负债大眼", "爬虫钻到底盘引爆啦！坦克殉爆把一个百夫长和二十多号敌兵一块端了，这波血赚！"),
        say("wedes", "该死，坦克毁了！所有对讲机听令，立刻把前面探路的六支百人队全调回来解围！"),
        say("chuguang", "敌军前锋失去掩护陷入混乱，趁他们回援部队还没赶到，全线向前压进！"),
      ] },
    { id: "evt-04-E3", trigger: "turn", turn: 3, whileAlive: ["u-04-wenzi"],
      bombard: { coords: [ax(10, 3), ax(13, 2), ax(12, 0)], damage: 65, targetFactions: ["raiders"] },
      dialogues: [
        say("wenzi", "二十多发地精火箭装好蜂鸣器了！我这就往敌军后排扎堆的步兵脸上泼火雨。"),
        say("bianyuan", "卧槽这啸叫声，低配版斯图卡！快用火箭轰北面敌军后排，别让步兵靠过来！"),
      ] },
    { id: "evt-04-E4", trigger: "turn", turn: 3,
      spawnUnits: [u("u-04-quanshui", "armed_pickup", "alliance", 14, 9, "quanshui"), u("u-04-aa", "aa_quad_truck", "alliance", 15, 9), u("u-04-carrier", "armed_pickup", "alliance", 14, 10), u("u-04-motor-infantry", "graycoat_infantry", "alliance", 13, 10)],
      dialogues: [
        say("quanshui", "我们坐履带轻卡穿插到位了！先绕去敌后截断退路，优先清理对面的装甲皮卡。"),
        say("亚儿我要上厕索", "四联装20毫米防空炮就位！平均四发便能带走一辆装甲皮卡，我去侧翼点名了！"),
        say("zhandilao", "履带轻卡雪地照样狂飙！我们去堵敌后退路，正面兄弟快把战线压过去！"),
        say("wedes", "黑蛇退后，我来接手！装甲皮卡顶上去压制，百人队散成十人队向公路口冲锋！"),
        say("shaji", "对面百人队散开冲过来了！省际公路口绝对不能丢，兄弟们顶上去拼刺刀抢人头！"),
      ] },
    { id: "evt-04-E5", trigger: "turn", turn: 5,
      spawnUnits: [u("u-04-fugitive-1", "raider_mob", "raiders", 4, 2), u("u-04-fugitive-2", "raider_mob", "raiders", 5, 1), u("u-04-weiba", "graycoat_infantry", "alliance", 3, 6, "weiba"), u("u-04-sisi", "graycoat_infantry", "alliance", 4, 6, "sisi")],
      dialogues: [
        say("weiba", "前面！好多人！西边林子里钻出来好多掠夺者，是黑蛇探路的百人队杀回来了！"),
        say("sisi", "柳丁副队长带警卫队跟在后面呢！快在西侧树林边布防拦截，别让他们冲散阵脚。"),
      ] },
    { id: "evt-04-E6", trigger: "capture", coord: ax(11, 2),
      // 原著榴弹炮一炮未发、战后才在长久农庄列装（第236章），所以缴获不转给玩家操控
      // 韦德斯此时投降（还活着的话撤出战场）
      surrenderUnitUids: ["u-04-wedes"],
      dialogues: [
        say("quanshui", "掀开卡车篷布居然是一整车土豆——感谢大自然的馈赠！两门榴弹炮也完整拿下了。"),
        say("zhandilao", "这车还码着四十发100毫米炮弹和粮草！敌军后勤全瘫了，继续往西北林地包抄！"),
        { ...say("wedes", "大势已去……全军溃败已成定局，我投降，别对放下武器的降卒下死手。"), ifAlive: ["u-04-wedes"] },
        say("moles", "在林边逮住个敌军参谋！敌阵现在群龙无首，大伙守好省际公路口把残兵收割完！"),
      ] },
    // 黑蛇逃向西北密林时被富贵隔着烟雾狙杀；他若已在交战中阵亡，只播清场台词
    { id: "evt-04-E7", trigger: "capture", coord: ax(7, 1),
      bombard: { coords: [], damage: 999, targetFactions: ["raiders"], targetUnitUids: ["u-04-heishe"] },
      dialogues: [
        { ...say("heishe", "别追了！车队的粮食和女人全都归你们，放我一条生路——"), ifAlive: ["u-04-heishe"] },
        { ...say("irena", "隔着这么浓的烟都能一枪撂倒？富贵老实交代，你是不是背着系统开了透视！"), ifAlive: ["u-04-heishe"] },
        { ...say("精灵王富贵", "纯靠听声辨位加预判好吧！黑蛇已经击毙，大伙把场上剩下的装甲和溃兵全清了！"), ifAlive: ["u-04-heishe"] },
        { ...say("精灵王富贵", "林缘哨点拿下了，溃兵往密林里跑的路全断了！大伙把场上剩下的装甲和溃兵全清了！"), ifDead: ["u-04-heishe"] },
      ] },
  ],
};
