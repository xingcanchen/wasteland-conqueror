import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 180~183 章：211 年冬。玩家们连着几天在花园街地铁站清啃食者，要打通去 117 号避难所的路。
// 巨石城的黑蛇佣兵团（团长普里特，十三人）趁萌新们吃午饭时偷袭，街上躺了十五具尸体；A、B 两队八人
// 跟着团长下了隧道，C 队沿街布防，狙击手卡尔在八百米外一栋半坍塌的楼上（180~181）。楚光把他们全标成红名：
// 一个人头 200 银、200 贡献，一百多人接了任务（181）。牛马小队摸进卡尔的楼，老白捏碎了他的手腕；
// 夜十拿缴获的狙击枪从十九楼打 C 队；玩家封烟、扔土手雷冲街，C 队的朗伯特逃进站台，被躲在车厢里的
// 蚊子一钢筋砸倒；隧道里 B 队的杰里守着唯一的掩体（一段楼梯），老白拿着楚光给的氮气锤顶住火力，楚光一枪高斯步枪
// 打掉火箭筒手，哨声一响刺刀冲锋，杰里投降（182）。普里特在 117 号避难所里看见那枚长钉，也出来投降了（183）。
// 西边是玩家赶来的路，北面是卡尔的楼和玩家借来打狙的十九层高楼，东边是地铁站入口，往下是隧道。
const MAP = [
  "uu.uu.uuu.uuu.uu", // 0
  ".u..CuuuuC.u..u.", // 1
  "..u.Cu..uC.uu..u", // 2 十九层的高楼(4,2)、卡尔的楼(9,2)
  ".u...u..u..u.u..", // 3
  "u..u...u...u..u.", // 4
  "RRRRRRRRRRRRRRRR", // 5 花园街
  ".u..u..u...uC.u.", // 6 地铁站入口(12,6)
  "u..u..u..u.uuuuu", // 7 站台
  ".uu..u..u.uCuCuu", // 8 废弃车厢(11,8)、隧道旁的楼梯(13,8)
  "u..u..u..uuuuuuS", // 9 117 号避难所入口(15,9)
  ".u..u..uu.uuuuuu", // 10
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", C: "city", R: "road", S: "shelter" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const SNIPER_NEST = ax(9, 2);
const HIGH_RISE = ax(4, 2);
const ENTRANCE = ax(12, 6);
const CAR = ax(11, 8);
const TUNNEL_COVER = ax(13, 8);
const VAULT = ax(15, 9);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 卡尔占着一栋半坍塌的沿街楼房架狙击枪，故意没清掉邻近楼层的啃食者，拿它们当盾牌（180、182）
  { ...site(9, 2, "半坍塌的沿街楼房", "raiders", true), ...noIncome },
  // 夜十抱着缴获的狙击枪趴在十九层的窗边：“地图距离800米”（182）
  { ...site(4, 2, "十九层的高楼", "alliance"), ...noIncome },
  // 花园街地铁站入口：C 小队的机枪在空旷的街道上织成一张死亡之网（182）
  { ...site(12, 6, "花园街地铁站入口", "raiders", true), ...noIncome },
  // 抛锚在站台旁的废弃车厢：蚊子、鼹鼠和萌新张海躲在里面，A、B 两队就从他们头皮边上走了过去（181）
  { ...site(11, 8, "站台旁的废弃车厢", "alliance"), ...noIncome },
  // 117 号避难所的入口在隧道中段，几乎没有掩体；隧道旁的楼梯是唯一能用的，B 小队守在这里（182）
  { ...site(13, 8, "隧道旁的楼梯", "raiders", true), ...noIncome },
  { ...site(15, 9, "117号避难所入口", "raiders", false, "shelter"), ...noIncome },
];
// 西边和北边的楼是玩家赶来的路；街东头、地铁站和隧道在佣兵手里
const startOwner = (col: number, row: number) => (col >= 10 && row >= 4 ? "raiders" : col >= 8 && row <= 3 ? "raiders" : "alliance");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const merc = (uid: string, col: number, row: number, vet: 0 | 1 | 2 = 1, hp = 1) => u(uid, "black_snake_merc", "raiders", col, row, undefined, hp, vet);

