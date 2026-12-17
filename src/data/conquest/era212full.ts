// 212 年 · 全大陆：从落霞行省到云间行省、从彷徨沼泽到婆罗行省的整块大陆（212 年秋，原著第 401~442 章前后）。
// 底图：地图包/太真实了地图 中州大陆东部 0.7.12 20k.jpg，按 tools/conquest/sample_region.py 212full 采样出地形；
// 落霞、河谷两个主战场放大，彷徨沼泽、跃马、云间、百越压缩。城的位置按原图量出来再换算，河谷一带照原图的方位摊开。
// 落霞、河谷各国的开局兵力、外交照搬 212 年 · 落霞风暴（era212.ts，原著第 428~442 章）；外围几国按原著里它们第一次出场时的样子摆。
// 只放 212 年秋已经存在的地方：南群岛联邦、70 号避难所、薯条港（第 661、669 章）这些 213 年以后才出现的不放。
import { ALLIANCE_GENERALS, ALLIANCE_ROSTER, BOULDER_ROSTER, LEGION_GENERALS, LEGION_ROSTER } from "./rosters";
import { CAMEL_ROSTER, FALCON_ROSTER, LION_ROSTER, LIZARD_ROSTER } from "./era212";
import type { ConquestScenarioDef } from "./types";

// 企业：第 100 山地师和外包佣兵（第 733、737 章）；212 年已经有 G9 黑天鹅和云蜓扑翼机
const ENTERPRISE_ROSTER = [
  "enterprise_mercenary", "g9_blackswan", "armed_pickup", "mortar_squad", "howitzer_100mm", "alligator_apc", "cloudwing_gunship",
  "field_gun_155", "spg_155",
];
// 学院：阿尔法特遣机动队、外骨骼和动力装甲、神经无人机（第 475、731 章）
const INSTITUTE_ROSTER = [
  "alpha_commando", "exo_infantry", "power_armor", "spider_drone", "mortar_squad", "howitzer_100mm", "aa_quad_truck", "field_gun_155",
];
// 火炬教会：纳果教徒、外骨骼渗透兵、菌毯卡车（第 728 章前后）
const TORCH_ROSTER = [
  "nago_zealot", "torch_exo_raider", "torch_mortar_exo", "armed_pickup", "mortar_squad", "zombie_mutant", "spore_launcher_truck",
  "inquisitor_executioner", "howitzer_100mm", "field_gun_155",
];
const MUTANT_ROSTER = [
  "mutant_goblin", "mutant_hunter", "mutant_gunner", "mutant_technical", "mutant_recoilless", "ironback_ape", "plague_monk", "mutant_cyborg",
];
// 西岚帝国：征召农奴兵团和皇帝直属的灰狼军（第 658、853 章）
const BORNEO_ROSTER = ["xilan_conscript", "graywolf_infantry", "armed_pickup", "mortar_squad", "howitzer_100mm", "field_gun_155"];
// 虎州、豹州的军阀：财大气粗，有装甲团（第 828、859 章）
const WARLORD_ROSTER = ["xilan_conscript", "armed_pickup", "mortar_squad", "hyena_apc", "scorpion_ifv", "howitzer_100mm", "conqueror_5"];
const RIVER_ROSTER = ["town_guard", "scavenger_militia", "armed_pickup", "mortar_squad", "howitzer_100mm", "exo_infantry", "field_gun_155"];

