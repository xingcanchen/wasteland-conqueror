import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 军团线第一关，军团视角（第 402~405 章）：七月暴雨，雷契尔带三个千人队、第一装甲中队和两千扈从军，
// 把一支千人规模的土著武装赶进瑞谷南郊 417 号公路旁的小镇（403）。飞艇上空出了骚动：凌云撞断右翼，
// 燃烧兵团跳伞登舰，前炮舱和 400mm 主炮相继被毁（402~403）；火箭弹覆盖镇北装甲集群，骷髅兵团的坦克
// 和死亡兵团的狼骑兵从北面杀进来，雷契尔被骑着死亡之爪的楚光一锤砸死（404）。丛林兵团穿插到飞艇正下方，
// 拿下营地、射钩索登舰，登陆舱失守，麦克伦坐逃生舱向西逃走（404）。落叶营地的扈从军倒戈，
// “穿山甲”掩护科尔威从西门撤往落霞行省，骷髅兵团随后杀到营地南门（405）。
// 原著里军团输了这一仗；胜利条件是军团真做到的事：舰长没落到蛮族手里，科尔威活着撤了出去。
// 同一场仗的联盟视角是主线“瑞谷防线 · 夺取钢铁之心”。
const MAP = [
  "F.FMMM.F...u..F.", // 0 落叶岭
  ".F.M.....F.uu...", // 1
  "......F..F.uuu..", // 2 落叶营地(4,2)、飞艇(7,2)、瑞谷城区(12,2)
  "....rrrrrrrrrr..", // 3 锚地营地(7,3)、79号避难所(14,3)
  "..F.....r...u...", // 4
  ".F..F...r..uu...", // 5
  "...F....r.......", // 6
  "F...F...r..F....", // 7
  "...FF..uuu.FFF..", // 8 417 号小镇，镇医院(8,8)
  "FFFFFFFFFFFFFFF.", // 9 南郊森林
  "FFFFFFFFFFFFFFFF", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", M: "mountain", u: "ruins", r: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const CAMP = ax(4, 2);
const ANCHOR = ax(7, 3);
const TOWN = ax(8, 8);
// 西门外往落霞行省的山路
const EXITS = [ax(0, 3), ax(0, 4), ax(0, 5)];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  site(4, 2, "落叶营地", "legion"),
  // 飞艇正下方的航空陆战队营地，登陆舱从这里放下来
  site(7, 3, "钢铁之心锚地 · 航空陆战队营地", "legion", true),
  site(8, 8, "417号小镇医院", "alliance"),
  site(12, 2, "瑞谷城区", "alliance", false, "ruins"),
  site(14, 3, "79号避难所", "alliance", false, "shelter"),
  ...EXITS.map(({ q, r }, i): GridBrush => ({ col: q + (r - (r & 1)) / 2, row: r, terrain: "plains", owner: "legion",
    label: i === 1 ? "西撤山路 · 往落霞行省" : "西撤山路", isKeyObjective: true })),
];
// 落叶岭、飞艇锚地和镇北的平原是军团的；瑞谷城区、417 小镇和南郊森林是联盟的
const startOwner = (col: number, row: number) => (col >= 11 || row >= 8 ? "alliance" : "legion");

// 雷契尔的围攻部队（403）：三个千人队压缩成三支外骨骼陆战队，第一装甲中队的蝎式和鬣狗，扈从军先头
const LEIQIER = "l1-leiqier";
const SCORPIONS = ["l1-scorpion-1", "l1-scorpion-2", "l1-scorpion-3"];
const KEWEI = "l1-kewei";
const PANGOLIN = "l1-pangolin";
const AIRSHIP = "l1-airship";
const TURNCOATS = ["l1-aux-camp-1", "l1-aux-camp-2"];
const legion = [
  u(LEIQIER, "exo_infantry", "legion", 8, 5),
  u(SCORPIONS[0], "scorpion_ifv", "legion", 7, 6),
  u(SCORPIONS[1], "scorpion_ifv", "legion", 9, 6),
  u(SCORPIONS[2], "scorpion_ifv", "legion", 8, 6),
  u("l1-hyena-w", "hyena_apc", "legion", 6, 7),
  u("l1-hyena-e", "hyena_apc", "legion", 10, 7),
  u("l1-1st", "exo_infantry", "legion", 6, 8),
  u("l1-2nd", "exo_infantry", "legion", 10, 8),
  u("l1-aux-w", "scavenger_militia", "legion", 7, 7),
  u("l1-aux-e", "scavenger_militia", "legion", 9, 7),
  // 飞艇正下方的营地：两个百人队（404）
  u("l1-anchor-1", "exo_infantry", "legion", 7, 3),
  u("l1-anchor-2", "exo_infantry", "legion", 6, 3),
  // 落叶营地：科尔威穿着外骨骼，身边是亲卫（405）；扈从军早被暗哨策反，按兵不动
  u(KEWEI, "exo_infantry", "legion", 4, 2, "kewei"),
  u("l1-camp-guard", "graycoat_infantry", "legion", 4, 3),
  { ...u(TURNCOATS[0], "scavenger_militia", "legion", 3, 2), dormant: true },
  { ...u(TURNCOATS[1], "scavenger_militia", "legion", 5, 2), dormant: true },
  // 钢铁之心号系泊在锚地上空，舰长在舰桥里；飞艇不归地面指挥
  { ...u(AIRSHIP, "iron_heart_airship", "legion", 7, 2), dormant: true, dormantNote: "系泊在锚地上空 · 不归地面指挥" },
];

