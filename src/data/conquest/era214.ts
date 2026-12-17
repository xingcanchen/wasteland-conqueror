// 214 年 · 狮州战争：婆罗行省（狮州、牛州、象州、虎州、豹州到金加仑港），原著第 825~861 章，214 年。
// 底图：地图包/太真实了地图 中州大陆东部 0.7.12 20k.jpg，按 tools/conquest/sample_region.py 214 采样出地形；狮州、牛州放大约一倍半。
// 开局按原著第 849~857 章：婆罗行省统一战线初步成型，南方军团拿下西帆港、苏拉克县，第 30 万人队带五支万人队东进狮州、牛州。
import { ALLIANCE_GENERALS, ALLIANCE_ROSTER } from "./rosters";
import type { ConquestScenarioDef } from "./types";

// 南方军团：克隆人、仆从军、轮式步战车、征服者坦克、“火弩”自行火炮、“匕首”战机（第 857~861 章）
const SOUTH_LEGION_ROSTER = [
  "legion_clone", "legion_decurion", "servant_troops", "hyena_apc", "scorpion_ifv", "howitzer_100mm", "legion_quad_aa",
  "beast_ifv", "conqueror_10", "huonu_spg", "legion_aa_vehicle", "conqueror_11", "dagger_fighter",
];
// 婆罗国：征召农奴兵和灰狼军出身的老兵，枪炮不多，靠人多和地道（第 859 章）
const BORNEO_ROSTER = ["xilan_conscript", "graywolf_infantry", "armed_pickup", "mortar_squad", "howitzer_100mm", "field_gun_155"];
// 虎州、豹州的军阀：财大气粗，有装甲团（第 828、859 章）
const WARLORD_ROSTER = ["xilan_conscript", "armed_pickup", "mortar_squad", "hyena_apc", "scorpion_ifv", "howitzer_100mm", "conqueror_5"];

