import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 军团线，南方军团视角（第 866~871 章）：第 36 万人队奉命到阿卡勒县探路、强渡永流河，一头扎进了死亡兵团的伏击圈（867~868）。
// 东南方向开来金加仑港第一机步师，指挥部令第 37 万人队迎上去，别让他们摸到第 36 万人队身后；托兰的“火弩”炮群转过来支援（868）。
// 869：两支轻装甲队先吃掉了三辆“奇美拉”，随即上百辆征服者十号（东方军团转手卖给虎州豹州军阀的）冲进侧翼；
// 鲍德温令轻装甲后撤、第一千人队沿田埂顶上去打履带，十数辆坦克陷进泥地，被 200 毫米炮按步兵报点轰掉。
// 燃烧兵团端了托兰的炮兵阵地，约卡勒的第 11 万人队逼炮手调转炮口轰第 37 万人队的炮兵阵地；鲍德温三秒钟决断向西撤退，
// 刚撤走，白磷就把原阵地从北到南淋了一遍。同一时间第 36 万人队被围、伍尔夫投降（869）；870~871 是战报和古里昂的反应。
// 原著里军团输了这一仗；胜利条件是军团真做到的事：挡住机步师一阵，再把鲍德温和主力带到西边。第 36 万人队的覆灭是剧情，救不出来。
// 地图沿用主线“阿卡勒大捷”（北上南下，永流河在第 7 列、第 1 行拐弯）：托兰炮群指挥点 (3,2)、河西封锁点 (5,4)、
// 西岸指挥村 (4,0) 都在原处；第 37 万人队在西岸南部的旷野上，田埂是唯一的掩体。
// 鲍德温的指挥车和装甲运兵车沿用“鬣狗”装甲车的数值；金加仑机步师和死亡兵团的步兵沿用“灰外套突击班”的数值；都换了自己的兵牌和名字。
// 鲍德温、托兰用自己的立绘说原话；伍尔夫、约卡勒、副官和支援队千夫长都没有立绘，只在旁白里出现。
const MAP = [
  ".R..C.....W.....", // 0 西岸指挥村(4,0)：伍尔夫的指挥部
  "..F...WWWWWFFFF.", // 1 永流河在这里拐弯；托兰的炮场在西岸
  "...C.R.W..F..F..", // 2 托兰炮群指挥点(3,2)
  ".......W....F...", // 3 东岸：过了河的第 36 万人队第一千人队（陶特）
  ".....C.B........", // 4 河西封锁点(5,4)、第 36 万人队的浮桥(7,4)：第 36 万人队的退路
  ".......W.FF.FF..", // 5 第 37 万人队的支援队和指挥车；东岸是死亡兵团的伏击林；西边缘(0,4)~(0,10)是撤退路
  ".F..C..W.F..F...", // 6 南部阻击阵地(4,6)
  ".F.....W........", // 7 田埂
  ".......W........", // 8 田埂
  ".......W........", // 9 金加仑港第一机步师从南面开上来
  ".......W........", // 10 南边是开阔的泛滥平原
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", R: "road", ".": "plains", C: "city", W: "river", B: "bridge" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" || ch === "B" ? { supplyRoad: true } : {}) })));

const GUN_CP = ax(3, 2);
const BLOCKADE = ax(5, 4);
const VILLAGE = ax(4, 0);
const LINE = ax(4, 6);
// 往西撤：在里德布尔县南部重新集结
const EXITS = [4, 5, 6, 7, 8, 9, 10].map((row) => ax(0, row));
// 田埂：旷野上唯一的掩体（869）
const RIDGES = [ax(2, 7), ax(4, 8), ax(5, 7)];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(3, 2, "托兰炮群指挥点", "legion"), ...noIncome },
  { ...site(5, 4, "河西封锁点", "legion"), ...noIncome },
  { ...site(4, 0, "西岸指挥村", "legion"), ...noIncome },
  { ...site(4, 6, "第37万人队南部阻击阵地", "legion", true), ...noIncome },
  ...RIDGES.map((c): GridBrush => ({ col: c.q + (c.r - (c.r & 1)) / 2, row: c.r, terrain: "plains", structure: { kind: "trench", faction: "legion" } })),
  ...EXITS.map((c, i): GridBrush => ({ col: 0, row: c.r, terrain: MAP[c.r][0] === "F" ? "forest" : "plains", owner: "legion",
    label: i === 3 ? "西撤 · 往里德布尔县南部" : "西撤", isKeyObjective: true })),
];
// 西岸南端是金加仑港第一机步师开上来的地方，东岸南段是死亡兵团的伏击林；其余是南方军团的
const startOwner = (col: number, row: number) => ((col <= 6 && row >= 9) || (col >= 8 && row >= 5) ? "alliance" as const : "legion" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const mine = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 = 2) => u(uid, defId, "legion", col, row, undefined, 1, vet);
const foe = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "alliance", col, row, undefined, 1, 2);

