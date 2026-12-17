import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 704~708 章：巫驮的电报送到前线，阿赖扬的灰狼军五支万人队围住了金加仑港（704）。
// 迪利普亲王逼阿赖扬拨给他五支直属千人队，强攻总督府；联盟早把总督府周围的房子拆了个精光，
// 留下近六百米没有掩体的空地，分给迪利普的六门炮也被联盟的反制炮击扬了（705~706）。
// 六台“帝王蟹”掩护六组机械化步兵从侧翼杀出，打垮了第一、第二千人队，两三千残兵退进克拉芭集市（706）。
// 方长想围点打援，让杀人之匕通知拉西；凌晨五点阿赖扬炮击集市一带掩护突围，拉西的民兵拿下了集市（707~708）。
// 俘虏被放回东边，拉西带着近两万民兵追上灰狼军的阵地；万夫长马努的战壕挖得太深，士兵看不见外面（708）。
// 北边是灰狼军的战壕和马努的观察哨，中间是北部城区和克拉芭集市，罗威尔营地在东边；
// 南边是总督府和它前面拆光的六百米空地，最南头是港口的临时指挥部。格位为压缩示意。
const MAP = [
  "..F....C....F...", // 0  万夫长马努的观察哨(7,0)，背后是灰狼军的阵地
  "................", // 1  挖得太深的战壕，只有几处被炮火炸出了斜坡
  "................", // 2  聚居地外近两百米的空地
  "uuRuuuuRuuuuRuuu", // 3  北部城区
  "uuRuuuuCuuuuRuCu", // 4  克拉芭集市(7,4)，罗威尔营地(14,4)
  "uuRuuuuRuuuuRuuu", // 5  贫民窟：迪利普的千人队摸到了这里
  "................", // 6  总督府前拆光的六百米空地
  "................", // 7
  "WW.....C.....WWW", // 8  总督府(7,8)
  "WWW...RRR...WWWW", // 9
  "WWWWWWWCWWWWWWWW", // 10 港口临时指挥部(7,10)
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", R: "road", F: "forest", W: "river", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const POST = ax(7, 0);
const MARKET = ax(7, 4);
const CAMP = ax(14, 4);
const PALACE = ax(7, 8);
const HQ = ax(7, 10);
// 708：整条战线靠前的战壕都挖得太深，只有几处被火炮炸出了斜坡
const TRENCH_COLS = [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15];
const TRENCHES = TRENCH_COLS.map((col) => ax(col, 1));
// 706：总督府北侧院墙上的机枪阵地，几挺 10mm 机枪把人海架得死死的
const MG_NESTS = [ax(6, 8), ax(8, 8)];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(7, 0, "马努的观察哨", "falcon", true), ...noIncome },
  ...TRENCH_COLS.map((col): GridBrush => ({ col, row: 1, terrain: "plains", structure: { kind: "trench", faction: "falcon" } })),
  // 707：金加仑港最大的集贸市场，在北部城区的正中央
  { ...site(7, 4, "克拉芭集市", "falcon", true), ...noIncome },
  { ...site(14, 4, "罗威尔营地", "alliance"), incomeCoins: 20 },
  // 705：总督府屹立在高地上，周围的房子被拆了个精光
  { ...site(7, 8, "总督府", "alliance", true), incomeCoins: 40, incomeAlloy: 10 },
  { col: 6, row: 8, terrain: "plains", label: "总督府北侧院墙", structure: { kind: "bunker", faction: "alliance" } },
  { col: 8, row: 8, terrain: "plains", structure: { kind: "bunker", faction: "alliance" } },
  { col: 7, row: 6, terrain: "plains", label: "拆光的六百米空地" },
  { ...site(7, 10, "港口临时指挥部", "alliance"), incomeCoins: 45, incomeAlloy: 12 },
];
// 北部城区和城外是灰狼军的，罗威尔营地和南边归联盟
const startOwner = (_col: number, row: number) => (row <= 5 ? "falcon" : "alliance");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const attack = (target: { q: number; r: number }) => ({ kind: "attack" as const, target });

