import type { AxialCoord, ScenarioDef, ScenarioEventRule, TerrainType, UnitInstance } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 狂潮线，石角氏族千夫长格瑞视角的逆转推演（第 728~730 章）：213 年夏，天堂之战的第一天。
// 从曙光城开来的军列开到十峰山脚下；府山上，石角部落的千夫长格瑞看见了火车，片刻间拉起约千人的队伍下山（728）。
// 鼠人玩家强人所难趴在半山腰的岩石后面盯着它们，垃圾君趴在卫河南岸的芦苇荡里等它们过河（728）。
// 军列半途刹车，一发 902 毫米炮弹落进河床，蒸干了近百米宽的河道，先下山的几百个弟兄人间蒸发，垃圾君也被卷了进去；
// 边缘划水带着骑死亡之爪的玩家跳出车厢（728~729）。格瑞吼着“散开！冲锋！”冲上北岸，被死亡之爪撞飞、死在山脚，
// 死亡兵团当天杀上了府山（729）。兽王本以为石角氏族这道门户至少能拖住联盟一个月，仅仅一天府山便易手了（730）。
// 逆转推演：这一次，照兽王的本意守住府山，撑满十二个回合；有余力再派人摸到铁路边，趁巨炮装填砸掉一门。
// 只打仗：哥布林只做兵牌，不讲来历；山洞里关着的人、联盟清剿山上的老弱都不做。格瑞用自己的立绘说原话；
// 兽王只在幕后，不做部队，也不开口。
// 地图沿用主线“十峰山之战 · 府山”（all-213-fushan），地名坐标一格不动，只改四处：
// 铁路上添了两门 902 巨炮（能占的据点，砸烂了就算毁掉），半山腰添了强人所难趴着的岩石；
// 两处洞口从避难所改成普通据点（玩家这边丢了避难所会直接判负，洞口不该是那样的命门）；巢穴的名字去掉了“孵化室”。
// 河心那三格（6~8,4）照主线画成废墟：开局是绿皮打算泅水过河的最浅处，第一发炮弹就落在这里。
// 暂用兵牌：格瑞暂用奇部落义体绿皮巨兽兵牌（三米高、装了火炬的义体）；垃圾君、军列上的炮组暂用灰外套突击班兵牌；南方建设兵团（沿用灰外套
// 突击班的数值）和强人所难（沿用拾荒民兵的数值）换了自己的兵牌和名字。902 巨炮不做兵牌，它的炮弹是按回合的剧情打击。
// 原著只打了一发；两门炮轮流装填、隔回合开火是推演里的设定。
const MAP = [
  "RRRRRRRRRRRRRRRR", // 0  铁路：军列半途刹车停在这里，一号炮(3,0)、二号炮(11,0)
  ".F....C......F..", // 1  卫府军事基地(6,1)
  "..F.............", // 2  建设兵团的战壕
  "F..F.........F..", // 3  北岸芦苇荡
  "~~~~~~uuu~~~.~~~", // 4  卫河：河心最浅的一段(6~8,4)，东边浅滩(12,4)
  "FF.F...F....F.FF", // 5  南岸芦苇荡：垃圾君趴在(7,5)
  "MM..u.F..F.u..MM", // 6  府山脚下：人骨方塔(4,6)、股骨哨塔(11,6)
  "MM.u..S..S...uMM", // 7  西洞口(6,7)、东洞口(9,7)、半山腰的岩石(13,7)
  "MMM.u..C..u..MMM", // 8  石角氏族的巢穴(7,8)
  "MMMM..uRu...MMMM", // 9  地道
  "MMMMMM.UU.MMMMMM", // 10 府山最高峰(7,10)
];
const TERRAIN: Record<string, TerrainType> = {
  ".": "plains", F: "forest", R: "road", C: "city", "~": "river", u: "ruins", U: "ruins", S: "shelter", M: "mountain",
};
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const GUN_1 = ax(3, 0);
const GUN_2 = ax(11, 0);
const BASE = ax(6, 1);
const REEDS = ax(7, 5);
const CAVE_W = ax(6, 7);
const CAVE_E = ax(9, 7);
const ROCK = ax(13, 7);
const NEST = ax(7, 8);
const PEAK = ax(7, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const trench = (col: number, row: number): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "alliance" } });

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 拖板上焊着两门 902 毫米重型臼炮，炮弹重五吨（727~729）
  { ...site(3, 0, "一号902巨炮", "alliance"), ...noIncome },
  { ...site(11, 0, "二号902巨炮", "alliance"), ...noIncome },
  { ...site(6, 1, "卫府军事基地", "alliance"), ...noIncome },
  trench(4, 2), trench(6, 2), trench(9, 2),
  { ...site(4, 6, "人骨方塔", "mutants", false, "ruins"), ...noIncome },
  { ...site(11, 6, "股骨哨塔", "mutants", false, "ruins"), ...noIncome },
  { ...site(6, 7, "府山西洞口", "mutants"), ...noIncome },
  { ...site(9, 7, "府山东洞口", "mutants"), ...noIncome },
  // 强人所难躲在半山腰一块凸起的岩石后面（728~729）
  { ...site(13, 7, "半山腰的岩石", "alliance"), ...noIncome },
  { ...site(7, 8, "石角氏族的巢穴", "mutants", true), ...noIncome },
  { ...site(7, 10, "府山最高峰", "mutants", true), ...noIncome },
];
// 铁路、卫府基地和北岸在联盟手里，河和府山是石角氏族的地盘
const startOwner = (_col: number, row: number) => (row <= 3 ? "alliance" as const : "mutants" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 石角氏族：格瑞拉起的约千人，有拿步枪的大只佬、改装了义体的，还有跟在旁边的哥布林（728~729）。
// 冲在最前面的已经到了山脚；这一次没让它们接着往河里冲，其余的守在洞口、巢穴和山顶
const GERUI = "afs-gerui";
const brute = (uid: string, col: number, row: number) => u(uid, "mutant_gunner", "mutants", col, row, undefined, 1, 2);
const cyborg = (uid: string, col: number, row: number) => u(uid, "mutant_cyborg", "mutants", col, row, undefined, 1, 2);
const goblin = (uid: string, col: number, row: number) => u(uid, "mutant_goblin", "mutants", col, row, undefined, 1, 2);
const clan: UnitInstance[] = [
  // 格瑞站在山巅上，霰弹枪举过了头
  { ...u(GERUI, "mutant_cyborg", "mutants", 7, 10, "gerui", 1, 3), morale: "high" },
  // 山脚下
  brute("afs-m-1", 5, 6), brute("afs-m-2", 7, 6), brute("afs-m-3", 8, 6), brute("afs-m-4", 10, 6),
  goblin("afs-g-1", 6, 6), goblin("afs-g-2", 9, 6),
  // 洞口和半山腰
  cyborg("afs-c-1", 6, 7), cyborg("afs-c-2", 9, 7), brute("afs-m-5", 4, 7), brute("afs-m-6", 8, 7),
  // 巢穴和山顶
  brute("afs-m-7", 7, 8), brute("afs-m-8", 6, 8), brute("afs-m-9", 8, 8), cyborg("afs-c-3", 7, 9),
  brute("afs-m-10", 6, 9), brute("afs-m-11", 8, 10),
  goblin("afs-g-3", 4, 8), goblin("afs-g-4", 10, 8), goblin("afs-g-5", 8, 9), goblin("afs-g-6", 9, 9),
];
const CLAN = clan.map((x) => x.uid);

// 卫河边和北岸：垃圾君趴在芦苇荡里、强人所难趴在岩石后面，都不挪窝；炮组守着炮，建设兵团守着战壕
const LAJIJUN = "afs-lajijun";
const RAT = "afs-rat";
const gray = (uid: string, col: number, row: number) => u(uid, "graycoat_infantry", "alliance", col, row);
const CREWS = ["afs-crew-1", "afs-crew-2"];
const CORPS = ["afs-corps-1", "afs-corps-2", "afs-corps-3"];
const watchers = [
  hold(u(LAJIJUN, "graycoat_infantry", "alliance", 7, 5, "lajijun"), 0),
  hold(u(RAT, "scavenger_militia", "alliance", 13, 7), 0),
  hold(gray(CREWS[0], 3, 0), 0), hold(gray(CREWS[1], 11, 0), 0),
  hold(gray(CORPS[0], 4, 2), 1), hold(gray(CORPS[1], 6, 2), 1), hold(gray(CORPS[2], 9, 2), 1),
];

// 死亡兵团：五百名玩家骑着披外骨骼的死亡之爪，在炮响的同时跳出车厢（727~729）；这里分三队从军列上冲下来
const BIANYUAN = "afs-bianyuan";
const rider = (uid: string, col: number, row: number) => u(uid, "tamed_deathclaw", "alliance", col, row);
const WAVE_1: UnitInstance[] = [
  { ...u(BIANYUAN, "tamed_deathclaw", "alliance", 7, 0, "bianyuan", 1, 2), morale: "high" },
  rider("afs-d-1", 6, 0),
];
const WAVE_2 = [rider("afs-d-2", 5, 0)];
const WAVE_3 = [rider("afs-d-3", 4, 0)];
// 老玩家：第二队多一骑（硬核也有）；硬核：第一队再多跳下来一骑
const VET = [rider("afs-d-4", 9, 0)];
const HARD = [rider("afs-d-5", 8, 0)];

// 炮弹落点：只算地上的格子
const land = (col: number, row: number) => !["~", "M"].includes(MAP[row][col]);
const area = (rows: number[], from: number, to: number): AxialCoord[] =>
  rows.flatMap((row) => Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((col) => land(col, row)).map((col) => ax(col, row)));
// 第一发：河心最浅、绿皮打算泅水过河的那一段，连同两岸的芦苇荡（729：冲击波扫到了一公里之外）
const FORD = area([3, 4, 5], 5, 9);
// 一号炮装好再打：两处能过河的地方，连同两岸
const RIVER = [...FORD, ...area([3, 4, 5], 11, 13)];
// 二号炮打山脚：南岸芦苇荡和府山脚下，要靠半山腰的老鼠报信
const FOOT = area([5, 6], 2, 13);

const SMASH_1 = "evt-afs-gun-1";
const SMASH_2 = "evt-afs-gun-2";
const RAT_GONE = "evt-afs-rat";
// 一号炮砸烂了就不再打；二号炮砸烂了、或者没人报信了，山脚就不再挨炮
const shell = (id: string, turn: number, gun: 1 | 2, coords: AxialCoord[], damage: number, dialogues: ScenarioEventRule["dialogues"]): ScenarioEventRule =>
  ({ id, trigger: "turn", turn, unlessEventIds: gun === 1 ? [SMASH_1] : [SMASH_2, RAT_GONE], dialogues,
    bombard: { coords, damage, targetFactions: ["mutants"] } });
const smash = (id: string, at: AxialCoord, name: string): ScenarioEventRule => ({
  id, trigger: "capture", coord: at,
  dialogues: [say("旁白", `绿皮们扑上拖板，把${name}砸了个稀烂，它再也打不响了。`)],
  seizeTiles: { coords: [at], faction: "mutants", raze: true },
});

const uids = (list: UnitInstance[]) => list.map((x) => x.uid);
export const ADV_FUSHAN_UIDS = { GERUI, CLAN, LAJIJUN, RAT, CREWS, CORPS, BIANYUAN,
  WAVE_1: uids(WAVE_1), WAVE_2: uids(WAVE_2), WAVE_3: uids(WAVE_3), VET: uids(VET), HARD: uids(HARD) };
export const ADV_FUSHAN_COORDS = { GUN_1, GUN_2, BASE, REEDS, CAVE_W, CAVE_E, ROCK, NEST, PEAK, FORD, RIVER, FOOT };

const STAGE_ADV_FUSHAN_213_BASE: ScenarioDef = {
  ...blueprint212("adv-213-fushan"), playerFaction: "mutants", width: 16, height: 11,
  // 和主线“十峰山之战 · 府山”是同一张地图
  mapArtOrder: 18,
  hostileFactions: ["alliance"],
  factionLabels: { mutants: "石角氏族（千夫长格瑞）", alliance: "死亡兵团与南方建设兵团" },
  // 山上的人就这么多：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["gerui"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "mutants", "alliance", brushes, startOwner),
  units: [...clan, ...watchers],
  objectives: [
    { id: "obj-afs-hold", type: "survive", text: "照兽王的本意守住府山：撑到第12回合结束，巢穴和最高峰都不能丢", targetCoords: [NEST, PEAK] },
    { id: "obj-afs-gerui", type: "protect", text: "格瑞不能倒下", targetUnitUids: [GERUI] },
    { id: "obj-afs-gun", type: "capture", text: "趁902巨炮装填，冲到铁路边砸掉至少一门", targetCoords: [GUN_1, GUN_2], minCount: 1, optional: true },
    { id: "obj-afs-rat", type: "capture", text: "拔掉半山腰岩石后面盯梢的老鼠，山脚就不再挨二号炮", targetCoords: [ROCK], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从石角氏族那一边打，结局不照原著。"),
    say("旁白", "213年夏，天堂之战的第一天。联盟的军列拖着白烟，开到了十峰山脚下。"),
    say("旁白", "十峰山最北边的山峰叫府山，山上大多是石角氏族的部众。"),
    say("旁白", "石角部落的千夫长格瑞一声嚎叫，把霰弹枪举过了头。"),
    say("格瑞", "火车！联盟的！"),
    say("格瑞", "里面装满了又狠又猛的大玩意儿，火炬让我们砸烂了它！……抢光了它！"),
    say("旁白", "山巅上战吼四起，片刻间便呼喊出了一支稀稀拉拉约有千人的队伍。"),
    say("旁白", "石角氏族是兽王设在十峰山门户的屏障，本该至少拖住联盟一个月。"),
    say("旁白", "这一次，格瑞没让全族一窝蜂冲进卫河，先守住府山这道门户。"),
    say("旁白", "谁也没注意，半山腰的岩石背后趴着一只灰不溜秋的肥老鼠。"),
    say("旁白", "卫河南岸的芦苇荡里，还有一只大蜥蜴在等着它们过河。"),
  ],
  victoryDialogues: [
    say("旁白", "天黑了。死亡兵团没能把旗帜插上府山的山顶。"),
    say("旁白", "十峰山的门户还在石角氏族手里，联盟的第一仗没能一天打完。"),
    say("旁白", "格瑞还站在山巅上，背后挂着那杆残缺不全的旗帜。"),
    say("旁白", "原著里，格瑞被死亡之爪撞飞，死在了山脚；仅仅一天，府山便易手了。"),
  ],
  events: [
    // 729：军列半途刹车，一发 902 毫米炮弹落进河床，蒸干了近百米宽的河道；两岸的芦苇荡全成了草木灰
    shell("evt-afs-shell-1", 2, 1, FORD, 200, [
      say("旁白", "远处忽然传来一声震耳欲聋的轰鸣，就像平地响起的惊雷。"),
      { ...say("lajijun", "……什么玩意儿？"), ifAlive: [LAJIJUN] },
      say("旁白", "半途刹车的军列上，一门902毫米巨炮的上方飘着弹烟。"),
      say("旁白", "炮弹落进河床，蒸干了近百米宽的一段河道，两岸芦苇荡化作了草木灰。"),
    ]),
    // 729：芦苇荡里的垃圾君也被卷了进去
    {
      id: "evt-afs-laji", trigger: "turn", turn: 2,
      dialogues: [{ ...say("旁白", "趴在芦苇荡里的垃圾君，也被卷了进去。"), ifAlive: [LAJIJUN] }],
      bombard: { coords: [], damage: 400, targetUnitUids: [LAJIJUN] },
    },
    // 728：边缘划水骑着死亡之爪一马当先跳出车厢
    {
      id: "evt-afs-riders-1", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "边缘划水骑着死亡之爪，一马当先跳出了车厢。"),
        say("bianyuan", "兄弟们——"),
        say("bianyuan", "跟老子上！"),
        say("bianyuan", "将荣耀带回曙光城！给我们的敌人带去死亡！"),
        say("旁白", "骑在背上的玩家和被骑着的死亡之爪，都在炮响的同时发出了咆哮。"),
      ],
      spawnUnits: WAVE_1,
      difficultySpawns: { hardcore: HARD },
    },
    // 729：格瑞看清了冲过来的是什么
    {
      id: "evt-afs-deathclaw", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "死亡之爪壮硕的后足扬起沙尘，在天际形成了一道滚动的洪流。"),
        say("旁白", "格瑞只觉背脊一阵深入骨髓的寒冷：这些家伙骑着的是死亡之爪！"),
        say("旁白", "格瑞仰头发出了一声驱散恐惧的怒吼。"),
        say("格瑞", "散开！冲锋！"),
      ],
    },
    // 729：李锦荣请死亡兵团进营地休整，边缘谢绝，带人杀上山去
    {
      id: "evt-afs-uphill", trigger: "turn", turn: 4,
      dialogues: [
        { ...say("李锦荣", "我们为你们准备了下榻的驻点，请随我们去营地内休整吧！"), ifAlive: [BIANYUAN] },
        { ...say("bianyuan", "不必了，我们的驻地在前面那座山上！"), ifAlive: [BIANYUAN] },
        { ...say("bianyuan", "兄弟们！随我杀上山去！把我们的旗帜插在他们的山顶！"), ifAlive: [BIANYUAN] },
        say("旁白", "军列上又跳下来一队骑着死亡之爪的玩家，朝府山扑了过来。"),
      ],
      spawnUnits: WAVE_2,
      difficultySpawns: { veteran: VET },
    },
    shell("evt-afs-shell-2", 4, 2, FOOT, 120, [
      say("旁白", "二号炮也开火了。炮弹落在府山脚下，冲击波扫过了南岸。"),
      say("旁白", "半山腰那只肥老鼠还趴在岩石后面，替军列盯着山脚。"),
    ]),
    // 729：负债大眼带着一百来个胖子气喘吁吁地赶到，骑狗的早就上山了
    {
      id: "evt-afs-fuzhai", trigger: "turn", turn: 5,
      dialogues: [
        say("负债大眼", "MMP！累死老子了！"),
        say("负债大眼", "人呢？那些骑狗的！"),
        say("旁白", "李锦荣茫然地指了指山上的方向。"),
      ],
    },
    shell("evt-afs-shell-3", 6, 1, RIVER, 150, [
      say("旁白", "一号炮装好了第二发。五吨重的炮弹又砸进了卫河。"),
      { ...say("bianyuan", "看来军团的力量还是不容小觑啊……"), ifAlive: [BIANYUAN] },
    ]),
    {
      id: "evt-afs-riders-3", trigger: "turn", turn: 6,
      dialogues: [say("旁白", "军列上最后一队骑兵也冲了下来，死亡之爪踏着迅捷而强有力的步伐奔腾。")],
      spawnUnits: WAVE_3,
    },
    shell("evt-afs-shell-4", 8, 2, FOOT, 120, [say("旁白", "二号炮装好了第二发，炮弹又落在府山脚下。")]),
    // 729：格瑞的霰弹枪不断喷出粗长的火舌
    {
      id: "evt-afs-rage", trigger: "turn", turn: 10,
      dialogues: [say("旁白", "格瑞的霰弹枪不断喷出粗长的火舌，嘴里狂怒地吼叫。"), say("格瑞", "都给我死！")],
    },
    shell("evt-afs-shell-5", 10, 1, RIVER, 150, [say("旁白", "一号炮的第三发炮弹砸进卫河，河道又窄了一截。")]),
    {
      id: "evt-afs-dusk", trigger: "turn", turn: 11,
      dialogues: [say("旁白", "太阳偏西了。府山的山顶上，飘的还是石角氏族的旗。")],
    },
    shell("evt-afs-shell-6", 12, 2, FOOT, 120, [say("旁白", "二号炮的最后一发炮弹，落在了府山脚下。")]),
    // 推演：冲到铁路边，把炮砸烂
    smash(SMASH_1, GUN_1, "一号902巨炮"),
    smash(SMASH_2, GUN_2, "二号902巨炮"),
    // 推演：揪出半山腰的老鼠，就没人替军列盯着山脚了
    {
      id: RAT_GONE, trigger: "capture", coord: ROCK,
      dialogues: [
        say("旁白", "半山腰岩石后面的肥老鼠被揪了出来，没人再替军列盯梢了。"),
        say("旁白", "二号炮的炮弹，再也找不准府山脚下。"),
      ],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_ADV_FUSHAN_213: ScenarioDef = dressUnits(STAGE_ADV_FUSHAN_213_BASE, [
  { uids: CORPS, art: "south_construction_corps", label: "南方建设兵团" },
  { uids: [RAT], art: "rat_player", label: "强人所难" },
]);
