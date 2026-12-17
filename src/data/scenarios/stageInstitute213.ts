import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 611~612 章：钢铁之心号熬过了伽恩的夜袭，早上八点整准时开炮。锦河市里的各个兵团在炮击掩护下猛攻“冠军”生物研究所，
// 鼹鼠站在奇美拉的炮塔上吼着“前进”（611）。戈摩召来接替罗乾的使徒阿尔祖求援，阿尔祖让他往南走，自己撤了（611）。
// 伽恩亲自赐名的千夫长霍格带着一千余部下死守研究所；奇美拉撞塌大厅的墙，午夜杀鸡挥着链锯杀进走廊（612）。
// 变种人炸了电梯和货梯，在唯一的消防通道里布满陷阱；伏地劳模卡在里面，皮城伞兵找来伊蕾娜和精灵王富贵（612）。
// 富贵扛来一发仿 TBG-7V 温压弹，轰进地下动力室，霍格和他最忠诚的部众被烤成焦炭；伊蕾娜在纳果核心旁装好炸药，
// 研究所大厦倒向了身后的废墟（612）。舰桥上，楚光问坐在轮椅上的尤尔打算怎么赎罪（612）。
// 北为研究所大楼：最里面是地下动力室（纳果核心）和备用仓库，往外是消防通道、一层大厅和正门；
// 中间横着北 13 号街（和冠军研究所那一夜是同一片地方），南边是联盟攻上来的废墟街区。
const MAP = [
  "uuuu.CCCCC.uuuuu", // 0  地下动力室(7,0)，备用仓库(9,0)
  "u.u.uCCCCCCu.u.u", // 1  地下研究区消防通道(7,1)
  "..u..CCCCCC..u..", // 2  研究所一层大厅(7,2)
  "u..u..RRRR.u..u.", // 3  研究所正门(7,3)
  "RRRRRRRRRRRRRRRR", // 4  北 13 号街
  "u.u.u.u.u.u.u.u.", // 5  奇部落用垃圾堆砌的地表掩体
  ".u..u..R..u..u..", // 6
  "u..u...R...u..u.", // 7
  ".u..u..RR.u..u.u", // 8
  "...u..RRR..u....", // 9
  "u..u..R.R..u...u", // 10 联盟的装甲车和步兵从南边压上来
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", R: "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const CORE = ax(7, 0);
const STORE = ax(9, 0);
const ESCAPE = ax(7, 1);
const HALL = ax(7, 2);
const GATE = ax(7, 3);
const STREET = ax(3, 4);
// 612：奇部落在街道上用垃圾堆的掩体，被炮火一戳就千疮百孔
const BARRICADE_COLS = [2, 6, 10, 14];
const BARRICADES = BARRICADE_COLS.map((col) => ax(col, 5));
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 612：动力室里有一座和避难所反应堆差不多的环形装置，上面长满了墨绿色的肉块——由生物技术合成的伪母巢
  { ...site(7, 0, "地下动力室（纳果核心）", "mutants", true), ...noIncome },
  // 612：核燃料存放在备用仓库
  { ...site(9, 0, "备用仓库（核燃料）", "mutants"), ...noIncome },
  // 612：电梯和货梯被炸了，唯一的消防通道里布满了陷阱和掩体
  { ...site(7, 1, "地下研究区消防通道", "mutants", false), ...noIncome, structure: { kind: "trench", faction: "mutants" } },
  { ...site(7, 2, "研究所一层大厅", "mutants"), ...noIncome },
  { ...site(7, 3, "研究所正门", "mutants", true), ...noIncome },
  { col: 3, row: 4, terrain: "road", label: "北13号街" },
  ...BARRICADE_COLS.map((col): GridBrush => ({ col, row: 5, terrain: TERRAIN[MAP[5][col]], structure: { kind: "trench", faction: "mutants" } })),
];
// 北 13 号街以北（含街上的掩体）是变种人的，南边的废墟街区已经被联盟拿下
const startOwner = (_col: number, row: number) => (row <= 5 ? "mutants" : "alliance");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 联盟：鼹鼠的奇美拉装甲车开路；丛林兵团的铁疙瘩挥着链锯跟进；骷髅兵团的伊蕾娜、精灵王富贵在装甲车旁边（611~612）
const MOLES = "in-moles";
const CHIMERA = "in-chimera";
const SHAJI = "in-shaji";
const PICHENG = "in-picheng";
const LAOMO = "in-laomo";
const IRENA = "in-irena";
const FUGUI = "in-fugui";
const corps = [
  u(MOLES, "chimera_ifv", "alliance", 7, 8, "moles"), u(CHIMERA, "chimera_ifv", "alliance", 9, 8),
  u(SHAJI, "jungle_corps", "alliance", 6, 9, "shaji"),
  u(PICHENG, "k10_heavy_infantry", "alliance", 8, 9), u(LAOMO, "k10_heavy_infantry", "alliance", 5, 9),
  u(IRENA, "exo_infantry", "alliance", 10, 9, "irena"), u(FUGUI, "exo_infantry", "alliance", 11, 9),
];

