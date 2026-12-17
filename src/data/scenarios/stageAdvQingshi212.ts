import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 狂潮线，嚼骨部落牙氏族视角的逆转推演（第 307~311 章）：212 年 4 月初，西洲市的南大门青石县驻着千夫长狮牙的千人队，
// 参谋伯尼出身军团，几个月来砍树修工事（303、308）。凌晨，鼠人玩家强人所难把燃料倒上楼顶，被哨兵黑风撞见后点火；
// 五十二架飞机扫射，曳光弹点着燃料，县城烧成火海。伯尼让人躲进掩体、机枪对空、分一支百人队救火（308）。
// 蚊子炸了弹药库、扫了没人的炮兵阵地，被窗口里的机枪打断机翼，坠进城里；奉命救火的百夫长河树扔下火场，
// 带整支百人队去堵他，蚊子喊出“向老子的坐标开炮”，五十枚 130mm 火箭弹把那支百人队炸上了天（308~309）。
// 2 号作战计划：骷髅兵团的防空卡车平射，不到五分钟拿下印刷厂；死亡兵团巷战拿下居民区；丛林、风暴两路钳形攻进
// 百货中心，狮牙被活捉；燃烧兵团早已穿插到县城背后（309~310）。铁牙从西洲带来的五百援军拖到下午一点才走完一半的路，
// 在松林峪中了埋伏（310~311）。
// 逆转推演：假如狮牙照伯尼说的做——机枪对空、人躲进掩体，救火的百人队不去追飞行员，印刷厂也没丢呢？
// 只打仗：守住百货中心和至少一处炮兵阵地，撑到西洲的援军赶来。
// 地图沿用主线“青石县大捷”：地形、地名和坐标一格不动，只把两处炮兵阵地画成能守的据点——
// 原著里蚊子扫过的木头掩体下的炮兵阵地 (13,6)，和百货中心西边的另一处炮兵阵地 (4,3)（原著说狮牙有十几门 100mm 炮）；
// 再按原著补上工事：百货中心的钢筋外墙、印刷厂两侧的战壕、炮位上的木头掩体。千人队的兵力和摆法沿用主线。
// 狮牙、伯尼、铁牙用自己的立绘说原话；河树那句“给老子抓活的！”是交代原著经过，留在旁白里；铁手没有立绘。机枪巢沿用黑蛇佣兵团的数值（轻机枪，射程 2）、换了自己的兵牌；
// 狮牙的亲卫队和居民区的一队暂用贫民窟帮派枪手兵牌（和主线一致）；飞行员蚊子坠机后拿着冲锋枪，暂用拾荒民兵兵牌。
const MAP = [
  "F..u...uR.u..F.F", // 0 通往西洲的公路口(8,0)
  ".u.uu..uRu..u.u.", // 1 (9,1) 北侧岗哨的水冷轻机枪
  "u..u.u.uCu..uu.u", // 2 百货中心(8,2)：狮牙的指挥所
  ".u.uC..RRR.uCu..", // 3 西侧炮兵阵地(4,3)；弹药库(12,3)
  "u.u..uu.R.Cu.u.u", // 4 商业街路障(10,4)；蚊子坠机点(14,4)
  ".u.u.Cu.R.uu..u.", // 5 废弃居民区(5,5)：第二道防线
  "..u.uu..R..u.C..", // 6 木头掩体下的炮兵阵地(13,6)(14,6)
  "F..u...CR...u..F", // 7 印刷厂(7,7)：第一道防线，两侧是战壕
  "FF......R......F", // 8 森林和城区的交界
  "F.F.F...R..F.F.F", // 9
  "FFF.F.FCR.FF.FFF", // 10 半坍塌的高架桥墩(7,10)：新联盟的临时指挥所
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const STORE = ax(8, 2);
const PRINT = ax(7, 7);
const HOUSING = ax(5, 5);
const DEPOT = ax(12, 3);
const BARRICADE = ax(10, 4);
const ROAD_N = ax(8, 0);
const CP = ax(7, 10);
const CRASH = ax(14, 4);
const GUNS_S = ax(13, 6);
const GUNS_W = ax(4, 3);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const trench = { structure: { kind: "trench" as const, faction: "raiders" as const } };
// 印刷厂两侧近千米的战壕
const TRENCH_COLS = [6, 8, 9];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 战前修的大楼，外墙用了大量钢筋，两枚航弹只刮掉一点水泥（303、308）
  { ...site(8, 2, "青石县百货中心 · 狮牙指挥所", "raiders", true), ...noIncome, structure: { kind: "bunker", faction: "raiders" } },
  { ...site(7, 7, "印刷厂 · 第一道防线", "raiders", true), ...noIncome },
  ...TRENCH_COLS.map((col): GridBrush => ({ col, row: 7, terrain: TERRAIN[MAP[7][col]], ...trench })),
  { ...site(5, 5, "废弃居民区 · 第二道防线", "raiders"), ...noIncome },
  { ...site(12, 3, "弹药库", "raiders"), ...noIncome },
  { ...site(10, 4, "商业街路障", "raiders"), ...noIncome },
  // 青石县通往西洲市区的唯一一条公路（308）
  { ...site(8, 0, "通往西洲的公路口", "raiders"), ...noIncome },
  // 两门炮架在木头搭的掩体下面（308）
  { ...site(13, 6, "木头掩体下的炮兵阵地", "raiders", true), ...noIncome, structure: { kind: "bunker", faction: "raiders" } },
  { col: 14, row: 6, terrain: "plains", structure: { kind: "bunker", faction: "raiders" } },
  { ...site(4, 3, "西侧炮兵阵地", "raiders", true), ...noIncome },
  { ...site(7, 10, "高架桥墩 · 临时指挥所", "alliance"), ...noIncome },
  { col: 14, row: 4, terrain: "ruins", label: "蚊子坠机点" },
];
// 森林边归新联盟，县城归狮牙的千人队
const startOwner = (_col: number, row: number) => (row >= 8 ? "alliance" as const : "raiders" as const);
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { "青石县百货中心 · 狮牙指挥所": 3, "印刷厂 · 第一道防线": 2 };

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// ---------- 狮牙的千人队（玩家） ----------
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
const mg = (uid: string, col: number, row: number, vet: 1 | 2 = 1) => u(uid, "black_snake_merc", "raiders", col, row, undefined, 1, vet);
const gun = (uid: string, col: number, row: number) => u(uid, "howitzer_100mm", "raiders", col, row);
const gunmen = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "slum_gang_gunmen", "raiders", col, row, undefined, 1, vet);
// 兵力和摆法沿用主线“青石县大捷”里狮牙的千人队
// 百货中心：狮牙和他的亲卫队；北侧防线的百人队守着公路口，北侧岗哨架着水冷轻机枪（308）
const SHIYA = "aq-shiya";
const store = [
  { ...mob(SHIYA, 8, 2, 3), generalId: "shiya", morale: "high" as const },
  gunmen("aq-guard-1", 7, 2, 2), gunmen("aq-guard-2", 9, 2, 2), gunmen("aq-guard-3", 8, 3, 2),
  u("aq-pickup-2", "armed_pickup", "raiders", 9, 3, undefined, 1, 2),
  mg("aq-mg-north", 9, 1, 2),
  mob("aq-north-1", 8, 0), mob("aq-north-2", 7, 1),
];
// 主干道上的路障和皮卡，商业街路障后的百人队和楼顶的机枪（303：固定机枪藏在楼顶）
const streets = [
  mob("aq-rd-1", 8, 5), mob("aq-rd-2", 8, 4), mob("aq-rd-3", 7, 4),
  u("aq-pickup", "armed_pickup", "raiders", 9, 4),
  mob("aq-barricade", 10, 4), mg("aq-mg-street", 11, 4),
];
// 废弃居民区：第二道防线，躲在楼道和小巷里（309）
const housing = [
  mob("aq-hs-hq", 5, 5), mob("aq-hs-1", 4, 5), mob("aq-hs-2", 5, 4), mob("aq-hs-3", 6, 6),
  gunmen("aq-hs-4", 6, 5), mob("aq-hs-5", 4, 6),
];
// 印刷厂：铁手的百人队。战壕里是铁拳和 7mm 轻机枪，厂里有迫击炮（309）
const TIESHOU = "aq-tieshou";
const PW_MORTAR = "aq-pw-mortar";
const printWorks = [
  mob(TIESHOU, 7, 7, 2), mob("aq-pw-1", 6, 7), mob("aq-pw-2", 8, 7), mob("aq-pw-3", 5, 7), mob("aq-pw-4", 10, 7),
  mg("aq-pw-mg", 9, 7), u(PW_MORTAR, "mortar_squad", "raiders", 7, 6),
];
// 从军团接手的 100mm 炮：两门在木头掩体下，两门在百货中心西边
const GUNS = ["aq-gun-s1", "aq-gun-s2", "aq-gun-w1", "aq-gun-w2"];
const guns = [gun(GUNS[0], 13, 6), gun(GUNS[1], 14, 6), gun(GUNS[2], 4, 3), gun(GUNS[3], 3, 3)];
// 奉命救火的河树百人队在弹药库的火场里；蚊子的飞机就摔在他们面前（309）。追进坠机点那片街区就会挨火箭雨
const HESHU = ["aq-heshu-1", "aq-heshu-2", "aq-heshu-3"];
const heshu = [mob(HESHU[0], 12, 3), mob(HESHU[1], 11, 3), mob(HESHU[2], 12, 2)];