// 第 37 万人队（鲍德温）：两支轻装甲队是他的嫡系精锐，第一千人队拎着反坦克武器趴在田埂后，支援队是 200 毫米“火弩”，随行一千余光荣军（869）
const BALDWIN = "lak-baldwin";
const LIGHT = ["lak-beast-1", "lak-conq5", "lak-beast-2", "lak-greyhound"];
const AT = ["lak-at-1", "lak-at-2"];
const SPG = ["lak-huonu-1", "lak-huonu-2"];
const APC = "lak-apc";
const GLORY = ["lak-glory-1", "lak-glory-2", "lak-glory-3"];
const the37th = [
  { ...mine(BALDWIN, "hyena_apc", 3, 5), generalId: "baodewen" },
  mine(LIGHT[0], "beast_ifv", 4, 7), mine(LIGHT[1], "conqueror_5", 3, 8), mine(LIGHT[2], "beast_ifv", 5, 8), mine(LIGHT[3], "greyhound_recon", 6, 7),
  mine(AT[0], "exo_infantry", 2, 7), mine(AT[1], "exo_infantry", 4, 8),
  { ...mine(SPG[0], "huonu_spg", 2, 5), generalId: "tuolan" }, mine(SPG[1], "huonu_spg", 4, 5),
  mine(APC, "hyena_apc", 1, 6),
  mine(GLORY[0], "legion_clone", 3, 6, 1), mine(GLORY[1], "legion_clone", 5, 6, 1), mine(GLORY[2], "legion_clone", 2, 8, 1),
];

// 友邻第 36 万人队（伍尔夫）：托兰的炮群守着指挥点周围的炮场；指挥村、浮桥各有人守；陶特的第一千人队已经过河（867~868）
const GUNS = ["lak-toran-gun-1", "lak-toran-gun-2", "lak-toran-gun-3"];
const TORAN = "lak-toran";
const TORAN_AA = "lak-toran-aa";
const WOLF = "lak-wolf";
const BRIDGE = "lak-bridge";
const TAUT = ["lak-taut-1", "lak-taut-2", "lak-taut-3"];
const ally = (uid: string, defId: string, col: number, row: number, radius: number) => hold(u(uid, defId, "allies", col, row), radius);
const the36th = [
  ally(GUNS[0], "huonu_spg", 2, 1, 0), ally(GUNS[1], "huonu_spg", 2, 3, 0), ally(GUNS[2], "huonu_spg", 3, 3, 0),
  ally(TORAN_AA, "legion_aa_vehicle", 2, 2, 0), ally(TORAN, "exo_infantry", 3, 2, 0),
  ally(WOLF, "exo_infantry", 4, 1, 0), ally(BRIDGE, "legion_clone", 6, 4, 0),
  ally(TAUT[0], "exo_infantry", 8, 4, 1), ally(TAUT[1], "exo_infantry", 9, 4, 1), ally(TAUT[2], "legion_clone", 10, 3, 1),
];
const THE_36TH = [WOLF, BRIDGE, ...TAUT];

// 东岸林子里的死亡兵团：和第 36 万人队绞在一起，不过河（867~869）
const DEATH = ["lak-death-1", "lak-death-2", "lak-death-3", "lak-death-mortar"];
const death = [
  hold(foe(DEATH[0], "exo_infantry", 9, 6), 1), hold(foe(DEATH[1], "graycoat_infantry", 10, 5), 1),
  hold(foe(DEATH[2], "exo_infantry", 11, 5), 1), hold(foe(DEATH[3], "mortar_squad", 11, 7), 1),
];

