import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 军团线，南方军团视角（第 857~860 章）：苏拉克县打下的第二天，古里昂又向东线派了五支万人队，由第 30 万人队万夫长瑞恩率领（857）。
// 前锋雷克顿的第 301 装甲千人队先全歼了婆罗国第 3 万人队的反坦克百人队，随后在树林边遭伏击覆没，雷克顿阵亡（857~858，只在开场交代结果）。
// 859：五支万人队推到里德布尔县，这里有整片平原上为数不多的丘陵，几条支流汇入日出湖；婆罗国在山野里挖满了地道和“鼠洞”。
// 860：第 30 万人队在日出湖西岸与婆罗国第 3、4、5 万人队交火。号角号飞艇抵达前线，弹雨把阵地洗了一遍又一遍，
// 可婆罗国的士兵一波又一波地填上来；艇长报告弹药已经消耗了三分之一，运输船十艘只到了四艘。梅塔尔一小时往前线填了三支千人队。
// 炮火过后，克隆人千人队上刺刀冲锋，在 200 米处挨了守军的机枪；一上午击溃三支万人队，推进十公里，梅塔尔亲率直属千人队断后时中枪阵亡。
// 原著里军团赢了：正常打赢，拿下三支万人队的阵地、打垮梅塔尔断后的直属千人队、推进到日出湖西岸。
// 860 章瑞恩下令打白磷弹、火雨和毒气烧战壕：关卡里换成号角号的常规炮火覆盖，不用那句台词，旁白不写白磷；
// 婆罗国一方的十三岁机枪手不做兵牌、不写；关卡在日出湖西岸结束，之后号角号轰雄狮城南城不写。
// 西进东：西边缘是第 30 万人队的出发阵地，东边是日出湖，公路绕过湖的南岸往雄狮城（不进图）。
// 和主线“里德布尔突击”（里县南部林田，861）是同一个县的不同地方，地名不重合；画面沿用那一关的狮州雨季。
// 第 30 万人队的装甲运兵车沿用“猛兽”轮式步兵战车的数值、换了自己的兵牌，机步千人队的步兵用外骨骼突击队（苏拉克那一关同样用法）；
// 婆罗国的正规部队沿用“灰外套突击班”的数值，凑数的部队沿用“西岚征召农奴兵团”的数值，都换了自己的兵牌和名字；号角号用重型浮空战列舰兵牌。
// 瑞恩、号角号艇长（后文的约翰，这里还没报名字）用自己的立绘说原话；梅塔尔没有立绘，只在旁白里出现。
const MAP = [
  "..F....F.WWWWWWW", // 0 北边缘：永流河的一条支流从这里汇入日出湖
  ".F...FFF.....WWW", // 1 北丘陵
  ".....FC.F....WWW", // 2 第4万人队丘陵阵地(6,2)
  ".F....F..F...WWW", // 3
  ".......FFF...WWW", // 4 中丘陵北坡
  "RCRRRRRRCRRRCWWW", // 5 第30万人队出发阵地(1,5)、梅塔尔的防炮洞(8,5)、日出湖西岸湖滨(12,5)
  ".......FFF..RWWW", // 6 中丘陵南坡
  ".F....F..F..R.WW", // 7
  ".....FC.F....RRR", // 8 第5万人队丘陵阵地(6,8)；公路绕过湖的南岸往雄狮城
  ".F...FFF........", // 9 南丘陵
  "..F....F....F...", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", R: "road", ".": "plains", C: "city", W: "river" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const START = ax(1, 5);
const N_HILL = ax(6, 2);
const BUNKER = ax(8, 5);
const S_HILL = ax(6, 8);
const LAKESHORE = ax(12, 5);
// 号角号撤回后方：西边缘
const EXITS = Array.from({ length: 11 }, (_, row) => ax(0, row));
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const cr = (list: number[][]) => list.map(([col, row]) => ax(col, row));
// 一道道战壕（860）：丘陵前沿第一道、三座丘陵之间第二道、湖边第三道
const FRONT_TRENCHES = [[4, 1], [4, 2], [4, 3], [4, 4], [4, 6], [4, 7], [4, 8], [4, 9]];
const SECOND_TRENCHES = [[7, 2], [5, 3], [6, 4], [6, 6], [5, 7], [7, 8]];
const THIRD_TRENCHES = [[10, 3], [11, 4], [11, 6], [10, 7]];
// 地道口（859：只有入口没有出口的地洞，860：“鼠洞”）
const TUNNELS = [[5, 4], [5, 6], [7, 3], [7, 7]];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(1, 5, "第30万人队出发阵地", "legion"), ...noIncome },
  { ...site(6, 2, "第4万人队丘陵阵地", "alliance", true), ...noIncome },
  { ...site(8, 5, "梅塔尔的防炮洞", "alliance", true), ...noIncome, structure: { kind: "bunker", faction: "alliance" } },
  { ...site(6, 8, "第5万人队丘陵阵地", "alliance", true), ...noIncome },
  { ...site(12, 5, "日出湖西岸湖滨", "alliance", true), ...noIncome },
  ...[...FRONT_TRENCHES, ...SECOND_TRENCHES, ...THIRD_TRENCHES].map(([col, row]): GridBrush =>
    ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "alliance" } })),
  ...TUNNELS.map(([col, row]): GridBrush => ({ col, row, terrain: "plains", label: "地道口" })),
  { col: 0, row: 5, terrain: "road", supplyRoad: true, label: "后方 · 号角号返航" },
];
// 西边三列是第 30 万人队开上来的公路和田野，往东都是婆罗国的阵地
const startOwner = (col: number) => (col <= 2 ? "legion" as const : "alliance" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const mine = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 = 2) => u(uid, defId, "legion", col, row, undefined, 1, vet);
const foe = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 = 1) => u(uid, defId, "alliance", col, row, undefined, 1, vet);

