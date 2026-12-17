import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 科技海空线第一关，企业视角（第 150~155 章）：东方军团千夫长瓦努斯带约两千名克隆人轻步兵在榆木区挖了两道防线，
// 冲着开拓者号来（150）；中午的炮弹被开拓者号的近防炮拦下，却有十几发落进了 404 的行动营地（151）。
// 卢扬许诺“今夜八点予以痛击”，晚上七点集结十台动力装甲、十五名外骨骼轻步兵、五条背无人机蜂房的机械狗（152）。
// 八点进攻：装甲矛头捅进军团侧肋，第一道防线撕开；十夫长把反装甲武器撤回第二道防线死守，克隆人从两侧包抄，
// 口袋眼看要合上；两百名 404 援军抵达东面侧翼，卢扬让无人机把两枚高爆弹扔在战线东侧替盟友开路；
// 盟友拿下东侧阵地后，动力装甲离开战壕夺下高地，把军团阵地凿穿（153）。十夫长们投降，瓦努斯坐在指挥所里
// 倒了半杯葡萄酒等着动力装甲来（155）。同一场仗的 404 视角是主线“血债血偿 · 榆木区雪夜”。
// 北为军团后方，南为开拓者号来的方向；十公里的战场压缩成一张图。
const MAP = [
  "FFF.FFF.F.FF.FFF", // 0 军团后方林地
  "F.F..F..C..F.F.F", // 1 瓦努斯指挥所(8,1)
  "FF.F..F...F..F.F", // 2 指挥所前的林子
  "F..uu..u.u..uu.F", // 3 隆起的废墟带
  ".F.uuu.uuu.uuu.F", // 4 第二道防线：西侧阵地(4,4)、高地废墟(8,4)、东侧阵地(12,4)
  "F..F..F...F..F..", // 5 两道防线之间
  ".F..F........F..", // 6
  "F.F.u.F.u.F.u.F.", // 7 第一道防线：西段(4,7)、中段(8,7)、东段(12,7)
  ".FF.F..F.F..F.F.", // 8 开拓者号来的方向
  "F..F.F.....F..F.", // 9 集结地
  "FF.F..F...F.F.FF", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const COMMAND = ax(8, 1);
const HIGH = ax(8, 4);
const EAST = ax(12, 4);
const FIRST = ax(8, 7);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 阵地都建在乡间别墅的残骸里（榆木区原是避暑的别墅区），按据点算，能占
  { ...site(8, 1, "瓦努斯指挥所", "legion", true), incomeCoins: 0, incomeAlloy: 0 },
  { ...site(8, 4, "高地废墟", "legion", true), incomeCoins: 0, incomeAlloy: 0 },
  { ...site(12, 4, "第二道防线东侧阵地", "legion"), incomeCoins: 0, incomeAlloy: 0 },
  { ...site(4, 4, "第二道防线西侧阵地", "legion"), incomeCoins: 0, incomeAlloy: 0 },
  { ...site(8, 7, "第一道防线中段", "legion"), incomeCoins: 0, incomeAlloy: 0 },
  // 克隆人挖的战壕和散兵坑
  ...[[6, 4], [10, 4], [14, 4], [3, 7], [5, 7], [11, 7], [13, 7]].map(([col, row]): GridBrush =>
    ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "legion" } })),
];
// 开拓者号从南面打进来；其余都是军团的防区
const startOwner = (_col: number, row: number) => (row >= 8 ? "enterprise" : "legion");
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 瓦努斯指挥所: 2 };

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 152：开拓者号能出动的全部地面武装。十台动力装甲压缩成五支，十五名外骨骼轻步兵压缩成三支
const LUYANG = "tn1-luyang";
const ARMOR = [LUYANG, "tn1-pa-2", "tn1-pa-3", "tn1-pa-4", "tn1-pa-5"];
const EXO = ["tn1-exo-1", "tn1-exo-2", "tn1-exo-3"];
const marines = [
  u(LUYANG, "pioneer_power_armor", "enterprise", 8, 9, "luyang"),
  u(ARMOR[1], "pioneer_power_armor", "enterprise", 7, 9),
  u(ARMOR[2], "pioneer_power_armor", "enterprise", 9, 9),
  u(ARMOR[3], "pioneer_power_armor", "enterprise", 6, 8),
  u(ARMOR[4], "pioneer_power_armor", "enterprise", 10, 9),
  u(EXO[0], "pioneer_exo", "enterprise", 5, 9),
  u(EXO[1], "pioneer_exo", "enterprise", 8, 10),
  u(EXO[2], "pioneer_exo", "enterprise", 11, 9),
];

