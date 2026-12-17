import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 204~207 章：断剑行动当晚 404 搬空了中洲实验基地，嚼骨部落钢牙部的嫡系扑了个空，转头在北郊就地劫掠。
// 清晨，十夫长羽和铁膝带着二十来个掠夺者烧进冬柳营地（206）。方长、夜十、狂风、戒烟四人骑车赶到：
// 夜十和狂风占西坡狙击，方长和戒烟从东门冲进村；红色信号弹召来两辆卡车、四十来个掠夺者，
// 紧接着扳手和泉水带的援军从南边林子里杀出，掠夺者丢下伤员逃走（207）。
// 204~205（扑空的实验基地、搬迁会议）写进开场；207 的善后与第一批撤离计划写进胜利对白。
// 北为掠夺者卡车开来的方向，南为援军来的方向。
const MAP = [
  "FFF.FFFF.FFFFF.F", // 0 北面林子边缘（卡车停在这里）
  "F.F..F.....F..FF", // 1
  "FF.F..F.F.F..F.F", // 2
  "F..F.u..u..u.F.F", // 3 村子北边烧着的栅栏
  ".....u.u.u.u.F.F", // 4 西北角那堵最厚的泥墙(5,4)
  "..C..u..C.u....F", // 5 护林人小屋(2,5)、水井广场(8,5)、东门(11,5)
  ".....u.u..u..F.F", // 6
  "F.F.........F..F", // 7 村子南边的空地
  "FF.F.F..F.F.F.FF", // 8
  "F.FF..F..F.F..FF", // 9 南面林子（援军从这里杀出）
  "FFF.FF.FF.FF.FFF", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const SQUARE = ax(8, 5);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 冬柳营地七十余户；村中央的水井广场是掠夺者堆战利品、给村民分拨的地方（206）
  { ...site(8, 5, "冬柳营地 · 水井广场", "raiders", true), incomeCoins: 0, incomeAlloy: 0 },
  // 森林公园里的护林人小屋，西侧缓坡是唯一能俯瞰村子的地方（205~206）
  { ...site(2, 5, "护林人小屋", "alliance"), incomeCoins: 0, incomeAlloy: 0 },
  // 北面林道尽头的伐木工棚：掠夺者的卡车停在这里，一批批往村里送人（206）
  { ...site(8, 0, "北林道伐木工棚", "raiders"), incomeCoins: 0, incomeAlloy: 0 },
];
// 西坡、东门外和南面林子是 404 的人摸进来的方向；村子和北面归掠夺者
const startOwner = (col: number, row: number) =>
  (col <= 3 && row >= 3 && row <= 7) || (col >= 12 && row >= 4) || row >= 8 ? "alliance" : "raiders";
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { "冬柳营地 · 水井广场": 2 };

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 方长小队：夜十（感知系狙击手）和狂风（机械右臂）在西坡，方长（复合弓）和戒烟（镰刀突击步枪）摸到东门（205~206）
const players = [
  u("ww-yeshi", "scavenger_militia", "alliance", 2, 4, "yeshi"),
  u("ww-kuangfeng", "graycoat_infantry", "alliance", 3, 5, "kuangfeng"),
  u("ww-fangchang", "scavenger_militia", "alliance", 12, 5, "fangchang"),
  u("ww-jieyan", "graycoat_infantry", "alliance", 12, 6),
];

// 钢牙麾下两名十夫长羽、铁膝带的二十来个掠夺者：鬣狗皮外套、开膛者步枪上插着刺刀（206）
const EXECUTIONER = "ww-executioner";
const LMG = "ww-lmg";
const raiders = [
  // 羽：脖子上挂着颅骨，反应快得躲开了夜十的第二枪，疑似觉醒者
  hold(u("ww-yu", "raider_mob", "raiders", 8, 4, undefined, 1, 2), 1),
  hold(u("ww-tiexi", "raider_mob", "raiders", 7, 6, undefined, 1, 2), 1),
  // 自动步枪改的班用机枪，架着两脚架和弹鼓，压得西坡抬不起头
  hold(u(LMG, "raider_mob", "raiders", 9, 4), 1),
  // 水井边拿男孩的妹妹打赌的那个掠夺者：夜十第一枪打的就是他
  u(EXECUTIONER, "raider_mob", "raiders", 8, 6, undefined, 1, 0),
  hold(u("ww-raider-1", "raider_mob", "raiders", 6, 4), 1),
  hold(u("ww-raider-2", "raider_mob", "raiders", 10, 6), 1),
  hold(u("ww-raider-3", "raider_mob", "raiders", 9, 5), 1),
];