// ---------- 新联盟（敌方） ----------
const gray = (uid: string, col: number, row: number, generalId?: string) => u(uid, "graycoat_infantry", "alliance", col, row, generalId);
const exo = (uid: string, col: number, row: number, generalId?: string) => u(uid, "exo_infantry", "alliance", col, row, generalId);
// 骷髅兵团：五十人，两辆焊钢板的四联装防空卡车（307、309）；2 号作战计划下达前在森林边待命
const MOLES = "aq-moles";
const IRENA = "aq-irena";
const SKELETON = [MOLES, "aq-aa-2", IRENA, "aq-skeleton"];
const skeleton = [
  hold(u(MOLES, "aa_quad_truck", "alliance", 8, 10, "moles"), 0),
  hold(u(SKELETON[1], "aa_quad_truck", "alliance", 9, 10), 0),
  hold(gray(IRENA, 7, 9, "irena"), 0),
  hold(gray(SKELETON[3], 6, 9), 0),
];
// 死亡兵团：人海突击，负责废弃居民区的巷战（309）
const DEATH = ["aq-bianyuan", "aq-death-1", "aq-death-2"];
const death = [hold(gray(DEATH[0], 3, 9, "bianyuan"), 0), hold(gray(DEATH[1], 2, 9), 0), hold(gray(DEATH[2], 4, 9), 0)];
// 守着临时指挥所的第一兵团（309）
const support = [hold(gray("aq-first-corps", 7, 10), 0)];
// 地精兵团炮兵组的火箭炮车、第一兵团的 100mm 榴弹炮和迫击炮都在剧情炮击里（火箭雨、砸向印刷厂的榴弹）。
// 硬核：死亡兵团的人海跟着 2 号作战计划一起压上来
const humanWave = [gray("aq-wave-1", 10, 9), gray("aq-wave-2", 12, 10), gray("aq-wave-3", 5, 10), gray("aq-wave-4", 9, 9)];
// 308：五十二架飞机。W-2“蚊式”对地攻击机，和落羽开的“飞蛾”滑翔机
const LUOYU = "aq-luoyu";
const PLANES = ["aq-w2-1", "aq-w2-2", LUOYU];
const planes = [
  u(PLANES[0], "mosquito_bomber", "alliance", 11, 8),
  u(PLANES[1], "mosquito_bomber", "alliance", 13, 8),
  u(LUOYU, "mosquito_bomber", "alliance", 12, 9, "luoyu"),
];
// 308：坠机的蚊子，抓着一把只有一个弹夹的冲锋枪，被堵在死胡同里
const WENZI = "aq-wenzi";
const wenzi = hold(u(WENZI, "scavenger_militia", "alliance", 14, 4, "wenzi", 0.8), 0);
// 309：丛林兵团沿主干道、风暴兵团走另一路，钳形攻向百货中心；尾巴、斯斯的白熊骑士团混在泉水的队伍里
const SHAJI = "aq-shaji";
const PINCER = [SHAJI, "aq-jungle", "aq-quanshui", "aq-zhandilao", "aq-sisi", "aq-storm"];
const pincer = [
  exo(SHAJI, 1, 9, "shaji"), exo(PINCER[2], 14, 9, "quanshui"), gray(PINCER[3], 14, 8, "zhandilao"), exo(PINCER[4], 10, 8, "sisi"),
];
// 老玩家和硬核：两个兵团的大队人马也跟着压上来
const pincerMain = [exo(PINCER[1], 3, 10), gray(PINCER[5], 12, 8)];
// 309~310：燃烧兵团早已穿插到县城背后，切断退路、防备援军：守在那里，不主动扑百货中心
const BURNING = ["aq-laobai", "aq-fangchang", "aq-yeshi", "aq-lajijun"];
const burning = [
  exo(BURNING[0], 13, 0, "laobai"), exo(BURNING[1], 14, 1, "fangchang"),
  gray(BURNING[2], 15, 0, "yeshi"), exo(BURNING[3], 15, 1, "lajijun"),
].map((v) => hold(v, 1, ax(14, 1)));
// 第一兵团从临时指挥所压上来
const FIRST = ["aq-first-1"];
const firstCorps = [gray(FIRST[0], 8, 9)];
// 310：铁牙从西洲请来的五百援军
const RELIEF = ["aq-relief-1", "aq-relief-2", "aq-relief-3", "aq-relief-4"];
const relief = [
  { ...mob(RELIEF[0], 7, 0, 2), generalId: "tieya" }, mob(RELIEF[1], 9, 0, 2), mob(RELIEF[2], 6, 0, 2),
  u(RELIEF[3], "armed_pickup", "raiders", 10, 0, undefined, 1, 2),
];