// 金加仑港第一机步师的前锋：打头的“奇美拉”和步兵（869）
const VANGUARD = ["lak-chimera-1", "lak-chimera-2", "lak-chimera-3"];
const vanguard = [
  foe(VANGUARD[0], "chimera_ifv", 4, 10), foe(VANGUARD[1], "chimera_ifv", 5, 9), foe(VANGUARD[2], "chimera_ifv", 2, 10),
  foe("lak-jgl-1", "graycoat_infantry", 3, 10), foe("lak-jgl-2", "graycoat_infantry", 6, 9),
];
// 869：上百辆征服者十号冲进侧翼；冲得最猛的几辆一头扎进了泥地
const TIGERS = ["lak-tiger-1", "lak-tiger-2"];
const MIRED = ["lak-mired-1", "lak-mired-2"];
const flood = [
  foe(TIGERS[0], "conqueror_10", 6, 10), foe(TIGERS[1], "conqueror_10", 1, 10),
  hold(foe(MIRED[0], "conqueror_10", 3, 9), 0), hold(foe(MIRED[1], "conqueror_10", 5, 10), 0),
];
// 869：燃烧兵团端了托兰的炮兵阵地，约卡勒的第 11 万人队（穿着缴获的军团外骨骼）押着炮手调转炮口
const LAOBAI = "lak-laobai";
const raid = [
  hold(u(LAOBAI, "power_armor", "alliance", 3, 1, "laobai", 1, 2), 1),
  hold(foe("lak-11th-1", "exo_infantry", 1, 2), 1),
];
// 第 37 万人队原来的阵地：撤退之后白磷从北向南淋了一遍
const OLD_LINE = MAP.flatMap((line, row) => (row >= 6 ? [...line].flatMap((ch, col) => (col >= 3 && col <= 6 && ch !== "W" ? [ax(col, row)] : [])) : []));
const EAST_WOODS = [ax(9, 6), ax(10, 5), ax(11, 5), ax(11, 7), ax(12, 6)];

export const LEG_AKALE_UIDS = { BALDWIN, LIGHT, AT, SPG, APC, GLORY, GUNS, TORAN, TORAN_AA, WOLF, BRIDGE, TAUT, THE_36TH, DEATH,
  VANGUARD, TIGERS, MIRED, LAOBAI, RAID: raid.map((x) => x.uid), MAIN: [...LIGHT, ...AT, ...SPG, APC, ...GLORY] };
export const LEG_AKALE_COORDS = { GUN_CP, BLOCKADE, VILLAGE, LINE, EXITS, RIDGES, OLD_LINE };

