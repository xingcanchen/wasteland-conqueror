import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 964~966 章：亚文特南入口突破。机械五天挖好围城壕、切断地道，推土机托沙袋掩护死亡兵团冲南入口，骷髅兵团的坦克和奇美拉从缺口突进；
// 第 200 万人队反扑失败，世界之塔里提尔穿上没完成的生物甲失控、触须不分敌我；鲍德温停火投降。
// 948~963（工业区转型、人类会议、婆罗剧变、企业十师围荒漠）写进开场；966~986（落羽、鱼叉开洞、老白杀提尔、战后清算、
// 科研船、天人与盖亚、猎户号、近轨平台）写进胜利对白，停在太空队接近坟场。北上是城内和场外的世界之塔；只画南入口和内城南部，方位是示意。
const MAP = [
  ".......RR.......", // 0 内城通路，往北是场外的世界之塔
  ".....C..C..C....", // 1 两片内城区(5,1)/(11,1)、内城通路口(8,1)
  "...UUUU.CUUUU...", // 2 城内废墟；第 200 万人队的反扑集合点(8,2)
  "....R...R....R..", // 3 第二道防线：暗堡(5,3)/(10,3)，两侧留路
  "........C.......", // 4 南入口(8,4)，第 200 万人队前沿三千人
  "......U.R.U.....", // 5 敌第一道壕(5,5)/(8,5)/(11,5)
  "........R.......", // 6 推土机托着沙袋往前顶的接近带
  "................", // 7 联军五天挖好的围城壕(4,7)/(7,7)/(10,7)/(13,7)，死亡兵团
  "........R.......", // 8 骷髅兵团的坦克和奇美拉
  "........C.......", // 9 工程物资点(8,9)
  "........C.......", // 10 临时补给点(8,10)；围城壕往两侧地图外延伸
];
const TERRAIN: Record<string, TerrainType> = { R: "road", ".": "plains", C: "city", U: "ruins" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const GATE = ax(8, 4);
const RALLY = ax(8, 2);
const INNER = ax(8, 1);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 10, "临时补给点", "alliance"), incomeCoins: 25, incomeAlloy: 8 },
  { ...site(8, 9, "工程物资点", "alliance"), incomeCoins: 15, incomeAlloy: 6 },
  { ...site(8, 4, "南入口", "legion", true), incomeCoins: 20, incomeAlloy: 6 },
  { ...site(8, 2, "反扑集合点", "legion", true), incomeCoins: 15, incomeAlloy: 4 },
  { ...site(8, 1, "内城通路口", "legion", true), incomeCoins: 20, incomeAlloy: 6 },
  { ...site(5, 1, "西内城区", "legion"), incomeCoins: 25, incomeAlloy: 8 },
  { ...site(11, 1, "东内城区", "legion"), incomeCoins: 25, incomeAlloy: 8 },
  // 南门前的混凝土暗堡和第一道壕（第 200 万人队）
  ...[[5, 3], [10, 3]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "bunker", faction: "legion" } })),
  ...[[5, 5], [8, 5], [11, 5]].map(([col, row]): GridBrush => ({ col, row, terrain: TERRAIN[MAP[row][col]], supplyRoad: MAP[row][col] === "R", structure: { kind: "trench", faction: "legion" } })),
  // 联军机械五天挖好的围城壕（964 开场时已经完成，不用玩家再修）
  ...[[4, 7], [7, 7], [10, 7], [13, 7]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "alliance" } })),
];
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 临时补给点: 1, 工程物资点: 1, 南入口: 2, 反扑集合点: 1, 内城通路口: 1, 西内城区: 3, 东内城区: 3 };
// 壕线以南是联军的围城阵地，以北是亚文特
const startOwner = (_col: number, row: number) => (row >= 7 ? "alliance" : "legion");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 死亡兵团：边缘划水带头跟着沙袋冲南入口；近卫旅在壕里
const BIANYUAN = "u25-bianyuan";
const death = [
  u(BIANYUAN, "exo_infantry", "alliance", 7, 7, "bianyuan"),
  u("u25-death-1", "exo_infantry", "alliance", 4, 7),
  u("u25-death-guard", "death_corps_guard", "alliance", 10, 7),
  u("u25-death-2", "exo_infantry", "alliance", 13, 7),
];
// 骷髅兵团：鼹鼠抓住缺口带坦克和奇美拉突击，伊蕾娜在步兵里；后面是 155 自行火炮和迫击炮
const skulls = [
  u("u25-moles", "alliance_tank_3", "alliance", 8, 8, "moles"),
  u("u25-tank-1", "alliance_tank_3", "alliance", 5, 8),
  u("u25-chimera-1", "chimera_ifv", "alliance", 7, 8),
  u("u25-irena", "exo_infantry", "alliance", 12, 8, "irena"),
  u("u25-spg", "spg_155", "alliance", 4, 9),
  u("u25-mortar", "mortar_squad", "alliance", 12, 9),
];

