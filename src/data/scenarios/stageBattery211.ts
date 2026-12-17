import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 207~209 章：冬柳营地遇袭后，北郊第一批五个聚居地撤离。边缘划水带两支十人小队坐卡车赶到
// 二十二公里外的超威电池厂，警卫吕北刚和村长李中碰上面，嚼骨部落十夫长河狸的五支十人队和两辆
// 装甲皮卡就杀到了门口（207）。玛卡巴子的“刺拳”打哑了第一辆皮卡的机枪，第二辆躲在残骸后面接着扫；
// 一队掠夺者绕到厂区后面，玩家放弃围墙退进厂房，一百多户村民躲进后仓库，十个村民跟着吕北守第二道防线。
// 钢牙得知 404 的增援十分钟后就到，下令撤退；二十名玩家全员阵亡，掠夺者扔下近三十具尸体（209）。
// 207 的动员写进开场，209 的善后（泉水赶到、“他们是真正的勇士”、实验基地的掠夺者北撤）写进胜利对白。
// 北面是掠夺者开来的公路和小镇，南面是厂区后墙外的林子。
const MAP = [
  "u.u.Fuu.R.uuF.u.", // 0 公路从北边进镇
  ".u..u..uR.u..u.F", // 1 公路转角（第一辆装甲皮卡停在这里）
  "u..C..u.R.u..u..", // 2 镇北旧加油站(3,2)
  "...uuuuu.uuuu...", // 3 电池厂北围墙，大门(8,3)
  "u..u....R...u..u", // 4 厂区前院
  "...u...C....u...", // 5 厂房(7,5)
  ".u.u........u.u.", // 6
  "...u...C....u...", // 7 后仓库(7,7)：一百多户村民躲在这里
  "...uuu...uuuu...", // 8 南围墙，后院缺口(6~8,8)
  "F.F...F..F...F.F", // 9 厂区后面的林子（掠夺者从这里绕过来）
  "FF.FF..FF.F.FF.F", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const FACTORY = ax(7, 5);
const WAREHOUSE = ax(7, 7);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 战前生产固态氢电池的工厂，房子塌了大半，只有围墙还能用（207）
  { ...site(7, 5, "超威电池厂 · 厂房", "alliance", true), incomeCoins: 0, incomeAlloy: 0 },
  // 厂房后面的仓库：只有一扇大门和一排通风口，村民挤在里面（209）
  { ...site(7, 7, "厂房后仓库", "alliance", true), incomeCoins: 0, incomeAlloy: 0 },
  // 镇子北头的旧加油站：掠夺者的皮卡从这条公路开进来，人手从这里往前补
  { ...site(3, 2, "镇北旧加油站", "raiders"), incomeCoins: 0, incomeAlloy: 0 },
];
// 镇子北头和公路归掠夺者；围墙以内和厂区后面归我们
const startOwner = (_col: number, row: number) => (row <= 2 ? "raiders" : "alliance");
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { "超威电池厂 · 厂房": 2 };

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 边缘划水的两支十人小队：B 小队跟他在大门口，A 小队守厂区；吕北是 404 警卫队派来的年轻警卫（207）
const BIANYUAN = "bt-bianyuan";
const players = [
  u(BIANYUAN, "graycoat_infantry", "alliance", 8, 4, "bianyuan"),
  // 负债大眼：半自动步枪加了瞄准镜，“刻度线都是我自己画的”
  u("bt-fuzhai", "scavenger_militia", "alliance", 6, 4),
  // 工地少年与砖：力量系，抱着管理者配发的轻机枪，两百发子弹
  u("bt-gongdi", "graycoat_infantry", "alliance", 10, 4),
  // 滚筒洗头机：另一队，手里还剩最后一发火箭筒
  u("bt-guntong", "scavenger_militia", "alliance", 5, 7),
  u("bt-asquad", "graycoat_infantry", "alliance", 10, 7),
  u("bt-lvbei", "graycoat_infantry", "alliance", 7, 6, "lvbei"),
];

// 十夫长河狸：五支十人队、两辆装甲皮卡，计划五分钟打完、二十分钟打包战利品（209）
const TRUCK_1 = "bt-truck-1";
const raiders = [
  hold(u(TRUCK_1, "armed_pickup", "raiders", 8, 1), 1),
  hold(u("bt-beaver", "raider_mob", "raiders", 10, 0, undefined, 1, 2), 2),
  u("bt-r1", "raider_mob", "raiders", 6, 2),
  u("bt-r2", "raider_mob", "raiders", 10, 2),
  u("bt-r3", "raider_mob", "raiders", 5, 1),
  u("bt-r4", "raider_mob", "raiders", 11, 1),
];

// 209：街道尽头又开来一辆装甲皮卡，停在报废的那辆后面拿残骸当掩体，后面跟着人
const TRUCK_2 = "bt-truck-2";
const SECOND_WAVE = [TRUCK_2, "bt-r5", "bt-r6"];
const secondWave = [
  hold(u(TRUCK_2, "armed_pickup", "raiders", 8, 0), 1, ax(8, 1)),
  u(SECOND_WAVE[1], "raider_mob", "raiders", 7, 0),
  u(SECOND_WAVE[2], "raider_mob", "raiders", 9, 0),
];