// 瓦努斯千人队：克隆人轻步兵在前，十夫长带火箭筒、掷弹筒督战（150、153）
const FIRST_LINE = ["tn1-1st-w", "tn1-1st-1", "tn1-1st-2", "tn1-1st-c", "tn1-1st-3", "tn1-1st-4", "tn1-1st-e"];
const DECURIONS = ["tn1-guard", "tn1-west", "tn1-high", "tn1-east", "tn1-1st-c"];
const legion = [
  // 指挥所：瓦努斯不跑，卫队守在门口（155）
  hold(u("tn1-guard", "legion_decurion", "legion", 8, 2), 0),
  hold(u("tn1-cp-w", "legion_clone", "legion", 7, 2), 1),
  hold(u("tn1-cp-e", "legion_clone", "legion", 9, 2), 1),
  // 第二道防线：建筑残骸最密集、地势隆起的一段（153）
  hold(u("tn1-west", "legion_decurion", "legion", 4, 4), 0),
  hold(u("tn1-2nd-1", "legion_clone", "legion", 6, 4), 1),
  hold(u("tn1-high", "legion_decurion", "legion", 8, 4), 0),
  hold(u("tn1-2nd-2", "legion_clone", "legion", 7, 4), 1),
  hold(u("tn1-2nd-3", "legion_clone", "legion", 9, 4), 1),
  hold(u("tn1-2nd-4", "legion_clone", "legion", 10, 4), 1),
  hold(u("tn1-east", "legion_decurion", "legion", 12, 4), 0),
  hold(u("tn1-2nd-5", "legion_clone", "legion", 13, 4), 1),
  // 第一道防线：散兵坑连着别墅残骸
  hold(u(FIRST_LINE[0], "legion_clone", "legion", 3, 7), 1),
  hold(u(FIRST_LINE[1], "legion_clone", "legion", 5, 7), 1),
  hold(u(FIRST_LINE[2], "legion_clone", "legion", 7, 7), 1),
  hold(u(FIRST_LINE[3], "legion_decurion", "legion", 8, 7), 0),
  hold(u(FIRST_LINE[4], "legion_clone", "legion", 9, 7), 1),
  hold(u(FIRST_LINE[5], "legion_clone", "legion", 11, 7), 1),
  hold(u(FIRST_LINE[6], "legion_clone", "legion", 13, 7), 1),
];

// 难度只加敌方：千人队约两千人，压缩之后萌新只打骨干。老玩家在两道防线之间和高地多压上一批十夫长和克隆人，
// 硬核再把指挥所周围补满（150：瓦努斯手里是一整个千人队）
const VETERAN = [
  hold(u("tn1-v-dec-1", "legion_decurion", "legion", 8, 3), 0),
  hold(u("tn1-v-dec-2", "legion_decurion", "legion", 5, 4), 1),
  hold(u("tn1-v-dec-3", "legion_decurion", "legion", 11, 4), 1),
  hold(u("tn1-v-cl-1", "legion_clone", "legion", 7, 5), 1),
  hold(u("tn1-v-cl-2", "legion_clone", "legion", 9, 5), 1),
  hold(u("tn1-v-cl-3", "legion_clone", "legion", 8, 6), 1),
];
const HARDCORE = [
  hold(u("tn1-h-dec-1", "legion_decurion", "legion", 6, 3), 1),
  hold(u("tn1-h-dec-2", "legion_decurion", "legion", 10, 3), 1),
  hold(u("tn1-h-dec-3", "legion_decurion", "legion", 9, 1), 0),
  hold(u("tn1-h-cl-1", "legion_clone", "legion", 6, 5), 1),
  hold(u("tn1-h-cl-2", "legion_clone", "legion", 10, 5), 1),
  hold(u("tn1-h-cl-3", "legion_clone", "legion", 7, 1), 0),
];

