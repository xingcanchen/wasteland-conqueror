// 212 年 · 落霞风暴：落霞行省的沙漠诸王到河谷行省南部（原著第 401~442 章，212 年秋）。
// 底图：地图包/太真实了地图 中州大陆东部 0.7.12 20k.jpg，按 tools/conquest/sample_region.py 212 采样出地形；
// 沙漠压缩，河谷行省（曙光城、巨石城一带）放大三倍左右。城的位置按原图量出来再换算，河谷几座城照原图的方位摊开。
// 开局局面按原著第 428~442 章：猎鹰王国在军团支持下打到 9 号绿洲，金蜥、驼峰站在雄狮一边，新联盟也开进沙漠和军团、猎鹰开战。
import { ALLIANCE_GENERALS, ALLIANCE_ROSTER, BOULDER_ROSTER, LEGION_GENERALS, LEGION_ROSTER } from "./rosters";
import type { ConquestScenarioDef } from "./types";

export const FALCON_ROSTER = [
  "falcon_infantry", "falcon_royal_guard", "armed_pickup", "mortar_squad", "howitzer_100mm", "hyena_apc", "conqueror_5", "legion_quad_aa",
  "field_gun_155", "greyhound_recon", "conqueror_10",
];
// 雄狮王国：亚德的蜜獾复国军在雄狮境内重整，归雄狮王室调遣（第 428 章），这里并成一国
export const LION_ROSTER = [
  "lion_regulars", "honeybadger_restoration", "armed_pickup", "mortar_squad", "howitzer_100mm", "exo_infantry", "aa_quad_truck", "conqueror_10",
  "field_gun_155",
];
// 金蜥王国：商路上的绿洲王国，学院的护城河之一（第 419、477 章）
export const LIZARD_ROSTER = [
  "town_guard", "black_snake_merc", "armed_pickup", "mortar_squad", "exo_infantry", "howitzer_100mm", "aa_quad_truck",
  "field_gun_155", "enterprise_mercenary",
];
// 驼峰王国：佩特拉要塞的守备步兵和胸甲骑兵（第 438 章塞恩）
export const CAMEL_ROSTER = [
  "camel_garrison", "petra_cuirassier", "armed_pickup", "mortar_squad", "howitzer_100mm", "exo_infantry",
  "field_gun_155",
];