// 181：牛马小队在温室遗址吃干粮，看见悬赏就动身了；方长捡起机械复合弓：“狩猎要开始了。”
const FANGCHANG = "gs-fangchang";
const LAOBAI = "gs-laobai";
const YESHI = "gs-yeshi";
const ox = [
  u(FANGCHANG, "graycoat_infantry", "alliance", 6, 3, "fangchang"),
  u(LAOBAI, "graycoat_infantry", "alliance", 7, 2, "laobai"),
  u(YESHI, "graycoat_infantry", "alliance", 6, 1, "yeshi"),
  u("gs-kuangfeng", "graycoat_infantry", "alliance", 5, 3, "kuangfeng"),
];
// 181：接了红名悬赏的一百多名玩家从前哨基地赶来，拿着“开膛者”步枪、铁拳火箭筒和军团的刺刀
const HUNTERS = ["gs-p-1", "gs-p-2", "gs-p-3", "gs-p-4", "gs-p-5", "gs-p-6"];
const bounty = [[1, 4], [1, 6], [2, 5], [0, 5], [2, 7], [3, 4]].map(([c, r], i) => u(HUNTERS[i], "graycoat_infantry", "alliance", c, r));
// 181：躲在车厢里的三个敏捷系：蚊子、鼹鼠，还有捂着屁股止血的萌新张海
const WENZI = "gs-wenzi";
const MOLES = "gs-moles";
const hidden = [
  u(WENZI, "scavenger_militia", "alliance", 11, 8, "wenzi", 0.7),
  u(MOLES, "scavenger_militia", "alliance", 10, 8, "moles", 0.8),
];

// 黑蛇佣兵团十三人：卡尔在楼上，C 队四人守街口；普里特把 A 队另外三人留给杰里，自己一个人进了 117 号避难所（180~182）
const KARL = "gs-karl";
const sniper = [hold(merc(KARL, 9, 2, 2), 0), hold(u("gs-crawler-1", "crawler_swarm", "mutants", 9, 1), 1), hold(u("gs-crawler-2", "crawler_swarm", "mutants", 10, 2), 1)];
const LAMBERT = "gs-lambert";
const C_SQUAD = [LAMBERT, "gs-c-1", "gs-c-2", "gs-c-3"];
const cSquad = [hold(merc(LAMBERT, 12, 5, 2), 1, ENTRANCE), hold(merc(C_SQUAD[1], 11, 5), 1, ENTRANCE),
  hold(merc(C_SQUAD[2], 11, 6), 1, ENTRANCE), hold(merc(C_SQUAD[3], 13, 6), 1, ENTRANCE)];
const JERRY = "gs-jerry";
const B_SQUAD = [JERRY, "gs-b-1", "gs-b-2", "gs-b-3", "gs-a-1", "gs-a-2", "gs-a-3"];
const bSquad = [[13, 8], [14, 8], [13, 9], [14, 9], [14, 7], [12, 9], [15, 8]]
  .map(([c, r], i) => hold(merc(B_SQUAD[i], c, r, i === 0 ? 2 : 1), 1, TUNNEL_COVER));
// 182：楚光坐在一公里外的长椅上看无人机画面：“终于轮到我登场了。”
const CHUGUANG = "gs-chuguang";
const LATECOMERS = ["gs-p-7", "gs-p-8"];
const MERCS = [KARL, ...C_SQUAD, ...B_SQUAD];