// 417 小镇里的混编千人队：打到最后不足 50 人，退守镇医院（404）
const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const town = [
  hold(u("l1-town-hospital", "graycoat_infantry", "alliance", 8, 8, undefined, 0.6), 0),
  hold(u("l1-town-w", "scavenger_militia", "alliance", 7, 8, undefined, 0.5), 1),
  hold(u("l1-town-e", "scavenger_militia", "alliance", 9, 8, undefined, 0.5), 1),
];

// 404：骷髅兵团的一号车和四联装卡车从北面杀进来，死亡兵团的狼骑兵冲锋，楚光穿动力装甲骑着妮蔻；
// 风暴兵团带佣兵千人队从森林边缘截住后撤的军团
const COUNTER = [
  u("l1-tank-1", "alliance_tank_1", "alliance", 10, 4),
  u("l1-tank-2", "alliance_tank_1", "alliance", 11, 5),
  u("l1-aa-1", "aa_quad_truck", "alliance", 12, 4),
  u("l1-claw-1", "tamed_deathclaw", "alliance", 11, 6),
  u("l1-claw-2", "tamed_deathclaw", "alliance", 12, 6),
  u("l1-chuguang", "power_armor", "alliance", 10, 5, "chuguang"),
  u("l1-storm-1", "exo_infantry", "alliance", 5, 9),
  u("l1-merc-1", "graycoat_infantry", "alliance", 11, 9),
];
// 404：丛林兵团五百人从城区穿插到飞艇正下方，要拿下营地、射钩索登舰
const JUNGLE = [
  u("l1-jungle-1", "exo_infantry", "alliance", 9, 2),
  u("l1-jungle-2", "exo_infantry", "alliance", 9, 4),
  u("l1-jungle-3", "exo_infantry", "alliance", 10, 3),
];
// 405：骷髅兵团杀到落叶营地南门；一辆四联装卡车往西去“给穿山甲增加难度”
const SOUTH_GATE = [
  u("l1-gate-tank", "alliance_tank_1", "alliance", 5, 5),
  u("l1-gate-aa", "aa_quad_truck", "alliance", 6, 5),
  u("l1-chaser", "aa_quad_truck", "alliance", 2, 6),
];

export const LEG01_UIDS = { LEIQIER, SCORPIONS, KEWEI, PANGOLIN, AIRSHIP, TURNCOATS,
  TOWN: town.map((x) => x.uid), COUNTER: COUNTER.map((x) => x.uid), JUNGLE: JUNGLE.map((x) => x.uid), SOUTH_GATE: SOUTH_GATE.map((x) => x.uid) };
export const LEG01_COORDS = { CAMP, ANCHOR, TOWN, EXITS };