// 206：红色信号弹召来北边两辆卡车，四十来个掠夺者分四队从北往南压，来给村里的人解围（守着村子三格以内）
const TRUCKS = ["ww-truck-1", "ww-truck-2"];
const NORTH = [...TRUCKS, "ww-north-1", "ww-north-2", "ww-north-3", "ww-north-4"];
const toVillage = <T extends object>(v: T) => ({ ...v, anchor: { ...SQUARE, radius: 3 } });
const northForce = [
  u(TRUCKS[0], "armed_pickup", "raiders", 6, 1),
  u(TRUCKS[1], "armed_pickup", "raiders", 9, 1),
  u(NORTH[2], "raider_mob", "raiders", 3, 1),
  u(NORTH[3], "raider_mob", "raiders", 7, 2),
  u(NORTH[4], "raider_mob", "raiders", 10, 1),
  u(NORTH[5], "raider_mob", "raiders", 12, 1),
].map(toVillage);

// 206~207：警卫队长扳手和泉水指挥官带着几十号人从南边林子杀出来，冲锋哨一响喊杀声震天
const RELIEF = ["ww-banshou", "ww-quanshui", "ww-relief-1", "ww-relief-2", "ww-relief-3"];
const relief = [
  u(RELIEF[0], "graycoat_infantry", "alliance", 7, 9, "banshou"),
  u(RELIEF[1], "graycoat_infantry", "alliance", 9, 9, "quanshui"),
  u(RELIEF[2], "scavenger_militia", "alliance", 5, 9),
  u(RELIEF[3], "scavenger_militia", "alliance", 11, 9),
  u(RELIEF[4], "graycoat_infantry", "alliance", 8, 10),
];

