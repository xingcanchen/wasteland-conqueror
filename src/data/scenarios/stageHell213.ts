import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 635~640 章：三千名死亡兵团的玩家坐着武装卡车直奔北二环线去找西娅，路中间一台被黏菌占据的旧动力装甲劈翻了打头的卡车；
// 负债大眼的自爆无人机没炸穿它，破甲弹集火才把这只“腐朽骑士”放倒，它是战前第 111 轨道空降师的士兵（635）。
// 浓雾里走出一台六层楼高的泰坦，身边簇拥着成群的动力装甲（635）。燃烧兵团空降市中心的核弹坑，被母巢一口吞下，
// 落羽坐着削成“机棍”的凌云钻进母巢体内，母巢的孢子云崩塌了（636~638）。
// 死亡兵团打掉了全部 47 只腐朽骑士，近两千五百人阵亡；泰坦忽然跪下，系统判给死亡兵团首杀；鼹鼠的骷髅兵团赶到，
// 接着冲进地下隧道。西娅拒绝了小羽的劝降，把自己当成最后的进化体扑了上来，最终死在骷髅兵团手里（639~640）。
// 北边是死亡兵团车队开上来的北二环线，中间是坍塌的高架路桥，南边是通往西娅的地下隧道。
const MAP = [
  "..u.....R...u...", // 0
  "RRRRRRRRRRRRRRRR", // 1  北二环线：死亡兵团的车队
  ".u..u..R...u..u.", // 2
  "u...u..R..u...u.", // 3
  "..u...uR.u...u..", // 4
  ".u..u..u...u..u.", // 5  坍塌的高架路桥(7,5)
  "u..u...R..u..u..", // 6
  "..u..u.R.u...u..", // 7
  ".u...u.R...u..u.", // 8
  "u..u...C..u...u.", // 9  地下隧道入口(7,9)
  "..u...uu.u...u..", // 10 隧道深处的菌毯(7,10)
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", R: "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const TUNNEL = ax(7, 9);
const OVERPASS = ax(7, 5);
const NEST = ax(7, 10);
const RING_ROAD = ax(8, 1);
const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 634：奔赴巨石城支援的死亡兵团接到掉头的命令，调转方向朝北二环线杀过去
  { ...site(8, 0, "死亡兵团掉头的路口", "alliance"), incomeCoins: 0, incomeAlloy: 0 },
  { col: 8, row: 1, terrain: "road", label: "北二环线" },
  // 639：坍塌的高架路桥旁边，那座如同堡垒一般四四方方的装甲
  { col: 7, row: 5, terrain: "ruins", label: "坍塌的高架路桥" },
  // 639：行进到了地下隧道的入口，装甲掷弹兵们抄家伙冲进了漆黑的地铁站
  { ...site(7, 9, "地下隧道入口", "mutants", true), incomeCoins: 0, incomeAlloy: 0 },
  { col: 7, row: 10, terrain: "ruins", label: "西娅脚下的猩红菌毯" },
];
// 车队停着的那一段在死亡兵团手里，往南都是浪潮的地盘
const startOwner = (_col: number, row: number) => (row <= 2 ? "alliance" : "mutants");
// 说话的人这时可能已经倒下了：只在还活着时播
const sayIf = (speaker: string, text: string, alive: string[]) => ({ ...say(speaker, text), ifAlive: alive });
const holding = <T extends object>(v: T, at: { q: number; r: number }, radius: number) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 死亡兵团：边缘划水、负债大眼、工地少年与砖，坐着焊了钢板的武装卡车（634~635）
const BIANYUAN = "hl-bianyuan";
const DAYAN = "hl-dayan";
const GONGDI = "hl-gongdi";
const GUARDS = ["hl-g1", "hl-g2", "hl-g3"];
const TRUCKS = ["hl-k1", "hl-k2", "hl-k3"];
const deathCorps = [
  u(BIANYUAN, "death_corps_guard", "alliance", 7, 1, "bianyuan"),
  u(DAYAN, "graycoat_infantry", "alliance", 5, 2), u(GONGDI, "graycoat_infantry", "alliance", 9, 2),
  u(GUARDS[0], "death_corps_guard", "alliance", 8, 0), u(GUARDS[1], "graycoat_infantry", "alliance", 3, 1),
  u(GUARDS[2], "graycoat_infantry", "alliance", 11, 1),
  // 635：打头的那辆卡车被一剑劈翻
  u(TRUCKS[0], "armed_pickup", "alliance", 9, 1), u(TRUCKS[1], "armed_pickup", "alliance", 5, 1),
  u(TRUCKS[2], "armed_pickup", "alliance", 13, 1),
];

