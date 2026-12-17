// 215 年 · 终局：大荒漠中部，太空电梯遗址和 13 号避难所，原著第 1043~1048 章，215 年。
// 底图：地图包/太真实了地图 中州大陆 0.7.20 20k.jpg，按 tools/conquest/sample_region.py 215 采样（一格约 100 公里）；
// 原图上这一片只画了沙漠和东边的海湾，废墟按原著补：太空电梯废墟一带满是轨道垃圾（第 1045 章），四面是人联时代的四个工业区（原图标注）。
// 开局按原著第 1045 章：联盟以骷髅兵团、死亡兵团为首，从开拓城和拉文卡工业区南北两路朝 13 号避难所挺进。
import { ALLIANCE_GENERALS, ALLIANCE_ROSTER } from "./rosters";
import type { ConquestScenarioDef } from "./types";

// 启蒙会 / 天人：仿生兵、人形战斗装甲、自动炮台与无人机蜂房、穿外骨骼的士兵、自行火炮（第 1045~1047 章）；炮台不能动，不进造兵表
const CELESTIAL_ROSTER = ["exo_infantry", "k10_heavy_infantry", "x16_android", "celestial_android", "spider_drone", "spg_155", "celestial_mech"];
// 变种人游荡者：大口径步枪、反坦克火箭筒、焊板车，还有变种人雇佣军（第 1045、1047、1048 章）
const SCAVENGER_ROSTER = ["mutant_hunter", "mutant_gunner", "grey_mutant_merc", "mutant_recoilless", "mutant_technical"];
// 东帝国：东方军团的底子，装甲万人队和机步万人队（第 973 章）
const EAST_EMPIRE_ROSTER = [
  "legion_clone", "legion_decurion", "exo_infantry", "scorpion_ifv", "beast_ifv", "conqueror_10", "conqueror_11",
  "howitzer_100mm", "legion_aa_vehicle", "field_gun_155",
];