export const STAGE_GARDEN_STREET_211: ScenarioDef = {
  ...blueprint212("all-211-gardenstreet"), width: 16, height: 11,
  // 清泉北郊五环线边缘的街区：借用断剑行动（117 号避难所一带）的雪地画面
  mapArtOrder: 3,
  hostileFactions: ["raiders", "mutants"],
  factionLabels: { raiders: "黑蛇佣兵团 · 普里特分队", mutants: "啃食者" },
  // 一场悬赏围剿：不征兵、不复活，敌人不造兵
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["fangchang", "laobai", "yeshi", "kuangfeng", "wenzi", "moles", "chuguang"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 16,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner),
  units: [...ox, ...bounty, ...hidden, ...sniper, ...cSquad, ...bSquad],
  objectives: [
    { id: "obj-gs-entrance", type: "capture", text: "冲过花园街，拿下地铁站入口", targetCoords: [ENTRANCE] },
    { id: "obj-gs-tunnel", type: "capture", text: "楚光登场之后，冲进隧道拿下杰里守着的楼梯", targetCoords: [TUNNEL_COVER],
      afterEventIds: ["evt-gs-tunnel"] },
    { id: "obj-gs-nest", type: "capture", text: "摸进卡尔的楼，拔掉狙击手", targetCoords: [SNIPER_NEST], optional: true },
    { id: "obj-gs-car", type: "survive", wholeBattle: true, text: "车厢里的蚊子和鼹鼠别被发现", targetCoords: [CAR], optional: true },
  ],
  introDialogues: [
    say("旁白", "211年冬，玩家们连着几天在花园街地铁站清啃食者，想打通去117号避难所的路。"),
    say("旁白", "巨石城的黑蛇佣兵团也接了117号的活。团长普里特趁萌新们吃午饭，带人偷袭了地铁站入口。"),
    say("旁白", "街上躺了十五具尸体。蚊子、鼹鼠和萌新张海躲进站台旁的车厢，佣兵从头皮边走过，下了隧道。"),
    say("旁白", "十几个玩家同时掉线。楚光在地图上扔了个任务标记，把无人机追踪到的佣兵全标成了红名。"),
    say("旁白", "【赏金任务：红名悬赏】一群无耻之徒偷袭并杀害了我们的同伴。每个目标200银币、200贡献。"),
    say("yeshi", "卧槽，方长！你快看VM！"),
    say("旁白", "方长从地上起身，捡起靠在墙边的机械复合弓，勾住弓弦轻轻扯了下。"),
    say("fangchang", "狩猎要开始了。"),
  ],
  victoryDialogues: [
    say("旁白", "巨石城之声插播新闻：黑蛇佣兵团在清泉北郊执行任务途中，被人海淹没。"),
    say("旁白", "双尾鼠酒馆里押了黑蛇全员无伤的赌徒们骂成一片：“连一群乞丐都打不过！”"),
    say("旁白", "117号避难所的大门前，楚光把一枚高斯步枪的长钉放在投降的杰里手上。"),
    say("chuguang", "你去告诉他：双手抱头自己从里面滚出来，我会留他一条狗命。"),
    say("旁白", "躲在117号里的普里特透过摄像头看见那枚长钉，没犹豫多久就出来投降了。"),
    say("普里特", "雇主委托我们寻找一支黑色的手提箱，说是在117号避难所的管理者办公室。"),
    say("旁白", "中间人是海盗湾酒馆的老板白鲨。"),
    say("chuguang", "我自然会找到他。"),
    say("旁白", "黑蛇佣兵团十三人里，只有四人被俘。玩家这边不算被偷袭的萌新，伤亡17人。"),
  ],
  events: [
    // 182：C 小队已经接敌；卡尔在楼上一枪一个，扛火箭筒的幸存者后脑勺爆开一串血雾
    {
      id: "evt-gs-street", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "空旷的花园街上，黑蛇C小队的机枪织成了一张死亡之网。"),
        say("旁白", "八百米外的楼上，狙击手卡尔一枪一个。"),
        { ...say("卡尔", "这群杀不完的老鼠……到底还有多少只！"), ifAlive: [KARL] },
        say("旁白", "可密集的火力吓不住领赏赶来的上百名玩家。队友在身旁倒下，后面的人照样往前冲。"),
      ],
    },
    // 182：玩家用磷、硝酸钾和白糖做的土制烟雾弹封烟，扔黑火药土手雷；C 小队的防线一撤再撤
    {
      id: "evt-gs-smoke", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "玩家们甩出磷、硝酸钾和白糖做的土制烟雾弹封烟，再扔黑火药土手雷，C小队一撤再撤。"),
        say("旁白", "“妈的，他们到底还有多少人！”“再这么打下去，老子的子弹都要打没了！”"),
      ],
      bombard: { coords: [], damage: 20, targetUnitUids: C_SQUAD },
    },
    // 182：卡尔下楼转移，冷箭、手雷；老白穿着楚光用过的盔甲走进烟雾，捏碎了他的手腕
    {
      id: "evt-gs-nest", trigger: "capture", coord: SNIPER_NEST,
      dialogues: [
        say("旁白", "牛马小队摸进了楼。卡尔握着手枪下楼转移，一支冷箭贴着头顶飞过，钉在身后的墙上。"),
        say("旁白", "“这都什么年代了，还有人用弓箭？”话没说完，身后的手雷就炸了。"),
        { ...say("旁白", "烟雾中走来一个人。卡尔连开数枪，子弹只在胸甲上擦出一串火花，手腕随即被捏碎。"), ifAlive: [LAOBAI] },
        { ...say("laobai", "我靠，这盔甲也太好用了！"), ifAlive: [LAOBAI] },
        { ...say("yeshi", "我靠，这狙击枪也太帅了！"), ifAlive: [YESHI] },
        { ...say("yeshi", "我决定了，以后就叫它大炮！"), ifAlive: [YESHI] },
        { ...say("fangchang", "你特么能不能取个稍微不那么土的名字。"), ifAlive: [FANGCHANG, YESHI] },
      ],
      surrenderUnitUids: [KARL],
      surrenderLog: "狙击手卡尔被捏碎手腕，成了俘虏",
    },
    // 182：夜十抱着缴获的狙击枪，从十九楼打八百米外的街口
    {
      id: "evt-gs-dapao", trigger: "turn", afterEventIds: ["evt-gs-nest"],
      dialogues: [
        { ...say("fangchang", "地图距离800米，我们现在位于19层。队里最早拉上大栓的兄弟，看你的了。"), ifAlive: [FANGCHANG] },
        { ...say("yeshi", "有点远，角度不太OK……不过问题应该不大。"), ifAlive: [YESHI] },
        say("旁白", "远处狙击枪响，街口机枪手旁的佣兵胸口飚起一串血雾。紧接着，两发火箭弹落在机枪阵地上。"),
      ],
      bombard: { coords: [], damage: 90, targetUnitUids: [C_SQUAD[1], LAMBERT] },
    },
    // 182：地表阵地失守，朗伯特翻身跳进站台的车厢，身后一道劲风——蚊子拎着钢筋把他砸晕（成了俘虏）
    {
      id: "evt-gs-entrance", trigger: "capture", coord: ENTRANCE,
      dialogues: [
        say("旁白", "地表阵地失守。C小队的朗伯特连滚带爬逃进站台，翻身跳进车厢，架起了步枪。"),
        { ...say("旁白", "身后一道劲风——躲在车厢里的蚊子拎着钢筋，一下把他砸晕了过去。"), ifAlive: [WENZI] },
        { ...say("旁白", "身后一道劲风——躲在车厢里的玩家拎着钢筋，一下把他砸晕了过去。"), ifDead: [WENZI] },
        { ...say("wenzi", "哈哈哈！回本了，回本了！"), ifAlive: [WENZI] },
        { ...say("moles", "这步枪帅啊……"), ifAlive: [MOLES] },
        say("旁白", "一公里外，穿着外骨骼的楚光看着无人机画面，伸手握住了靠在一旁的战锤。"),
        say("chuguang", "终于轮到我登场了。"),
      ],
      surrenderUnitUids: [LAMBERT],
      surrenderLog: "朗伯特被一钢筋砸晕，成了俘虏",
      // 地铁站拿下来了，后面接了悬赏的玩家还在不断赶到
      spawnUnits: [u(CHUGUANG, "graycoat_infantry", "alliance", 9, 6, "chuguang"),
        ...LATECOMERS.map((uid, i) => u(uid, "graycoat_infantry", "alliance", [8, 10][i], 6))],
    },
    // 182：隧道里，老白拿着楚光交给他的氮气锤顶住火力；楚光一枪高斯步枪打掉火箭筒手，哨声冲锋
    {
      id: "evt-gs-tunnel", trigger: "turn", afterEventIds: ["evt-gs-entrance"],
      dialogues: [
        say("旁白", "普里特独自进了117号。隧道里，B小队的杰里守着唯一的掩体：一段楼梯。没有增援。"),
        { ...say("旁白", "老白拎着楚光刚交给他的氮气锤走进隧道。数百发子弹打在他身前，像打在一堵看不见的墙上。"), ifAlive: [LAOBAI] },
        { ...say("旁白", "楚光拎着战锤走进隧道。数百发子弹打在他身前，像打在一堵看不见的墙上。"), ifDead: [LAOBAI] },
        { ...say("laobai", "卧槽！这锤子也太牛批了！你们就这点能耐？是没吃午饭吗？"), ifAlive: [LAOBAI] },
        say("旁白", "火箭筒手还没扣下扳机，就被楚光一发威力堪比炮弹的长钉打飞了——高斯步枪！"),
        say("旁白", "刺耳的哨声响彻隧道，玩家们端着刺刀冲锋：“杀啊！”“乌拉！”“为了管理者大人！”"),
      ],
      bombard: { coords: [], damage: 400, targetUnitUids: [B_SQUAD[1]] },
    },
    // 182：一名佣兵刚拔出匕首就被刺刀戳成筛子；杰里丢掉武器：“快住手！我们投降！”
    {
      id: "evt-gs-surrender", trigger: "capture", coord: TUNNEL_COVER, afterEventIds: ["evt-gs-tunnel"],
      dialogues: [
        say("旁白", "短兵相接。一名佣兵刚拔出匕首，就被无数把捅来的刺刀戳成了筛子。"),
        { ...say("旁白", "杰里疯了似的丢掉手中的武器，双手举过头顶，跪在了地上。"), ifAlive: [JERRY] },
        { ...say("杰里", "快住手！我们投降！"), ifAlive: [JERRY] },
        { ...say("旁白", "剩下的佣兵疯了似的丢掉武器，双手举过头顶，跪在了地上求饶。"), ifDead: [JERRY] },
      ],
      surrenderFactions: ["raiders"],
    },
  ],
};

export const GARDEN_STREET_UIDS = { FANGCHANG, LAOBAI, YESHI, WENZI, MOLES, KARL, LAMBERT, JERRY, C_SQUAD, B_SQUAD, CHUGUANG, HUNTERS, LATECOMERS, MERCS };
export const GARDEN_STREET_COORDS = { SNIPER_NEST, HIGH_RISE, ENTRANCE, CAR, TUNNEL_COVER, VAULT };