export const CONQUEST_212_FULL: ConquestScenarioDef = {
  id: "conquest-212-full",
  era: "212",
  title: "212 年 · 全大陆",
  subtitle: "落霞 · 河谷 · 跃马 · 云间 · 锦川 · 海涯 · 婆罗 · 彷徨沼泽",
  chapterRef: "原著第 401~442 章 · 212 年秋",
  briefing:
    "212 年秋，整块大陆。落霞行省里，猎鹰王国在军团的支持下打到了雄狮王国的 9 号绿洲，金蜥、驼峰站在雄狮一边（第 401、428 章）；" +
    "河谷行省的新联盟以曙光城为首府，骷髅兵团开进沙漠和军团、猎鹰开战（第 439~442 章）。" +
    "大陆的其他地方还没卷进来：东海岸云间行省的企业坐在理想城里（第 145 章），彷徨沼泽中央是学院（第 173 章），" +
    "海涯行省的火炬教会、十峰山的变种人、婆罗行省的西岚帝国和虎州、豹州的军阀各守一方，跃马行省的水坝城有几十万人口（第 528 章）。" +
    "和你打过仗的势力，占了首都灭掉它，或者拉成盟友，全部了结就能获胜；中立的势力会看形势对你宣战，也能谈停战、结盟。",
  cols: 76,
  rows: 49,
  terrain: [
    ".........f..fff..ff.......f................................~..........f.....",
    "..................f.f..f...............................~~~~..........f....~~",
    "...........ff...f...f.................................~~~~~...........f.~~~~",
    "...............f.f..f....f........................~~~~~~................~~~~",
    "..........f....f.........ff..f...............~~~.~~~.....................~~~",
    "...............f.f.......................~.~~.....f........f.............~~~",
    "..h.........f.....ff....f...f...........~~.....................f....f.....~~",
    "........f............f..f...hhfh.......~........f........................~~~",
    "....h....................hh....ff.....~~..f....f.....f...................f~~",
    "....hh........hhM....hh.................ff.....................f..........~~",
    "..........h.......................f...h............f............f....ff...~~",
    "............................f...........f..f......f..f.f..f..............~~~",
    ".........................................f........fff................f....~~",
    "...............................f.................ff......................~~~",
    "......h....................f..................f......f...................~~~",
    "......................................hh........................f.......~~~~",
    ".......................................fMh....f..........................~~~",
    ".......................................hhhh........hf....f..f..f........~~~~",
    ".................................h....f...h..hf....hMh......f...f........~~~",
    "...............................fh.....fhhhhhh...f....Mh.....f....f..hf..~~~~",
    ".............................h.Mf.....hMhh.hh.f..........ff.......f.fhh.~~~~",
    "...........................hMhM..h......hhf...f...fMfh.f..f..f..ff...M..~~~~",
    ".................................hh....fMM....hfh..f...hh.............hh.~~~",
    "..............................h.hhhh..f...f..hhMhhhf.hMh.....h.f...f..hf~~~~",
    "..............................hhMMMM..hMf..hM.fh.......f...f.hhf....f.f.~~~~",
    "................................MhM....Mhf..f.hMh...f......h..h...f.....~~~~",
    "............................hMMMM.....fMh...hfMh...........f..M.........~~~~",
    "..............................hMMMh..hMh....ffM...f...............f.....~~~~",
    "...............................hMhM...hMh.f............f....f...f...f...~~~~",
    ".....................h......hhM................hM...ffMMMMh..f......f..~~~~~",
    ".........h.........M.M..M...hhh......hhhhM...hhMMfh.M...h..............~~~~~",
    ".........h..h.....MMM...hhh.M..h.Mh.hMMfhhMhMMf.hMM...f....~..........~~~~~~",
    ".....~~~f.MhMMffMhh.Mh..~~.h.hM....hhMMfM..fMhh.f....~~~...~..........~~~~~~",
    "...~~~~..f....hffhhM...~~~~.hhhhMMhhMM..f........f.hf~~~~~~~~~~.....~~~~~~~~",
    "..~~~~~.....f....hhhh.~~~~~~.......ffhMhf..fh.......f~~~~~~~~~~~....~~~~~~~~",
    "~~~~~~~.....f.f.ff.hM.~~~~~.~~~...f...fh..f..f......~~~~~~~~~~~~...~~~~~~~~~",
    ".~~~~~~.......f........~~~~~~~~~~..fhh.fh........f.f~~~~~~~~~~~~~~.~~~~~~~~~",
    "~~~~~ff......ff....~~~~~~~~~.~~~...f..hf..ff.......~~~~~~~~~~~~~~~~~~~~~~~~~",
    ".~~~~........fhf...~~~~~~~~~~.~~~.f...ff.f.f.~~~~~.~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~.......f.f.f...~~~~~~~~~~~~~~~..f.f...~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~..f..f.......f~~~~~~~~~~~~~~~~ff.f.f~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~.f..f........~~~~~~~~~~~~~~~f~ff....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~..f....f..f~~~~~~~~~~~~~~~~~....~.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~..f.......~~~~~~~~~~~~~~~~~~.f.f..~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~.f......~~~~~~~~~~~~~~~~~~..~~f...~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~...f..~~~~~~~~~~~~~~~~~~~~......~.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~ff...f~~~~~~~~~~~~~~~~~~~~~.f.f...~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~....f.~~~~~~~~~~~~~~~~~~~~~~~~..f.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~......~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
  ],
  // 树林已经按行省画进地形（彷徨沼泽、云间、锦川、婆罗、百越多一些），随手撒的少一点
  scatter: { forest: 0.03, ruins: 0.02 },
  ruins: [
    { near: "第40千人队指挥所", radius: 1 },
    { near: "垃圾城", radius: 1 },
    { near: "尘埃镇", radius: 1 },
    { near: "府庄", radius: 1 },
    { near: "开拓城", radius: 1 },
  ],
  cities: [
    { col: 12, row: 20, label: "猎鹰城", owner: "falcon", tier: 4 },
    { col: 11, row: 17, label: "号角堡", owner: "falcon", tier: 2 },
    { col: 9, row: 15, label: "远西镇", owner: "falcon", tier: 1 },
    { col: 16, row: 20, label: "蜜獾城", owner: "falcon", tier: 3 },
    { col: 13, row: 17, label: "比斯特镇", owner: "legion", tier: 3 },
    { col: 18, row: 18, label: "G3阵地", owner: "legion", tier: 1 },
    { col: 18, row: 20, label: "第40千人队指挥所", owner: "legion", tier: 2 },
    { col: 18, row: 22, label: "G5阵地", owner: "legion", tier: 1 },
    { col: 20, row: 23, label: "9号绿洲军营", owner: "legion", tier: 1 },
    { col: 26, row: 28, label: "失落谷机场", owner: "legion", tier: 2 },
    { col: 28, row: 13, label: "落叶营地", owner: "legion", tier: 2 },
    { col: 27, row: 16, label: "瑞谷市", owner: "legion", tier: 3 },
    { col: 21, row: 20, label: "丰饶之都", owner: "lion", tier: 3 },
    { col: 23, row: 21, label: "雄狮城", owner: "lion", tier: 4 },
    { col: 24, row: 12, label: "8号绿洲", owner: "goldlizard", tier: 3 },
    { col: 23, row: 14, label: "三分镇", owner: "goldlizard", tier: 1 },
    { col: 21, row: 35, label: "骆驼城", owner: "camel", tier: 4 },
    { col: 22, row: 33, label: "银月城", owner: "camel", tier: 3 },
    { col: 23, row: 30, label: "佩特拉要塞", owner: "camel", tier: 3 },
    { col: 31, row: 14, label: "曙光城", owner: "alliance", tier: 4 },
    { col: 33, row: 15, label: "404号避难所", owner: "alliance", tier: 2, shelter: true },
    { col: 32, row: 11, label: "黎明城", owner: "alliance", tier: 2 },
    { col: 31, row: 17, label: "巨石城", owner: "townguard", tier: 4 },
    { col: 35, row: 18, label: "清泉市", owner: "townguard", tier: 2 },
    { col: 37, row: 14, label: "红河镇", owner: "redriver", tier: 3 },
    { col: 36, row: 12, label: "天水市", owner: "neutral", tier: 2 },
    { col: 37, row: 17, label: "垃圾城", owner: "neutral", tier: 3 },
    { col: 37, row: 9, label: "布格拉自由邦", owner: "neutral", tier: 2 },
    { col: 34, row: 9, label: "起源城", owner: "neutral", tier: 2 },
    { col: 10, row: 26, label: "1号绿洲", owner: "neutral", tier: 2 },
    { col: 5, row: 22, label: "开拓城", owner: "neutral", tier: 3 },
    { col: 43, row: 14, label: "水坝城", owner: "neutral", tier: 4 },
    { col: 72, row: 6, label: "理想城", owner: "enterprise", tier: 4 },
    { col: 69, row: 3, label: "云上市", owner: "enterprise", tier: 3 },
    { col: 69, row: 9, label: "云下市", owner: "enterprise", tier: 3 },
    { col: 19, row: 2, label: "学院", owner: "institute", tier: 4 },
    { col: 40, row: 26, label: "尘埃镇", owner: "neutral", tier: 1 },
    { col: 43, row: 27, label: "马夫镇", owner: "neutral", tier: 2 },
    { col: 44, row: 30, label: "府庄", owner: "neutral", tier: 1 },
    { col: 46, row: 29, label: "断刃山", owner: "mutants", tier: 2 },
    { col: 43, row: 32, label: "血山", owner: "mutants", tier: 3 },
    { col: 47, row: 32, label: "莱山市", owner: "torch", tier: 3 },
    { col: 45, row: 35, label: "广田市", owner: "torch", tier: 2 },
    { col: 47, row: 36, label: "海北市", owner: "torch", tier: 3 },
    { col: 11, row: 40, label: "天都", owner: "borneo", tier: 4 },
    { col: 9, row: 39, label: "阿卡勒县", owner: "borneo", tier: 2 },
    { col: 6, row: 41, label: "西帆港", owner: "borneo", tier: 3 },
    { col: 6, row: 38, label: "苏拉克县", owner: "borneo", tier: 1 },
    { col: 18, row: 37, label: "猛犸城", owner: "borneo", tier: 3 },
    { col: 13, row: 43, label: "白象城", owner: "borneo", tier: 3 },
    { col: 15, row: 46, label: "金加仑港", owner: "borneo", tier: 3 },
    { col: 16, row: 44, label: "白虎城", owner: "tiger", tier: 3 },
    { col: 12, row: 46, label: "豹州", owner: "panther", tier: 3 },
    { col: 11, row: 48, label: "米尔扬斯县", owner: "neutral", tier: 1 },
  ],
  roads: [
    // 沙漠干道：1 号绿洲往东经猎鹰城、比斯特镇、蜜獾城、G40 防线到丰饶之都、雄狮城，再往东北出沙漠到瑞谷、巨石城、曙光城
    ["1号绿洲", "猎鹰城", "比斯特镇", "蜜獾城", "第40千人队指挥所", "丰饶之都", "雄狮城", "瑞谷市", "巨石城", "曙光城", "黎明城"],
    ["开拓城", "远西镇", "号角堡", "猎鹰城"],
    ["号角堡", "比斯特镇"],
    ["G3阵地", "第40千人队指挥所", "G5阵地", "9号绿洲军营", "丰饶之都"],
    // 商路：布格拉自由邦的商队经金蜥往 9 号绿洲（第 419 章）
    ["布格拉自由邦", "天水市", "黎明城", "8号绿洲", "三分镇", "雄狮城"],
    ["起源城", "黎明城"],
    ["瑞谷市", "落叶营地", "曙光城", "404号避难所", "红河镇", "天水市"],
    ["巨石城", "清泉市", "垃圾城", "红河镇"],
    ["学院", [22, 6], "8号绿洲"],
    // 南路：雄狮城往南经失落谷、佩特拉要塞到银月城、骆驼城，再进婆罗行省
    ["雄狮城", "失落谷机场", "佩特拉要塞", "银月城", "骆驼城", "猛犸城", "天都", "阿卡勒县", "苏拉克县"],
    ["阿卡勒县", "西帆港"],
    ["天都", "白象城", "白虎城", "金加仑港"],
    ["白象城", "豹州", "米尔扬斯县"],
    // 东路：经跃马行省的水坝城到云间行省
    ["红河镇", "水坝城", [56, 11], "云下市", "理想城", "云上市"],
    // 清泉市往南到锦川、卫府平原和海涯
    ["清泉市", [37, 22], "尘埃镇", "马夫镇", "府庄", "血山", "广田市", "海北市"],
    ["府庄", "断刃山", "莱山市", "海北市"],
  ],
  nations: [
    {
      id: "alliance",
      name: "新联盟",
      short: "联盟",
      blurb:
        "嚼骨部落灭亡后（第 365 章），新联盟以曙光城为首府（第 286 章），北边新建了黎明城（第 332 章），巨石城是邻居也是朋友（第 346 章）。" +
        "开局和雄狮结盟，和军团、猎鹰交战（第 439~442 章）；大陆另一头的企业、学院还只是传闻。",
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
        "开局和军团结盟，正在围攻雄狮王国的丰饶之都，新联盟也打了过来（第 442 章）。",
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
        "卓巴尔山脉以北的失落谷驻着一支万人队、修了机场（第 435 章），河谷行省只留下落叶营地和瑞谷。和猎鹰结盟，和雄狮、新联盟交战。",
      playable: true,
      stars: 2,
      capital: "比斯特镇",
      roster: LEGION_ROSTER,
      generals: LEGION_GENERALS,
      startFunds: { coins: 520, alloy: 150 },
      garrison: {
        比斯特镇: ["legion_decurion@griffin", "legion_clone", "legion_clone", "legion_clone", "conqueror_5", "hyena_apc", "howitzer_100mm", "legion_quad_aa"],
        第40千人队指挥所: ["legion_decurion@kewei", "legion_clone", "legion_clone", "legion_clone", "conqueror_5@stan", "mortar_squad"],
        G3阵地: ["legion_clone", "legion_clone", "mortar_squad"],
        G5阵地: ["legion_clone", "legion_clone", "mortar_squad"],
        "9号绿洲军营": ["legion_clone@soft", "legion_clone", "legion_clone", "howitzer_100mm"],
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
        "蜜獾王国的亚德带着复国军在雄狮境内重整（第 428 章）。开局两面受敌，盟友金蜥、驼峰宣了战却迟迟不敢出兵（第 419、428 章）。",
      playable: true,
      stars: 3,
      capital: "雄狮城",
      roster: LION_ROSTER,
      generals: ["yade"],
      startFunds: { coins: 520, alloy: 90 },
      garrison: {
        丰饶之都: ["lion_regulars", "lion_regulars", "lion_regulars", "lion_regulars", "howitzer_100mm", "howitzer_100mm", "mortar_squad", "aa_quad_truck"],
        雄狮城: ["lion_regulars", "lion_regulars", "lion_regulars", "lion_regulars", "honeybadger_restoration@yade", "honeybadger_restoration", "conqueror_10", "howitzer_100mm", "mortar_squad", "armed_pickup"],
      },
    },
    {
      id: "goldlizard",
      name: "金蜥王国",
      short: "金蜥",
      blurb:
        "8 号绿洲的金蜥王国，落霞行省东北角，再往北翻过山就是学院所在的彷徨沼泽（第 418、432 章）。" +
        "名义上向猎鹰和军团宣了战，却没出兵（第 419~421、428 章）：开局和猎鹰、军团不交战。",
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
        "和金蜥一样是雄狮名义上的盟友，宣了战却不敢出兵（第 428 章）；北边的失落谷是军团的机场，南边隔着猛犸城就是婆罗行省。",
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
    {
      id: "redriver",
      name: "红河联盟",
      short: "红河",
      blurb: "红河镇改名红河联盟，不再用历史地名称呼自己（第 343 章）；7mm 转轮步枪的产地，和谁都做生意，后来也向新联盟示好（第 530 章）。",
      playable: true,
      stars: 1,
      capital: "红河镇",
      roster: RIVER_ROSTER,
      generals: ["haien"],
      startFunds: { coins: 320, alloy: 50 },
      garrison: {
        红河镇: ["town_guard@haien", "town_guard", "town_guard", "armed_pickup", "mortar_squad"],
      },
    },
    {
      id: "enterprise",
      name: "企业",
      short: "企业",
      blurb:
        "东海岸的大型幸存者据点，总部理想城坐落在云上市与云下市之间的工业区遗址、6 号避难所的上方（第 135、145 章）；" +
        "云上市、云下市周边的聚居地靠四通八达的商路和战前文明的遗产富得流油（第 363 章）。钱多兵精，离战场最远。",
      playable: true,
      stars: 3,
      capital: "理想城",
      roster: ENTERPRISE_ROSTER,
      earlyRoster: ["enterprise_mercenary"],
      generals: ["luyang", "aisi", "yunsong", "kangle", "suming", "liminghui", "linshangwen", "zhangruowen"],
      startFunds: { coins: 640, alloy: 160 },
      garrison: {
        理想城: ["g9_blackswan@luyang", "enterprise_mercenary", "enterprise_mercenary", "enterprise_mercenary", "cloudwing_gunship", "howitzer_100mm"],
        云上市: ["enterprise_mercenary@aisi", "enterprise_mercenary", "mortar_squad"],
        云下市: ["enterprise_mercenary", "enterprise_mercenary", "armed_pickup"],
      },
    },
    {
      id: "institute",
      name: "学院",
      short: "学院",
      blurb:
        "学院位于彷徨沼泽的中央，那里繁荣纪元之前是一片沙漠，之后被改造成了人造生态保护区（第 173 章）；" +
        "金蜥王国北边的群山就是它的屏障（第 432 章）。只有一座城，兵少而精。",
      playable: true,
      stars: 3,
      capital: "学院",
      roster: INSTITUTE_ROSTER,
      earlyRoster: ["alpha_commando", "spider_drone"],
      generals: ["fangfa", "zhenghao", "jiangxuezhou"],
      startFunds: { coins: 560, alloy: 150 },
      garrison: {
        学院: ["alpha_commando@fangfa", "alpha_commando", "power_armor", "exo_infantry", "exo_infantry", "howitzer_100mm", "aa_quad_truck"],
      },
    },
    {
      id: "torch",
      name: "火炬教会",
      short: "火炬",
      blurb:
        "火炬教会的领袖“圣子”出身 117 号避难所（第 292 章），教会的人从海涯行省一路追到锦河市（第 563 章）；" +
        "莱山是海涯行省的北门户（第 729 章）。和北边十峰山的变种人互相利用（第 728 章）。",
      playable: true,
      stars: 2,
      capital: "海北市",
      roster: TORCH_ROSTER,
      earlyRoster: ["nago_zealot"],
      generals: ["shengzi", "shouwang", "basijin"],
      startFunds: { coins: 380, alloy: 70 },
      garrison: {
        海北市: ["torch_exo_raider@shengzi", "nago_zealot", "nago_zealot", "torch_mortar_exo"],
        莱山市: ["nago_zealot", "torch_exo_raider", "spore_launcher_truck"],
        广田市: ["nago_zealot", "nago_zealot"],
      },
    },
    {
      id: "mutants",
      name: "十峰山变种人",
      short: "变种人",
      blurb: "十峰山上的变种人巢穴，血山上是索多的宫殿，断刃山是欧隆的地盘（第 738、743 章）。见谁打谁。",
      playable: false,
      stars: 3,
      capital: "血山",
      roster: MUTANT_ROSTER,
      earlyRoster: ["mutant_goblin", "mutant_gunner"],
      generals: ["gerui", "oulong", "suoduo"],
      startFunds: { coins: 260, alloy: 30 },
      alwaysHostile: true,
      garrison: {
        血山: ["mutant_hunter", "mutant_hunter", "mutant_gunner", "ironback_ape"],
        断刃山: ["mutant_goblin", "mutant_goblin", "mutant_hunter"],
      },
    },
    {
      id: "borneo",
      name: "西岚帝国",
      short: "西岚",
      blurb:
        "婆罗行省的西岚帝国，天都是皇帝的都城，农奴兵团人多、灰狼军是皇帝直属（第 658、853 章）。" +
        "原著第 658 章（213 年）写它已经一统婆罗行省；212 年秋的婆罗原著没有正面写，这里按 213 年的版图摆，虎州、豹州的军阀各自割据（第 785、828 章）。",
      playable: true,
      stars: 2,
      capital: "天都",
      roster: BORNEO_ROSTER,
      earlyRoster: ["xilan_conscript", "graywolf_infantry"],
      generals: ["abusaike"],
      startFunds: { coins: 480, alloy: 70 },
      garrison: {
        天都: ["graywolf_infantry", "graywolf_infantry", "xilan_conscript", "xilan_conscript", "howitzer_100mm"],
        西帆港: ["xilan_conscript", "xilan_conscript", "mortar_squad"],
        猛犸城: ["xilan_conscript", "xilan_conscript", "armed_pickup"],
        白象城: ["xilan_conscript", "xilan_conscript"],
        金加仑港: ["xilan_conscript", "mortar_squad"],
        阿卡勒县: ["xilan_conscript"],
        苏拉克县: ["xilan_conscript"],
      },
    },
    {
      id: "tiger",
      name: "虎州",
      short: "虎州",
      blurb: "白虎城是虎州最大的聚居地，有整个虎州最大的布市（第 785 章）；猛虎军的军阀财大气粗，有装甲团（第 828 章）。名义上服从西岚。",
      playable: true,
      stars: 1,
      capital: "白虎城",
      roster: WARLORD_ROSTER,
      earlyRoster: ["xilan_conscript"],
      generals: [],
      startFunds: { coins: 400, alloy: 80 },
      garrison: {
        白虎城: ["xilan_conscript", "xilan_conscript", "hyena_apc", "mortar_squad"],
      },
    },
    {
      id: "panther",
      name: "豹州",
      short: "豹州",
      blurb: "豹州的军阀和虎州一样有装甲团（第 859 章），名义上服从西岚，各管各的。",
      playable: true,
      stars: 1,
      capital: "豹州",
      roster: WARLORD_ROSTER,
      earlyRoster: ["xilan_conscript"],
      generals: [],
      startFunds: { coins: 360, alloy: 70 },
      garrison: {
        豹州: ["xilan_conscript", "xilan_conscript", "armed_pickup", "mortar_squad"],
      },
    },
  ],
  // 落霞、河谷照搬 212 年 · 落霞风暴（第 428~442 章）；其余各国开局中立，变种人见谁打谁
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
    // 虎州、豹州名义上服从西岚
    ["borneo", "tiger"],
    ["borneo", "panther"],
  ],
  mapArtOrder: 9,
};