// 第 200 万人队前沿三千人：新兵、老兵和伤退兵，轻甲为主；昆西在南入口旁带新兵（964）
const QUINCY = "u25-quincy";
const FRONT = ["u25-front-1", "u25-front-2", "u25-front-3", "u25-front-4", "u25-front-5", "u25-front-6", "u25-gate-guard", QUINCY, "u25-trench-w", "u25-trench-c", "u25-trench-e"];
const front = [
  hold(u(FRONT[0], "graycoat_infantry", "legion", 5, 4), 1),
  hold(u(FRONT[1], "exo_infantry", "legion", 6, 4), 1),
  hold(u(FRONT[2], "graycoat_infantry", "legion", 9, 4), 1),
  hold(u(FRONT[3], "exo_infantry", "legion", 10, 4), 1),
  hold(u(FRONT[4], "graycoat_infantry", "legion", 11, 4), 1),
  hold(u(FRONT[5], "graycoat_infantry", "legion", 12, 4), 1),
  hold(u(FRONT[6], "exo_infantry", "legion", 8, 4), 0),
  hold(u(QUINCY, "graycoat_infantry", "legion", 7, 4), 1),
  hold(u(FRONT[8], "exo_infantry", "legion", 5, 5), 1),
  hold(u(FRONT[9], "exo_infantry", "legion", 8, 5), 1),
  hold(u(FRONT[10], "exo_infantry", "legion", 11, 5), 1),
];
// 第二道防线、轻甲和城内预备队；鲍德温的指挥所卫队守集合点（南方的坦克已经耗尽）
const INNER_GUARD = ["u25-bunker-w", "u25-bunker-e", "u25-light-1", "u25-light-2", "u25-reserve-1", "u25-reserve-2", "u25-baldwin-guard", "u25-inner-guard"];
const innerGuard = [
  hold(u(INNER_GUARD[0], "exo_infantry", "legion", 5, 3), 0),
  hold(u(INNER_GUARD[1], "exo_infantry", "legion", 10, 3), 0),
  hold(u(INNER_GUARD[2], "greyhound_recon", "legion", 7, 3), 2),
  hold(u(INNER_GUARD[3], "greyhound_recon", "legion", 11, 3), 2),
  hold(u(INNER_GUARD[4], "exo_infantry", "legion", 7, 1), 1),
  hold(u(INNER_GUARD[5], "exo_infantry", "legion", 9, 1), 1),
  hold(u(INNER_GUARD[6], "graycoat_infantry", "legion", 8, 2), 0),
  hold(u(INNER_GUARD[7], "exo_infantry", "legion", 8, 1), 0),
];
// 965：第 200 万人队的两批反扑，从城里压下来
const COUNTER_1 = ["u25-counter-1", "u25-counter-2", "u25-counter-3", "u25-counter-light-1"];
const COUNTER_2 = ["u25-counter-4", "u25-counter-5", "u25-counter-6", "u25-counter-light-2"];
const counter = (ids: string[], cols: number[]) => [
  u(ids[0], "graycoat_infantry", "legion", cols[0], 0),
  u(ids[1], "exo_infantry", "legion", cols[1], 0),
  u(ids[2], "graycoat_infantry", "legion", cols[2], 0),
  u(ids[3], "greyhound_recon", "legion", cols[3], 1),
];