// 霍格：身长三米的千夫长，伽恩当成下一任族长培养的勇士；他带着最忠诚的部众守在地下动力室（612）
const HOG = "in-hog";
const GUARD = ["in-g1", "in-g2"];
// 消防通道里的陷阱和掩体
const ESCAPE_GUARD = "in-escape";
// 大厅里堆着沙袋的走廊和楼梯间
const HALL_GUARD = ["in-h1", "in-h2"];
// 正门的绞肉机：千夫长催着喽啰们往上冲
const GATE_GUARD = ["in-p1", "in-p2", "in-p3"];
// 街上用垃圾堆的掩体
const STREET_GUARD = ["in-s1", "in-s2", "in-s3", "in-s4"];
const CAR = "in-car";
const tribe = [
  hold(u(HOG, "mutant_cyborg", "mutants", 7, 0, undefined, 1, 3), 1),
  hold(u(GUARD[0], "mutant_gunner", "mutants", 6, 0, undefined, 1, 2), 1, CORE),
  hold(u(GUARD[1], "mutant_cyborg", "mutants", 8, 0), 1, CORE),
  hold(u(ESCAPE_GUARD, "mutant_gunner", "mutants", 7, 1), 0),
  hold(u(HALL_GUARD[0], "mutant_gunner", "mutants", 7, 2), 1), hold(u(HALL_GUARD[1], "mutant_cyborg", "mutants", 8, 2), 1, HALL),
  hold(u(GATE_GUARD[0], "mutant_gunner", "mutants", 7, 3, undefined, 1, 2), 1), hold(u(GATE_GUARD[1], "mutant_gunner", "mutants", 6, 3), 1, GATE),
  hold(u(GATE_GUARD[2], "mutant_gunner", "mutants", 9, 3), 1, GATE),
  ...BARRICADE_COLS.map((col, i) => hold(u(STREET_GUARD[i], "mutant_gunner", "mutants", col, 5), 1)),
  hold(u(CAR, "mutant_technical", "mutants", 12, 4), 2),
];
// 老玩家、硬核：守在楼里的变种人更多
const veteranExtra = [hold(u("in-mv1", "mutant_gunner", "mutants", 6, 2), 1, HALL), hold(u("in-mv2", "mutant_gunner", "mutants", 8, 3), 1, GATE)];
const hardcoreExtra = [hold(u("in-mh1", "mutant_cyborg", "mutants", 6, 1), 1, ESCAPE), hold(u("in-mh2", "mutant_gunner", "mutants", 5, 3), 1, GATE)];