// 209：一队掠夺者从正面绕到厂区后面，和 A 小组在南侧交上了火
const FLANK = ["bt-f1", "bt-f2", "bt-f3"];
const flank = [
  u(FLANK[0], "raider_mob", "raiders", 4, 10),
  u(FLANK[1], "raider_mob", "raiders", 8, 10),
  u(FLANK[2], "raider_mob", "raiders", 12, 10),
];

// 209：十名村民拿起铁管步枪和霰弹枪留了下来，跟着吕北守仓库前的第二道防线
const VILLAGERS = ["bt-villager-1", "bt-villager-2"];
const villagers = [
  u(VILLAGERS[0], "town_guard", "alliance", 6, 7),
  u(VILLAGERS[1], "town_guard", "alliance", 8, 7),
];

export const STAGE_BATTERY_211: ScenarioDef = {
  ...blueprint212("all-211-battery"), width: 16, height: 11,
  // 电池厂在清泉北郊，和冬柳营地、断剑行动同一片雪原
  mapArtOrder: 3,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落钢牙部" },
  // 掠夺者从加油站往前补人，有上限；钢牙下令撤退就停
  enemyProduction: [{ faction: "raiders", unitIds: ["raider_mob"], startingFunds: { coins: 90, alloy: 0 },
    maxAlive: 16, maxProduced: 2, fromTurn: 2, untilTurn: 6 }],
  // 坐卡车来接人的，离家二十二公里：没有避难所复活。
  // 适度开放征兵：厂房和后仓库能把拿起枪的村民编成民兵（原著有十个村民跟着吕北守第二道防线）；只有开局这点银币，敌方不变
  unlockedUnitIds: ["scavenger_militia"], unlockedEliteIds: [],
  allowedGeneralIds: ["bianyuan", "lvbei"],
  startingResources: { coins: 100, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...players, ...raiders],
  difficultyUnits: {
    veteranOnly: [u("bt-vb-1", "raider_mob", "raiders", 4, 1)],
    hardcore: [u("bt-hb-1", "raider_mob", "raiders", 4, 1), u("bt-hb-2", "raider_mob", "raiders", 12, 2),
      u("bt-hb-3", "raider_mob", "raiders", 9, 2)],
  },
  objectives: [
    { id: "obj-bt-warehouse", type: "survive", text: "守住厂房后仓库，撑到掠夺者撤走（第8回合结束）",
      targetCoords: [WAREHOUSE] },
    { id: "obj-bt-factory", type: "survive", text: "最后厂房还在我们手里", targetCoords: [FACTORY], optional: true },
    { id: "obj-bt-truck", type: "eliminate", text: "掠夺者撤走之前，打掉第二辆装甲皮卡", targetUnitUids: [TRUCK_2], optional: true },
  ],
  introDialogues: [
    say("旁白", "冬柳营地遇袭后，北郊决定搬迁。楚光动员十支小队，掩护第一批聚居地撤离。"),
    say("旁白", "玩家边缘划水带两支十人小队，坐两辆卡车赶往二十二公里外的超威电池厂。"),
    say("负债大眼", "小赌怡情，就赌一银币！猜今天的死亡大乐透，能死几个？"),
    say("工地少年与砖", "我赌五个！反正死了三天就复活，坐划水的“死亡黑车”图的就是刺激！"),
    say("旁白", "电池厂房塌了大半，只剩围墙还能用。一百多户村民在此拾荒种田，过了许多年。"),
    say("lvbei", "404号避难所警卫队吕北！奉管理者大人的命令，前来支援你们撤离！"),
    say("旁白", "村长李中刚点头，北边公路转角就停下一辆焊着钢板的皮卡，机枪扫向大门。"),
    say("bianyuan", "敌袭！司机别下车！卡车开进厂区里！"),
    say("bianyuan", "A小队就地防御，B小队跟我上！筒子准备！100码标尺，给我打！"),
  ],
  victoryDialogues: [
    say("旁白", "404指挥官泉水带着小队第一批赶到电池厂时，战斗已经结束了。"),
    { ...say("旁白", "仓库门口，边缘划水两条腿都没了，手里还死死攥着步枪。"), ifAlive: [BIANYUAN] },
    { ...say("bianyuan", "能有啥事……就是这网络连接也太他妈差了，老子已经掉线两回了。"), ifAlive: [BIANYUAN] },
    { ...say("quanshui", "划水你撑住！我这儿有绷带——"), ifAlive: [BIANYUAN] },
    { ...say("bianyuan", "别！我这可不是小伤，用了也是浪费……咱换个地方。"), ifAlive: [BIANYUAN] },
    { ...say("旁白", "仓库门口，玩家们的腕上终端VM堆在一起，带着定位，等自己人来找。"), ifDead: [BIANYUAN] },
    say("旁白", "战报：两支小队二十名玩家全员阵亡。掠夺者扔下近三十具尸体，丢了一辆装甲皮卡。"),
    say("柳丁", "他们硬是护住了仓库，让村民活了下来……他们是一群真正的勇士。"),
    say("chuguang", "驻扎在实验基地的掠夺者正在撤退，往TS市的方向去了。"),
    say("chuguang", "别高兴得太早。我们顶多拔掉了豺狼的一只牙——他们还会回来，而且一定会回来。"),
  ],
  events: [
    // 209：一名掠夺者扛着铁拳火箭筒探出掩体，火箭弹轰在电池厂外墙上
    {
      id: "evt-bt-rpg", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "“RPG——！”玛卡巴子大喊着扑开，火箭弹轰在外墙上，砖石碎块四溅。"),
        { ...say("工地少年与砖", "我去，他们的火力太猛了！这刚一照面就要白给啊？！"), ifAlive: ["bt-gongdi"] },
      ],
      bombard: { coords: [ax(7, 4), ax(8, 4), ax(9, 4)], damage: 30, targetFactions: ["alliance"] },
    },
    // 209：玛卡巴子从卡车上扛来二十毫米十二联装“刺拳”，炸翻了皮卡上的机枪手，接替的人发现机枪坏了
    {
      id: "evt-bt-fist", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "玛卡巴子从卡车扛来十二联装火箭巢，大喊“刺拳！你们躲开点！”随后开火。"),
        say("旁白", "十二枚火箭覆盖半条街，皮卡机枪手被炸死。接替的人刚爬上去，却发现机枪哑火了。"),
        { ...say("bianyuan", "我操，这啥玩意儿？！哪搞来的大杀器！"), ifAlive: [BIANYUAN] },
        { ...say("负债大眼", "哈哈，他们的机枪坏了！对面成靶子了，兄弟们打！"), ifAlive: ["bt-fuzhai"] },
      ],
      bombard: { coords: [], damage: 400, targetUnitUids: [TRUCK_1] },
    },
    // 209：第二辆装甲皮卡停在报废的那辆后面接着扫，掠夺者再次往前推
    {
      id: "evt-bt-truck2", trigger: "turn", turn: 3, unlessEventIds: ["evt-bt-retreat"],
      dialogues: [
        say("旁白", "街道尽头又开来一辆焊着钢板的皮卡，停在报废那辆后面，拿残骸当掩体。"),
        { ...say("bianyuan", "我这脸也太黑了！这尼玛到底刷了多少掠夺者？！"), ifAlive: [BIANYUAN] },
        { ...say("负债大眼", "至少刷了四个队！实验基地那伙嚼骨部落，总共也就三四辆装甲皮卡！"), ifAlive: ["bt-fuzhai"] },
      ],
      spawnUnits: secondWave,
    },
    // 209：一队掠夺者从正面绕到厂区后面；边缘划水决定放弃围墙，退进厂房
    {
      id: "evt-bt-flank", trigger: "turn", turn: 4, unlessEventIds: ["evt-bt-retreat"],
      dialogues: [
        { ...say("滚筒洗头机", "卧槽，这帮家伙搞偷袭！他们绕到了厂区的后面！"), ifAlive: ["bt-guntong"] },
        say("旁白", "枪声从厂区南侧后方响起，抄后路的掠夺者和A小队交上了火。"),
        { ...say("bianyuan", "外线顶不住了！准备放弃围墙，一会儿跟我撤回厂房里！"), ifAlive: [BIANYUAN] },
      ],
      spawnUnits: flank,
    },
    // 209：村民撤进后仓库，十个村民留下来跟着吕北守第二道防线
    {
      id: "evt-bt-lastline", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "一百多户村民躲进了厂房后的仓库。那里只有一扇大门和一排通风口，退无可退。"),
        say("旁白", "十名村民拿起铁管步枪和霰弹枪留了下来，跟着吕北守第二道防线。"),
        { ...say("bianyuan", "身后全是村民！这里就是我们最后的防线！给我守住，直到最后一人！"), ifAlive: [BIANYUAN] },
      ],
      spawnUnits: villagers,
    },
    // 209：河狸想不通，五分钟的突袭被拖成了半小时的攻坚
    {
      id: "evt-bt-beaver", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "厂房外，掠夺者十夫长河狸怎么也想不通：本想五分钟拿下，却硬生生打了半小时。"),
        say("旁白", "被拖出来的伤员只会重复一句话：“疯子！那些人是一群疯子！”"),
      ],
    },
    // 209：钢牙得知 404 的增援十分钟后就到，下令撤退；部落允许失败，不允许抗命
    {
      id: "evt-bt-retreat", trigger: "turn", turn: 9,
      dialogues: [
        say("旁白", "手下急报：“头儿！钢牙大人让我们撤退！敌人的增援最快十分钟就到！”"),
        say("旁白", "嚼骨部落允许失败，但不允许抗命。河狸咬牙下令：“撤！”"),
      ],
      surrenderFactions: ["raiders"],
      surrenderLog: "{n} 支掠夺者扔下伤员，往北撤走了",
      endProductionFactions: ["raiders"],
    },
  ],
};

export const STAGE_BATTERY_SECOND_WAVE = SECOND_WAVE;
export const STAGE_BATTERY_FLANK = FLANK;
export const STAGE_BATTERY_VILLAGERS = VILLAGERS;