// 第 30 万人队：还剩三分之二的坦克和大量装甲运兵车（860），机步千人队，火炮，号角号飞艇
const TANKS = ["sun-tank-1", "sun-tank-2", "sun-tank-3"];
const IFVS = ["sun-ifv-1", "sun-ifv-2"];
const MECH = ["sun-mech-1", "sun-mech-2"];
const GUNS = ["sun-gun-1", "sun-gun-2"];
const HORN = "sun-horn";
const the30th = [
  mine(TANKS[0], "conqueror_10", 2, 3), mine(TANKS[1], "conqueror_10", 2, 5), mine(TANKS[2], "conqueror_10", 2, 7),
  mine(MECH[0], "exo_infantry", 2, 4), mine(MECH[1], "exo_infantry", 2, 6),
  mine(IFVS[0], "beast_ifv", 1, 4), mine(IFVS[1], "beast_ifv", 1, 6),
  mine(GUNS[0], "howitzer_100mm", 0, 4), mine(GUNS[1], "howitzer_100mm", 0, 6),
  { ...mine(HORN, "iron_heart_airship", 1, 5), generalId: "yuehan" },
];
// “伤亡要少”算的是第 30 万人队自己的坦克和机步千人队（克隆人列在后勤清单上，原著不计入伤亡）
const REGULARS = [...TANKS, ...IFVS, ...MECH];

// 860：炮火过后推到前线的克隆人千人队，每十个或十二个克隆人配一名威兰特人十夫长
const CLONES = ["sun-clone-1", "sun-clone-2", "sun-clone-3", "sun-clone-4"];
const DECURIONS = ["sun-decurion-1", "sun-decurion-2"];
const clones = [
  mine(CLONES[0], "legion_clone", 3, 3, 1), mine(CLONES[1], "legion_clone", 3, 4, 1),
  mine(CLONES[2], "legion_clone", 3, 6, 1), mine(CLONES[3], "legion_clone", 3, 7, 1),
  mine(DECURIONS[0], "legion_decurion", 3, 2, 1), mine(DECURIONS[1], "legion_decurion", 3, 8, 1),
];

