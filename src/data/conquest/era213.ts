// 213 年 · 联军南征：锦川行省（锦河市、卫府）经十峰山到海涯行省（广田市、海北市、死亡海岸），原著第 727~796 章，213 年夏秋。
// 底图：地图包/太真实了地图 中州大陆东部 0.7.12 20k.jpg，按 tools/conquest/sample_region.py 213 采样出地形；十峰山一带放大约三倍。
// 开局按原著第 732 章：企业、学院、军团等各方在联盟南部的卫府军事基地会师，联军向十峰山的变种人和火炬教会开战。
import { ALLIANCE_GENERALS, ALLIANCE_ROSTER, LEGION_GENERALS, LEGION_ROSTER } from "./rosters";
import type { ConquestScenarioDef } from "./types";

// 火炬教会：纳果教徒、外骨骼、裁判庭，“天国”里的菌丝傀儡（第 743 章）
const TORCH_ROSTER = [
  "nago_zealot", "torch_exo_raider", "torch_mortar_exo", "armed_pickup", "mortar_squad", "zombie_mutant", "spore_launcher_truck",
  "inquisitor_executioner", "howitzer_100mm", "mold_tyrant", "goliath_bioweapon", "field_gun_155",
  "grey_mutant_merc",
];
// 十峰山的变种人：绿皮大只佬、哥布林，血山的“冠军”（第 733、743 章）
const MUTANT_ROSTER = [
  "mutant_goblin", "mutant_hunter", "mutant_gunner", "mutant_technical", "mutant_recoilless", "ironback_ape", "plague_monk",
  "mutant_cyborg", "batwing", "stitched_behemoth", "plague_champion",
];
// 企业：第 100 山地师和外包佣兵（第 733、737 章）
const ENTERPRISE_ROSTER = [
  "enterprise_mercenary", "g9_blackswan", "armed_pickup", "mortar_squad", "howitzer_100mm", "alligator_apc", "cloudwing_gunship",
  "field_gun_155", "spg_155",
];
const ENTERPRISE_GENERALS = ["luyang", "aisi", "yunsong", "kangle", "suming", "liminghui", "linshangwen", "zhangruowen"];