// 153：大量克隆人从两侧包抄，想把动力装甲凿开的口子重新封上
const FLANK = ["tn1-flank-1", "tn1-flank-2", "tn1-flank-3", "tn1-flank-4"];
const flank = [
  u(FLANK[0], "legion_clone", "legion", 3, 6),
  u(FLANK[1], "legion_clone", "legion", 13, 6),
  u(FLANK[2], "legion_decurion", "legion", 2, 7),
  u(FLANK[3], "legion_clone", "legion", 14, 7),
];

// 153：两百名 404 援军从东面摸到侧翼（友军 AI 带，往东侧阵地打）
const ALLIES_404 = ["tn1-404-1", "tn1-404-2", "tn1-404-3", "tn1-404-4"];
const reinforcements = [
  { ...u(ALLIES_404[0], "graycoat_infantry", "allies", 15, 5), aiOrder: { kind: "attack" as const, target: EAST } },
  { ...u(ALLIES_404[1], "scavenger_militia", "allies", 15, 6), aiOrder: { kind: "attack" as const, target: EAST } },
  { ...u(ALLIES_404[2], "scavenger_militia", "allies", 14, 5), aiOrder: { kind: "attack" as const, target: EAST } },
  { ...u(ALLIES_404[3], "graycoat_infantry", "allies", 15, 4), aiOrder: { kind: "attack" as const, target: EAST } },
];
// 无人机的两枚高爆弹落在战线东侧，替盟友打开缺口
const EAST_LINE = ["tn1-east", "tn1-2nd-5"];

export const TN01_PIONEER_UIDS = { VETERAN: VETERAN.map((x) => x.uid), HARDCORE: HARDCORE.map((x) => x.uid), LUYANG, ARMOR, EXO, FIRST_LINE, DECURIONS, FLANK, ALLIES_404, EAST_LINE };
export const TN01_PIONEER_COORDS = { COMMAND, HIGH, EAST, FIRST };