// 联盟：方长、老白坐镇港口；燃烧的老兵守着总督府的机枪阵地，港口的迫击炮负责反制（705~706）
const FANGCHANG = "gw-fangchang";
const LAOBAI = "gw-laobai";
const MG = ["gw-mg1", "gw-mg2"];
const MORTARS = ["gw-mortar1", "gw-mortar2"];
const burning = [
  u(FANGCHANG, "exo_infantry", "alliance", 7, 9, "fangchang"),
  u(LAOBAI, "exo_infantry", "alliance", 8, 9, "laobai"),
  u("gw-palace", "exo_infantry", "alliance", 7, 8),
  u(MG[0], "exo_infantry", "alliance", 6, 8), u(MG[1], "exo_infantry", "alliance", 8, 8),
  u(MORTARS[0], "mortar_squad", "alliance", 5, 9), u(MORTARS[1], "mortar_squad", "alliance", 9, 9),
];
// 706：六台“帝王蟹”掩护六组机械化步兵，绕过坍塌的废墟杀到千人队的侧翼
const CRABS = ["gw-crab1", "gw-crab2", "gw-crab3"];
const ESCORTS = ["gw-esc1", "gw-esc2"];
const crabs = [
  u(CRABS[0], "king_crab", "alliance", 1, 6), u(CRABS[1], "king_crab", "alliance", 14, 6), u(CRABS[2], "king_crab", "alliance", 3, 7),
  u(ESCORTS[0], "exo_infantry", "alliance", 2, 7), u(ESCORTS[1], "exo_infantry", "alliance", 13, 7),
];

// 灰狼军（借 falcon 阵营槽）：迪利普的五支直属千人队、分给他的六门炮，阿赖扬留在城外的万人队
const ASSAULT = ["gw-a1", "gw-a2", "gw-a3", "gw-a4", "gw-a5", "gw-a6"];
const DILIP_GUNS = ["gw-dgun1", "gw-dgun2"];
const TRENCH = ["gw-t1", "gw-t2", "gw-t3", "gw-t4"];
const TRENCH_GUNS = ["gw-tgun1", "gw-tgun2"];
const MANU = "gw-manu";
const graywolf = [
  ...[2, 4, 6, 8, 10, 12].map((col, i) => ({ ...u(ASSAULT[i], "graywolf_infantry", "falcon", col, 5), aiOrder: attack(PALACE) })),
  hold(u(DILIP_GUNS[0], "howitzer_100mm", "falcon", 4, 3), 0), hold(u(DILIP_GUNS[1], "howitzer_100mm", "falcon", 10, 3), 0),
  // 708：躲在战壕里的士兵、放平的 100mm 榴弹炮和马努的观察哨
  ...[2, 6, 9, 13].map((col, i) => hold(u(TRENCH[i], "graywolf_infantry", "falcon", col, 1), 0)),
  hold(u(TRENCH_GUNS[0], "howitzer_100mm", "falcon", 5, 0), 0), hold(u(TRENCH_GUNS[1], "howitzer_100mm", "falcon", 10, 0), 0),
  // 马努守在观察哨旁边；接应的万人队从观察哨分批补进阵地
  hold(u(MANU, "graywolf_infantry", "falcon", 8, 0), 1, POST),
];
// 705：第一千人队丢下五百多具尸体，迪利普换二队顶上去
const SECOND = ["gw-s1", "gw-s2", "gw-s3"];
const second = [3, 7, 11].map((col, i) => ({ ...u(SECOND[i], "graywolf_infantry", "falcon", col, 3), aiOrder: attack(PALACE) }));
// 706~707：溃兵退进克拉芭集市，征用民房和一切能用的掩体；迪利普亲王藏在里面
const MARKET_GUARD = ["gw-m1", "gw-m2"];
const DILIP = "gw-dilip";
const marketHold = [
  hold(u(MARKET_GUARD[0], "graywolf_infantry", "falcon", 6, 4), 1, MARKET),
  hold(u(MARKET_GUARD[1], "graywolf_infantry", "falcon", 8, 4), 1, MARKET),
  hold(u(DILIP, "town_guard", "falcon", 7, 4), 0),
];

// 拉西和复仇者民兵（友军 AI）：先围集市，拿下集市后近两万人冲向灰狼军的阵地（707~708）
const LAXI = "gw-laxi";
const MILITIA = ["gw-mil1", "gw-mil2", "gw-mil3"];
const CHARGE = ["gw-c1", "gw-c2", "gw-c3", "gw-c4"];
const militia = [
  { ...u(LAXI, "scavenger_militia", "allies", 14, 4, "laxi"), aiOrder: attack(MARKET) },
  { ...u(MILITIA[0], "scavenger_militia", "allies", 13, 4), aiOrder: attack(MARKET) },
  { ...u(MILITIA[1], "scavenger_militia", "allies", 15, 5), aiOrder: attack(MARKET) },
  { ...u(MILITIA[2], "mortar_squad", "allies", 14, 5), aiOrder: attack(MARKET) },
];
const charge = [[5, 3], [9, 3], [4, 2], [10, 2]].map(([col, row], i) =>
  ({ ...u(CHARGE[i], "scavenger_militia", "allies", col, row), aiOrder: attack(POST) }));

