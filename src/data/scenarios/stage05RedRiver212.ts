import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

const brushes: GridBrush[] = [
  site(1, 10, "垃圾城北口", "alliance"),
  // 引擎没有护送判定：马蹄镇设为待接管城市，capture 抽象军火交接，不声称限定卡车占领。
  site(5, 5, "马蹄镇军火交接点", "raiders", true),
  // 红河镇守军在镇口挖了战壕（第 257~277 章双方挖壕对轰），开局就有工事
  { ...site(8, 6, "红河镇商会区", "alliance", true), structure: { kind: "trench", faction: "alliance" } },
  // 主峰用可占领的城市工事；周围山格才是不可通行的地形。
  site(8, 2, "鹿头山主峰战壕", "raiders", true),
  site(9, 8, "西垃圾山采掘场", "alliance", false, "ruins"),
  site(11, 7, "东垃圾山采掘场", "alliance", false, "ruins"),
  site(7, 9, "404红河驻地（后期建立）", "alliance"),
  site(2, 3, "蛇氏族西路卡口", "raiders", false, "ruins"),
  site(9, 0, "蛇氏族北路营地", "raiders", false, "ruins"),
  ...[[2, 9], [3, 8], [4, 7], [5, 6], [6, 6], [7, 6], [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 5], [15, 5], [9, 1], [9, 4], [9, 5]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "road", supplyRoad: true })),
  ...[6, 7, 9, 10, 11].map((col): GridBrush => ({ col, row: 2, terrain: "mountain" })),
  ...[7, 8, 10, 11, 12].map((col): GridBrush => ({ col, row: 0, terrain: "forest" })),
  ...[6, 7, 8, 9, 10, 11, 12].map((col): GridBrush => ({ col, row: 3, terrain: "ruins" })),
];

