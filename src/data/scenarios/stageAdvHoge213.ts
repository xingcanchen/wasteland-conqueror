import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线，奇部落视角的逆转推演（第 611~612 章）：213 年 1 月，族长伽恩头天夜里带着一万余蝠翼人扑向钢铁之心号，
// 再没回来。早上八点整，那艘飞艇照旧准时开炮；锦河市里的各个兵团在炮击掩护下猛攻冠军生物研究所（611）。
// 研究所是奇部落和火炬教会盟约的纽带，也是义体改造的中心；伽恩亲自赐名的千夫长霍格（三米高，被当成下一任族长培养）
// 带着一千余部下死守这里（612）。原著里正门成了绞肉机，奇美拉撞塌大厅的墙，丛林兵团的铁疙瘩挥着链锯杀进走廊；
// 变种人炸了电梯和货梯，在唯一的消防通道里堆满陷阱，丛林兵团卡在里面；霍格带着最忠诚的部众守在地下动力室门口，
// 喝止议论族长生死的部下；精灵王富贵扛来一发温压弹，从门口轰进动力室，霍格和部众被烤成焦炭（612）。
// 逆转推演：这一次，人类没能摸到动力室的门口——守住消防通道（动力室入口）撑满十个回合，失守当场判负；
// 温压弹照样打过来，但只能在消防通道里炸开，伤到守在通道里的那一队。
// 次要目标：把研究资料从研究所背后的废墟运出去（原著没有这一节，是推演里“做对了”的一步）；霍格自己也活下来。
// 只打仗：第 612 章霍格那句“吃他们的肉……做成沙发”不引用；研究所里关着什么人不写。
// 地图沿用主线“冠军研究所攻坚”（all-213-institute），地形、地名坐标一致：北边是研究所大楼，最里面是地下动力室和备用仓库，
// 往外是消防通道、一层大厅和正门；中间横着北 13 号街，南边是联盟攻上来的废墟街区。只多标了背后的两处撤离点。
// 霍格是将领（锁定），带着一支三星义体绿皮巨兽代表他本人，说话用他自己的立绘（huoge，主线同一关也用）；
// 皮城伞兵用自己的立绘说原话；部众窃窃私语由旁白转述，伏地劳模这一关没有原话。
// 兵牌：骷髅兵团跟着装甲车下车打的玩家（含伊蕾娜、精灵王富贵）用外骨骼突击队，和主线那一关一样；
// 富贵的温压弹不是部队，做成剧情打击。
const MAP = [
  "uuuu.CCCCC.uuuuu", // 0  地下动力室(7,0)，备用仓库(9,0)；(0,0)、(15,0) 研究所背后的废墟（撤离点）
  "u.u.uCCCCCCu.u.u", // 1  消防通道 · 动力室入口(7,1)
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
const ENTRANCE = ax(7, 1);
const HALL = ax(7, 2);
const GATE = ax(7, 3);
const STREET = ax(3, 4);
const EXITS = [ax(0, 0), ax(15, 0)];
// 612：奇部落在街道上用垃圾堆的掩体
const BARRICADE_COLS = [2, 6, 10, 14];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 612：动力室里有一座和避难所反应堆差不多的环形装置，上面长满了墨绿色的肉块——纳果核心
  { ...site(7, 0, "地下动力室（纳果核心）", "mutants"), ...noIncome },
  { ...site(9, 0, "备用仓库（核燃料）", "mutants"), ...noIncome },
  // 612：电梯和货梯被炸了，唯一的消防通道里堆满了陷阱和掩体；通道尽头就是动力室的门
  { ...site(7, 1, "消防通道 · 动力室入口", "mutants", true), ...noIncome, structure: { kind: "trench", faction: "mutants" } },
  { ...site(7, 2, "研究所一层大厅", "mutants"), ...noIncome },
  { ...site(7, 3, "研究所正门", "mutants"), ...noIncome },
  { col: 3, row: 4, terrain: "road", label: "北13号街" },
  ...BARRICADE_COLS.map((col): GridBrush => ({ col, row: 5, terrain: TERRAIN[MAP[5][col]], structure: { kind: "trench", faction: "mutants" } })),
  ...EXITS.map(({ q, r }): GridBrush => ({ col: q + (r - (r & 1)) / 2, row: r, terrain: "ruins", label: "研究所背后的废墟（撤离点）" })),
];
// 北 13 号街以北（含街上的掩体）是奇部落的，南边的废墟街区已经被联盟拿下
const startOwner = (_col: number, row: number) => (row <= 5 ? "mutants" as const : "alliance" as const);