// 婆罗国第 4 万人队：北丘陵
const FOURTH = ["sun-4th-front", "sun-4th-hill", "sun-4th-2", "sun-4th-3", "sun-4th-mortar"];
const the4th = [
  hold(foe(FOURTH[0], "xilan_conscript", 4, 2), 1), hold(foe(FOURTH[1], "graycoat_infantry", 6, 2), 0),
  hold(foe(FOURTH[2], "xilan_conscript", 7, 2), 1), hold(foe(FOURTH[3], "xilan_conscript", 5, 3), 1),
  hold(foe(FOURTH[4], "mortar_squad", 6, 1), 0),
];
// 婆罗国第 3 万人队（梅塔尔）：中丘陵和湖边，防炮洞是指挥所
const THIRD = ["sun-3rd-front-1", "sun-3rd-front-2", "sun-3rd-1", "sun-3rd-2", "sun-3rd-cp", "sun-3rd-3", "sun-3rd-mortar",
  "sun-3rd-lake", "sun-3rd-lake-n", "sun-3rd-lake-s"];
const the3rd = [
  hold(foe(THIRD[0], "graycoat_infantry", 4, 4), 1), hold(foe(THIRD[1], "graycoat_infantry", 4, 6), 1),
  hold(foe(THIRD[2], "graycoat_infantry", 6, 4), 1), hold(foe(THIRD[3], "xilan_conscript", 6, 6), 1),
  hold(foe(THIRD[4], "graycoat_infantry", 8, 5), 0), hold(foe(THIRD[5], "xilan_conscript", 8, 6), 1),
  hold(foe(THIRD[6], "mortar_squad", 9, 4), 0),
  hold(foe(THIRD[7], "graycoat_infantry", 12, 5), 0), hold(foe(THIRD[8], "xilan_conscript", 11, 4), 1), hold(foe(THIRD[9], "xilan_conscript", 11, 6), 1),
];
// 婆罗国第 5 万人队：南丘陵
const FIFTH = ["sun-5th-front", "sun-5th-hill", "sun-5th-2", "sun-5th-3", "sun-5th-mortar"];
const the5th = [
  hold(foe(FIFTH[0], "xilan_conscript", 4, 8), 1), hold(foe(FIFTH[1], "graycoat_infantry", 6, 8), 0),
  hold(foe(FIFTH[2], "xilan_conscript", 5, 7), 1), hold(foe(FIFTH[3], "xilan_conscript", 7, 8), 1),
  hold(foe(FIFTH[4], "mortar_squad", 6, 9), 0),
];

// 860：被炮火犁过一遍的阵地上，又冒出一只只攒动的人头
const REFILL = ["sun-refill-1", "sun-refill-2", "sun-refill-3"];
const refill = [foe(REFILL[0], "xilan_conscript", 4, 3), foe(REFILL[1], "xilan_conscript", 4, 7), foe(REFILL[2], "xilan_conscript", 5, 5)];
// 860：梅塔尔一个小时往前线填了三支千人队，从地道口钻出来
const FED = ["sun-fed-1", "sun-fed-2", "sun-fed-3"];
const fed = [foe(FED[0], "graycoat_infantry", 5, 4), foe(FED[1], "graycoat_infantry", 5, 6), foe(FED[2], "graycoat_infantry", 7, 3)];
// 860：一支百人队打没了，又一支填上去，再然后是千人队，乃至万人
const WAVE = ["sun-wave-1", "sun-wave-2", "sun-wave-3", "sun-wave-4"];
const wave = [
  foe(WAVE[0], "graycoat_infantry", 7, 7), foe(WAVE[1], "xilan_conscript", 9, 3),
  foe(WAVE[2], "xilan_conscript", 9, 7), foe(WAVE[3], "graycoat_infantry", 10, 6),
];
// 860：梅塔尔不愿撤退，亲率直属千人队断后，挡在湖边
const METAL = "sun-metal";
const REARGUARD = ["sun-rear-n", "sun-rear-s"];
const rearguard = [
  hold(foe(METAL, "graycoat_infantry", 11, 5, 2), 1),
  hold(foe(REARGUARD[0], "graycoat_infantry", 11, 3, 2), 1), hold(foe(REARGUARD[1], "graycoat_infantry", 11, 7, 2), 1),
];