export const CONQUEST_214: ConquestScenarioDef = {
  id: "conquest-214",
  era: "214",
  title: "214 年 · 狮州战争",
  subtitle: "婆罗行省 · 狮州 · 牛州 · 金加仑港",
  chapterRef: "原著第 825~861 章 · 214 年",
  briefing:
    "南方军团打下了西帆港（第 825 章），又让奥莱特的第 17 万人队拿下狮州西北的苏拉克县（第 853 章）；" +
    "古里昂将军再派五支万人队交给第 30 万人队的瑞恩，要一举拿下整个狮州和更东边的牛州（第 857 章）。" +
    "天王暴毙后，阿布赛克在天都成立婆罗国，联盟撮合各方军阀停火，近两千名军官从各州赶到天都，婆罗行省统一战线初步成型（第 839、840、849 章）。" +
    "虎州的猛虎军、豹州的黑豹军约定互保，一直在闷声发大财（第 830、834 章）。" +
    "和你打过仗的势力，占了首都灭掉它，或者拉成盟友，全部了结就能获胜；中立的势力会看形势对你宣战，也能谈停战、结盟。",
  cols: 40,
  rows: 34,
  terrain: [
    "~~~~~~................hh................",
    "~~~~................MMhh................",
    "~~~~..................hh................",
    "~~~...................Mh......M........~",
    "~~...................hM....h.MMh.......~",
    "~....................hM..MMhMMh........~",
    "~...................hMh.................",
    "...........................hhhMMh......~",
    "~..........................hhhhh..hh...~",
    "~.............................hhMh.hh..~",
    "~~~.............MMh........hMM.hhhMMM..~",
    "~~~..............MM......hMM..hMhM.....~",
    "~~~~~.......h....hMh....................",
    "~~~~~......hh.....h.....................",
    "~~~~~...................................",
    "~~~~~...................................",
    "~~~~~~~~~...............................",
    "~~~~~~~~~~........................hMh..~",
    "~~~~~~~~~~~~.....................MM.....",
    "~~~~~~~~~~~~~~~................MMhhh....",
    "~~~~~~~~~~~~~~~~..............hMMh......",
    "~~~~~~~~~~~~~~~...............h.........",
    "~~~~~~~~~~~~~~~~~..hh...........hM......",
    "~~~~~~~~~~~~~~~~.hhMh..........Mh......~",
    "~~~~~~~~~~~~~~~~~..hhMM........Mh......~",
    "~~~~~~~~~~~~~~~~~...hMhh..............~~",
    "~~~~~~~~~~~~~~~~~~...hMhh.............~~",
    "~~~~~~~~~~~~~~~~~~...................~~~",
    "~~~~~~~~~~~~~~~~~~...................~~~",
    "~~~~~~~~~~~~~~~~~..................~~~~~",
    "~~~~~~~~~~~~~~~~~~.....hhh..........~~~~",
    "~~~~~~~~~~~~~~~~~~......hhMh.......~~~~~",
    "~~~~~~~~~~~~~~~~~~~.hhhh...........~~~~~",
    "~~~~~~~~~~~~~~~~~~...hhhhh........~~~~~~",
  ],
  rivers: [
    // 永流河：从狗州、羊州之间南下，经阿卡勒县、天都、白象城、焦头湾，在金加仑港入海
    [[17, 0], [19, 2], [15, 4], [17, 8], [18, 9], [20, 10], [22, 11], [23, 13], [23, 16], [25, 18], [27, 20], [28, 21], [30, 23], [29, 25], [27, 28], [29, 29], [29, 32], [32, 33]],
    // 塔桑河：羊州、乌州往东，流过猛犸城入海
    [[21, 5], [25, 6], [29, 6], [31, 5], [33, 3], [35, 3], [37, 3], [39, 3]],
    // 日出湖：里德布尔县的淡水湖（第 859 章）
    [[9, 11], [9, 12]],
  ],
  ruins: [
    { near: "西帆港", radius: 1 },
    { near: "金加仑港", radius: 1 },
  ],
  cities: [
    // 南方军团：西帆港（第 825 章）、苏拉克县（第 853 章）、第 30 万人队的出发阵地（第 857、860 章）
    { col: 6, row: 15, label: "西帆港", owner: "legion", tier: 4 },
    { col: 5, row: 5, label: "苏拉克县", owner: "legion", tier: 2 },
    { col: 7, row: 11, label: "第30万人队出发阵地", owner: "legion", tier: 2 },
    // 婆罗国：狮州、牛州、象州，猛犸州（拉西打败了阿赖扬，第 850 章）
    { col: 22, row: 10, label: "天都", owner: "borneo", tier: 4 },
    { col: 11, row: 8, label: "雄狮城", owner: "borneo", tier: 3 },
    { col: 10, row: 10, label: "里德布尔县", owner: "borneo", tier: 2 },
    { col: 18, row: 9, label: "阿卡勒县", owner: "borneo", tier: 2 },
    { col: 20, row: 9, label: "路德尔镇", owner: "borneo", tier: 1 },
    { col: 28, row: 22, label: "白象城", owner: "borneo", tier: 3 },
    { col: 38, row: 2, label: "猛犸城", owner: "borneo", tier: 3 },
    // 联盟：金加仑港当局靠联盟发财（第 830 章），罗威尔州的州界是联盟划的红线（第 836 章）
    { col: 33, row: 33, label: "金加仑港", owner: "alliance", tier: 4 },
    { col: 30, row: 31, label: "焦头湾", owner: "alliance", tier: 1 },
    // 虎州、豹州的军阀
    { col: 34, row: 27, label: "白虎城", owner: "tiger", tier: 3 },
    { col: 26, row: 30, label: "豹州", owner: "panther", tier: 3 },
    // 还没表态的各州（第 834 章：象州、蛇州、狮州、牛州、狼州都已经隐隐放弃了抵抗）
    { col: 19, row: 26, label: "狼州", owner: "neutral", tier: 2 },
    { col: 36, row: 14, label: "马州", owner: "neutral", tier: 2 },
    { col: 24, row: 2, label: "羊州", owner: "neutral", tier: 1 },
    { col: 12, row: 2, label: "狗州", owner: "neutral", tier: 1 },
    { col: 28, row: 1, label: "乌州", owner: "neutral", tier: 1 },
    { col: 37, row: 9, label: "石头村", owner: "neutral", tier: 1 },
  ],
  roads: [
    ["苏拉克县", "西帆港"],
    ["西帆港", "第30万人队出发阵地", "里德布尔县", "雄狮城", "苏拉克县"],
    // 狮州往东进牛州（第 857 章）
    ["雄狮城", "阿卡勒县", "路德尔镇", "天都"],
    ["天都", [24, 16], "白象城", "焦头湾", "金加仑港"],
    ["白象城", "白虎城", "金加仑港"],
    ["焦头湾", "豹州", "狼州", "天都"],
    ["天都", "羊州", "乌州", "猛犸城"],
    ["阿卡勒县", "狗州"],
    ["猛犸城", "石头村", "马州", "白虎城"],
    ["马州", "白象城"],
  ],
  nations: [
    {
      id: "legion",
      name: "南方军团",
      short: "南方军团",
      blurb:
        "军团在婆罗行省的远征军：拿下西帆港和苏拉克县，第 30 万人队的瑞恩带五支万人队东进狮州、牛州（第 853、857 章），" +
        "约翰舰长的“号角号”飞艇在雄狮城上空烈火焚城（第 861 章）。兵强马壮、城却少，和婆罗国、联盟交战。",
      playable: true,
      stars: 2,
      capital: "西帆港",
      roster: SOUTH_LEGION_ROSTER,
      generals: ["ruien", "aoleite", "luosi", "yuehan", "tuolan", "baodewen", "haines", "lubisi"],
      startFunds: { coins: 720, alloy: 220 },
      garrison: {
        西帆港: ["iron_heart_airship@yuehan", "conqueror_10", "legion_clone", "legion_clone", "howitzer_100mm", "legion_aa_vehicle", "servant_troops"],
        苏拉克县: ["legion_decurion@aoleite", "scorpion_ifv@luosi", "legion_clone", "legion_clone", "howitzer_100mm"],
        第30万人队出发阵地: ["legion_decurion@ruien", "conqueror_10", "conqueror_10", "beast_ifv", "legion_clone", "legion_clone", "legion_clone", "huonu_spg@tuolan", "hyena_apc"],
      },
    },
    {
      id: "borneo",
      name: "婆罗国",
      short: "婆罗国",
      blurb:
        "天王暴毙后，革新派军官阿布赛克掌控天都，成立婆罗国，主张立宪法治（第 839 章）；拉西在猛犸州打败了“帝国战神”阿赖扬（第 850 章）。" +
        "城多兵弱，主力是征召来的农奴兵，在里德布尔县挖满了地道（第 859 章）。和联盟结盟，和南方军团交战。",
      playable: true,
      stars: 2,
      capital: "天都",
      roster: BORNEO_ROSTER,
      generals: ["abusaike"],
      startFunds: { coins: 600, alloy: 100 },
      // 婆罗西线 20 万军守在雄狮城、里德布尔县一带（第 859、861 章）
      garrison: {
        天都: ["graywolf_infantry@abusaike", "xilan_conscript", "xilan_conscript", "xilan_conscript", "howitzer_100mm", "armed_pickup"],
        雄狮城: ["graywolf_infantry", "xilan_conscript", "xilan_conscript", "xilan_conscript", "field_gun_155", "mortar_squad"],
        里德布尔县: ["graywolf_infantry", "xilan_conscript", "xilan_conscript", "mortar_squad", "howitzer_100mm"],
        阿卡勒县: ["xilan_conscript", "xilan_conscript", "armed_pickup"],
        路德尔镇: ["xilan_conscript", "xilan_conscript"],
        白象城: ["xilan_conscript", "xilan_conscript", "armed_pickup"],
        猛犸城: ["graywolf_infantry", "xilan_conscript", "xilan_conscript"],
      },
    },
    {
      id: "alliance",
      name: "新联盟",
      short: "联盟",
      blurb:
        "联盟在婆罗行省的落脚点是金加仑港：当局靠联盟发了财，事事征求联盟的意见（第 830 章）；" +
        "62 辆“奇美拉”和 93 辆三号坦克组成的装甲旅守在罗威尔州州界上，和燃烧兵团一起盯着军团（第 836 章），" +
        "骷髅兵团、燃烧兵团在狮州和军团交过手（第 857、860 章）。和婆罗国结盟，和南方军团交战。",
      playable: true,
      stars: 1,
      capital: "金加仑港",
      roster: ALLIANCE_ROSTER,
      generals: ALLIANCE_GENERALS,
      startFunds: { coins: 640, alloy: 200 },
      garrison: {
        金加仑港: ["alliance_tank_2", "chimera_ifv", "chimera_ifv", "graycoat_infantry", "howitzer_100mm", "aa_quad_truck"],
        焦头湾: ["graycoat_infantry"],
        // 在狮州和军团交手的燃烧兵团、骷髅兵团装甲部队和“雷霆”战机（第 857、860 章），开局在里德布尔县一带
        里德布尔县: ["exo_infantry@fangchang", "power_armor@laobai", "alliance_tank_3", "thunder_fighter"],
      },
    },
    {
      id: "tiger",
      name: "猛虎军",
      short: "猛虎军",
      blurb:
        "虎州的军阀，财大气粗，在天都养着眼线（第 828 章）；痛斥天王军，和黑豹军约定互保（第 834 章），后来派装甲团去里德布尔县帮婆罗国（第 859 章）。开局谁也不帮。",
      playable: true,
      stars: 3,
      capital: "白虎城",
      roster: WARLORD_ROSTER,
      generals: [],
      startFunds: { coins: 460, alloy: 100 },
      garrison: {
        白虎城: ["scorpion_ifv", "hyena_apc", "xilan_conscript", "xilan_conscript", "mortar_squad", "armed_pickup"],
      },
    },
    {
      id: "panther",
      name: "黑豹军",
      short: "黑豹军",
      blurb: "豹州的军阀，表态拥护西岚王朝，还请皇帝来豹州下榻，和猛虎军约定互保（第 834 章）。开局谁也不帮。",
      playable: false,
      stars: 3,
      capital: "豹州",
      roster: WARLORD_ROSTER,
      generals: [],
      startFunds: { coins: 420, alloy: 90 },
      garrison: {
        豹州: ["scorpion_ifv", "xilan_conscript", "xilan_conscript", "armed_pickup", "mortar_squad"],
      },
    },
  ],
  wars: [
    ["legion", "borneo"],
    ["legion", "alliance"],
  ],
  // 联盟撮合的统一战线（第 840、849 章）；猛虎军、黑豹军互保（第 834 章）
  alliances: [
    ["alliance", "borneo"],
    ["tiger", "panther"],
  ],
  // 和苏拉克、日出湖、里德布尔县几关同一张狮州地图画面
  mapArtOrder: 22,
};