// ---------- 奇部落（玩家）：霍格和他的一千余部下 ----------
const mine = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, defId, "mutants", col, row, undefined, 1, vet);
// 612：身长三米的千夫长，开打时站在正门催着喽啰们往上冲
const HOG = "hg-hog";
const GATE_GUARD = ["hg-gate-1", "hg-gate-2"];
const STREET_GUARD = ["hg-street-1", "hg-street-2", "hg-street-3", "hg-street-4"];
// 611~612：靠载具和改造义体，之前还能和联盟打个有来有回
const CARS = ["hg-car-1", "hg-car-2"];
const HALL_GUARD = ["hg-hall-1", "hg-hall-2"];
const ENTRANCE_GUARD = "hg-entrance";
// 612：最忠诚的部众守在动力室
const LOYAL = ["hg-loyal-1", "hg-loyal-2"];
// 逆转推演：从地下研究区抬着研究资料往研究所背后撤
const DATA = ["hg-data-1", "hg-data-2"];
const tribe = [
  { ...mine(HOG, "mutant_cyborg", 7, 3, 3), generalId: "huoge", morale: "high" as const },
  mine(GATE_GUARD[0], "mutant_gunner", 6, 3), mine(GATE_GUARD[1], "mutant_gunner", 9, 3),
  ...BARRICADE_COLS.map((col, i) => mine(STREET_GUARD[i], "mutant_gunner", col, 5, 1)),
  mine(CARS[0], "mutant_technical", 12, 4), mine(CARS[1], "mutant_technical", 4, 3),
  mine(HALL_GUARD[0], "mutant_gunner", 7, 2), mine(HALL_GUARD[1], "mutant_cyborg", 8, 2),
  mine(ENTRANCE_GUARD, "mutant_gunner", 7, 1),
  mine(LOYAL[0], "mutant_cyborg", 7, 0), mine(LOYAL[1], "mutant_gunner", 6, 1),
  mine(DATA[0], "mutant_gunner", 6, 0, 1), mine(DATA[1], "mutant_gunner", 8, 0, 1),
];

// ---------- 联盟（敌方）：按回合压上来 ----------
const ally = (uid: string, defId: string, col: number, row: number, generalId?: string) => u(uid, defId, "alliance", col, row, generalId, 1, 2);
// 611：鼹鼠站在奇美拉的炮塔上，带着车组和随车步兵（骷髅兵团的玩家）往研究所推
const MOLES = "hg-moles";
const chimeras = [
  ally(MOLES, "chimera_ifv", 7, 8, "moles"), ally("hg-chimera-2", "chimera_ifv", 9, 8),
  ally("hg-escort-1", "exo_infantry", 6, 9), ally("hg-escort-2", "exo_infantry", 10, 9),
];
// 612：丛林兵团的铁疙瘩：午夜杀鸡挥着链锯，皮城伞兵、伏地劳模穿着 K-10“铁壁”重型外骨骼
const SHAJI = "hg-shaji";
const PICHENG = "hg-picheng";
const LAOMO = "hg-laomo";
const jungle = [
  ally(SHAJI, "jungle_corps", 7, 10, "shaji"),
  ally(PICHENG, "k10_heavy_infantry", 5, 10), ally(LAOMO, "k10_heavy_infantry", 9, 10),
];
// 612：骷髅兵团的伊蕾娜和精灵王富贵（扛着温压弹）
const IRENA = "hg-irena";
const FUGUI = "hg-fugui";
const skeleton = [ally(IRENA, "exo_infantry", 12, 10, "irena"), ally(FUGUI, "exo_infantry", 13, 9)];
// 612：联盟这边的兵力几乎是无穷无尽的——老玩家、硬核多来几队，从两翼的废墟绕上来
const MORE_VETERAN = [ally("hg-v-1", "k10_heavy_infantry", 0, 7), ally("hg-v-2", "exo_infantry", 15, 7)];
const MORE_HARDCORE = [ally("hg-h-1", "chimera_ifv", 8, 9)];

export const HOGE_UIDS = { HOG, GATE_GUARD, STREET_GUARD, CARS, HALL_GUARD, ENTRANCE_GUARD, LOYAL, DATA, MOLES, SHAJI, PICHENG, LAOMO, IRENA, FUGUI,
  CHIMERAS: chimeras.map((x) => x.uid), JUNGLE: jungle.map((x) => x.uid), SKELETON: skeleton.map((x) => x.uid) };
export const HOGE_COORDS = { CORE, STORE, ENTRANCE, HALL, GATE, STREET, EXITS };