export const STAGE_GRAYWOLF_213: ScenarioDef = {
  ...blueprint212("all-213-graywolf"), width: 16, height: 11,
  // 金加仑港的港区：沿用第 17 关的画面
  mapArtOrder: 17,
  hostileFactions: ["falcon"],
  factionLabels: { falcon: "西岚帝国灰狼军" },
  alliesLabel: "复仇者联盟第一兵团（拉西的民兵）",
  // 706：阿赖扬让一支万人队分批往聚居地外的阵地集结，接应溃兵：从第 4 回合起从观察哨往阵地上补灰狼军
  enemyProduction: [{ faction: "falcon", unitIds: ["graywolf_infantry"], startingFunds: { coins: 280, alloy: 0 }, incomeMultiplier: 1,
    maxAlive: 24, maxProduced: 4, fromTurn: 4 }],
  // 海豚号把人和弹药从港口运上来
  unlockedUnitIds: ["exo_infantry", "mortar_squad"], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "fangchang"],
  startingResources: { coins: 160, alloy: 40, tech: 90, respawnPoints: 3 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "alliance", "falcon", brushes, startOwner)
    // 观察哨等级最高，接应的灰狼军从这里补上来
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: (t.label === "马努的观察哨" ? 2 : 1) as 1 | 2 } : t)),
  units: [...burning, ...graywolf],
  difficultyUnits: {
    veteran: [{ ...u("gw-v1", "graywolf_infantry", "falcon", 5, 4), aiOrder: attack(PALACE) },
      { ...u("gw-v2", "graywolf_infantry", "falcon", 9, 4), aiOrder: attack(PALACE) },
      hold(u("gw-v3", "graywolf_infantry", "falcon", 12, 1), 0)],
    hardcore: [{ ...u("gw-h1", "graywolf_infantry", "falcon", 1, 4), aiOrder: attack(PALACE) },
      { ...u("gw-h2", "graywolf_infantry", "falcon", 11, 4), aiOrder: attack(PALACE) },
      hold(u("gw-h3", "graywolf_infantry", "falcon", 5, 1), 0), hold(u("gw-h4", "graywolf_infantry", "falcon", 8, 1), 0)],
  },
  objectives: [
    { id: "obj-gw-palace", type: "survive", text: "顶住迪利普的千人队，守住总督府", targetCoords: [PALACE], untilEventIds: ["evt-gw-rout"] },
    { id: "obj-gw-market", type: "capture", text: "和拉西的民兵一起拿下克拉芭集市", targetCoords: [MARKET], afterEventIds: ["evt-gw-rout"] },
    { id: "obj-gw-post", type: "capture", text: "掩护民兵冲上灰狼军的阵地，拿下马努的观察哨", targetCoords: [POST], afterEventIds: ["evt-gw-market"] },
    { id: "obj-gw-second", type: "eliminate", text: "打垮顶上来的第二千人队", targetUnitUids: SECOND, afterEventIds: ["evt-gw-counter"], optional: true },
    { id: "obj-gw-guns", type: "eliminate", text: "拿下马努的观察哨之前，拔掉灰狼军阵地上放平的榴弹炮", targetUnitUids: TRENCH_GUNS, optional: true },
  ],
  introDialogues: [
    say("旁白", "213年夏。天都的电报送到前线，阿赖扬的灰狼军五支万人队围住了金加仑港。"),
    say("旁白", "迪利普亲王嫌阿赖扬磨蹭，要了五支直属千人队，要把双刀旗插回总督府的屋顶。"),
    say("旁白", "联盟早把总督府附近的房子拆了个精光，留下近六百米没有掩体的空地。"),
    say("旁白", "港口里，六台“帝王蟹”水陆两栖全地形步兵装甲已经整装待发。"),
  ],
  victoryDialogues: [
    say("旁白", "战壕挖得太深，灰狼军的士兵跳起来都看不见外面，阵地上的火力点被逐一拔掉。"),
    say("旁白", "近两万民兵冲上了马努的阵地，号称战无不胜的灰狼军成片地扔下了枪。"),
    say("旁白", "帝国皇帝巫驮只得准许后撤一百公里，派使节加拉瓦去曙光城谈停火。"),
    say("旁白", "南海上，查拉斯发动政变夺了权，李明辉在安乐岛另立当局，海涯号的炮口转向了安乐岛。"),
    say("旁白", "南边总算稳住了，北边的十峰山也要开打了。"),
  ],
  events: [
    // 705：五支千人队推进到聚居地外围的城区，分给迪利普的炮朝总督府开火
    {
      id: "evt-gw-assault", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "丢下上百具尸体之后，五支千人队推进到了聚居地内，借着街道和房屋往前摸。"),
        say("旁白", "校正射击的炮弹落在总督府附近。"),
      ],
      bombard: { coords: [PALACE, ...MG_NESTS], damage: 15, targetFactions: ["alliance"] },
    },
    // 705~706：联盟的反制炮击扬了迪利普的六门炮；第一千人队被堵在六百米的空地上，二队顶上来
    {
      id: "evt-gw-counter", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "还蹲在战壕里的时候，阿赖扬分给迪利普的六门炮就被联盟的反制炮击扬了。"),
        { ...say("迪利普亲王", "只不过是六百米而已！给我冲上去！天黑之前我要看到双刀旗飘在总督府的楼顶！"), ifAlive: [DILIP] },
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: DILIP_GUNS },
      spawnUnits: second,
    },
    // 706：六台“帝王蟹”沿六个方向发动进攻，撕开千人队的侧翼
    {
      id: "evt-gw-crabs", trigger: "turn", turn: 3,
      dialogues: [
        say("fangchang", "既然他们不想和我们谈判……"),
        say("fangchang", "那就帮我们测试下新装备好了。"),
        say("旁白", "六台“帝王蟹”掩护六组机械化步兵，沿着六个不同的方向发动了进攻。"),
      ],
      spawnUnits: crabs,
    },
    // 706~707：溃兵退进克拉芭集市；方长要围点打援，让杀人之匕通知拉西
    {
      id: "evt-gw-rout", trigger: "turn", turn: 4,
      // 集市要等这件事之后才拿得下；写明了免得集市里投降的人被再刷一次
      unlessEventIds: ["evt-gw-market"],
      dialogues: [
        say("旁白", "第一、第二千人队溃了，两三千残兵退进了总督府以北的克拉芭集市。"),
        say("laobai", "怎么说？是直接吃掉这两三千人？还是交给罗威尔营地的那群菜鸟去对付。"),
        say("fangchang", "……你说这两三千人里面会不会有西岚帝国的大人物？"),
        say("laobai", "你想围点打援？"),
        say("fangchang", "通知拉西。"),
        say("fangchang", "让他准备干活儿了。"),
        say("laxi", "交给我。"),
      ],
      spawnUnits: [...marketHold, ...militia],
    },
    // 707：凌晨五点，阿赖扬的 100mm 榴弹砸向集市一带，掩护迪利普突围
    {
      id: "evt-gw-dawn", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "天刚蒙蒙亮，灰狼军的100mm榴弹砸向克拉芭集市一带，掩护迪利普突围。"),
        say("旁白", "炮弹只有五分之二落在集市周围，剩下的没人知道会落在哪儿。"),
      ],
      bombard: { coords: [ax(6, 3), ax(7, 3), ax(8, 3), ax(6, 5), ax(7, 5), ax(8, 5), ax(5, 4), ax(9, 4)], damage: 20,
        targetFactions: ["alliance", "allies"] },
    },
    // 708：集市里的灰狼军放下武器，俘虏被赶向东门；藏起来的迪利普被人领着找上了门；拉西带近两万民兵冲向马努的阵地
    {
      id: "evt-gw-market", trigger: "capture", coord: MARKET, afterEventIds: ["evt-gw-rout"],
      dialogues: [
        say("旁白", "克拉芭集市的战斗结束了，一千余灰狼军士兵放下武器，双手抱头离开了掩体。"),
        say("laxi", "按您的吩咐，那些俘虏正穿过东门向聚居地外方向逃窜，我分出了一支百人队跟着他们。"),
        say("旁白", "躲在民房里的迪利普亲王刚松了口气，就听见楼下有人领着民兵找上了门。"),
        say("laxi", "跟我冲上去！！剥了他们的皮！告诉那帮畜生谁才该待在笼子里！"),
        say("墙角老六", "想凑这么多玩家怕是有些难度。"),
        say("fangchang", "……你们还在磨蹭什么，我们的友军已经上去了，他们现在需要装甲单位的掩护，赶紧行动！"),
      ],
      surrenderUnitUids: [...MARKET_GUARD, DILIP],
      spawnUnits: charge,
      // 联盟的支援火力重点照顾那些盖着伪装网的机枪和炮兵阵地
      bombard: { coords: [], damage: 60, targetUnitUids: TRENCH_GUNS },
    },
    // 708：战壕太深，士兵根本看不到外面；马努的阵地垮了
    {
      id: "evt-gw-post", trigger: "capture", coord: POST, afterEventIds: ["evt-gw-market"],
      dialogues: [
        say("旁白", "千夫长在电台里喊：不是士兵不想开火，是战壕太深了，他们根本看不到外面。"),
        say("旁白", "万夫长马努的观察哨丢了，战壕里的灰狼军扔下枪，一个个爬了出来。"),
      ],
      surrenderUnitUids: [...TRENCH, ...TRENCH_GUNS, MANU],
    },
  ],
};

export const GRAYWOLF_UIDS = {
  FANGCHANG, LAOBAI, MG, MORTARS, CRABS, ESCORTS, ASSAULT, DILIP_GUNS, TRENCH, TRENCH_GUNS, MANU, SECOND, MARKET_GUARD, DILIP,
  LAXI, MILITIA, CHARGE, POST, MARKET, CAMP, PALACE, HQ, TRENCHES, MG_NESTS,
};