// 635：拦在路中间的腐朽骑士
const KNIGHT0 = "hl-kn0";
// 隧道口潜伏的子实体（639）
const NEST_GUARD = ["hl-n1", "hl-n2"];
const opening = [
  u(KNIGHT0, "rotten_knight", "mutants", 10, 3),
  holding(u(NEST_GUARD[0], "crawler_swarm", "mutants", 6, 9), TUNNEL, 1),
  holding(u(NEST_GUARD[1], "crawler_swarm", "mutants", 8, 9), TUNNEL, 1),
];
// 635：浓雾里走出泰坦，身边簇拥着至少二十台动力装甲
const TITAN = "hl-titan";
const KNIGHTS_A = ["hl-ka1", "hl-ka2", "hl-ka3", "hl-ka4"];
const fromFog = [
  u(TITAN, "mold_titan", "mutants", 8, 6),
  u(KNIGHTS_A[0], "rotten_knight", "mutants", 6, 5), u(KNIGHTS_A[1], "rotten_knight", "mutants", 10, 5),
  u(KNIGHTS_A[2], "rotten_knight", "mutants", 6, 7), u(KNIGHTS_A[3], "rotten_knight", "mutants", 10, 7),
];
// 639：一共 47 只腐朽骑士从废墟中冲出，为了不让他们进入地下隧道
const KNIGHTS_B = ["hl-kb1", "hl-kb2", "hl-kb3"];
const fromRuins = [
  u(KNIGHTS_B[0], "rotten_knight", "mutants", 2, 4), u(KNIGHTS_B[1], "rotten_knight", "mutants", 13, 4),
  u(KNIGHTS_B[2], "rotten_knight", "mutants", 4, 7),
];
const KNIGHTS = [KNIGHT0, ...KNIGHTS_A, ...KNIGHTS_B];

// 639：几辆扛着 60 号电磁炮的二号 B 型坦克从街角冲了出来，后面是鼹鼠的骷髅兵团
const MOLES = "hl-moles";
const IRENA = "hl-irena";
const FUGUI = "hl-fugui";
const RAILGUNS = ["hl-r1", "hl-r2"];
const skeleton = [
  u(MOLES, "skeleton_panzer", "alliance", 13, 6, "moles"),
  u(RAILGUNS[0], "alliance_tank_2b", "alliance", 14, 5), u(RAILGUNS[1], "alliance_tank_2b", "alliance", 14, 7),
  u(IRENA, "exo_infantry", "alliance", 15, 6, "irena"), u(FUGUI, "exo_infantry", "alliance", 15, 8),
];
// 639：西娅把自己当成最后的进化体，扑向冲进地下通道的玩家
const XIA = "hl-xia";
const xiaRises = [holding(u(XIA, "xia", "mutants", 7, 10), TUNNEL, 2)];

// 老玩家、硬核：废墟里冲出来的腐朽骑士更多
const veteranExtra = [u("hl-kv1", "rotten_knight", "mutants", 12, 3)];
const hardcoreExtra = [u("hl-kh1", "rotten_knight", "mutants", 3, 3), u("hl-kh2", "rotten_knight", "mutants", 14, 3)];

const ALL_MUTANTS = [...KNIGHTS, TITAN, ...NEST_GUARD];