export const STAGE_INSTITUTE_213: ScenarioDef = {
  ...blueprint212("all-213-institute"), width: 16, height: 11,
  // 锦河市北城区：沿用锦河那一关的画面
  mapArtOrder: 15,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "霍格和死守研究所的奇部落" },
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["moles", "shaji", "irena"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 1 as const } : t)),
  units: [...corps, ...tribe],
  difficultyUnits: { veteran: veteranExtra, hardcore: hardcoreExtra },
  objectives: [
    { id: "obj-in-core", type: "capture", text: "打进地下动力室，在纳果核心旁装好炸药", targetCoords: [CORE], afterEventIds: ["evt-in-thermo"] },
    { id: "obj-in-hog", type: "eliminate", text: "干掉守着动力室的千夫长霍格", targetUnitUids: [HOG] },
    { id: "obj-in-store", type: "capture", text: "拿下存放核燃料的备用仓库", targetCoords: [STORE], optional: true },
    { id: "obj-in-street", type: "eliminate", text: "扫平北13号街上的垃圾掩体", targetUnitUids: STREET_GUARD, optional: true },
  ],
  introDialogues: [
    say("旁白", "长夜之后的清晨，钢铁之心号仍旧巍峨不动地漂浮在云端之上。"),
    say("旁白", "八点整，它准时奏响了火炮。锦河市里的各个兵团朝冠军生物研究所发动了猛攻。"),
    say("旁白", "披着祭祀长袍的戈摩呆呆地望着天空。伽恩昨晚带着一万余蝠翼人去了那艘飞艇。"),
    say("戈摩", "为什么……为什么还在那里！？"),
    say("旁白", "戈摩念起罗乾教他的咒语，光芒里站着的却是接替罗乾的使徒阿尔祖。"),
    say("阿尔祖", "如果你想活命。就往南走吧，那儿的主教会给你安排新的工作。"),
    say("戈摩", "我们还没输！我们还有人，还能战斗！"),
    say("阿尔祖", "那你就尽可能地挣扎下去好了。"),
    say("旁白", "研究所的正门。伽恩亲自赐名的千夫长霍格，带着一千余部下死守这里。"),
    say("霍格", "不准撤退！挡住他们！"),
    say("霍格", "……给我冲上去！吃他们的肉，喝干他们的血，把他们剁成肉馅！做成沙发！"),
  ],
  victoryDialogues: [
    say("旁白", "动力室尽头，一座环形装置上长满了墨绿色的肉块。这就是让孢子笼罩锦河的纳果核心。"),
    say("旁白", "伊蕾娜在伪母巢旁装好炸药。众人站上电梯，她按下了起爆器。"),
    say("精灵王富贵", "我靠，你爆炸引信设置的多少秒？"),
    say("irena", "我估摸着半分钟应该够了。"),
    say("moles", "倒车！快！"),
    say("旁白", "那座屹立了两个多世纪不倒的大厦，缓缓倒向了它身后的废墟。"),
    say("旁白", "钢铁之心号的舰桥。坐在轮椅上的尤尔望着滚滚尘埃：“……结束了吗。”"),
    say("chuguang", "远远没有，你们自以为是所犯下的恶，恐怕需要十年数十年的时间去弥补。"),
    say("旁白", "尤尔问他：你如何保证你前面的路，不是另一种地狱呢？"),
    say("chuguang", "我保证不了。"),
    say("chuguang", "我只是一个凡人，不是什么救世主，也没有未卜先知的能力。"),
    say("旁白", "尤尔垂下了头颅：“我要是早二十年遇到您就好了……”"),
    say("旁白", "为了安置解救出来的幸存者，联盟要扩建松果木农庄，并把它更名为奇点城。"),
  ],
  events: [
    // 611：炮击掩护下，鼹鼠在奇美拉的炮塔上探出半个身子，37mm 炮管的砰砰声就像擂响的战鼓
    {
      id: "evt-in-barrage", trigger: "turn", turn: 1,
      dialogues: [
        say("moles", "前进！！！"),
        say("moles", "各小队向研究所推进！"),
        say("moles", "给这帮只敢偷袭的懦夫们瞧瞧！真正的铁拳长什么样！"),
        say("旁白", "炮火落进街区，奇部落用垃圾堆砌的地表掩体就像纸糊的一样。"),
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: STREET_GUARD },
    },
    // 612：一辆碾上楼梯的奇美拉撞塌了大厅的墙壁，炮口伸进去便是一阵扫射；午夜杀鸡挥着链锯杀进去
    {
      id: "evt-in-gate", trigger: "capture", coord: GATE,
      dialogues: [
        say("旁白", "一辆碾上楼梯的奇美拉撞塌了大厅的墙壁，黑黢黢的炮口伸进去便是一阵扫射。"),
        say("shaji", "哈哈！疯狂！彻底疯狂！！"),
        say("irena", "鸡兄杀疯了。"),
        say("精灵王富贵", "什么赛博疯子。"),
        say("moles", "让他疯去吧……反正他正常的时候也不多。"),
      ],
      bombard: { coords: [], damage: 50, targetUnitUids: HALL_GUARD },
    },
    // 612：去地下实验室的电梯被拆了，消防通道里堆满陷阱；有人卡在了里面
    {
      id: "evt-in-stuck", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "变种人炸了电梯和货梯，唯一的消防通道里布满了陷阱和掩体。皮城伞兵来找人帮忙。"),
        say("精灵王富贵", "卧槽，谁这么丢人？"),
        say("皮城伞兵", "伏地劳模让我不要告诉别人。"),
        say("moles", "你们去帮帮他们吧。"),
        say("irena", "欧克！"),
      ],
    },
    // 612：地下动力室的入口，变种人蹲在掩体后面窃窃私语，霍格暴怒
    {
      id: "evt-in-whisper", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "动力室里，蹲在掩体后的变种人小声嘀咕：“难道族长他已经……”"),
        { ...say("霍格", "闭嘴！懦夫们！族长大人现在好好的，用不着你们关照！"), ifAlive: [HOG] },
      ],
    },
    // 612：富贵扛来的仿 TBG-7V 温压弹钻进动力室，瞬间形成十几个大气压的高温
    {
      id: "evt-in-thermo", trigger: "capture", coord: ESCAPE,
      dialogues: [
        say("旁白", "动力室就在前面。皮城伞兵拎着链锯正要往里冲，被富贵叫住了。"),
        say("精灵王富贵", "试试这玩意儿！"),
        say("精灵王富贵", "温压弹！"),
        { ...say("旁白", "火箭弹钻进了敞开的门。霍格大吼一声“趴下！！”，然后便什么也听不见了。"), ifAlive: [HOG] },
        say("精灵王富贵", "妈耶……这武器太不人道了。"),
        say("旁白", "皮城伞兵咧嘴笑了笑。"),
        say("皮城伞兵", "和畜生讲什么人道？"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [HOG, ...GUARD] },
    },
  ],
};

export const INSTITUTE_UIDS = { MOLES, CHIMERA, SHAJI, PICHENG, LAOMO, IRENA, FUGUI, HOG, GUARD, ESCAPE_GUARD, HALL_GUARD, GATE_GUARD, STREET_GUARD, CAR, CORE, STORE, ESCAPE, HALL, GATE, STREET, BARRICADES };