// 炮击范围
const FRONT_LINE = cr(FRONT_TRENCHES);
const SECOND_LINE = [...cr(FRONT_TRENCHES), ...cr(SECOND_TRENCHES), ax(5, 5)];

export const LEG_SUNRISE_UIDS = { TANKS, IFVS, MECH, GUNS, HORN, REGULARS, CLONES, DECURIONS, FOURTH, THIRD, FIFTH, REFILL, FED, WAVE, METAL, REARGUARD };
export const LEG_SUNRISE_COORDS = { START, N_HILL, BUNKER, S_HILL, LAKESHORE, EXITS, FRONT_LINE, SECOND_LINE,
  TRENCHES: cr([...FRONT_TRENCHES, ...SECOND_TRENCHES, ...THIRD_TRENCHES]), TUNNELS: cr(TUNNELS) };

const STAGE_LEG_SUNRISE_214_BASE: ScenarioDef = {
  ...blueprint212("leg-214-sunrise"), playerFaction: "legion", width: 16, height: 11,
  // 和主线“里德布尔突击”同在里德布尔县、同一个雨季
  mapArtOrder: 22,
  hostileFactions: ["alliance"],
  factionLabels: { legion: "南方军团第30万人队（瑞恩）", alliance: "婆罗国陆军第3、4、5万人队" },
  // 正面强攻：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["ruien", "yuehan"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "legion", "alliance", brushes, startOwner),
  units: [...the30th, ...the4th, ...the3rd, ...the5th],
  // 难度加兵：第3万人队守在防炮洞和湖边之间的人马更多（都是梅塔尔的人，不随第4、第5万人队撤走）
  difficultyUnits: {
    veteran: [hold(foe("sun-v-1", "graycoat_infantry", 9, 5), 1), hold(foe("sun-v-2", "xilan_conscript", 10, 4), 1)],
    hardcore: [hold(foe("sun-h-1", "graycoat_infantry", 7, 5), 1), hold(foe("sun-h-2", "graycoat_infantry", 12, 4), 1)],
  },
  objectives: [
    { id: "obj-sun-hills", type: "capture", text: "击溃日出湖西岸丘陵上的三支万人队：拿下第4、第5万人队的阵地和梅塔尔的防炮洞，推进到日出湖西岸",
      targetCoords: [N_HILL, BUNKER, S_HILL, LAKESHORE], afterEventIds: ["evt-sun-200m"] },
    { id: "obj-sun-metal", type: "eliminate", text: "打垮梅塔尔亲率断后的直属千人队", targetUnitUids: [METAL] },
    { id: "obj-sun-losses", type: "protect", text: "伤亡要少：坦克和机步千人队一支都不丢", targetUnitUids: REGULARS, optional: true },
    { id: "obj-sun-ammo", type: "evacuate", text: "运输船十艘只到了四艘：艇长报告之后，让号角号撤回西边的后方，把弹药省下来",
      targetUnitUids: [HORN], targetCoords: EXITS, afterEventIds: ["evt-sun-ammo"], optional: true },
  ],
  introDialogues: [
    say("旁白", "214年春，婆罗行省的雨季。万夫长瑞恩率领五支万人队，杀向狮州首府雄狮城。"),
    say("旁白", "前锋雷克顿的第301千人队先胜一阵，随后在树林边遭伏击覆没，雷克顿阵亡。"),
    say("旁白", "瑞恩气得差点儿没一口老血喷在指挥车里。"),
    say("瑞恩", "……老子要宰了他们！"),
    say("旁白", "五支万人队推到了里德布尔县。这里有着整片平原上为数不多的丘陵。"),
    say("旁白", "婆罗国第3、4、5万人队守在日出湖西岸，山野里挖满了地道和“鼠洞”。"),
    say("旁白", "强攻的话，即便还剩三分之二的坦克和大量装甲运兵车，依旧得付出不小的代价。"),
  ],
  victoryDialogues: [
    say("旁白", "短短一上午的时间，第30万人队一举击溃了守在日出湖西岸丘陵的三支婆罗国万人队。"),
    say("旁白", "并将战线向前推进了足足十公里！"),
    say("旁白", "梅塔尔万夫长在阻挡南方军团的机步千人队突击时不幸中枪遇难。"),
    say("旁白", "至此，婆罗国第三万人队被成建制歼灭！"),
    { ...say("旁白", "而反观南方军团第30万人队，统计伤亡加在一起仅300人。"), ifAlive: REGULARS },
    say("旁白", "继痛失一支装甲千人队之后，瑞恩万夫长终于在正面战场上找回了丢掉的面子。"),
    say("旁白", "里德布尔县西部彻底沦陷，南方军团的一只拳头已经掐住了雄狮城这头老狮子的脖子。"),
  ],
  events: [
    // 860：号角号抵达前线，曳光弹雨把丘陵前沿的战壕洗了一遍
    {
      id: "evt-sun-horn", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "当南方军团的飞艇抵达前线的一瞬间，婆罗国陆军的优势顿时荡然无存了。"),
        say("旁白", "遮天蔽日的弹雨如同飞蝗。那些威兰特人甚至给间接火力的炮弹都装上了曳光。"),
        say("旁白", "趴在阵地上的婆罗国百夫长发出绝望的怒吼：“隐蔽！！！”"),
      ],
      bombard: { coords: FRONT_LINE, damage: 50, targetFactions: ["alliance"] },
    },
    // 860：阵地上又冒出人头；艇长报告弹药已经消耗了三分之一、运输船十艘只到了四艘；瑞恩令号角号再覆盖一轮，接下来由步兵进攻
    {
      id: "evt-sun-ammo", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "号角号航拍的画面一角，被炮火犁过的阵地上又出现了一只只攒动的人头。"),
        say("旁白", "那些婆罗国的士兵们却像杀不完的蝗虫一样，一波又一波的填上来。"),
        { ...say("号角号艇长", "……我还是得提醒您一下，我们的弹药已经消耗了三分之一。"), ifAlive: [HORN] },
        say("瑞恩", "我们不是从西方军团那边采购了一批弹药吗？"),
        { ...say("号角号艇长", "是这样的没错……不过原定于昨日抵达的运输船，十艘只到了四艘。"), ifAlive: [HORN] },
        { ...say("旁白", "后方传来消息：原定于昨日抵达的运输船，十艘只到了四艘。"), ifDead: [HORN] },
        say("旁白", "瑞恩思忖片刻，下令号角号再覆盖一轮，接下来由步兵进攻。"),
        say("旁白", "低矮的云层下方很快传来一声声滚雷般的闷响。"),
      ],
      spawnUnits: refill,
      bombard: { coords: SECOND_LINE, damage: 40, targetFactions: ["alliance"] },
    },
    // 860：梅塔尔蹲在防炮洞里，一个小时往前线填了三支千人队，从地道口钻出来
    {
      id: "evt-sun-fed", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "蹲在防炮洞中的婆罗国第三万人队万夫长梅塔尔，心中痛得如同在滴血。"),
        say("旁白", "短短一个小时的时间，他已经向着前线填进去了三支千人队。"),
        say("旁白", "这简直是在用他手底下弟兄的命，去换威兰特人的炮弹！"),
      ],
      spawnUnits: fed,
      // 硬核多填一支千人队
      difficultySpawns: { hardcore: [foe("sun-fed-h", "graycoat_infantry", 6, 5)] },
    },
    // 860：浓烟散去大半，克隆人千人队被推到前线，百夫长吹哨，上刺刀冲锋
    {
      id: "evt-sun-clones", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "浓烟散去了大半之后，一支隶属于南方军团的千人队很快被推到了前线上。"),
        say("旁白", "他们的武器是清一色的开膛者步枪，悬在枪口下的刺刀散发着森然的寒光。"),
        say("旁白", "那是军团的克隆人部队！"),
        say("旁白", "行进在队伍一侧的百夫长拔出了手中的军刀，吹响了衔在嘴边的短哨。"),
        say("旁白", "克隆人士兵们挺起了步枪和刺刀，在十夫长的带领下冲向了烟雾弥漫的战场。"),
      ],
      spawnUnits: clones,
    },
    // 860：冲到 200 米，守军的机枪开火；一支百人队打没了又填一支，再然后是千人队
    {
      id: "evt-sun-200m", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "就在他们接近到200米的瞬间，婆罗国百夫长也吹响了短哨：“给我打！！！”"),
        say("旁白", "不断的有克隆人士兵被机枪按倒在地上，其中也不乏威兰特人十夫长倒地阵亡。"),
        say("旁白", "很快一支百人队被打没了，紧接着又是一支百人队填了上去。"),
        say("旁白", "再然后是千人队，乃至万人！"),
      ],
      bombard: { coords: [], damage: 35, targetUnitUids: [...CLONES, ...DECURIONS] },
      spawnUnits: wave,
      // 老玩家多填一支百人队，硬核再多一支
      difficultySpawns: { veteran: [foe("sun-wave-v", "graycoat_infantry", 10, 5)], hardcore: [foe("sun-wave-h", "xilan_conscript", 9, 6)] },
    },
    // 北丘陵失守：第 4 万人队伤亡过半，往后方阵地转移
    {
      id: "evt-sun-north", trigger: "capture", coord: N_HILL,
      dialogues: [say("旁白", "北边的丘陵丢了。第4万人队伤亡过半，被迫向后方阵地转移。")],
      withdrawUnitUids: FOURTH,
      withdrawLog: "婆罗国第4万人队 {n} 支部队向后方阵地转移",
    },
    // 南丘陵失守：第 5 万人队伤亡过半，往后方阵地转移
    {
      id: "evt-sun-south", trigger: "capture", coord: S_HILL,
      dialogues: [say("旁白", "南边的丘陵丢了。第5万人队也伤亡过半，被迫向后方阵地转移。")],
      withdrawUnitUids: FIFTH,
      withdrawLog: "婆罗国第5万人队 {n} 支部队向后方阵地转移",
    },
    // 防炮洞被拿下：梅塔尔不愿撤退，亲率直属千人队断后，掩护友军撤退
    {
      id: "evt-sun-metal", trigger: "capture", coord: BUNKER,
      dialogues: [say("旁白", "梅塔尔万夫长不愿撤退，亲率直属千人队断后，掩护友军撤退。")],
      spawnUnits: rearguard,
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_LEG_SUNRISE_214: ScenarioDef = dressUnits(STAGE_LEG_SUNRISE_214_BASE, [
  { defId: "graycoat_infantry", faction: "alliance", art: "boluo_regular", label: "婆罗国正规军" },
  { defId: "xilan_conscript", faction: "alliance", art: "boluo_levy", label: "婆罗国凑数部队" },
  { defId: "beast_ifv", faction: "legion", art: "legion_apc", label: "装甲运兵车" },
]);