export const STAGE_HELL_213: ScenarioDef = {
  ...blueprint212("all-213-hell"), width: 16, height: 11,
  // 清泉市区的废墟街道：沿用 65 号街那一关的画面
  mapArtOrder: 6,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "第111轨道空降师的残骸和西娅" },
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["bianyuan", "moles", "irena"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 1 as const } : t)),
  units: [...deathCorps, ...opening],
  difficultyUnits: { veteran: veteranExtra, hardcore: hardcoreExtra },
  objectives: [
    { id: "obj-hl-xia", type: "eliminate", text: "冲进地下隧道，击杀发动这次浪潮的母体西娅", targetUnitUids: [XIA], afterEventIds: ["evt-hl-xia"] },
    { id: "obj-hl-knights", type: "eliminate", text: "击毁全部腐朽骑士", targetUnitUids: KNIGHTS, optional: true },
    { id: "obj-hl-nest", type: "eliminate", text: "清掉潜伏在隧道口的子实体", targetUnitUids: NEST_GUARD, optional: true },
  ],
  introDialogues: [
    say("旁白", "三千名死亡兵团的玩家坐着武装卡车，沿着街道直奔北二环线。"),
    say("旁白", "他们将在地精兵团的支援下，对浪潮的指挥部展开袭击。"),
    say("bianyuan", "它们很快就会为自己的愚蠢和狂妄，付出惨重的代价！"),
    say("旁白", "同一时间，燃烧兵团的二十人小队背着滑翔机，飞向清泉市中心的核弹坑。"),
    say("旁白", "北二环线边缘，一台银灰色的动力装甲安静地伫立在破败街道的正中间。"),
    say("旁白", "它早已经忘记自己为什么而战斗。“杀了他们！”那冥冥中的声音又出现在了耳边。"),
  ],
  victoryDialogues: [
    say("旁白", "在付出了近百人的伤亡之后，骷髅兵团终于击败了主导这次浪潮的“西娅”！"),
    say("moles", "这次MVP特么应该是老子的了吧？"),
    say("精灵王富贵", "好家伙你这是打算给咱老衲加餐吗？"),
    say("moles", "想啥呢，爷这是在回收素材。"),
    say("旁白", "【恭喜“骷髅兵团”峡谷在逃鼹鼠、精灵王富贵、伊蕾娜……等玩家击败西娅！】"),
    say("旁白", "【由于西娅死亡，浪潮将在半小时之内结束，资料片积分结算也将在半小时之内完成。】"),
    say("irena", "87000！嘶……好家伙，特么一个BOSS就加了四万分！"),
    say("moles", "燃烧兵团呢？！查查老白他们多少分？"),
    say("旁白", "燃烧兵团71000分。可等伊蕾娜看到地精兵团的帖子，整个人都愣住了。"),
    say("irena", "十一万一千？！"),
    say("irena", "我特么数了好几遍……妈耶，特么落羽一个人就贡献了八万分。"),
    say("moles", "woc，黑幕！"),
  ],
  events: [
    // 635：腐朽骑士一剑劈翻了打头的卡车
    {
      id: "evt-hl-ambush", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "它像一枚出膛的炮弹冲向最前面的卡车。整辆卡车侧翻摔在路边，司机当场毙命。"),
        sayIf("负债大眼", "妈的，我就知道这任务没这么简单。", [DAYAN]),
        sayIf("工地少年与砖", "这玩意儿有点不对劲。", [GONGDI]),
        say("bianyuan", "放无人机！"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [TRUCKS[0]] },
    },
    // 635：三公斤炸药的自爆无人机没能炸穿那身装甲
    {
      id: "evt-hl-drone", trigger: "turn", turn: 1,
      dialogues: [
        sayIf("负债大眼", "给爷死！！！", [DAYAN]),
        sayIf("负债大眼", "卧槽！‘龙骑兵’防御力有这逆天？！", [DAYAN]),
        say("bianyuan", "这恐怕是官网设定集中没有出现过的改进型！"),
        say("bianyuan", "反坦克小组上前！用破甲弹集火！"),
      ],
      bombard: { coords: [], damage: 120, targetUnitUids: [KNIGHT0] },
    },
    // 635：浓雾里走出六层楼高的泰坦
    {
      id: "evt-hl-titan", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "公路隐隐地颤抖着。闯进浓雾的无人机像撞在了一堵墙上，失去了信号。"),
        say("bianyuan", "……泰坦。"),
        say("旁白", "簇拥在泰坦身旁的动力装甲，仍然维持着两个世纪前深入市中心探索时的队形。"),
        sayIf("工地少年与砖", "……这下特么完犊子了。", [GONGDI]),
        say("bianyuan", "准备战斗！"),
      ],
      spawnUnits: fromFog,
    },
    // 639：更多的腐朽骑士从废墟里冲出，死也要挡住通往地下隧道的路
    {
      id: "evt-hl-ruins", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "为了阻止他们进入地下隧道，腐朽骑士一只接一只地从废墟中冲了出来。"),
        say("旁白", "火箭筒打光了就上步枪，子弹打空了就用刺刀，刺刀折断了就用钢管、撬棍。"),
      ],
      spawnUnits: fromRuins,
    },
    // 636：燃烧兵团落地不到半分钟，就被母巢一口吞了下去；落羽的凌云迫降在核弹坑中央
    {
      id: "evt-hl-crater", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "核弹坑里，燃烧兵团落地不到半分钟，就被一只数十米宽的血盆大口吞了进去。"),
        say("旁白", "落羽的凌云被上千架黏菌无人机缠住，迫降在了核弹坑的中央。"),
      ],
    },
    // 637~638：落羽钻进母巢体内，放出只对祂有效的“癌细胞”；笼罩清泉市两个世纪的孢子云崩塌了
    {
      id: "evt-hl-collapse", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "落羽坐着削成“机棍”的凌云，被老白扔进了母巢的嘴里。"),
        say("旁白", "笼罩在清泉市上空的孢子云正在缓缓崩塌！浪潮里的子实体一阵混乱。"),
      ],
      bombard: { coords: [], damage: 40, targetUnitUids: ALL_MUTANTS },
    },
    // 639：近两千五百人阵亡；泰坦忽然跪下，系统判给死亡兵团首杀；骷髅兵团从街角冲了出来
    {
      id: "evt-hl-kneel", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "近两千五百名玩家在战斗中阵亡，剩下近五百人也大多挂彩。"),
        say("bianyuan", "想回去存档的可以先回去了，你们已经做得足够好……"),
        say("bianyuan", "不过，我们的任务还没有完成，我打算继续下去。"),
        say("旁白", "那只踏着大步向前的泰坦忽然身子一顿，跪了下去。街角传来了轮胎的轰鸣。"),
        say("moles", "开炮！"),
        say("bianyuan", "等一下！先别开火！停下！"),
        say("moles", "什么情况？不打了吗？"),
        say("bianyuan", "……已经结束了。"),
        say("旁白", "【恭喜死亡兵团，完成进化体“菌噬泰坦”的首次击杀！】"),
        say("moles", "我靠！已经赢了？！那老子这半天的路不是白赶了？"),
        say("bianyuan", "那个西娅还在下面，我们的子弹已经打光了，剩下就交给你们了。"),
        say("moles", "兄弟们！虽然小boss没赶上，但大boss可算归咱了！"),
        say("moles", "发动这次浪潮的母体就在前面！跟我冲了它！"),
      ],
      bombard: { coords: [], damage: 2000, targetUnitUids: [TITAN] },
      spawnUnits: skeleton,
    },
    // 639：冲进隧道；西娅拒绝了小羽的劝降，把自己当作最后的进化体扑了上来
    {
      id: "evt-hl-xia", trigger: "capture", coord: TUNNEL, afterEventIds: ["evt-hl-kneel"],
      dialogues: [
        say("旁白", "隧道深处，西娅问它的母亲该怎么办。回答它的却是小羽：“投降吧。”"),
        say("旁白", "西娅：“我诞生于此的意义便是吞噬，杀戮，征服。”"),
        say("旁白", "“再见了，我素未谋面的同类。”它的胸膛在一瞬间膨胀了数倍。"),
        say("旁白", "西娅挥舞着裙摆下的触须扑了上来：“拥抱光荣的进化吧！”"),
        say("旁白", "“前排稳住，后排散开，刷BOSS了！”“xdm开团！”"),
      ],
      spawnUnits: xiaRises,
    },
  ],
};

export const HELL_UIDS = { BIANYUAN, DAYAN, GONGDI, GUARDS, TRUCKS, KNIGHT0, NEST_GUARD, TITAN, KNIGHTS_A, KNIGHTS_B, KNIGHTS, MOLES, IRENA, FUGUI, RAILGUNS, XIA, TUNNEL, OVERPASS, NEST, RING_ROAD };