export const CONQUEST_212: ConquestScenarioDef = {
  id: "conquest-212",
  era: "212",
  title: "212 年 · 落霞风暴",
  subtitle: "落霞行省 · 9 号绿洲 · 河谷行省南部",
  chapterRef: "原著第 401~442 章 · 212 年秋",
  briefing:
    "212 年秋，猎鹰王国在军团的支持下向沙漠诸王全面开战（第 401 章）：3 号绿洲的蜜獾王国已经亡国，战火烧到了雄狮王国的 9 号绿洲，" +
    "猎鹰的五支万人队在丰饶之都三面集结（第 428、431 章）。金蜥和驼峰是雄狮的后台，名义上已经向猎鹰和军团宣战（第 421、428 章）。" +
    "东边的河谷行省，嚼骨部落灭亡后，新联盟以曙光城为首府（第 286、365 章）；它的骷髅兵团开进沙漠奔袭失落谷的军团机场，" +
    "又在丰饶之都和雄狮、蜜獾复国军并肩作战（第 439~442 章）。" +
    "和你打过仗的势力，占了首都灭掉它，或者拉成盟友，全部了结就能获胜；中立的势力会看形势对你宣战，也能谈停战、结盟。",
  cols: 46,
  rows: 30,
  terrain: [
    ".hh.................hh......hh................",
    "h.hh............h.............M..............h",
    "h....h.h......................................",
    "...hhhhhh......h.............h..Mh............",
    "...........hMh.h..............................",
    "...M.......MM.h................hMhM..........h",
    "..hM.........hh...............................",
    "............h.................hM.............h",
    "h............hh..............................h",
    ".............h.................Mh............h",
    "M............M................................",
    "..............................................",
    "h.............h...............................",
    ".............hM...............................",
    "h.................................hhh.........",
    "h................................hhhh.h.......",
    ".................................hh..........h",
    ".............h...................hhh........h.",
    "................................h.hhMhh.......",
    "............h...................hMhhhM........",
    "....................................hh........",
    "................................hh.MhMhhh.....",
    ".......h.h.......................hhMMhMMMM....",
    ".....h....h......................hMMhhh.......",
    "..........h......................hMMMMMh......",
    ".....hh.....................hh...MhM.hh.h.....",
    "h.......hh.......Mh.hMM...hhh...hh............",
    "hMh...........hMhMMM........hhhMh..hhMhhhhhhhh",
    "...MMM...hhhhMhhhMh.......~~~~~.hMh.Mh..hhhhMM",
    "...h......h.h..h.hMh..~~~~~~~~~...............",
  ],
  // 天水：从金蜥北边的山里流出来，经黎明城、天水市往东
  rivers: [[[30, 1], [34, 1], [36, 2], [39, 3], [42, 3], [44, 5], [45, 7]]],
  ruins: [
    { near: "第40千人队指挥所", radius: 1 },
    { near: "垃圾城", radius: 1 },
  ],
  cities: [
    // 猎鹰王国（2 号绿洲）和打下来的 3 号绿洲
    { col: 4, row: 16, label: "猎鹰城", owner: "falcon", tier: 4 },
    { col: 4, row: 11, label: "号角堡", owner: "falcon", tier: 2 },
    { col: 1, row: 8, label: "远西镇", owner: "falcon", tier: 1 },
    { col: 12, row: 16, label: "蜜獾城", owner: "falcon", tier: 3 },
    // 军团：比斯特镇的补给枢纽（第 489 章）、G40 防线（第 40 千人队，第 461~465 章）、9 号绿洲西南的军营（第 418 章）、失落谷机场（第 435 章），
    // 河谷行省还留着落叶营地和瑞谷（第 400、405 章）
    { col: 8, row: 13, label: "比斯特镇", owner: "legion", tier: 3 },
    { col: 15, row: 14, label: "G3阵地", owner: "legion", tier: 1 },
    { col: 15, row: 17, label: "第40千人队指挥所", owner: "legion", tier: 2 },
    { col: 15, row: 20, label: "G5阵地", owner: "legion", tier: 1 },
    { col: 19, row: 21, label: "9号绿洲军营", owner: "legion", tier: 1 },
    { col: 28, row: 25, label: "失落谷机场", owner: "legion", tier: 2 },
    { col: 33, row: 11, label: "落叶营地", owner: "legion", tier: 2 },
    { col: 32, row: 15, label: "瑞谷市", owner: "legion", tier: 3 },
    // 雄狮王国（9 号绿洲）
    { col: 23, row: 18, label: "雄狮城", owner: "lion", tier: 4 },
    { col: 20, row: 17, label: "丰饶之都", owner: "lion", tier: 3 },
    // 金蜥王国（8 号绿洲，三分镇在最南边，第 419 章）
    { col: 28, row: 2, label: "8号绿洲", owner: "goldlizard", tier: 3 },
    { col: 26, row: 4, label: "三分镇", owner: "goldlizard", tier: 1 },
    // 驼峰王国（4 号绿洲，王都骆驼城在海湾西南角，第 433 章）
    { col: 21, row: 29, label: "骆驼城", owner: "camel", tier: 4 },
    { col: 24, row: 28, label: "银月城", owner: "camel", tier: 3 },
    { col: 25, row: 26, label: "佩特拉要塞", owner: "camel", tier: 3 },
    // 新联盟
    { col: 38, row: 8, label: "曙光城", owner: "alliance", tier: 4 },
    { col: 39, row: 10, label: "404号避难所", owner: "alliance", tier: 2, shelter: true },
    { col: 37, row: 4, label: "黎明城", owner: "alliance", tier: 2 },
    // 巨石城
    { col: 37, row: 12, label: "巨石城", owner: "townguard", tier: 4 },
    { col: 40, row: 14, label: "清泉市", owner: "townguard", tier: 2 },
    // 无主的聚居地
    { col: 0, row: 23, label: "1号绿洲", owner: "neutral", tier: 2 },
    { col: 41, row: 4, label: "天水市", owner: "neutral", tier: 2 },
    { col: 43, row: 8, label: "红河镇", owner: "neutral", tier: 3 },
    { col: 42, row: 12, label: "垃圾城", owner: "neutral", tier: 3 },
    { col: 43, row: 1, label: "布格拉自由邦", owner: "neutral", tier: 2 },
  ],
  roads: [
    // 沙漠干道：猎鹰城往东北经比斯特、蜜獾城、G40 防线到丰饶之都、雄狮城，再往东北出沙漠到瑞谷、落叶营地、曙光城
    ["1号绿洲", "猎鹰城", "比斯特镇", "蜜獾城", "第40千人队指挥所", "丰饶之都", "雄狮城", [30, 17], "瑞谷市", "落叶营地", "巨石城", "曙光城"],
    ["远西镇", "号角堡", "猎鹰城"],
    ["号角堡", "比斯特镇"],
    ["G3阵地", "第40千人队指挥所", "G5阵地", "9号绿洲军营", "丰饶之都"],
    // 商路：布格拉自由邦的商队经金蜥往 9 号绿洲（第 419 章）
    ["布格拉自由邦", "天水市", "黎明城", [33, 3], "8号绿洲", "三分镇", [25, 10], "雄狮城"],
    ["黎明城", "曙光城", "404号避难所", "垃圾城"],
    ["曙光城", "红河镇", "天水市"],
    ["巨石城", "清泉市", "垃圾城"],
    // 南路：雄狮城往南经失落谷、佩特拉要塞到银月城、骆驼城
    ["雄狮城", "失落谷机场", "佩特拉要塞", "银月城", "骆驼城"],
  ],
  nations: [
    {
      id: "alliance",
      name: "新联盟",
      short: "联盟",
      blurb:
        "嚼骨部落灭亡后（第 365 章），新联盟以曙光城为首府（第 286 章），北边新建了黎明城（第 332 章），巨石城是邻居也是朋友（第 346 章）。" +
        "开局和雄狮结盟，和军团、猎鹰交战（第 439~442 章），河谷行省里就挨着军团的落叶营地和瑞谷；第四天灾阵亡后能从 404 号避难所的培养槽复活。",
      playable: true,
      stars: 2,
      capital: "曙光城",
      roster: ALLIANCE_ROSTER,
      generals: ALLIANCE_GENERALS,
      startFunds: { coins: 520, alloy: 120 },
      garrison: {
        曙光城: ["graycoat_infantry@chuguang", "graycoat_infantry@laobai", "alliance_tank_1@yeshi", "goblin_rocket@wenzi", "mortar_squad", "exo_infantry"],
        "404号避难所": ["graycoat_infantry@fangchang", "aa_quad_truck"],
        黎明城: ["scavenger_militia@kuangfeng", "graycoat_infantry", "armed_pickup"],
      },
    },
    {
      id: "falcon",
      name: "猎鹰王国",
      short: "猎鹰",
      blurb:
        "2 号绿洲的猎鹰王国，靠军团撑腰向沙漠诸王开战（第 401 章），一个月就从 3 号绿洲打到了 9 号绿洲（第 428 章）。" +
        "开局和军团结盟，正在围攻雄狮王国的丰饶之都；金蜥、驼峰送来了宣战报告却不敢出兵（第 428 章），新联盟倒是打了过来（第 442 章）。",
      playable: true,
      stars: 2,
      capital: "猎鹰城",
      roster: FALCON_ROSTER,
      generals: ["midar"],
      startFunds: { coins: 360, alloy: 70 },
      garrison: {
        猎鹰城: ["falcon_royal_guard@midar", "falcon_infantry", "falcon_infantry", "howitzer_100mm", "armed_pickup"],
        号角堡: ["falcon_infantry", "falcon_infantry"],
        远西镇: ["falcon_infantry"],
        蜜獾城: ["falcon_infantry", "falcon_infantry", "falcon_infantry", "mortar_squad", "hyena_apc"],
      },
    },
    {
      id: "legion",
      name: "东方军团",
      short: "军团",
      blurb:
        "格里芬把东方军团调到落霞行省支援猎鹰（第 400 章）：比斯特镇是修满工事的补给枢纽（第 487、489 章），第 40 千人队守着 G40 防线，" +
        "卓巴尔山脉以北的失落谷驻着一支万人队、修了机场（第 435 章），" +
        "河谷行省只留下落叶营地和瑞谷。兵多城多，但城散在各处，和猎鹰结盟，和雄狮、新联盟交战；金蜥、驼峰只是名义上宣战，没有出兵（第 428 章）。",
      playable: true,
      stars: 2,
      capital: "比斯特镇",
      roster: LEGION_ROSTER,
      generals: LEGION_GENERALS,
      startFunds: { coins: 520, alloy: 150 },
      garrison: {
        // 比斯特镇：修满工事的补给枢纽（第 487、489 章）
        比斯特镇: ["legion_decurion@griffin", "legion_clone", "legion_clone", "legion_clone", "conqueror_5", "hyena_apc", "howitzer_100mm", "legion_quad_aa"],
        第40千人队指挥所: ["legion_decurion@kewei", "legion_clone", "legion_clone", "legion_clone", "conqueror_5@stan", "mortar_squad"],
        G3阵地: ["legion_clone", "legion_clone", "mortar_squad"],
        G5阵地: ["legion_clone", "legion_clone", "mortar_squad"],
        "9号绿洲军营": ["legion_clone@soft", "legion_clone", "legion_clone", "howitzer_100mm"],
        // 失落谷驻着至少一支万人队（第 435 章）
        失落谷机场: ["legion_decurion@mcclen", "legion_clone", "legion_clone", "conqueror_5", "mortar_squad", "legion_quad_aa"],
        落叶营地: ["legion_clone", "legion_clone"],
        瑞谷市: ["legion_decurion", "legion_clone", "mortar_squad"],
      },
    },
    {
      id: "lion",
      name: "雄狮王国",
      short: "雄狮",
      blurb:
        "9 号绿洲的雄狮王国，丰饶之都的环形河堤上架满了炮，和上百公里外的王都互成犄角（第 431 章）；" +
        "蜜獾王国的亚德带着复国军在雄狮境内重整（第 428 章）。开局两面受敌，盟友金蜥、驼峰宣了战却迟迟不敢出兵，只能独自支撑（第 419、428 章）。",
      playable: true,
      stars: 3,
      capital: "雄狮城",
      roster: LION_ROSTER,
      generals: ["yade"],
      startFunds: { coins: 520, alloy: 90 },
      garrison: {
        丰饶之都: ["lion_regulars", "lion_regulars", "lion_regulars", "lion_regulars", "howitzer_100mm", "howitzer_100mm", "mortar_squad", "aa_quad_truck"],
        // 王都和丰饶之都互成犄角（第 431 章），盟友不出兵，王都的守军自己顶着
        雄狮城: ["lion_regulars", "lion_regulars", "lion_regulars", "lion_regulars", "honeybadger_restoration@yade", "honeybadger_restoration", "conqueror_10", "howitzer_100mm", "mortar_squad", "armed_pickup"],
      },
    },
    {
      id: "goldlizard",
      name: "金蜥王国",
      short: "金蜥",
      blurb:
        "8 号绿洲的金蜥王国，落霞行省东北角，再往北就出了沙漠（第 418 章）；布格拉自由邦往 9 号绿洲的商队从境内经过（第 419 章）。" +
        "名义上向猎鹰和军团宣了战，却没出兵，还默许布格拉自由邦的补给从境内送往猎鹰前线（第 419~421、428 章）：开局和猎鹰、军团不交战。",
      playable: true,
      stars: 3,
      capital: "8号绿洲",
      roster: LIZARD_ROSTER,
      generals: [],
      startFunds: { coins: 400, alloy: 60 },
      garrison: {
        "8号绿洲": ["town_guard", "town_guard", "black_snake_merc", "armed_pickup", "mortar_squad"],
        三分镇: ["town_guard"],
      },
    },
    {
      id: "camel",
      name: "驼峰王国",
      short: "驼峰",
      blurb:
        "4 号绿洲的驼峰王国，王都骆驼城在海湾西南角，佩特拉要塞坐落在绿洲外面（第 433、486 章）。" +
        "和金蜥一样是雄狮名义上的盟友，宣了战却不敢出兵（第 428 章），开局和猎鹰、军团不交战；北边的失落谷就是军团的机场。",
      playable: true,
      stars: 2,
      capital: "骆驼城",
      roster: CAMEL_ROSTER,
      generals: ["saien"],
      startFunds: { coins: 340, alloy: 60 },
      garrison: {
        骆驼城: ["camel_garrison", "camel_garrison", "petra_cuirassier", "mortar_squad"],
        佩特拉要塞: ["camel_garrison@saien", "camel_garrison", "petra_cuirassier", "howitzer_100mm"],
        银月城: ["camel_garrison", "armed_pickup"],
      },
    },
    {
      id: "townguard",
      name: "巨石城",
      short: "巨石",
      blurb: "清泉市的商贸重镇，新联盟的邻居和朋友（第 346 章），联盟的零件、尼龙制品都卖到这里（第 315、343 章）。钱多，没有将领。",
      playable: true,
      stars: 2,
      capital: "巨石城",
      roster: BOULDER_ROSTER,
      generals: [],
      startFunds: { coins: 560, alloy: 110 },
      garrison: {
        巨石城: ["black_snake_merc", "town_guard", "town_guard", "boulder_exo_militia", "mortar_squad"],
        清泉市: ["town_guard", "armed_pickup"],
      },
    },
  ],
  // 原著第 428 章：猎鹰、军团打雄狮；金蜥、驼峰的宣战报告都已送出，却迟迟不敢出兵（第 419、428 章），所以开局不算交战，只挂着和雄狮的盟约；
  // 第 439 章新联盟的骷髅兵团奔袭失落谷的军团机场，第 442 章在丰饶之都和猎鹰交手（年底和军团停火，第 495 章）
  wars: [
    ["alliance", "legion"],
    ["alliance", "falcon"],
    ["falcon", "lion"],
    ["legion", "lion"],
  ],
  alliances: [
    ["falcon", "legion"],
    ["alliance", "lion"],
    ["lion", "goldlizard"],
    ["lion", "camel"],
  ],
  mapArtOrder: 9,
};