export const CONQUEST_215: ConquestScenarioDef = {
  id: "conquest-215",
  era: "215",
  title: "215 年 · 终局",
  subtitle: "大荒漠中部 · 太空电梯遗址 · 13 号避难所",
  chapterRef: "原著第 1043~1048 章 · 215 年",
  briefing:
    "启蒙会在天人的帮助下列装了大量仿生人士兵和智能武器，几乎已经被天人同化（第 1045 章）；" +
    "13 号避难所上方浓缩着启蒙会在大荒漠的全部力量：1.1 万名陆战队士兵、近千台人形战斗装甲，还有大量自动炮台和无人机蜂房（第 1046 章）。" +
    "联盟以骷髅兵团和死亡兵团为首，分别从开拓城和拉文卡工业区出发，沿南北两路朝 13 号避难所挺进（第 1045 章）；" +
    "太空电梯废墟一带早已是变种人的天堂（第 1045 章），东帝国在大荒漠西部设着岗哨（第 1047 章）。" +
    "和你打过仗的势力，占了首都灭掉它，或者拉成盟友，全部了结就能获胜；中立的势力会看形势对你宣战，也能谈停战、结盟。",
  cols: 40,
  rows: 34,
  terrain: [
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    ".................................~~.....",
    ".................................~~~~~..",
    "...................................~~~~.",
    "....................................~~..",
    ".....................................~~~",
    ".....................................~~.",
    "......................................~~",
    ".....................................~~.",
    "......................................~~",
    ".....................................~~~",
    "......................................~~",
    ".....................................~~~",
    ".....................................~~~",
    ".....................................~~~",
    ".......................................~",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
  ],
  rivers: [
    // 拉文卡河：工业区在河的东南岸（第 944 章）
    [[22, 27], [19, 28], [16, 29], [13, 30], [11, 32], [10, 33]],
  ],
  // 太空电梯废墟一带是拆不完的轨道垃圾（第 1045、1047 章）；四个工业区都是人联时代的旧址
  ruins: [
    { near: "太空电梯遗址", radius: 3 },
    { near: "轨道垃圾残骸", radius: 2 },
    { near: "13号避难所", radius: 1 },
    { near: "北部工业区遗址", radius: 1 },
    { near: "西部工业区遗址", radius: 1 },
    { near: "东部工业区遗址", radius: 1 },
    { near: "南部工业区遗址", radius: 1 },
  ],
  // 大荒漠中部地表上没有活人，也没有树（第 1045 章），满地是废墟
  scatter: { forest: 0.015, ruins: 0.06 },
  cities: [
    // 联盟：开拓城（荆棘兵团，第 976、981 章）、拉文卡工业区（第 944 章），南北两路的出发阵地（第 1045 章）
    { col: 28, row: 3, label: "开拓城", owner: "alliance", tier: 4 },
    { col: 21, row: 10, label: "北路兵站", owner: "alliance", tier: 1 },
    { col: 15, row: 31, label: "拉文卡工业区", owner: "alliance", tier: 4 },
    { col: 17, row: 26, label: "南路兵站", owner: "alliance", tier: 1 },
    // 启蒙会 / 天人：13 号避难所和外面的防线（第 1046、1047 章），回收合金的调度点（第 1047 章）
    { col: 19, row: 17, label: "13号避难所", owner: "celestials", tier: 4, shelter: true },
    { col: 19, row: 13, label: "北外线阵地", owner: "celestials", tier: 1 },
    { col: 18, row: 21, label: "南外线阵地", owner: "celestials", tier: 1 },
    { col: 22, row: 17, label: "地表守军指挥部", owner: "celestials", tier: 2 },
    { col: 14, row: 13, label: "回收调度点", owner: "celestials", tier: 1 },
    // 变种人游荡者：太空电梯废墟和轨道垃圾（第 1045 章）
    { col: 16, row: 17, label: "太空电梯遗址", owner: "mutants", tier: 2 },
    { col: 10, row: 21, label: "轨道垃圾残骸", owner: "mutants", tier: 2 },
    // 东帝国：大荒漠西部的岗哨（第 1047 章）
    { col: 1, row: 6, label: "大荒漠西部岗哨", owner: "legion", tier: 2 },
    // 人联时代的四个工业区旧址（原图标注），没人占着
    { col: 16, row: 2, label: "北部工业区遗址", owner: "neutral", tier: 2 },
    { col: 4, row: 17, label: "西部工业区遗址", owner: "neutral", tier: 2 },
    { col: 31, row: 18, label: "东部工业区遗址", owner: "neutral", tier: 2 },
    { col: 26, row: 32, label: "南部工业区遗址", owner: "neutral", tier: 1 },
  ],
  roads: [
    ["开拓城", "北路兵站", "北外线阵地", "13号避难所"],
    ["拉文卡工业区", "南路兵站", "南外线阵地", "13号避难所"],
    ["13号避难所", "地表守军指挥部", "东部工业区遗址"],
    ["13号避难所", "太空电梯遗址", "轨道垃圾残骸", "西部工业区遗址", "大荒漠西部岗哨"],
    ["太空电梯遗址", "回收调度点", "北部工业区遗址", "开拓城"],
    ["开拓城", "东部工业区遗址"],
    ["拉文卡工业区", "南部工业区遗址"],
    ["大荒漠西部岗哨", "北部工业区遗址"],
  ],
  nations: [
    {
      id: "alliance",
      name: "联盟",
      short: "联盟",
      blurb:
        "骷髅兵团和死亡兵团打头，十几支兵团从开拓城和拉文卡工业区南北两路压向 13 号避难所（第 1045 章）：" +
        "四号坦克停在高坡上用电磁炮点名，骑着死亡之爪的骑兵冲破第二道防线，沙漠兵团的兵团长在乱军中击杀了天虹（第 1047、1048 章）。" +
        "开拓城驻着荆棘兵团（第 976、981 章）。和启蒙会、变种人交战。",
      playable: true,
      stars: 1,
      capital: "开拓城",
      roster: ALLIANCE_ROSTER,
      generals: ALLIANCE_GENERALS,
      startFunds: { coins: 800, alloy: 260 },
      garrison: {
        开拓城: ["exo_infantry", "alliance_tank_4", "alliance_tank_3", "chimera_ifv", "graycoat_infantry", "k10_heavy_infantry", "spg_155", "spg_155", "fk1_defender"],
        // 北路：骷髅兵团的装甲部队和“雷霆”战机（第 1045 章）
        北路兵站: ["chimera_ifv@moles", "alliance_tank_4", "alliance_tank_4", "exo_infantry", "thunder_fighter"],
        拉文卡工业区: ["graycoat_infantry", "exo_infantry", "spg_155", "aa_quad_truck"],
        // 南路：死亡兵团的死亡之爪骑兵、沙漠兵团（第 1047 章）
        南路兵站: ["tamed_deathclaw@bianyuan", "tamed_deathclaw", "desert_raiders@talan", "desert_raiders", "chimera_ifv"],
      },
    },
    {
      id: "celestials",
      name: "启蒙会 / 天人",
      short: "启蒙会",
      blurb:
        "启蒙会会长归墟和天人空降的仿生人高层同坐一张会议桌，互相利用、各怀鬼胎（第 1043、1044 章）。" +
        "天人的作战参谋天虹用最新型号的军用仿生躯壳，在 13 号避难所周围布下三道防线，推演能撑半个月（第 1046、1048 章）。" +
        "兵少而精，开局就被联盟南北夹击；和变种人结盟。",
      playable: true,
      stars: 3,
      capital: "13号避难所",
      roster: CELESTIAL_ROSTER,
      generals: ["guixu", "tianhong", "morton"],
      startFunds: { coins: 640, alloy: 260 },
      garrison: {
        // 防线上配了大量自动炮台和无人机蜂房（第 1046 章）
        "13号避难所": ["celestial_android@guixu", "celestial_mech", "celestial_mech", "x16_android", "enlightenment_turret", "enlightenment_turret", "enlightenment_turret", "enlightenment_turret"],
        北外线阵地: ["celestial_android@tianhong", "celestial_mech", "exo_infantry", "enlightenment_turret", "enlightenment_turret"],
        南外线阵地: ["celestial_android@morton", "celestial_mech", "exo_infantry", "enlightenment_turret", "enlightenment_turret"],
        地表守军指挥部: ["x16_android", "spider_drone", "spg_155", "enlightenment_turret"],
        回收调度点: ["exo_infantry", "spider_drone"],
      },
    },
    {
      id: "mutants",
      name: "变种人游荡者",
      short: "游荡者",
      blurb:
        "太空电梯废墟一带早已是变种人的天堂：穿着战损外骨骼的游荡者在轨道垃圾里翻找值钱的东西，扛着反坦克火箭筒趴在废墟边上（第 1045 章），" +
        "平时替启蒙会从废墟里回收合金（第 1047 章）。人多枪杂，和启蒙会结盟。",
      playable: true,
      stars: 3,
      capital: "轨道垃圾残骸",
      roster: SCAVENGER_ROSTER,
      generals: [],
      startFunds: { coins: 460, alloy: 80 },
      // 近 3000 名变种人钻出废墟（第 1045 章）
      garrison: {
        太空电梯遗址: ["grey_mutant_merc", "mutant_gunner", "mutant_gunner", "mutant_recoilless", "mutant_technical", "mutant_hunter", "mutant_hunter"],
        轨道垃圾残骸: ["grey_mutant_merc", "mutant_gunner", "mutant_gunner", "mutant_hunter", "mutant_recoilless", "mutant_recoilless", "mutant_technical"],
      },
    },
    {
      id: "legion",
      name: "东帝国",
      short: "东帝国",
      blurb:
        "东方军团宣布独立，成了东帝国，萨伦是第一任皇帝兼首相（第 929、933 章）；婆罗行省的灰狼军就是照着东帝国的装甲万人队和机步万人队打造的（第 973 章）。" +
        "在大荒漠西部设着岗哨（第 1047 章）。开局谁也不帮。",
      playable: true,
      stars: 2,
      capital: "大荒漠西部岗哨",
      roster: EAST_EMPIRE_ROSTER,
      generals: ["salun"],
      startFunds: { coins: 420, alloy: 120 },
      garrison: {
        大荒漠西部岗哨: ["legion_decurion", "conqueror_10", "scorpion_ifv", "legion_clone", "legion_clone", "howitzer_100mm", "legion_aa_vehicle"],
      },
    },
  ],
  wars: [
    ["alliance", "celestials"],
    ["alliance", "mutants"],
  ],
  // 启蒙会策动变种人回收合金（第 1047 章）
  alliances: [["celestials", "mutants"]],
  // 联盟要把天人从这片土地上彻底清除（第 1047 章）
  feuds: [["alliance", "celestials"]],
  // 和狂潮线第十一关同一片 13 号避难所地表
  mapArtOrder: 26,
};