export const STAGE_25_AVENT_215: ScenarioDef = {
  ...blueprint212("all-25-avent-214"), width: 16, height: 11,
  hostileFactions: ["legion"],
  factionLabels: { legion: "南方军团第200万人队" },
  // 城里两片街区还能调预备步兵，外面的补给早断了；停火就停
  enemyProduction: [{ faction: "legion", unitIds: ["graycoat_infantry", "exo_infantry"], startingFunds: { coins: 200, alloy: 60 },
    maxAlive: 20, maxProduced: 8, fromTurn: 2, untilTurn: 10 }],
  unlockedUnitIds: ["exo_infantry", "mortar_squad"], unlockedEliteIds: [],
  allowedGeneralIds: ["bianyuan", "moles", "irena"],
  startingResources: { coins: 240, alloy: 90, tech: 90, respawnPoints: 5 }, maxTurns: 14,
  tiles: buildScenarioGrid(16, 11, "alliance", "legion", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...death, ...skulls, ...front, ...innerGuard],
  // 老玩家：城内废墟里多两队预备步兵；硬核不另加（敌人血量和补兵加码已经够狠）
  difficultyUnits: {
    veteranOnly: [hold(u("vo25-1", "exo_infantry", "legion", 6, 2), 1), hold(u("vo25-2", "graycoat_infantry", "legion", 10, 2), 1)],
    hardcore: [],
  },
  objectives: [
    { id: "obj-25-avent", type: "capture", text: "突破南入口，拿下反扑集合点，攻到内城通路口逼第200万人队停火",
      targetCoords: [GATE, RALLY, INNER], afterEventIds: ["evt-25-gate", "evt-25-rally", "evt-25-ceasefire"] },
  ],
  introDialogues: [
    say("旁白", "215年二月，巴托亚西北。企业十个师在荒漠里围住了南方军团三十万人。"),
    say("旁白", "十多万人缩进亚文特。联军的机械挖了五天壕，把城围死，地道也切断了。"),
    say("bianyuan", "壕挖好了，推土机到位。死亡兵团跟紧沙袋压上去，先拿南入口！"),
    say("moles", "缺口一开，坦克和奇美拉就从南入口冲进去。"),
  ],
  victoryDialogues: [
    say("旁白", "落羽开着雷霆投下小羽去接管那团血肉，没成。他跳伞后阵亡，等着复活。"),
    say("旁白", "五艘飞艇挂了白旗，两艘调转炮口打那团怪物。鱼叉导弹在世界之塔第68层开了个洞。"),
    say("laobai", "蝰蛇，送我上第68层。剩下的交给燃烧弹和斧子。"),
    say("旁白", "拂晓，老白杀了提尔。小羽接管了残体，触须缩了回去，最后的残军放下武器。"),
    say("旁白", "杰弗里服毒没成，被活捉；奥古斯已经自尽。南方军团的战争结束了。"),
    say("旁白", "没过多久，启蒙会抢走了学院的科研船。学院这才交代：天人和盖亚之种都是真的。"),
    say("chuguang", "天上还有猎户号和十万枚中子鱼雷。地上的仗打完了，麻烦才刚开始。"),
    say("旁白", "联盟开始造近轨平台。燃烧的太空队已经出发，前面就是太空坟场。"),
  ],
  events: [
    // 964：炮火准备，推土机铲斗托着沙袋往前顶，挡住破甲弹，死亡兵团跟在后面
    {
      id: "evt-25-dozers", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "一轮炮火打完，几十台推土机托着沙袋往前顶，破甲弹打在沙袋上。"),
        { ...say("bianyuan", "跟紧沙袋！死亡兵团，上！"), ifAlive: [BIANYUAN] },
      ],
      bombard: { coords: [ax(5, 5), ax(8, 5), ax(11, 5), ax(5, 4), ax(6, 4), ax(9, 4), ax(10, 4)], damage: 30, targetFactions: ["legion"] },
    },
    // 964：南入口破了，前沿三千人失了建制，昆西被俘；伊蕾娜和他又见面了
    {
      id: "evt-25-gate", trigger: "capture", coord: GATE,
      dialogues: [
        say("旁白", "南入口破了。第200万人队前沿的三千人被打散，成片放下武器。"),
        { ...say("旁白", "带新兵守在南入口的百夫长昆西也被俘了。"), ifAlive: [QUINCY] },
        { ...say("irena", "昆西？上回放了你，这回又碰上了。"), ifAlive: ["u25-irena", QUINCY] },
        { ...say("moles", "缺口开了！坦克和奇美拉全部压上去！"), ifAlive: ["u25-moles"] },
      ],
      surrenderUnitUids: FRONT,
    },
    {
      id: "evt-25-counter-1", trigger: "turn", turn: 4, unlessEventIds: ["evt-25-ceasefire"],
      dialogues: [say("旁白", "鲍德温把城里能动的人都派了出来，第200万人队开始反扑。")],
      spawnUnits: counter(COUNTER_1, [6, 9, 10, 4]),
    },
    {
      id: "evt-25-counter-2", trigger: "turn", turn: 6, unlessEventIds: ["evt-25-ceasefire"],
      dialogues: [say("旁白", "第二批反扑压下来了，里面有不少老人和伤兵。")],
      spawnUnits: counter(COUNTER_2, [5, 11, 12, 13]),
    },
    // 965：反扑被打退；一艘飞艇近防炮打光了炮弹，被导弹钻进炮舱，弃舱坠落
    {
      id: "evt-25-rally", trigger: "capture", coord: RALLY, afterEventIds: ["evt-25-gate"],
      dialogues: [
        say("旁白", "反扑被打退了。头顶一艘飞艇的近防炮打光了炮弹，导弹钻进炮舱，飞艇弃舱坠落。"),
      ],
    },
    // 965：提尔穿上没完成的生物甲失控，马丁被捏死；触须从世界之塔伸出来，不分敌我
    {
      id: "evt-25-gaia", trigger: "capture", coord: RALLY, afterEventIds: ["evt-25-rally"],
      dialogues: [
        say("旁白", "世界之塔里，提尔穿上没完成的生物甲，失控了。马丁第一个被捏死。"),
        say("旁白", "猩红的触须从塔里伸出来，扫过街区，不分敌我。"),
        { ...say("bianyuan", "那是什么东西？！所有人，离塔远点！"), ifAlive: [BIANYUAN] },
      ],
      bombard: { coords: [ax(7, 0), ax(8, 0), ax(7, 1), ax(9, 1), ax(8, 1), ax(7, 2), ax(9, 2), ax(5, 1), ax(11, 1)], damage: 45 },
    },
    // 966：鲍德温主动停火，交出提尔所在楼层的情报，第 200 万人队投降
    {
      id: "evt-25-ceasefire", trigger: "capture", coord: INNER, afterEventIds: ["evt-25-gaia"],
      dialogues: [
        say("旁白", "鲍德温主动停火，报出提尔在世界之塔的楼层。第200万人队放下了武器。"),
        say("fangchang", "第200万人队投降了！提尔在第68层，叫鱼叉号准备。"),
      ],
      surrenderUnitUids: [...INNER_GUARD, ...COUNTER_1, ...COUNTER_2],
      surrenderFactions: ["legion"],
      endProductionFactions: ["legion"],
    },
  ],
};

export const STAGE_25_FRONT = FRONT;
export const STAGE_25_INNER_GUARD = INNER_GUARD;
export const STAGE_25_COUNTERS = [...COUNTER_1, ...COUNTER_2];