export const STAGE_LEG01_IRONHEART_212: ScenarioDef = {
  ...blueprint212("leg-01-ironheart-212"), playerFaction: "legion", width: 16, height: 11,
  // 和主线“瑞谷防线 · 夺取钢铁之心”是同一片地方
  mapArtOrder: 8,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "新联盟" },
  // 舰上的人、营地里的扈从军都补不上来：不征兵、没有复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["kewei"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "legion", "alliance", brushes, startOwner),
  units: [...legion, ...town],
  objectives: [
    { id: "obj-l1-anchor", type: "survive", text: "护住锚地营地，直到麦克伦将军坐上逃生舱", targetCoords: [ANCHOR], untilEventIds: ["evt-l1-pod"] },
    { id: "obj-l1-kewei", type: "evacuate", text: "掩护科尔威从西边的山路撤往落霞行省", targetUnitUids: [KEWEI], targetCoords: EXITS, afterEventIds: ["evt-l1-pod"] },
    { id: "obj-l1-jungle", type: "eliminate", text: "打退扑向锚地的丛林兵团", targetUnitUids: JUNGLE.map((x) => x.uid), optional: true },
    { id: "obj-l1-pangolin", type: "evacuate", text: "带上一直跟着科尔威的穿山甲一起撤", targetUnitUids: [PANGOLIN], targetCoords: EXITS, afterEventIds: ["evt-l1-pod"], optional: true },
  ],
  introDialogues: [
    say("旁白", "七月，暴雨。钢铁之心号系泊在瑞谷西北的落叶岭下，正下方是航空陆战队的营地。"),
    say("旁白", "一支千人规模的土著武装想溜进瑞谷城，被一路赶进了南郊417号公路旁的小镇。"),
    say("旁白", "雷契尔带着三个千人队、第一装甲中队和两千扈从军，把小镇围了起来。五千对一千。"),
    say("雷契尔", "全体自由开火！第一第二千人队压制西侧和东侧。"),
    say("旁白", "从天上出现骚动的那一刻开始，飞艇的观察舱就顾不上地面了。"),
  ],
  victoryDialogues: [
    say("旁白", "长梭状的逃生舱燃料耗尽，拖着降落伞落在了落霞行省的沙漠里。"),
    say("旁白", "钢铁之心可以沉没，但军团的舰长不能落入蛮夷的手中。"),
    say("kewei", "这些吃里扒外的狗……"),
    say("旁白", "即使所有人都背叛了他，仍然有一两个忠心耿耿的家伙跟在他身旁。"),
    say("旁白", "科尔威不知道，那个穿山甲接到的任务，就是把他平安送到落霞行省。"),
  ],
  events: [
    // 402：凌云减速穿盾撞进右翼，燃烧兵团跳伞登舰
    {
      id: "evt-l1-ram", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "一架喷气机减速穿过护盾，一头撞进了钢铁之心号右翼的螺旋桨。"),
        say("旁白", "几百顶降落伞落在艇顶：土著的伞兵登舰了。"),
        { ...say("雷契尔", "士兵们！前进！"), ifAlive: [LEIQIER] },
      ],
    },
    // 403~404：前炮舱和 400mm 主炮被毁，火箭弹覆盖镇北装甲集群
    {
      id: "evt-l1-rockets", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "飞艇前方的炮舱炸开了，接着是那门400毫米主炮。"),
        say("旁白", "呜呜的呼啸声如飞蝗一般落下，火箭弹覆盖了镇北的装甲集群。"),
      ],
      bombard: { coords: [], damage: 90, targetUnitUids: SCORPIONS },
    },
    // 404：一号车和狼骑兵从北面杀进来，楚光一锤砸飞雷契尔，风暴兵团从森林边缘截击
    {
      id: "evt-l1-counter", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "坦克和四联装卡车从北面杀进镇子，骑着死亡之爪的骑兵冲了过来。"),
        { ...say("雷契尔", "来吧！军团没有懦夫！"), ifAlive: [LEIQIER] },
        say("旁白", "一柄战锤把雷契尔砸飞了十几米，撞在步战车的残骸上，再没动弹。"),
        say("chuguang", "士兵们！前进！"),
      ],
      spawnUnits: COUNTER,
      bombard: { coords: [], damage: 999, targetUnitUids: [LEIQIER] },
    },
    // 404：丛林兵团穿插到飞艇正下方
    {
      id: "evt-l1-jungle", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "一支穿外骨骼的部队从城区穿插过来，直扑飞艇正下方的营地。"),
        say("旁白", "他们背着钩索——要从艇腹爬上钢铁之心号！"),
      ],
      spawnUnits: JUNGLE,
    },
    // 404~405：登陆舱失守，麦克伦坐逃生舱向西逃走；落叶营地的扈从军倒戈，穿山甲来掩护科尔威
    {
      id: "evt-l1-pod", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "“报告！我们的登陆舱被敌方占领！”"),
        say("mcclen", "……这些野蛮人。"),
        say("mcclen", "……前往逃生舱。"),
        say("旁白", "逃生舱向西飞去。舰桥上升起了联盟的旗帜，落叶营地的扈从军调转了枪口。"),
        say("穿山甲", "长官，那些叛徒背叛了军团！"),
        say("穿山甲", "您一定不能落在那些野蛮人的手上。我会掩护您，请您赶紧撤退吧！"),
      ],
      withdrawUnitUids: [AIRSHIP],
      defectUnitUids: TURNCOATS, defectToFaction: "alliance",
      spawnUnits: [u(PANGOLIN, "scavenger_militia", "legion", 3, 3)],
    },
    // 405：骷髅兵团杀到落叶营地南门，一辆四联装卡车往西追
    {
      id: "evt-l1-gate", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "骷髅兵团的装甲部队杀到了落叶营地的南大门。"),
        say("旁白", "一辆拖着四联装机炮的卡车脱离队伍，朝西边开了过去。"),
      ],
      spawnUnits: SOUTH_GATE,
    },
  ],
};