export const STAGE_ADV_HOGE_213: ScenarioDef = {
  ...blueprint212("adv-213-hoge"), playerFaction: "mutants", width: 16, height: 11,
  // 和主线“冠军研究所攻坚”是同一张地图
  mapArtOrder: 15,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "联盟的奇美拉小队、丛林兵团和骷髅兵团" },
  // 研究所里剩下的就是全部：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["huoge"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "mutants", "alliance", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 1 as const } : t)),
  units: [...tribe, ...chimeras],
  objectives: [
    { id: "obj-hg-entrance", type: "survive", text: "守住地下研究区动力室的入口，撑满十个回合", targetCoords: [ENTRANCE] },
    { id: "obj-hg-data", type: "evacuate", text: "把研究资料从研究所背后运出去", targetUnitUids: DATA, targetCoords: EXITS, optional: true },
    { id: "obj-hg-hog", type: "protect", text: "这一次，霍格活着守到最后", targetUnitUids: [HOG], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从奇部落那一边打，结局不照原著。"),
    say("旁白", "昨天入夜，族长伽恩带着一万余蝠翼人扑向了钢铁之心号。"),
    say("旁白", "早上八点整，那艘飞艇还漂在云端上，准时开了炮。"),
    say("戈摩", "为什么……为什么还在那里！？"),
    say("旁白", "冠军研究所是奇部落和火炬教会盟约的纽带，也是义体改造的中心。"),
    say("旁白", "守在这里的是千夫长霍格：三米高，伽恩亲自赐名，被当成下一任族长培养。"),
    say("旁白", "他带着一千余部下，向伽恩发过誓：无论如何也不会让研究所落在联盟手上。"),
  ],
  victoryDialogues: [
    say("旁白", "中午过去了。消防通道里的人类，始终没能摸到动力室的门口。"),
    say("旁白", "可族长伽恩还是没有回来，飞艇也还在天上。"),
    say("旁白", "推演到此为止。原著里，一发温压弹从门口钻进了动力室。"),
    say("旁白", "霍格和他最忠诚的部众，一个也没能走出来。"),
  ],
  events: [
    // 611：八点整，钢铁之心号准时开炮；鼹鼠在奇美拉的炮塔上探出半个身子。奇部落用垃圾堆砌的地表掩体就像纸糊的一样。
    // 612：霍格在正门催着喽啰们往上冲
    {
      id: "evt-hg-barrage", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "炮弹落进街区。奇部落用垃圾堆砌的地表掩体，就像纸糊的一样。"),
        say("moles", "前进！！！"),
        say("moles", "给这帮只敢偷袭的懦夫们瞧瞧！真正的铁拳长什么样！"),
        { ...say("霍格", "不准撤退！挡住他们！"), ifAlive: [HOG] },
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: STREET_GUARD },
    },
    // 612：变种人炸了去地下实验室的电梯和货梯，在唯一的消防通道里堆满陷阱和掩体
    {
      id: "evt-hg-elevator", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "去地下实验室的电梯和货梯，被霍格的人炸掉了。"),
        say("旁白", "唯一的消防通道里，堆满了陷阱和掩体。"),
      ],
    },
    // 612：丛林兵团的铁疙瘩跟着战车压上来，午夜杀鸡挥着链锯
    {
      id: "evt-hg-jungle", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "丛林兵团穿着重型外骨骼，跟在装甲车后面压了上来。"),
        say("旁白", "最前面那个挥着链锯，绿色的涂装很快就被染成了红色。"),
        say("shaji", "哈哈！疯狂！彻底疯狂！！"),
      ],
      spawnUnits: jungle,
    },
    // 612：动力室门口，蹲在掩体后的变种人窃窃私语，霍格暴怒
    {
      id: "evt-hg-whisper", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "动力室门口，蹲在掩体后的变种人小声嘀咕：“难道族长他已经……”"),
        { ...say("霍格", "闭嘴！懦夫们！族长大人现在好好的，用不着你们关照！盯紧了你们的防区！"), ifAlive: [HOG] },
      ],
    },
    // 612：骷髅兵团的伊蕾娜和精灵王富贵靠在装甲车旁边说闲话
    {
      id: "evt-hg-skeleton", trigger: "turn", turn: 5,
      dialogues: [
        say("irena", "希望天黑之前能结束。"),
        say("精灵王富贵", "天黑？就这点儿畜生，它们能坚持到中午么。"),
      ],
      spawnUnits: skeleton,
    },
    // 612：消防通道太窄，丛林兵团的人卡在了里面；皮城伞兵找骷髅兵团帮忙
    {
      id: "evt-hg-stuck", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "消防通道太窄，丛林兵团的人卡在了里面。皮城伞兵来找人帮忙。"),
        say("精灵王富贵", "卧槽，谁这么丢人？"),
        say("皮城伞兵", "伏地劳模让我不要告诉别人。"),
        say("moles", "你们去帮帮他们吧。"),
        say("irena", "欧克！"),
      ],
      difficultySpawns: { veteran: MORE_VETERAN, hardcore: MORE_HARDCORE },
    },
    // 612：消防通道的方向传来一声震耳欲聋的爆响，霍格架起拳头粗的铁铳
    {
      id: "evt-hg-blast", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "消防通道的方向，传来一声震耳欲聋的爆响。"),
        { ...say("霍格", "准备战斗！！"), ifAlive: [HOG] },
      ],
    },
    // 612：富贵的仿 TBG-7V 温压弹。原著里是从动力室门口轰进去的；这一次，他们没摸到门口，只能在消防通道里打
    {
      id: "evt-hg-thermo", trigger: "turn", turn: 9,
      dialogues: [
        say("精灵王富贵", "试试这玩意儿！"),
        say("精灵王富贵", "温压弹！"),
        say("旁白", "这一次，他们没能摸到动力室的门口。火箭弹在消防通道里炸开了。"),
        { ...say("霍格", "趴下！！"), ifAlive: [HOG] },
      ],
      bombard: { coords: [ENTRANCE], damage: 50, targetFactions: ["mutants"] },
    },
  ],
};

export const HOGE_EXTRA_UIDS = { VETERAN: MORE_VETERAN.map((x) => x.uid), HARDCORE: MORE_HARDCORE.map((x) => x.uid) };
