// 211 年 · 北郊初战：清泉市北郊到西洲、瑞谷、红河镇一带（原著第 69~227 章，211 年秋冬）。
// 底图：地图包/河谷行省中部地区.jpg，按 tools/conquest/sample_terrain.py 采样出地形，西部空旷的丘陵压缩、东南部城密的地方放大。
// 城的位置按原图量出来再换算（见 sample_terrain.py 的分段映射）；开局谁和谁打仗按原著 211 年冬的局面。
import { ALLIANCE_GENERALS, ALLIANCE_ROSTER, BOULDER_ROSTER, CHEWBONE_ROSTER, LEGION_GENERALS, LEGION_ROSTER } from "./rosters";
import type { ConquestScenarioDef } from "./types";

export const CONQUEST_211: ConquestScenarioDef = {
  id: "conquest-211",
  era: "211",
  title: "211 年 · 北郊初战",
  subtitle: "清泉市北郊 · 西洲 · 瑞谷 · 红河镇",
  chapterRef: "原著第 69~227 章 · 211 年秋冬",
  briefing:
    "211 年秋冬，军团远征军战败后的河谷行省一片混乱。404 号避难所刚在清泉市北郊站稳脚跟，血手氏族盘踞在湿地公园，" +
    "嚼骨部落的千人队从西洲南下，东方军团的残部守着瑞谷，清泉市的母巢里爬出一波又一波变异体；巨石城和红河镇在乱世里做着生意。" +
    "和你打过仗的势力，占了首都灭掉它，或者拉成盟友，全部了结就能获胜；中立的势力会看形势对你宣战，也能谈停战、结盟。",
  cols: 36,
  rows: 32,
  terrain: [
    "..........~~.~~~.~.~~~~~............",
    "...........~~~~~....~~~.~~..........",
    ".....................~Mhh~..........",
    "........hhMMhhhhh...MMhMh....~......",
    ".......hhh..hMMMhMhhhMhhMhh.hh.....~",
    "........hhMMMhhhhh.hMhhMMMMh.....hhh",
    "........hMMMMhhhMh.hhhMMMMMMhh..hhhh",
    "........hMMMhhhMh.hh.hMhhhh...hhhh..",
    "..........hhhMMMhhh..MMMhMhhh...hMhM",
    ".....hMhhMMMMMMhMhMh...hhhhM....Mhhh",
    ".....MhfffffMhhhMhh.MhMhhhhh......Mh",
    ".......hMMhfMff.f.fff.f.............",
    "......MMMMMffffffffff.f.............",
    ".....Mh..ffff.fff..ffff.............",
    "....MMh.f.f...........hMMMhMMMh.....",
    "...hh..MM....f.f.ff.f..f............",
    "....hMhMM..................fMMMhh.hM",
    "..hMM.Mhh.....~~....................",
    "...MM.Mh.......~.f..................",
    "..hMh.MM............................",
    "..hMMMMhM...........................",
    "..hh...MMMh.........................",
    "..hMMMh.............................",
    "..hhMM..............................",
    "MhMM..h.............................",
    "MMh.hh..............................",
    "MMMM.hMh............................",
    "..Mh.hh.............................",
    "...ffhhMh...........................",
    ".h.ff.MM............................",
    "..f.ffMh............................",
    "...ff.Mh............................",
  ],
  // 天水河：从西州北面流过，往东南拐到天水市北面
  rivers: [[[7, 0], [12, 0], [16, 0], [20, 0], [23, 1], [25, 2], [28, 3], [32, 3], [35, 3]]],
  ruins: [
    { near: "清泉市母巢", radius: 2 },
    { near: "76号街", radius: 1 },
    { near: "401号避难所", radius: 1 },
    { near: "清泉市产业集群", radius: 1 },
  ],
  cities: [
    // 嚼骨部落（牙氏族大本营在西洲，第 226 章）
    { col: 19, row: 1, label: "西洲市", owner: "raiders", tier: 4 },
    { col: 19, row: 4, label: "青石县", owner: "raiders", tier: 3 },
    { col: 18, row: 11, label: "远溪镇", owner: "raiders", tier: 2 },
    { col: 23, row: 12, label: "黑蛇营地", owner: "raiders", tier: 2 },
    { col: 24, row: 16, label: "超威电池厂", owner: "raiders", tier: 2 },
    { col: 19, row: 19, label: "117号避难所", owner: "raiders", tier: 3 },
    // 404 号避难所
    { col: 17, row: 17, label: "404号避难所", owner: "alliance", tier: 2, shelter: true },
    { col: 15, row: 15, label: "长久农庄", owner: "alliance", tier: 2 },
    { col: 14, row: 20, label: "贝特街", owner: "alliance", tier: 2 },
    // 血手氏族（第 89~95 章）
    { col: 12, row: 14, label: "废弃轮胎厂", owner: "bloodhand", tier: 2 },
    { col: 11, row: 17, label: "湿地公园", owner: "bloodhand", tier: 1 },
    // 巨石城
    { col: 15, row: 23, label: "巨石城", owner: "townguard", tier: 4 },
    { col: 20, row: 27, label: "清泉市产业集群", owner: "townguard", tier: 2 },
    // 清泉母巢
    { col: 18, row: 24, label: "清泉市母巢", owner: "mutants", tier: 3 },
    { col: 21, row: 24, label: "76号街", owner: "mutants", tier: 1 },
    { col: 22, row: 21, label: "401号避难所", owner: "mutants", tier: 2 },
    // 东方军团（瑞谷，瓦努斯千人队在榆木区，第 150 章）
    { col: 2, row: 30, label: "瑞谷市", owner: "legion", tier: 3 },
    { col: 3, row: 27, label: "落叶营地", owner: "legion", tier: 2 },
    { col: 6, row: 30, label: "卡亭驿站", owner: "legion", tier: 1 },
    { col: 10, row: 12, label: "榆木区军团营地", owner: "legion", tier: 1 },
    // 红河镇
    { col: 29, row: 12, label: "红河镇", owner: "redriver", tier: 3 },
    { col: 27, row: 15, label: "公路镇", owner: "redriver", tier: 1 },
    // 无主的聚居地
    { col: 29, row: 4, label: "天水市", owner: "neutral", tier: 3 },
    { col: 21, row: 15, label: "冬柳营地", owner: "neutral", tier: 1 },
    { col: 14, row: 9, label: "晨风社区", owner: "neutral", tier: 1 },
    { col: 16, row: 21, label: "花园街地铁站", owner: "neutral", tier: 1 },
    { col: 26, row: 19, label: "希望山合作社", owner: "neutral", tier: 1 },
    { col: 33, row: 19, label: "垃圾城", owner: "neutral", tier: 3 },
    { col: 32, row: 23, label: "废弃研究设施", owner: "neutral", tier: 2 },
    { col: 6, row: 23, label: "400号弹坑", owner: "neutral", tier: 1 },
  ],
  roads: [
    // 省际公路：瑞谷往东北翻过丘陵，经轮胎厂、长久农庄、404，往东过冬柳营地、电池厂、公路镇
    ["瑞谷市", "400号弹坑", [5, 18], [9, 14], "废弃轮胎厂", "长久农庄", "404号避难所", "冬柳营地", "超威电池厂", "公路镇", [34, 15]],
    ["瑞谷市", "落叶营地"],
    ["瑞谷市", "卡亭驿站"],
    // 北路：404 往北经远溪镇、青石县到西洲
    ["404号避难所", "远溪镇", "青石县", "西洲市"],
    ["天水市", "红河镇", "公路镇"],
    ["404号避难所", "117号避难所", "巨石城", "清泉市产业集群"],
    ["117号避难所", "清泉市母巢", "76号街", "401号避难所"],
    ["贝特街", "巨石城"],
    ["湿地公园", "贝特街"],
    ["黑蛇营地", "远溪镇"],
    ["黑蛇营地", "超威电池厂"],
    ["榆木区军团营地", "废弃轮胎厂"],
    ["晨风社区", "远溪镇"],
    ["超威电池厂", "希望山合作社", "垃圾城", "废弃研究设施"],
    ["404号避难所", "花园街地铁站"],
  ],
  nations: [
    {
      id: "alliance",
      name: "404号避难所",
      short: "404",
      blurb:
        "楚光的 404 号避难所刚在清泉市北郊站稳脚跟：北边的嚼骨部落、湿地公园的血手氏族、清泉市的母巢都在打它，榆木区还驻着军团的千人队。" +
        "第四天灾阵亡后能从避难所的培养槽复活。",
      playable: true,
      stars: 2,
      capital: "404号避难所",
      roster: ALLIANCE_ROSTER,
      generals: ALLIANCE_GENERALS,
      startFunds: { coins: 420, alloy: 80 },
      garrison: {
        "404号避难所": ["graycoat_infantry@chuguang", "graycoat_infantry@laobai", "goblin_rocket@wenzi", "scavenger_militia", "mortar_squad"],
        长久农庄: ["scavenger_militia@fangchang", "armed_pickup@yeshi", "graycoat_infantry"],
        贝特街: ["scavenger_militia@kuangfeng", "armed_pickup"],
      },
    },
    {
      id: "raiders",
      name: "嚼骨部落",
      short: "嚼骨",
      blurb:
        "军团远征军战败后在河谷行省崛起的掠夺者部落（第 191 章）。牙氏族的大本营在西洲市，狮牙的千人队修到了远溪镇，黑蛇的人占着 117 号避难所。" +
        "兵多城多，开局最强。",
      playable: true,
      stars: 1,
      capital: "西洲市",
      roster: CHEWBONE_ROSTER,
      generals: ["heishe", "ka", "wedes", "shiya", "boni", "jinya", "tieya", "xiongya", "dilong", "tumen"],
      startFunds: { coins: 360, alloy: 60 },
      garrison: {
        西洲市: ["black_snake_merc", "raider_mob", "mortar_squad"],
        青石县: ["raider_mob@wedes", "raider_mob"],
        远溪镇: ["raider_mob@shiya", "raider_mob"],
        黑蛇营地: ["black_snake_merc@heishe", "armed_pickup"],
        超威电池厂: ["raider_mob"],
        "117号避难所": ["raider_mob@ka", "raider_mob"],
      },
    },
    {
      id: "legion",
      name: "东方军团远征军",
      short: "军团",
      blurb:
        "远征战败后留在河谷行省的东方军团残部：瓦努斯的千人队驻在榆木区，后来和 404 交过手（第 150~155 章），大本营在西南的瑞谷。" +
        "开局谁也不打，往哪儿扩张自己定；克隆人步兵便宜量大，升到下一代就有征服者坦克、格里芬和麦克伦。",
      playable: true,
      stars: 2,
      capital: "瑞谷市",
      roster: LEGION_ROSTER,
      generals: LEGION_GENERALS,
      startFunds: { coins: 300, alloy: 80 },
      garrison: {
        瑞谷市: ["legion_decurion", "legion_clone", "legion_clone"],
        落叶营地: ["legion_clone", "mortar_squad"],
        卡亭驿站: ["legion_clone"],
        榆木区军团营地: ["legion_decurion", "legion_clone", "legion_clone"],
      },
    },
    {
      id: "townguard",
      name: "巨石城",
      short: "巨石",
      blurb:
        "清泉市最大的幸存者聚居地，筹码在整个北郊通行，商队和黑蛇佣兵团都从这里出发（第 4、181 章）。" +
        "开局只和打劫商队的血手氏族交战，钱最多，但没有将领；要扩张得自己宣战。",
      playable: true,
      stars: 2,
      capital: "巨石城",
      roster: BOULDER_ROSTER,
      generals: [],
      startFunds: { coins: 520, alloy: 100 },
      garrison: {
        巨石城: ["black_snake_merc", "black_snake_merc", "town_guard", "town_guard", "mortar_squad"],
        清泉市产业集群: ["town_guard", "armed_pickup"],
      },
    },
    {
      id: "bloodhand",
      name: "血手氏族",
      short: "血手",
      blurb: "211 年秋盘踞在湿地公园和废弃轮胎厂的掠夺者，大酋长“熊”骑着重甲犀牛（第 89~95 章）。",
      playable: false,
      stars: 3,
      capital: "废弃轮胎厂",
      roster: ["raider_mob", "bloodhand_rhino", "armed_pickup", "mortar_squad", "howitzer_100mm", "slum_gang_gunmen", "conqueror_5", "field_gun_155"],
      generals: ["xiong", "huan"],
      startFunds: { coins: 160, alloy: 20 },
      garrison: {
        废弃轮胎厂: ["bloodhand_rhino@xiong", "raider_mob", "raider_mob"],
        湿地公园: ["raider_mob@huan", "raider_mob"],
      },
    },
    {
      id: "mutants",
      name: "清泉母巢",
      short: "母巢",
      blurb: "清泉市废墟里的变异体母巢，啃食者和绿皮猎手一波接一波，和谁都是死敌。",
      playable: false,
      stars: 3,
      capital: "清泉市母巢",
      roster: ["crawler_swarm", "mutant_hunter", "stitched_behemoth", "ironback_ape", "vault79_tarantula", "mold_tyrant", "mold_deathclaw", "rotten_knight"],
      generals: [],
      startFunds: { coins: 200, alloy: 0 },
      alwaysHostile: true,
      garrison: {
        清泉市母巢: ["mutant_hunter", "mutant_hunter", "crawler_swarm", "crawler_swarm", "crawler_swarm"],
        "76号街": ["mutant_hunter", "crawler_swarm"],
        "401号避难所": ["crawler_swarm", "crawler_swarm"],
      },
    },
    {
      id: "redriver",
      name: "红河镇",
      short: "红河",
      blurb: "离北郊不到一百公里的商贸重镇，7mm 转轮步枪的产地，和谁都做生意（第 44~45 章）。",
      playable: false,
      stars: 2,
      capital: "红河镇",
      roster: ["town_guard", "scavenger_militia", "armed_pickup", "mortar_squad", "howitzer_100mm", "exo_infantry", "field_gun_155"],
      generals: ["haien"],
      startFunds: { coins: 260, alloy: 40 },
      garrison: {
        红河镇: ["town_guard@haien", "town_guard", "armed_pickup", "mortar_squad"],
        公路镇: ["town_guard"],
      },
    },
  ],
  // 原著里 404 先打血手（第 89~95 章）、再在榆木区碰上军团（第 150~155 章）、冬天和黑蛇、嚼骨开战（第 197~227 章）。
  // 开局只放血手和嚼骨两条战线，军团开局中立，电脑看形势再宣战（大多在十回合前后），免得 404 一开局就四面挨打。
  wars: [
    ["alliance", "raiders"],
    ["alliance", "bloodhand"],
    ["bloodhand", "townguard"],
  ],
  // 原著里 404 和血手、嚼骨都打到对方覆灭为止（第 95 章血手、第 227 章嚼骨），不讲和
  feuds: [
    ["alliance", "raiders"],
    ["alliance", "bloodhand"],
  ],
  mapArtOrder: 1,
};