const STAGE_LEG_AKALE_214_BASE: ScenarioDef = {
  ...blueprint212("leg-214-akale"), playerFaction: "legion", width: 16, height: 11,
  // 和主线“阿卡勒大捷”是同一片河湾
  mapArtOrder: 23,
  hostileFactions: ["alliance"],
  factionLabels: { legion: "南方军团第37万人队（鲍德温）", alliance: "金加仑第一机步师、虎豹装甲团与联盟志愿者" },
  alliesLabel: "南方军团第36万人队（伍尔夫）",
  // 一场遭遇战：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["baodewen", "tuolan"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "legion", "alliance", brushes, startOwner),
  units: [...the37th, ...the36th, ...death, ...vanguard],
  objectives: [
    { id: "obj-lak-hold", type: "survive", text: "挡住金加仑机步师：守住南部阻击阵地，别让他们摸到第36万人队身后，直到撤退命令下达",
      targetCoords: [LINE], untilEventIds: ["evt-lak-retreat"] },
    { id: "obj-lak-alive", type: "protect", text: "鲍德温的指挥车不能被打掉", targetUnitUids: [BALDWIN] },
    { id: "obj-lak-baldwin", type: "evacuate", text: "撤退命令下达后，护送鲍德温的指挥车撤到西边", targetUnitUids: [BALDWIN], targetCoords: EXITS, afterEventIds: ["evt-lak-retreat"] },
    { id: "obj-lak-main", type: "evacuate", text: "至少五支部队跟着撤到西边，在里德布尔县南部重新集结",
      targetUnitUids: [...LIGHT, ...AT, ...SPG, APC, ...GLORY], targetCoords: EXITS, afterEventIds: ["evt-lak-retreat"], minCount: 5 },
    { id: "obj-lak-chimera", type: "eliminate", text: "像原著里那样，先打掉金加仑机步师打头的三辆“奇美拉”", targetUnitUids: VANGUARD, optional: true },
    { id: "obj-lak-mired", type: "eliminate", text: "用火炮打掉陷进泥地里的征服者十号", targetUnitUids: MIRED, optional: true },
  ],
  introDialogues: [
    say("旁白", "214年，婆罗行省的雨季。南方军团打下了雄狮城，整个狮州都在掌控之下。"),
    say("旁白", "第36万人队奉命到阿卡勒县探路，强渡永流河。号角号飞艇压在头顶。"),
    say("旁白", "东南方向，一支万人队正朝这边开来：金加仑港的第一机步师。"),
    say("旁白", "指挥部命令南方军团第37万人队迎上去，别让他们摸到第36万人队身后。"),
    say("旁白", "托兰的“火弩”炮群接到命令，转过炮口为第37万人队提供支援。"),
    say("旁白", "万夫长鲍德温派嫡系的两支轻装甲队打头阵，本想让自己人上去捡两枚勋章。"),
  ],
  victoryDialogues: [
    say("旁白", "一辆辆装甲运兵车撤离了战场，十数公里宽的战线就这么被放弃了……"),
    say("旁白", "虽然有些丢脸，但不得不承认鲍德温确实做了个聪明的决定。"),
    say("旁白", "副官语气沉重：“第36万人队恐怕凶多吉少了……”"),
    say("鲍德温", "那个蠢货在干什么！"),
    say("旁白", "第36万人队被全歼，伍尔夫和七名千夫长被俘。第37万人队向狮州撤离。"),
    say("旁白", "古里昂将军骂道：“……不但把自己赔了进去，还拖累了第37万人队！”"),
  ],
  events: [
    // 868：托兰的 52 门“火弩”分五个阵地，对河东岸齐射六轮
    {
      id: "evt-lak-barrage", trigger: "turn", turn: 1,
      dialogues: [say("旁白", "五十二门“火弩”分成五个炮兵阵地，对着河东岸发动了整整六轮齐射！")],
      bombard: { coords: EAST_WOODS, damage: 30, targetFactions: ["alliance"] },
    },
    // 869：两辆“奇美拉”先发射“鸽”式飞弹，打爆一辆征服者五号和一辆“猛兽”；轻装甲队扑上去要吃掉前锋
    {
      id: "evt-lak-dove", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "两辆“奇美拉”率先发射了“鸽”式飞弹，打爆了一辆征服者五号和一辆“猛兽”。"),
        say("旁白", "两支轻型装甲队迅速上前，眼看就要将金加仑港第一机步师的前锋吃掉。"),
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: [LIGHT[0], LIGHT[1]] },
    },
    // 869：上百辆征服者十号冲进侧翼，几分钟里丢了二十辆“猛兽”、五辆“灰狗”和两辆运兵车
    {
      id: "evt-lak-flood", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "上百辆“征服者十号”组成的钢铁洪流，忽然突入了南方军团的阵地！"),
        say("旁白", "猛虎军装甲团的团长在通讯频道中大声咆哮：“前进！！！”"),
        say("旁白", "征服者明明是他们的坦克。对面咋就凑出了两支千人队的坦克？！"),
        say("旁白", "短短数分钟，二十辆“猛兽”、五辆“灰狗”和两辆装甲运兵车被打爆。"),
      ],
      spawnUnits: flood,
      // 老玩家多一队机步师步兵跟着冲进来，硬核再多一辆“奇美拉”
      difficultySpawns: { veteran: [foe("lak-jgl-v", "graycoat_infantry", 4, 9)], hardcore: [foe("lak-chimera-h", "chimera_ifv", 2, 9)] },
      bombard: { coords: [], damage: 35, targetUnitUids: [LIGHT[0], LIGHT[2], LIGHT[3], APC] },
    },
    // 869：鲍德温令轻装甲后撤、第一千人队顶上去打履带，支援队用破甲榴弹打断了履带的坦克
    {
      id: "evt-lak-tracks", trigger: "turn", turn: 4,
      dialogues: [
        say("鲍德温", "轻装甲队后撤！第一千人队顶上去！给我打断他们的履带！"),
        say("鲍德温", "支援队准备开火！用破甲榴弹！瞄着那些断了履带的坦克打！"),
        say("旁白", "整片旷野上，只有那高低起伏的田埂能作为有限的掩体。"),
      ],
    },
    // 869：泛滥平原加上雨季，十数辆坦克陷进泥地；200 毫米穿甲榴弹按步兵报点砸下去
    {
      id: "evt-lak-mud", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "十数辆坦克因为自重过大陷进了泥地里，还有近五辆坦克被断了履带。"),
        say("旁白", "一发发200毫米的穿甲榴弹根据步兵报点，轰在了停满坦克的旷野上。"),
        say("鲍德温", "给我把他们轰成碎渣！给我狠狠的打！"),
      ],
      bombard: { coords: [], damage: 130, targetUnitUids: MIRED },
    },
    // 869：燃烧兵团端了托兰的炮兵阵地，托兰投降；约卡勒的手下押着炮手调转炮口
    {
      id: "evt-lak-guns", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "穿着动力装甲的联盟士兵摸到托兰的炮兵阵地，直接杀到了他的脸上。"),
        say("旁白", "托兰瞥了一眼还想拔枪抵抗的副官。"),
        say("托兰", "……放弃吧，菲尔，这场战斗是他们赢了。"),
        say("laobai", "我喜欢识时务的人，因为能节省我们不少时间。"),
        say("旁白", "约卡勒的手下用枪指着威兰特人炮手，对准了第37万人队的炮兵阵地。"),
      ],
      surrenderUnitUids: [TORAN, TORAN_AA],
      surrenderLog: "托兰和身边的 {n} 支部队举手投降",
      defectUnitUids: GUNS, defectToFaction: "alliance", defectAnchor: { ...GUN_CP, radius: 0 },
      seizeTiles: { coords: [GUN_CP], faction: "alliance" },
      spawnUnits: raid,
    },
    // 869：校准炮击之后是真家伙；鲍德温三秒钟做出决断，向西撤退
    {
      id: "evt-lak-retreat", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "炮兵阵地上飘起一缕浓烟。刚才那声爆炸是校准炮击，下一轮才是真家伙！"),
        say("旁白", "支援队千夫长吼道：“我们遭到了炮击！是第36万人队的炮兵阵地打来的！”"),
        say("旁白", "友军的炮兵阵地被端了！那本该对准敌人的五十二门“火弩”，正对准了他们！"),
        say("旁白", "鲍德温只用三秒钟便做出了决断。"),
        say("鲍德温", "其余各部向西撤退！我们在里德布尔县南部重新集结！"),
      ],
      bombard: { coords: [], damage: 110, targetUnitUids: SPG },
    },
    // 869：撤走不久，白磷把原阵地从北向南淋了一遍：撤晚了的就留在火里
    {
      id: "evt-lak-fire", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "撤退开始后不久，燃烧的白磷便降落在了阵地上，从北向南淋了个遍。"),
        say("旁白", "再晚走一分钟，趴在田埂后面的士兵就得在火焰和泥水中翻滚着求生不得。"),
      ],
      bombard: { coords: OLD_LINE, damage: 30, targetFactions: ["legion"] },
    },
    // 869：联盟战机打断号角号的锚链，伍尔夫没逃成，竖起白旗；东岸和河边的第 36 万人队投降
    {
      id: "evt-lak-wolf", trigger: "turn", turn: 8,
      dialogues: [
        say("旁白", "河湾那边，火箭弹斩断了号角号的锚链，钢铁吊舱重重落在了地上。"),
        say("旁白", "二十辆“奇美拉”杀到了永流河转弯处的西岸。伍尔夫的指挥车上竖起了白旗。"),
      ],
      surrenderUnitUids: THE_36TH,
      surrenderLog: "第36万人队 {n} 支部队放下武器",
      seizeTiles: { coords: [VILLAGE, BLOCKADE], faction: "alliance" },
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_LEG_AKALE_214: ScenarioDef = dressUnits(STAGE_LEG_AKALE_214_BASE, [
  { uids: [BALDWIN], art: "legion_command_car", label: "鲍德温的指挥车" },
  { uids: [APC], art: "legion_apc", label: "装甲运兵车" },
  { uids: ["lak-jgl-1", "lak-jgl-2", "lak-jgl-v"], art: "alliance_infantry", label: "金加仑机步师步兵" },
  { uids: [DEATH[1]], art: "alliance_infantry", label: "死亡兵团步兵" },
]);