export const STAGE_WINTERWILLOW_211: ScenarioDef = {
  ...blueprint212("all-211-winterwillow"), width: 16, height: 11,
  // 冬柳营地和第 3 关断剑行动同在清泉北郊的雪林
  mapArtOrder: 3,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落钢牙部" },
  // 掠夺者从卡车上往村里补人，有上限；援军一到就跑
  enemyProduction: [{ faction: "raiders", unitIds: ["raider_mob"], startingFunds: { coins: 90, alloy: 0 },
    maxAlive: 16, maxProduced: 2, fromTurn: 2, untilTurn: 5 }],
  // 四个人骑车赶来，离家很远；林子里也没有避难所，不能复活。
  // 适度开放征兵：护林人小屋能再补几队民兵（扳手、泉水带来的援军）；只有开局这点银币，敌方不变
  unlockedUnitIds: ["scavenger_militia"], unlockedEliteIds: [],
  allowedGeneralIds: ["fangchang", "yeshi", "kuangfeng", "banshou", "quanshui"],
  startingResources: { coins: 100, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...players, ...raiders],
  difficultyUnits: {
    veteranOnly: [hold(u("vw-1", "raider_mob", "raiders", 7, 4), 1), hold(u("vw-2", "raider_mob", "raiders", 10, 4), 1)],
    hardcore: [hold(u("hw-1", "raider_mob", "raiders", 7, 4), 1), hold(u("hw-2", "raider_mob", "raiders", 10, 4), 1),
      hold(u("hw-3", "raider_mob", "raiders", 6, 6), 1)],
  },
  objectives: [
    { id: "obj-ww-village", type: "capture", text: "和援军一起夺回冬柳营地的水井广场，把掠夺者赶出村子",
      targetCoords: [SQUARE], afterEventIds: ["evt-ww-relief"] },
    { id: "obj-ww-lmg", type: "eliminate", text: "夺回水井广场之前，打掉村里那挺压制西坡的班用机枪", targetUnitUids: [LMG], optional: true },
    { id: "obj-ww-truck", type: "eliminate", text: "在卡车逃走之前，留下一辆", targetUnitUids: [TRUCKS[0]], optional: true },
  ],
  introDialogues: [
    say("旁白", "211年冬，断剑行动当晚，404搬空了中洲实验基地的燃料棒和补给。"),
    say("旁白", "第二天，嚼骨部落的嫡系部队开到实验基地，扑了个空。"),
    say("旁白", "嚼骨是从河谷行省中部南下的掠夺者大部落，装备精良、懂战术。"),
    say("chuguang", "各位，清泉北郊各聚居地都搬去长久农庄吧。在那里，404的法律保护你们。"),
    say("旁白", "楚光话音未落，警卫急报：东北方向冒起大烟，是冬柳营地。"),
    say("旁白", "玩家方长、夜十、狂风、戒烟骑自行车侦察归来，腕上终端VM弹出任务。"),
    say("fangchang", "新任务：支援冬柳营地，限时三十分钟。别耽搁，立刻出发。"),
    say("fangchang", "狂风和夜十上西侧高坡掩护，戒烟跟我，从东门摸进去。"),
    say("旁白", "冬柳营地是森林公园里七十来户的村子。十夫长羽和铁膝带着二十来个掠夺者，把村民赶到了水井边。"),
  ],
  victoryDialogues: [
    say("旁白", "掠夺者丢下七具尸体和三个伤员，搭卡车往北逃出了森林。"),
    say("quanshui", "这些怪，不好对付。见势不妙，掉头就跑。"),
    say("旁白", "战后，村民们把同胞的尸体抬到广场上，至少有二十具。"),
    say("旁白", "村长马占丘的大儿子倒在北门口，手里还握着猎枪。"),
    say("banshou", "袭击你们的是嚼骨部落。我不确定他们会不会回来。"),
    say("旁白", "冬柳营地遭袭后，清泉北郊十三个聚居地都决定搬迁，离实验基地最近的五个排在第一批。"),
    say("旁白", "第一批里，就包括二十二公里外的超威电池厂。"),
  ],
  events: [
    // 206：掠夺者把匕首丢给男孩、拿他妹妹打赌；夜十一枪打穿了他的后背，第二枪却被羽躲开
    {
      id: "evt-ww-shot", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "水井边，一个掠夺者把匕首丢给男孩，拿他妹妹打赌。"),
        say("yeshi", "妈的，老子忍不了了！"),
        say("旁白", "夜十开枪打死了那个掠夺者。可第二枪，被挂着颅骨的十夫长羽躲开了。"),
        { ...say("kuangfeng", "反应快得不正常……八成是觉醒者。盯紧他，也当心村里的改装机枪！"), ifAlive: ["ww-kuangfeng"] },
      ],
      bombard: { coords: [], damage: 200, targetUnitUids: [EXECUTIONER] },
    },
    // 206：红色信号弹升空，北边林子边上停下两辆卡车，四十来个掠夺者分四队往南压
    {
      id: "evt-ww-flare", trigger: "turn", turn: 2, unlessEventIds: ["evt-ww-rout"],
      dialogues: [
        say("旁白", "一发红色信号弹升空召援。转眼间，北边林子边上停下两辆卡车。"),
        say("旁白", "四十来个掠夺者跳下车，分成四队往南压过来。"),
        { ...say("yeshi", "四十个？老子的子弹都没四十发！"), ifAlive: ["ww-yeshi"] },
        { ...say("kuangfeng", "打不过就别硬拼。往南边林子靠，别被包了。"), ifAlive: ["ww-kuangfeng"] },
      ],
      spawnUnits: northForce,
    },
    // 206：VM 弹出新任务，南边林子里冒出几十道身影，冲锋哨响起
    {
      id: "evt-ww-relief", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "VM弹出新任务：配合援军击溃掠夺者！南边林子里，泉水指挥官和警卫队长扳手带几十号人杀了出来。"),
        say("quanshui", "兄弟们，冲啊！"),
        say("banshou", "警卫队，跟上！夺回村子，救出村民！"),
        say("旁白", "冲锋哨一响，喊杀声震天。掠夺者以为来了一整个百人队。"),
      ],
      spawnUnits: relief,
    },
    // 206~207：援军到场后夺回广场，羽和铁膝丢下伤员往北逃，卡车顶上的机枪掩护撤退
    {
      id: "evt-ww-rout", trigger: "capture", coord: SQUARE, afterEventIds: ["evt-ww-relief"],
      dialogues: [
        say("旁白", "水井广场被夺回，羽和铁膝丢下伤员，带着人往北边夺路而逃。"),
        say("旁白", "掠夺者抛下掩体和伤员，从木屋和棚子里逃出来，跳上了卡车。"),
      ],
      surrenderFactions: ["raiders"],
      surrenderLog: "{n} 支掠夺者丢下伤员，搭卡车往北逃了",
      endProductionFactions: ["raiders"],
    },
  ],
};

export const STAGE_WINTERWILLOW_NORTH = NORTH;
export const STAGE_WINTERWILLOW_RELIEF = RELIEF;