// 楼顶的燃料被曳光弹点着的那几片街区
const FIRE = [ax(4, 5), HOUSING, ax(5, 4), ax(6, 6), ax(8, 5), ax(8, 4), BARRICADE, ax(11, 4), ax(8, 3), ax(9, 2)];
// 航弹灌进弹药库，殉爆的弹片扫过半条街；蚊子又把木头掩体下的炮扫了一遍
const DEPOT_BLAST = [DEPOT, ax(11, 3), ax(13, 3), ax(12, 2), ax(13, 2), GUNS_S, ax(14, 6)];
// 坠机点周围半径六百米：至少五十枚 130mm 火箭弹
const ROCKETS = [ax(12, 4), ax(13, 4), CRASH, ax(15, 4), ax(13, 5), ax(14, 5), ax(15, 5), ax(13, 3), ax(14, 3)];
// 印刷厂和两侧的战壕
const TRENCH = [PRINT, ...TRENCH_COLS.map((col) => ax(col, 7)), ax(7, 6)];
// 街上没有遮挡的地方：飞机专挑这里的人扫射。废墟、楼房、战壕和木头掩体下的炮位都算掩体
const COVERED = new Set([...TRENCH, ax(14, 6)].map((c) => `${c.q},${c.r}`));
const OPEN = MAP.slice(0, 8).flatMap((line, row) => [...line].flatMap((ch, col) => {
  const c = ax(col, row);
  return (ch === "." || ch === "R") && !COVERED.has(`${c.q},${c.r}`) && !(col === 8 && row === 0) && !(col === 14 && row === 4) ? [c] : [];
}));