export const STAGE_05_REDRIVER_212: ScenarioDef = {
  ...blueprint212("all-05-redriver-212"), width: 16, height: 11,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落 · 蛇氏族" },
  // 红河镇前沿战壕的民兵和镇边的本地炮组由友军 AI 带；镇里的守军归玩家——镇子丢了就输，第一回合敌人就能摸到镇口，玩家必须能亲自布防
  alliesLabel: "红河镇民兵",
  // Ch.257-277: three Snake clan battalions; reinforce with regular troops; ten replacements cap.
  enemyProduction: [{ faction: "raiders", unitIds: ["raider_mob", "armed_pickup", "mortar_squad"],
    startingFunds: { coins: 220, alloy: 50 }, incomeMultiplier: 1, maxAlive: 18, maxProduced: 10 }],
  unlockedUnitIds: ["scavenger_militia", "graycoat_infantry", "armed_pickup", "mortar_squad"],
  unlockedEliteIds: [], allowedGeneralIds: ["bianyuan", "moles", "irena"],
  startingResources: { coins: 320, alloy: 80, tech: 20, respawnPoints: 6 }, maxTurns: 14,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, (_col, row) => row >= 5 ? "alliance" : "raiders"),
  difficultyUnits: {
    veteran: [
      u("u-05-v-1", "mortar_squad", "raiders", 8, 3),
      // 皮卡保留在北侧山后，第一回合不能冲进红河镇（openingTurn.test.ts）。
      u("u-05-v-2", "armed_pickup", "raiders", 12, 1),
    ],
    // 镇口的第二门迫击炮只放老玩家档：硬核档敌军血更厚，再加它镇子第三回合就守不住；
    // 硬核改在北面山后多放三辆守山的装甲皮卡，拖慢玩家拿主峰，而不是一开局就压垮红河镇
    veteranOnly: [u("u-05-v-11", "mortar_squad", "raiders", 8, 4), u("u-05-v-12", "raider_mob", "raiders", 12, 2)],
    hardcore: [[6, 1], [7, 1], [10, 1]].map(([col, row], i) =>
      ({ ...u(`u-05-h-${i + 1}`, "armed_pickup", "raiders", col, row), anchor: { ...ax(col, row), radius: 1 } })),
  },
  units: [
    u("u-05-bianyuan", "graycoat_infantry", "alliance", 3, 9, "bianyuan"),
    u("u-05-moles", "graycoat_infantry", "alliance", 2, 8, "moles"),
    u("u-05-irena", "graycoat_infantry", "alliance", 3, 10, "irena"),
    u("u-05-truck-1", "armed_pickup", "alliance", 1, 10),
    u("u-05-truck-2", "armed_pickup", "alliance", 2, 10),
    u("u-05-truck-3", "armed_pickup", "alliance", 2, 9),
    u("u-05-escort", "scavenger_militia", "alliance", 1, 9),
    u("u-05-town", "scavenger_militia", "alliance", 8, 6),
    { ...u("u-05-local-mortar", "mortar_squad", "allies", 7, 6), anchor: { ...ax(7, 6), radius: 1 } },
    { ...u("u-05-trench", "scavenger_militia", "allies", 7, 3), anchor: { ...ax(7, 3), radius: 1 } },
    u("u-05-west-guard", "raider_mob", "raiders", 2, 3),
    u("u-05-west-car", "armed_pickup", "raiders", 2, 2),
    u("u-05-peak", "raider_mob", "raiders", 8, 2),
    u("u-05-trench-1", "raider_mob", "raiders", 9, 3),
    u("u-05-trench-2", "raider_mob", "raiders", 10, 3),
    u("u-05-car-1", "armed_pickup", "raiders", 9, 4),
    u("u-05-car-2", "armed_pickup", "raiders", 11, 3),
    u("u-05-enemy-mortar", "mortar_squad", "raiders", 9, 1),
    u("u-05-north", "raider_mob", "raiders", 9, 0),
  ],
  objectives: [
    { id: "obj-05-delivery", type: "capture", text: "接管马蹄镇交接点（以占领抽象护送交货）", targetCoords: [ax(5, 5)] },
    { id: "obj-05-peak", type: "capture", text: "夺取鹿头山主峰工事", targetCoords: [ax(8, 2)] },
    { id: "obj-05-hold", type: "survive", text: "坚守红河镇至第14回合结束", targetCoords: [ax(8, 6)] },
    { id: "obj-05-mines", type: "capture", text: "保护两座垃圾山采掘场", targetCoords: [ax(9, 8), ax(11, 7)], optional: true },
  ],
  introDialogues: [
    say("负债大眼", "上百公里还要绕路垃圾城，死回清泉这趟岂不白走，策划真不做人！"),
    say("工地少年与砖", "废啥话，前面就是红河镇方向，直接端起轻机枪冲过去刷赏金多爽！"),
    say("bianyuan", "醒醒，对面三支千人队五六千人，咱是去送货的，不是去送人头的！"),
    say("moles", "都跟紧车队沿公路向北，护送卡车进马蹄镇，千万别让货车全炸了！"),
  ],
  victoryDialogues: [
    say("moles", "这仗还早着呢，双方还在鹿头山一线耗着，好在驻地和军火都稳下来了。"),
    say("bianyuan", "小队出发十人回来剩五个，好在驻军稳住了，清泉要打浪潮决战，先撤回去！"),
    say("irena", "总算活着撤回清泉了！‘死亡兵团’名号已打响，接下来全员奔赴浪潮决战。"),
  ],
  events: [
    // 不借用 crawler_swarm 的黏菌名称冒充红河异种：此处用对白表现绕行巢穴。
    { id: "evt-05-E1", trigger: "turn", turn: 2, dialogues: [
        say("moles", "小心路边荒地！窜出一窝很多条腿的多足兽，先清掉别让它们啃卡车。"),
        say("irena", "快把路边这两群多足兽清掉！打完正好烤两条腿尝尝，省一口干粮。"),
      ] },
    { id: "evt-05-E2", trigger: "turn", turn: 3,
      spawnUnits: [u("u-05-fake-tank", "armed_pickup", "raiders", 4, 9, undefined, 0.3, 0), u("u-05-fake-raider", "raider_mob", "raiders", 4, 10)],
      dialogues: [
        say("bianyuan", "前面跳出一伙自称嚼骨的货色，居然还推了辆‘征服者’坦克挡道？"),
        say("moles", "别被吓住！那坦克是木头做的，佣兵冒充来讹商队的，直接清掉推进！"),
      ] },
    { id: "evt-05-E3", trigger: "capture", coord: ax(5, 5),
      spawnUnits: [u("u-05-delivered-mortar", "mortar_squad", "alliance", 5, 6), u("u-05-delivered-rockets", "goblin_rocket", "alliance", 6, 5)],
      dialogues: [
        say("马蹄铁商会", "军火到了！我们被那些野蛮人的装甲皮卡折磨够呛，88迫击炮快架上！"),
        say("bianyuan", "避难所承诺过：嚼骨部落是所有人的麻烦！日薪50银、杀一人20、灭队500！"),
        say("moles", "骑枪步枪专打装甲皮卡，配合火箭弹守住红河镇和垃圾山，再往北推进！"),
      ] },
    { id: "evt-05-E4", trigger: "turn", turn: 5,
      bombard: { coords: [ax(7, 3), ax(8, 3)], damage: 35, targetFactions: ["alliance", "allies"] },
      spawnUnits: [u("u-05-north-reinforce-1", "raider_mob", "raiders", 10, 0), u("u-05-north-reinforce-2", "raider_mob", "raiders", 10, 1)],
      dialogues: [
        say("旁白", "蛇氏族从北路增兵并开始炮击，双方挖开战壕互相炮轰，前线陷入阵地战。"),
        say("bianyuan", "别傻蹲战壕挨炸！发挥机动性绕侧翼，配合我方迫击炮先拔掉对面炮兵。"),
      ] },
    { id: "evt-05-E5", trigger: "turn", turn: 7,
      dialogues: [
        say("irena", "论坛有人问红河镇刺不刺激？也还行，就是这儿太荒凉了，前线正僵持呢。"),
        say("旁白", "清泉战报：65号街阻击战125名玩家阵亡，本线务必守稳红河镇与垃圾山。"),
      ] },
    { id: "evt-05-E6", trigger: "turn", turn: 8,
      spawnUnits: [u("u-05-east-1", "raider_mob", "raiders", 15, 5), u("u-05-east-2", "raider_mob", "raiders", 15, 6), u("u-05-east-car", "armed_pickup", "raiders", 14, 6)],
      dialogues: [
        say("红河镇矿主", "不好，蛇氏族第三支千人队沿东路杀来了，还带着装甲皮卡直扑红河镇！"),
        say("moles", "东路告急！快调人手回防红河镇和东侧垃圾山，先集火打掉装甲皮卡！"),
      ] },
    { id: "evt-05-E7", trigger: "capture", coord: ax(8, 2),
      dialogues: [
        say("旁白", "鹿头山拿下！二十人追着百余掠夺者满山跑，哨声追进林子，残敌士气暴跌。"),
        say("红河镇佣兵", "连哨声都不带停……他们是‘死亡兵团’！山后林子里的掠夺者全吓懵了。"),
        say("bianyuan", "换上同款灰外套果然好使，掠夺者看见就怂一分！趁势清扫山后林子残敌。"),
      ] },
    { id: "evt-05-E8", trigger: "turn", turn: 11,
      spawnUnits: [u("u-05-night-1", "raider_mob", "raiders", 7, 1), u("u-05-night-2", "raider_mob", "raiders", 8, 1)],
      dialogues: [
        say("moles", "当地守军太散了，白天打下来的阵地，一到晚上又丢了回去，敌军又扑上来了！"),
        say("bianyuan", "别只留民兵看山头，北边反扑的掠夺者不少，主力立刻回防死守鹿头山！"),
      ] },
  ],
};