export const CONQUEST_213: ConquestScenarioDef = {
  id: "conquest-213",
  era: "213",
  title: "213 年 · 联军南征",
  subtitle: "锦川行省 · 十峰山 · 海涯行省",
  chapterRef: "原著第 727~796 章 · 213 年夏秋",
  briefing:
    "213 年夏，联盟的南方建设兵团修通了穿越荒野的铁路，在卫河北岸建起能驻十万人的卫府军事基地（第 728 章）；" +
    "企业、学院、军团等各方在这里会师，组成联军，向十峰山的变种人和火炬教会开战（第 732 章）。" +
    "过了卫河就是十峰山，府山、黑云峰、断刃山、血山一座比一座难打，山南的莱山是海涯行省的北门户，再往南就是火炬教会在海涯的老巢（第 728、729、796 章）。" +
    "和你打过仗的势力，占了首都灭掉它，或者拉成盟友，全部了结就能获胜；中立的势力会看形势对你宣战，也能谈停战、结盟。",
  cols: 34,
  rows: 28,
  terrain: [
    "hMMMh..............MM.............",
    "MMMMM..........MMMhMh.............",
    "MM.........hMMMMMMMh.h............",
    "M.........MMM.MM..M...............",
    "MMM..........MMhMMMM..............",
    ".M.MMh.....h.....h.M..............",
    "MMhhhh............................",
    "h.h..hM..............MM...........",
    "....................hMh...hhhMMMMh",
    "...................MM....hMhMhM..M",
    "MMMMMM.............h.Mh.MMM...Mh..",
    "..M.MM..............Mhhhhhh...h...",
    "h..hMh.hMMMMhMMMMMMMMMM..........h",
    "MMMh.MM.M.MMMMMMMMM..MMM.........h",
    "M.MM..h..h..MMMMMM...hhhh........h",
    "..M...MMMhM...M.MM....MMM........~",
    "......M.M.MM..........hMhh........",
    ".....M..M.MMMMMMMh.........~.....~",
    "MMMM...MhMMh.Mh.hMM........~~~....",
    "hMhM..h.h.hM....hMMM.....M~~~~~~~~",
    "............hhMMhhh.....hM.~~~~~~~",
    "MM.........h.hhMhh......M..~~~~~~~",
    "MhMhhMMM..................~~~~~~~~",
    ".......MMhh..............~~~~~~~~~",
    ".hhhM..hMh.h.............~~~~~~~~~",
    "hhh......................~~~~~~~~~",
    "Mh.......................~~~~~~~~~",
    "...............~~~~~~~~.~~~~~~~~~~",
  ],
  rivers: [
    // 卫河：从卫府荒原往东北汇进跃马行省的大河，卫府军事基地建在北岸（第 728 章）
    [[2, 8], [7, 9], [11, 11], [16, 12], [17, 11], [19, 9], [21, 7], [24, 5]],
    [[22, 0], [23, 2], [23, 4], [27, 4], [30, 3], [33, 0]],
  ],
  ruins: [
    { near: "广田市", radius: 2 },
    { near: "海北市", radius: 1 },
  ],
  cities: [
    // 联盟：锦川行省北部和卫府军事基地
    { col: 6, row: 4, label: "锦河市", owner: "alliance", tier: 4 },
    { col: 5, row: 2, label: "尘埃镇", owner: "alliance", tier: 1 },
    { col: 8, row: 2, label: "希望镇", owner: "alliance", tier: 1 },
    // 卫府军事基地设了复活点，楚光每天“往复活点一站”看玩家冲锋（第 781 章）
    { col: 15, row: 10, label: "卫府军事基地", owner: "alliance", tier: 3, shelter: true },
    // 联军的军团、企业部队在卫府两侧扎营（第 732、735 章）
    { col: 12, row: 10, label: "军团出发阵地", owner: "legion", tier: 2 },
    { col: 17, row: 9, label: "企业佣兵营地", owner: "enterprise", tier: 2 },
    // 十峰山的变种人：府山（石角氏族）、黑云峰、断刃山、血山（索多的宫殿）
    { col: 13, row: 13, label: "府山", owner: "mutants", tier: 1 },
    { col: 15, row: 14, label: "黑云峰", owner: "mutants", tier: 1 },
    { col: 18, row: 13, label: "断刃山", owner: "mutants", tier: 2 },
    { col: 17, row: 16, label: "血山", owner: "mutants", tier: 3 },
    // 火炬教会：莱山（海涯北门户）、广田市、海北市（海涯的大本营，第 796 章）、堡垒镇、罗松山
    { col: 19, row: 17, label: "莱山市", owner: "torch", tier: 3 },
    { col: 17, row: 22, label: "广田市", owner: "torch", tier: 2 },
    { col: 20, row: 24, label: "海北市", owner: "torch", tier: 3 },
    { col: 20, row: 26, label: "堡垒镇", owner: "torch", tier: 2 },
    { col: 25, row: 9, label: "罗松山", owner: "torch", tier: 1 },
    // 无主的聚居地
    { col: 13, row: 6, label: "马夫镇", owner: "neutral", tier: 2 },
    { col: 32, row: 11, label: "岩山市", owner: "neutral", tier: 2 },
  ],
  roads: [
    // 联盟的铁路：锦河市往南经马夫镇到卫府（第 727、728 章）
    ["尘埃镇", "锦河市", "希望镇"],
    ["锦河市", "马夫镇", "卫府军事基地"],
    ["军团出发阵地", "卫府军事基地", "企业佣兵营地"],
    // 十峰山“连绵八十里白骨路”（第 728 章），断刃山有坑道通血山
    ["卫府军事基地", "府山", "黑云峰", "血山", "莱山市"],
    ["企业佣兵营地", "断刃山", "血山"],
    ["莱山市", "广田市", "海北市", "堡垒镇"],
    ["莱山市", "罗松山", "岩山市"],
  ],
  nations: [
    {
      id: "alliance",
      name: "新联盟",
      short: "联盟",
      blurb:
        "联军的东道主：锦河市一带插着联盟的旗帜（第 728 章），南方建设兵团在卫河北岸修了卫府军事基地。" +
        "和军团、企业结成联军，打十峰山的变种人和火炬教会；和火炬是死敌，不讲和。第四天灾阵亡后从卫府军事基地的复活点复活（第 781 章）。",
      playable: true,
      stars: 1,
      capital: "锦河市",
      roster: ALLIANCE_ROSTER,
      generals: ALLIANCE_GENERALS,
      startFunds: { coins: 600, alloy: 160 },
      garrison: {
        卫府军事基地: ["graycoat_infantry@chuguang", "alliance_tank_2@yeshi", "power_armor@laobai", "howitzer_100mm", "field_gun_155", "aa_quad_truck", "storm_shield_squad"],
        锦河市: ["graycoat_infantry@fangchang", "exo_infantry", "alliance_tank_1", "mortar_squad"],
        尘埃镇: ["scavenger_militia@lajijun"],
        希望镇: ["graycoat_infantry"],
      },
    },
    {
      id: "legion",
      name: "东方军团",
      short: "军团",
      blurb: "联军里的军团：让威兰特人军官带着光荣军先上，主力留在十峰山之后的主战场（第 732、733 章）。只有一座营地，开局和联盟、企业结盟。",
      playable: false,
      stars: 3,
      capital: "军团出发阵地",
      roster: LEGION_ROSTER,
      generals: LEGION_GENERALS,
      startFunds: { coins: 420, alloy: 120 },
      garrison: {
        军团出发阵地: ["legion_decurion", "legion_clone", "legion_clone", "legion_clone", "conqueror_10", "howitzer_100mm", "legion_quad_aa"],
      },
    },
    {
      id: "enterprise",
      name: "企业",
      short: "企业",
      blurb: "联军里的企业：第 100 山地师的步兵负责攻坚府山，外包佣兵打断刃山（第 733、737 章），后来驻进了莱山（第 752 章）。",
      playable: false,
      stars: 3,
      capital: "企业佣兵营地",
      roster: ENTERPRISE_ROSTER,
      generals: ENTERPRISE_GENERALS,
      startFunds: { coins: 540, alloy: 160 },
      garrison: {
        // 第 100 山地师的步兵和外包佣兵人多（第 733、737 章）：开局多给三队佣兵、一队迫击炮、一辆武装皮卡，营地不至于一冲就破
        企业佣兵营地: [
          "enterprise_mercenary", "enterprise_mercenary", "enterprise_mercenary", "enterprise_mercenary", "enterprise_mercenary",
          "enterprise_mercenary", "enterprise_mercenary", "mortar_squad", "armed_pickup",
          "g9_blackswan", "alligator_apc", "howitzer_100mm", "field_gun_155",
        ],
      },
    },
    {
      id: "mutants",
      name: "十峰山变种人",
      short: "变种人",
      blurb:
        "十峰山上的变种人巢穴，火炬教会用繁荣纪元的技术武装了它们（第 728 章）；断刃山的欧隆把军团放进山洞里打（第 738 章），" +
        "血山上是索多的宫殿和沉睡的“冠军”。和火炬教会结盟。",
      playable: true,
      stars: 3,
      capital: "血山",
      roster: MUTANT_ROSTER,
      generals: ["gerui", "oulong", "suoduo"],
      startFunds: { coins: 300, alloy: 40 },
      garrison: {
        府山: ["mutant_goblin", "mutant_hunter", "mutant_gunner"],
        黑云峰: ["mutant_goblin", "mutant_gunner", "mutant_recoilless"],
        断刃山: ["mutant_hunter@oulong", "mutant_goblin", "mutant_gunner", "mutant_recoilless"],
        血山: ["mutant_cyborg@suoduo", "mutant_hunter@gerui", "mutant_gunner", "plague_monk", "ironback_ape"],
      },
    },
    {
      id: "torch",
      name: "火炬教会",
      short: "火炬",
      blurb:
        "火炬教会的老巢在锦川南边的海涯行省（第 563 章）：从十峰山到卫府荒原都是“天国”的领域（第 745 章），" +
        "人皇和兽王坐镇前线（第 740 章），海北市一带是它在海涯的大本营（第 796 章）。和变种人结盟，和联盟是死敌。",
      playable: true,
      stars: 3,
      capital: "海北市",
      roster: TORCH_ROSTER,
      generals: ["shengzi", "shouwang", "basijin"],
      startFunds: { coins: 420, alloy: 80 },
      garrison: {
        莱山市: ["torch_exo_raider@shouwang", "nago_zealot", "nago_zealot", "torch_mortar_exo", "zombie_mutant"],
        海北市: ["inquisitor_executioner@shengzi", "nago_zealot", "torch_exo_raider", "torch_mortar_exo"],
        广田市: ["nago_zealot", "zombie_mutant", "armed_pickup"],
        堡垒镇: ["nago_zealot", "torch_mortar_exo"],
        罗松山: ["nago_zealot", "torch_exo_raider"],
      },
    },
  ],
  wars: [
    ["alliance", "torch"],
    ["alliance", "mutants"],
    ["legion", "torch"],
    ["legion", "mutants"],
    ["enterprise", "torch"],
    ["enterprise", "mutants"],
  ],
  // 联军（第 729、732 章）；火炬和十峰山的变种人“媾和在一起”（第 728 章）
  alliances: [
    ["alliance", "legion"],
    ["alliance", "enterprise"],
    ["legion", "enterprise"],
    ["torch", "mutants"],
  ],
  feuds: [["alliance", "torch"]],
  mapArtOrder: 18,
};