export const ADV_QS_UIDS = { SHIYA, TIESHOU, PW_MORTAR, GUNS, HESHU, MOLES, IRENA, SKELETON, DEATH, PLANES, LUOYU, WENZI, PINCER, SHAJI, BURNING, FIRST, RELIEF };
export const ADV_QS_COORDS = { STORE, PRINT, HOUSING, DEPOT, BARRICADE, ROAD_N, CP, CRASH, GUNS_S, GUNS_W, FIRE, DEPOT_BLAST, ROCKETS, TRENCH, OPEN, MAP };

const STAGE_ADV_QINGSHI_212_BASE: ScenarioDef = {
  ...blueprint212("adv-212-qingshi"), playerFaction: "raiders", width: 16, height: 11,
  // 和主线“青石县大捷”是同一座县城
  mapArtOrder: 7,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "新联盟（骷髅 / 死亡 / 丛林 / 风暴 / 燃烧兵团与地精兵团）" },
  // 千人队就这些人：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["shiya", "boni", "tieya"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "raiders", "alliance", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...store, ...streets, ...housing, ...printWorks, ...guns, ...heshu, ...skeleton, ...death, ...support],
  objectives: [
    { id: "obj-aq-store", type: "survive", text: "守住青石百货中心，撑到西洲的援军赶来", targetCoords: [STORE], untilEventIds: ["evt-aq-relief"] },
    { id: "obj-aq-guns", type: "survive", text: "两处炮兵阵地至少守住一处", targetCoords: [GUNS_S, GUNS_W], minCount: 1, untilEventIds: ["evt-aq-relief"] },
    { id: "obj-aq-shiya", type: "protect", text: "狮牙不能倒下", targetUnitUids: [SHIYA] },
    { id: "obj-aq-print", type: "survive", text: "印刷厂不丢", targetCoords: [PRINT], untilEventIds: ["evt-aq-relief"], optional: true },
    { id: "obj-aq-heshu", type: "protect", text: "救火的河树百人队不去追飞行员，一队也别丢", targetUnitUids: HESHU, optional: true },
    { id: "obj-aq-planes", type: "eliminate", text: "机枪对空：赶在机群返航之前把头顶的飞机打下来", targetUnitUids: PLANES, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从嚼骨部落牙氏族那边打，结局不照原著。"),
    say("旁白", "212年4月初，青石县，西洲的南大门。千夫长狮牙驻在这里，参谋伯尼出身军团。"),
    say("旁白", "凌晨，楼顶上一只半人高的肥老鼠中了一枪，划着了火柴：“人类玩意儿——Die！”"),
    say("旁白", "原著里，青石县一个上午就丢了，狮牙在百货中心里被活捉。"),
    say("旁白", "这一次：机枪对空，人躲进掩体，救火的不去追飞行员，撑到援军赶来。"),
  ],
  victoryDialogues: [
    say("旁白", "北边的公路上，铁牙带着五百援军冲进了县城。"),
    say("旁白", "百货中心和炮兵阵地都还在狮牙手里。伯尼说对了：援军真的来了。"),
    say("旁白", "推演到此为止。原著里，青石县一个上午就丢了，狮牙被活捉。"),
    say("旁白", "铁牙的五百援军拖到下午一点才走完一半的路，在松林峪中了埋伏。"),
  ],
  events: [
    // 308：五十二架飞机扫射，曳光弹点着楼顶的燃料；伯尼稳住狮牙
    {
      id: "evt-aq-raid", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "五十二架飞机呼啸扑来。曳光弹点着了楼顶的燃料，大片城区烧成火海。"),
        say("wenzi", "自由开火！重复一遍，自由开火！"),
        say("狮牙", "那该死的飞机到底是从哪来的？！"),
        say("伯尼", "让您的手下就近寻找掩体躲避……所有地面机枪阵地无论口径，一律调转枪口对空射击！"),
        say("伯尼", "另外，您需要立刻分出一支百人队，尽全力将火势控制在南部！"),
        say("伯尼", "只要坚守到援军抵达，胜利就是属于我们的！"),
      ],
      spawnUnits: planes,
      bombard: { coords: FIRE, damage: 20, targetFactions: ["raiders"] },
    },
    // 308：对空火力变密；蚊子炸了弹药库，又扫了一遍木头掩体下的炮
    {
      id: "evt-aq-depot", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "地面的机枪全抬了起来，火网骤然变密。两架飞机拖着黑烟栽了下去。"),
        say("wenzi", "好兄弟！本大爷会为你们报仇的！"),
        say("旁白", "蚊子压低高度冲向弹药库，一枚百公斤航弹灌进了半塌的混凝土墙。"),
        say("wenzi", "哈哈哈！新年快乐！"),
      ],
      bombard: { coords: DEPOT_BLAST, damage: 25, targetFactions: ["raiders"] },
    },
    // 308~309：机翼被窗口里的机枪打断，蚊子坠进城里，就摔在去救火的河树面前
    {
      id: "evt-aq-crash", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "黑黢黢的窗口忽然喷出机枪火舌。左侧机翼断成两截，飞机撞进一栋二层楼。"),
        say("wenzi", "妈耶……这也太刺激了。"),
        say("旁白", "飞机就摔在去救火的百夫长河树面前，不到五十米。"),
        say("旁白", "原著里，河树扔下火场去堵他：“给老子抓活的！”这一次，救火的别去追。"),
      ],
      spawnUnits: [wenzi],
    },
    // 309：蚊子呼叫“向老子的坐标开炮”，十辆火箭炮车一轮齐射，坠机点周围被整片掀上天；蚊子被埋进废墟
    {
      id: "evt-aq-rockets", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("旁白", "远处传来密集的爆炸声。蚊子瞟了眼VM上的时间，脸上浮起一丝狂喜。"), ifAlive: [WENZI] },
        { ...say("wenzi", "地精兵团炮兵组！"), ifAlive: [WENZI] },
        { ...say("wenzi", "向老子的坐标开炮！"), ifAlive: [WENZI] },
        { ...say("旁白", "远处传来密集的爆炸声。新联盟的火箭炮车朝坠机点那片街区齐射。"), ifDead: [WENZI] },
        say("旁白", "半径六百米内，落下了至少五十枚130mm火箭弹。坠机点周围被整片掀上了天。"),
        { ...say("luoyu", "我去……这威力也太刑了吧！"), ifAlive: [LUOYU] },
        say("伯尼", "没事……这种级别的火力不可能持久。"),
      ],
      withdrawUnitUids: [WENZI],
      withdrawLog: "蚊子被埋进了坠机点的废墟里",
      bombard: { coords: ROCKETS, damage: 300, targetFactions: ["raiders"] },
    },
    // 309：楚光下达 2 号作战计划；航弹和榴弹先砸印刷厂
    {
      id: "evt-aq-plan", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "森林边半塌的高架桥墩上，楚光身穿动力装甲，用两架蜂鸟无人机俯瞰全场。"),
        say("chuguang", "嚼骨部落的堡垒就在前面，让我们去砸烂他们的门牙。"),
        say("chuguang", "全军——前进！"),
        say("旁白", "“为了联盟！”“曙光城万岁！”“管理者牛逼！”有人吹起了自己做的冲锋号。"),
        say("旁白", "四枚百公斤航弹和24发100mm榴弹，砸在了印刷厂的阵地上。"),
      ],
      // 待命的骷髅兵团和死亡兵团压上来
      defectToFaction: "alliance", defectUnitUids: [...SKELETON, ...DEATH],
      difficultySpawns: { hardcore: humanWave },
      bombard: { coords: TRENCH, damage: 30, targetFactions: ["raiders"] },
    },
    // 308：飞机专挑街上的人扫射
    {
      id: "evt-aq-strafe", trigger: "turn", turn: 2,
      dialogues: [say("旁白", "飞机一轮轮俯冲，专扫街上的人。躲在废墟、楼里和战壕里的逃过了一劫。")],
      bombard: { coords: OPEN, damage: 20, targetFactions: ["raiders"] },
    },
    // 309：烟雾里冲出两辆焊钢板的防空卡车，横过车身平射
    {
      id: "evt-aq-trucks", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "又一轮迫击炮弹砸下，烟雾裹住战场。两辆焊钢板的卡车冲出烟雾，横过车身。"),
        { ...say("moles", "炮手上高爆！瞄准他们的机枪，给老子打！"), ifAlive: [MOLES] },
        say("旁白", "原著里，铁拳只飞了两百五十多米就栽了地，印刷厂不到五分钟就丢了。"),
        say("旁白", "这一次，等卡车再开近一些。"),
        { ...say("moles", "兄弟们！冲了！"), ifAlive: [MOLES] },
      ],
      bombard: { coords: TRENCH, damage: 15, targetFactions: ["raiders"] },
    },
    {
      id: "evt-aq-strafe-2", trigger: "turn", turn: 3,
      dialogues: [say("旁白", "飞机还在头顶打转。街上但凡有人露头，就是一梭子。")],
      bombard: { coords: OPEN, damage: 15, targetFactions: ["raiders"] },
    },
    // 309：飞机开始返航
    {
      id: "evt-aq-rtb", trigger: "turn", turn: 4,
      dialogues: [say("旁白", "天上的飞机开始返航了。机枪手们终于能把枪口放平。")],
      withdrawUnitUids: PLANES,
      withdrawLog: "{n} 架飞机返航",
    },
    // 309：丛林、风暴两个兵团钳形攻向百货中心
    {
      id: "evt-aq-pincer", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "丛林兵团沿主干道推进，风暴兵团走另一路，两支队伍钳形攻向百货中心。"),
        say("shaji", "疯狂！彻底疯狂！"),
      ],
      spawnUnits: pincer,
      difficultySpawns: { veteran: pincerMain },
    },
    // 309~310：燃烧兵团穿插到县城背后
    {
      id: "evt-aq-burning", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "县城背后，燃烧兵团早已穿插到位。他们要切断狮牙千人队的退路，防备援军。"),
        say("旁白", "全服战力最高的几个人都在里面。"),
      ],
      spawnUnits: burning,
    },
    // 310：近二十公里外，铁牙听见了南边的炮声
    {
      id: "evt-aq-tieya", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "近二十公里外，铁牙带着从西洲请来的五百援军，听见南边传来隐隐轰鸣。"),
        say("旁白", "他趴下把耳朵贴着地面听了一会儿，脸色越来越阴沉。"),
        say("铁牙", "所有人加快脚步！"),
        say("铁牙", "我们得在中午之前赶到青石县！"),
      ],
    },
    // 第一兵团从临时指挥所压上来
    {
      id: "evt-aq-first", trigger: "turn", turn: 7,
      dialogues: [say("旁白", "第一兵团也从高架桥墩下的临时指挥所压了上来。")],
      spawnUnits: firstCorps,
    },
    {
      id: "evt-aq-dust", trigger: "turn", turn: 9,
      dialogues: [say("旁白", "快到中午了。北边的公路上，扬起了一片尘土。")],
    },
    // 援军赶到
    {
      id: "evt-aq-relief", trigger: "turn", turn: 10,
      dialogues: [say("旁白", "引擎轰鸣，人声鼎沸。铁牙带着五百援军，从西洲的公路上冲了过来。")],
      spawnUnits: relief,
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_ADV_QINGSHI_212: ScenarioDef = dressUnits(STAGE_ADV_QINGSHI_212_BASE, [
  { defId: "black_snake_merc", faction: "raiders", art: "raider_mg_team", label: "机枪巢" },
]);