export const STAGE_TN01_PIONEER_211: ScenarioDef = {
  ...blueprint212("tn-01-pioneer-211"), playerFaction: "enterprise", width: 16, height: 11,
  // 和主线“血债血偿”是同一片雪原林地
  mapArtOrder: 3,
  hostileFactions: ["legion"],
  factionLabels: { legion: "东方军团瓦努斯千人队" },
  alliesLabel: "404号避难所的居民",
  // 千人队还有后备，从指挥所往前补克隆人；没有援军从外面来
  enemyProduction: [{ faction: "legion", unitIds: ["legion_clone"], startingFunds: { coins: 160, alloy: 20 },
    maxAlive: 24, maxProduced: 4, fromTurn: 3, untilTurn: 9 }],
  // 开拓者号能出动的就这么多：不征兵，企业的员工也不会复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["luyang"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 14,
  tiles: buildScenarioGrid(16, 11, "enterprise", "legion", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...marines, ...legion],
  difficultyUnits: { veteran: VETERAN, hardcore: HARDCORE },
  objectives: [
    { id: "obj-tn1-line", type: "capture", text: "凿穿两道防线：夺下高地废墟，再拿下瓦努斯的指挥所", targetCoords: [HIGH, COMMAND] },
    { id: "obj-tn1-pocket", type: "eliminate", text: "拿下瓦努斯的指挥所之前，打掉从两侧包抄的克隆人，别让口袋合上", targetUnitUids: FLANK, optional: true },
    { id: "obj-tn1-decurions", type: "eliminate", text: "拿下瓦努斯的指挥所之前，打掉督战的十夫长", targetUnitUids: DECURIONS.filter((id) => id !== "tn1-guard"), optional: true },
  ],
  introDialogues: [
    say("旁白", "211年冬，企业的移动堡垒开拓者号停在清泉北郊，要往西去找0号避难所。"),
    say("旁白", "东方军团的瓦努斯带着约两千名戴电击项圈的克隆人，在十公里外的榆木区挖了工事。"),
    say("旁白", "中午他们开了炮。打向开拓者号的被近防炮拦下，十几发却落进了404的营地。"),
    say("luyang", "他们是冲着我们来的，却伤了我们的盟友。今晚八点，予以痛击！"),
    say("旁白", "晚上七点，十台动力装甲、十五名外骨骼轻步兵和五条机械狗在钢铁平台旁集结。"),
    say("旁白", "这几乎是开拓者号能出动的全部地面武装。"),
  ],
  victoryDialogues: [
    say("旁白", "被围在战壕里的十夫长和百夫长扔掉武器，举起双手投降。"),
    say("旁白", "千夫长瓦努斯没有跑，坐在指挥所里给自己倒了半杯浑浊的葡萄酒。"),
    say("瓦努斯", "这大雪纷飞的天气，我能往哪里跑呢？"),
    say("luyang", "兄弟，谢谢你们。如果不是你们赶来支援，这场仗不会这么顺利地结束。"),
    say("旁白", "卢扬向银翼集团董事会提交申请，授予404“企业永久合作伙伴”的头衔。"),
    say("旁白", "他们或许贫穷、落后，但绝不是弱者。"),
  ],
  events: [
    // 152：八点进攻，机械狗背上的无人机先扑进战壕，装甲矛头捅进军团侧肋，第一道防线撕开
    {
      id: "evt-tn1-assault", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "八点整。夜视画面里，四旋翼无人机从机械狗背上的蜂房里升空，扑向第一道防线。"),
        { ...say("luyang", "装甲矛头，跟我上！"), ifAlive: [LUYANG] },
        say("旁白", "悬挂在无人机下的机枪扫过战壕，防线像推倒的雪人一样被撕开。"),
      ],
      bombard: { coords: [], damage: 45, targetUnitUids: FIRST_LINE.slice(1, 6) },
    },
    // 153：十夫长丢下第一道防线，把拿反装甲武器的轻步兵撤回第二道防线；克隆人从两侧包抄
    {
      id: "evt-tn1-pocket", trigger: "turn", turn: 3, unlessEventIds: ["evt-tn1-high", "evt-tn1-vanus"],
      dialogues: [
        say("旁白", "军团的十夫长把火箭筒撤回第二道防线，大批克隆人从两侧包抄上来。"),
        { ...say("luyang", "他们想把口袋扎上。我们必须拿下那片高地！"), ifAlive: [LUYANG] },
        say("旁白", "火箭筒在森林和废墟间穿梭，掷弹筒抛出的破片手雷把碎石炸得到处乱飞。"),
      ],
      spawnUnits: flank,
    },
    // 153：两百名 404 援军抵达东面侧翼；卢扬让无人机把两枚高爆弹扔在战线东侧，替盟友开路
    {
      id: "evt-tn1-allies", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "后方指挥部传来消息：两百名来自404号避难所的援军，已经抵达侧翼。"),
        { ...say("luyang", "无人机，把两枚高爆弹扔在战线东侧，替我们的盟友打开缺口！"), ifAlive: [LUYANG] },
        say("旁白", "那群端着杂牌武器的蓝外套，在空中火力的掩护下冲了上去。"),
      ],
      spawnUnits: reinforcements,
      bombard: { coords: [], damage: 60, targetUnitUids: EAST_LINE },
    },
    // 153：盟友拿下东侧阵地，卢扬让动力装甲离开战壕往前推，背后交给盟友
    {
      id: "evt-tn1-east", trigger: "capture", coord: EAST,
      dialogues: [
        { ...say("luyang", "友军已经攻占第二道防线东侧！所有动力装甲离开战壕向前推进！"), ifAlive: [LUYANG] },
        { ...say("luyang", "背后交给我们的盟友，从中间把他们一刀劈开！"), ifAlive: [LUYANG] },
      ],
    },
    // 153：高地丢了，阵地被凿穿，战场被一刀劈成两半
    {
      id: "evt-tn1-high", trigger: "capture", coord: HIGH,
      dialogues: [
        say("旁白", "夺下高地的动力装甲长驱直入，把军团的阵地凿了个对穿。"),
        say("旁白", "军团的电台里一片混乱：他们穿着毛皮外套，打法像掠夺者，还有一只蜥蜴！"),
      ],
      endProductionFactions: ["legion"],
    },
    // 155：瓦努斯没有跑，等着动力装甲来
    {
      id: "evt-tn1-vanus", trigger: "capture", coord: COMMAND,
      dialogues: [
        say("旁白", "动力装甲搜进军团指挥所，千夫长瓦努斯举起了酒杯。"),
      ],
      surrenderFactions: ["legion"],
    },
  ],
};
