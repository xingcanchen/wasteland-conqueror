import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 310~313 章：212 年四月初，青石县一个上午就打了下来（306~310）。当天下午，燃烧兵团近百人和只招到二十人的白银兵团
// 赶到县城以北约十公里的松林峪，在南坡高地挖战壕，阻击嚼骨部落的援军（310~311）。
// 狮牙帐下的百夫长铁牙带着从西洲请来的五百增援直线穿过松林：夜十一枪打中他的大腿，
// 七十多支自动步枪和二十多挺轻机枪齐射，垃圾君在林子里截杀，逃进松林的不足三成（311）。
// 金牙大怒，千夫长熊牙请战“只需十日”（311）。玩家连夜在战壕里挖出松木加固的防炮洞。
// 第二天清晨：二十来发 100mm 炮弹之后，一支百人队分左中右三个梯队冲坡；熊牙又让迫击炮不分敌我地轰南坡；
// 蚊子呼叫停在青石县北郊的地精兵团，五十枚 130mm 火箭弹砸在北坡上。熊牙打绿色信号弹收兵，后撤五公里（313）。
// 地形和「永不撤退 · 松林峪大捷」是同一处；这时候是四月，战壕才挖了一半，没有拒马也没有后方的炮兵阵地。
// 老玩家和硬核档：两翼各有人绕过高地直奔身后的山路口；火箭弹之后，下山接应的百人队守在松林中段，也要打垮。
const MAP = [
  "MF.F.u.FRF.u.F.M", // 0
  "F.F..F.FCF.F..FF", // 1 北侧高地(8,1)：第二天熊牙站在这儿拿望远镜看
  ".F.FF.F.R.FF.F.F", // 2
  "FF.F.FF.R.F.FF.F", // 3 松林
  "F.FF.F.FRF.FF.FF", // 4
  ".FF.FF.FR.FF.F.F", // 5
  "F..F..F.R.F..F..", // 6 山脚：松林的边缘
  "M...u..uCu..u..M", // 7 南坡高地(8,7)：刚开挖的战壕；(4,7) 是拐上山的公路残骸
  "MM..u...R..u..MM", // 8
  "F.F.....R....F.F", // 9
  "FF.F...RCR..F.FF", // 10 山路口(8,10)：两辆轻型卡车和弹药
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const HEIGHTS = ax(8, 7);
const NORTH = ax(8, 1);
const ROADHEAD = ax(8, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const trench = { structure: { kind: "trench" as const, faction: "alliance" as const } };
// 白银兵团和借来的一半弟兄一下午挖出来的那一段：高地顶上和左右各一格
const TRENCH_COLS = [7, 9];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 7, "南坡高地 · 刚开挖的战壕", "alliance", true), ...noIncome, ...trench },
  ...TRENCH_COLS.map((col): GridBrush => ({ col, row: 7, terrain: "ruins", ...trench })),
  // 任务给的增援：两辆轻型卡车和弹药，停在通往青石县的山路口（310）
  { ...site(8, 10, "山路口 · 补给卡车", "alliance", true), ...noIncome },
  // 第二天熊牙和参谋图门拿着望远镜站的地方，迫击炮队也架在这儿（313）
  { ...site(8, 1, "北侧高地", "raiders"), ...noIncome },
];
// 南坡和它背后归我们；松林和北坡是西洲那边的来路
const startOwner = (_col: number, row: number) => (row >= 7 ? "alliance" : "raiders");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const charge = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: HEIGHTS } });
// 战线宽近一公里，只有十支小队：两翼是空的。绕过高地的人直奔身后的山路口
const flank = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: ROADHEAD } });
const tough = <T extends object>(v: T) => ({ ...v, morale: "high" as const });
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);

const LAOBAI = "sp-laobai";
const FANGCHANG = "sp-fangchang";
const YESHI = "sp-yeshi";
const KUANGFENG = "sp-kuangfeng";
const LAJI = "sp-lajijun";
const WENZI = "sp-wenzi";
const SILVER = "sp-silver";
// 燃烧兵团近百人分成十支小队，散在近一公里宽的战线上；二十多挺轻机枪架在坡顶（311）
const burning = [
  // 戒烟扶着机枪守在高地顶上（313）
  u("sp-jieyan", "exo_infantry", "alliance", 8, 7, undefined, 1, 2),
  u("sp-mg-1", "graycoat_infantry", "alliance", 7, 7),
  u("sp-mg-2", "graycoat_infantry", "alliance", 9, 7),
  // 老白穿重骑兵外骨骼，趴在坡顶（310、311）
  u(LAOBAI, "exo_infantry", "alliance", 8, 8, "laobai"),
  u(FANGCHANG, "graycoat_infantry", "alliance", 7, 8, "fangchang"),
  // 夜十趴在一侧山坡的公路废墟上，狂风带着四旋翼无人机陪他蹲坑（311）
  u(YESHI, "graycoat_infantry", "alliance", 4, 7, "yeshi"),
  u(KUANGFENG, "graycoat_infantry", "alliance", 4, 8, "kuangfeng"),
  // 垃圾君的打法和以前一样：先钻进前方的松林潜伏（311）
  u(LAJI, "graycoat_infantry", "alliance", 6, 6, "lajijun"),
];
// 蚊子不在燃烧兵团的编制里，拿着老白丢给他的开膛者步枪跟来（310）
const guests = [
  u(WENZI, "graycoat_infantry", "alliance", 9, 8, "wenzi"),
  // 白银兵团：上限三十人、只招到二十个的新人兵团，挖战壕的；打起来先从阵地上撤下（310、311）
  u(SILVER, "graycoat_infantry", "alliance", 8, 9),
];

// 铁牙和他请来的五百增援：没有载具，队伍拉成“一条腊肠”，直线穿过松林（310、311）
const TIEYA = "sp-tieya";
const CORE = [TIEYA, "sp-col-1", "sp-col-2", "sp-col-3", "sp-col-4"];
const REAR = ["sp-rear-1", "sp-rear-2"];
const column = [
  charge(mob(TIEYA, 8, 5, 2)),
  charge(mob(CORE[1], 7, 5)), charge(mob(CORE[2], 9, 5)),
  charge(mob(CORE[3], 6, 4)), charge(mob(CORE[4], 10, 4)),
  // 殿后的各有各的头儿，不认这个新指挥官；枪一响就往林子里钻（311）
  charge(mob(REAR[0], 7, 3)), charge(mob(REAR[1], 9, 3)),
];
const extraColumn = {
  veteranOnly: [charge(mob("sp-vo-1", 5, 3)), charge(mob("sp-vo-2", 11, 3)), flank(mob("sp-vo-3", 1, 5)), flank(mob("sp-vo-4", 14, 5))],
  hardcore: [charge(mob("sp-h-1", 5, 3)), charge(mob("sp-h-2", 11, 3)), flank(mob("sp-h-3", 1, 5)), flank(mob("sp-h-4", 14, 5))],
};

// 313：熊牙的一支百人队约一百二十人，分左中右三个梯队借松林掩护冲坡
const ASSAULT = ["sp-as-left", "sp-as-center", "sp-as-right"];
const assault = [
  tough(charge(mob(ASSAULT[0], 4, 4, 2))),
  tough(charge(mob(ASSAULT[1], 8, 4, 2))),
  tough(charge(mob(ASSAULT[2], 12, 4, 2))),
];
const assaultVeteran = [tough(charge(mob("sp-as-v1", 6, 3, 2))), tough(flank(mob("sp-as-v2", 1, 4, 2))), tough(flank(mob("sp-as-v3", 13, 4, 2)))];
const assaultHardcore = [tough(charge(mob("sp-as-h1", 6, 3, 2))), tough(charge(mob("sp-as-h2", 10, 3, 2))), tough(flank(mob("sp-as-h3", 1, 4, 2))), tough(flank(mob("sp-as-h4", 13, 4, 2)))];
// 北坡上：迫击炮队、熊牙身边的人，还有一支带铁拳火箭筒和重步枪、后来下山接应的百人队（313）
const NORTH_CAMP = ["sp-north-guard", "sp-mortar-1", "sp-mortar-2", "sp-cover"];
const northCamp = [
  hold(mob(NORTH_CAMP[0], 8, 1, 3), 0),
  hold(mob(NORTH_CAMP[1], 7, 1), 0),
  hold(mob(NORTH_CAMP[2], 9, 1), 0),
  hold(mob(NORTH_CAMP[3], 8, 2, 2), 1),
];
// 313：熊牙慌忙又推下山一支百人队，掩护前面的人退回来。萌新档它只守在北坡脚下；
// 老玩家和硬核档它下到松林中段接应，带着铁拳和重步枪守在树后，也得打垮
const coverVeteran = [tough(hold(mob("sp-cover-v1", 5, 4, 2), 1)), tough(hold(mob("sp-cover-v2", 11, 4, 2), 1))];
const coverHardcore = [tough(hold(mob("sp-cover-h1", 5, 4, 3), 1)), tough(hold(mob("sp-cover-h2", 11, 4, 3), 1)), tough(hold(mob("sp-cover-h3", 8, 3, 3), 1)), tough(hold(mob("sp-cover-h4", 6, 2, 3), 1))];
// 要打垮的：冲坡的三个梯队，加上各难度多出来的梯队和压下山的接应
const ASSAULT_ALL = [...ASSAULT, ...[...assaultVeteran, ...assaultHardcore, ...coverVeteran, ...coverHardcore].map((x) => x.uid)];

// 311：坡顶齐射打到的山脚和松林边缘
const VOLLEY = [ax(6, 5), ax(7, 5), ax(8, 5), ax(9, 5), ax(10, 5), ax(6, 6), ax(7, 6), ax(8, 6), ax(9, 6), ax(10, 6)];
// 313：熊牙的迫击炮不分敌我，一半落在高地上，一半落在自己人脸上
const MORTAR = [ax(6, 7), ax(7, 7), ax(8, 7), ax(9, 7), ax(10, 7), ax(6, 6), ax(7, 6), ax(8, 6), ax(9, 6), ax(10, 6)];
// 313：五十枚 130mm 火箭弹落在松林峪北部
const ROCKETS = [ax(6, 1), ax(7, 1), ax(8, 1), ax(9, 1), ax(10, 1), ax(7, 0), ax(8, 0), ax(9, 0), ax(7, 2), ax(8, 2), ax(9, 2)];

export const STAGE_SOUTH_SLOPE_212: ScenarioDef = {
  ...blueprint212("all-212-southslope"), width: 16, height: 11,
  // 和松林峪大捷同一处山谷，用同一套画面
  mapArtOrder: 7,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落牙氏族 · 铁牙的增援与熊牙的先头" },
  // 前线没有避难所：不能征兵。阵亡的玩家三天后才复活，这一仗里回不来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "fangchang", "yeshi", "kuangfeng", "lajijun", "wenzi"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner),
  units: [...burning, ...guests, ...column],
  difficultyUnits: extraColumn,
  objectives: [
    { id: "obj-sp-heights", type: "survive", text: "南坡高地和身后的山路口都不能丢（失守即失败）", targetCoords: [HEIGHTS, ROADHEAD], wholeBattle: true },
    { id: "obj-sp-column", type: "eliminate", text: "打垮铁牙带来的先头，别让增援过松林峪", targetUnitUids: CORE },
    { id: "obj-sp-assault", type: "eliminate", text: "第二天：火箭弹落下之后，把冲坡和接应的掠夺者都打垮", targetUnitUids: ASSAULT_ALL,
      afterEventIds: ["evt-sp-rockets"] },
    { id: "obj-sp-rear", type: "eliminate", text: "趁殿后的两支百人队还没逃进松林，把它们留下（逃散的不算）", targetUnitUids: REAR, optional: true },
  ],
  introDialogues: [
    say("旁白", "212年四月初。青石县只用一个上午就打了下来，嚼骨部落牙氏族的千夫长狮牙被活捉。"),
    say("旁白", "同一个上午，狮牙帐下的百夫长铁牙，正带着从西洲请来的五百增援往青石县赶。"),
    say("旁白", "燃烧兵团的玩家们接到新任务：北上十公里，守住松林峪的南坡。那是青石县通往西洲的唯一一条路。"),
    say("旁白", "地精兵团的团长蚊子飞机掉了，人刚从废墟里刨出来。他不在燃烧兵团的编制里，接不到这个任务。"),
    say("wenzi", "好兄弟带带我啊，我当随军记者不行嘛？"),
    say("旁白", "老白没有废话，顺手丢给他一把捡来的开膛者步枪。"),
    say("laobai", "三分钟后出发，子弹隔壁自己捡，完事了自己还到补给站。"),
    say("旁白", "来接应的是只有二十人的新人兵团白银兵团。白银之剑抽出了工兵铲。"),
    say("白银之剑", "放心吧兄弟。混分——哦不，挖坑我们是专业的！"),
    say("白银之手", "嘿嘿，又见面了。"),
    say("旁白", "下午一点，松林峪。坡上是矮树和灌木，坡下一大片松林，两山相夹的坡谷像一道通往地狱的门。"),
    say("fangchang", "我们离西洲市南侧市区只有10公里，牙氏族只要在家里摆几门100mm火炮，就能轻松打到我们头顶。"),
    say("fangchang", "我们得用木头对战壕进行加固，以及在战壕里挖掘地道和防炮洞。"),
    say("yeshi", "一只掠夺者部队正在向我们阵地的方向直线前进！"),
    say("yeshi", "人数大概有两三百……不，搞不好得有五六百左右。没有看见载具。"),
    say("laobai", "我们就在这座山坡上迎击他们！"),
    say("旁白", "近百名玩家分成十支小队，散在近一公里宽的战线上。蜥蜴模样的异种玩家垃圾君先钻进了坡下的松林。"),
  ],
  victoryDialogues: [
    say("图门", "对方的支援火力恐怕在我们之上，我们需要载具的支援……让您的人撤回来吧！"),
    say("熊牙", "该死的地鼠……有本事从高地上下来，像个爷们儿一样跟老子堂堂正正地打一架！"),
    say("旁白", "熊牙颤抖着咒骂了一句，朝天打了一发绿色信号弹。"),
    say("戒烟", "他们撤退了！怎么说，追吗？"),
    { ...say("laobai", "守住阵地！……除了垃圾兄。"), ifAlive: [LAOBAI, LAJI] },
    { ...say("laobai", "守住阵地！"), ifAlive: [LAOBAI], ifDead: [LAJI] },
    { ...say("lajijun", "哈哈哈！终于轮到老子上了！兄弟们，掩护我！"), ifAlive: [LAJI] },
    say("旁白", "抢高地的那支百人队只逃回去十来个。熊牙付出近两成伤亡，向西洲方向后撤了五公里。"),
    say("旁白", "玩家这边伤亡十七人，一半是迫击炮抬走的。新任务：坚守南侧高地至少48小时。指挥部里正在议下一步。"),
    say("瓦努斯", "松林峪的地形最多能展开三支千人队的兵力……保守的话至少需要一千人。"),
    say("chuguang", "更激进一点儿呢？"),
    say("瓦努斯", "五百人。"),
    say("旁白", "一直没说话的伯尼忽然开口了。他曾是军团的千夫长，在狮牙帐下当过参谋。"),
    say("伯尼", "五百人恐怕不够，我知道你们的步兵很强，但牙氏族有坦克。"),
    say("chuguang", "他们有多少坦克。"),
    say("伯尼", "具体的我也不知道……如果只是从我们这儿接手的装备，大概有十二辆左右。"),
    say("柳丁", "要是能派一支部队渗透到他们的后方就好了……"),
    say("chuguang", "这主意不错啊！"),
    say("瓦努斯", "您准备怎么把部队送过去？"),
    say("chuguang", "当然是飞过去！"),
  ],
  events: [
    // 311：狂风的无人机给铁牙打了红框；他刚钻出松林，左后方山上一声枪响
    {
      id: "evt-sp-shot", trigger: "turn", turn: 1,
      dialogues: [
        say("铁牙", "都特么动作快点！"),
        { ...say("yeshi", "确认对方指挥官……应该就是那个嗓门最大的。"), ifAlive: [YESHI] },
        say("旁白", "狂风的无人机在所有人的目镜上，给那个吆喝着催队伍的男人套了个红框。"),
        say("旁白", "铁牙刚钻出松林，左后方的山上一声枪响。他大腿中弹，当场倒下。"),
      ],
      bombard: { coords: [], damage: 50, targetUnitUids: [TIEYA] },
    },
    // 311：七十多支自动步枪与二十多挺轻机枪齐射
    {
      id: "evt-sp-volley", trigger: "turn", turn: 1,
      dialogues: [
        { ...say("laobai", "开火！"), ifAlive: [LAOBAI] },
        say("旁白", "七十多支自动步枪与二十多挺轻机枪齐齐开火。坡下的掠夺者像暴雨里的小船，东倒西歪。"),
        say("旁白", "有人还在嚎：“停火！妈的停火！我们是金牙大人派来的援军！”"),
      ],
      bombard: { coords: VOLLEY, damage: 30, targetFactions: ["raiders"] },
    },
    // 311：垃圾君撞进奔逃的人群
    {
      id: "evt-sp-claw", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("lajijun", "去死吧！辣鸡们！"), ifAlive: [LAJI] },
        { ...say("旁白", "掠夺者魂都吓飞了：死亡之爪？爪子上还焊了钢？一梭子子弹扫过去，不见一点作用。"), ifAlive: [LAJI] },
        { ...say("lajijun", "切！一个能打的都没有。"), ifAlive: [LAJI] },
      ],
    },
    // 311：逃进森林的不足三成；老白带人冲下坡
    {
      id: "evt-sp-rout", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "殿后的人各有各的头儿，谁也不认铁牙这个新指挥官。枪声一紧，他们掉头钻回了松林。"),
        { ...say("laobai", "冲了！兄弟们！别让这帮鼠辈跑了！"), ifAlive: [LAOBAI] },
      ],
      withdrawUnitUids: REAR,
      withdrawLog: "{n} 支殿后的百人队逃进了松林",
    },
    // 311：铁牙受审；金牙大怒，熊牙请战；南坡连夜挖防炮洞
    {
      id: "evt-sp-night", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "铁牙被拖回青石县，关进了他们自己关奴隶的地牢。审他的是一台湛蓝色的动力装甲。"),
        say("chuguang", "今年年初你们才来我们这儿打了趟秋风，过去4个月就忘了？"),
        say("旁白", "西洲。青石县丢了，派去的五百增援也赔了进去。"),
        say("jinya", "废物！一千个人，躲在县城里修了四个月的工事，结果连一上午都撑不住！"),
        say("熊牙", "鄙人愿替首领大人分忧，只需十日，我必提着那群地鼠的脑袋来见您！"),
        say("乌伦", "别说青石县了，你能把松林峪这根卡在你们门牙上的鱼刺给拔掉，我都对你刮目相看。"),
        say("旁白", "南坡上，玩家们连夜砍树。防炮洞挖到五六米深，洞壁和洞顶用大腿粗的松木撑住。"),
      ],
    },
    // 312 结尾、313：第二天清晨的炮击；一支百人队分三个梯队冲坡
    {
      id: "evt-sp-dawn", trigger: "turn", turn: 5,
      dialogues: [
        say("小柒", "主人！您派往松林峪驻扎的玩家，阵地遭遇炮击！"),
        say("chuguang", "通知燃烧兵团全体玩家立刻上线！"),
        say("旁白", "第二天清晨，二十来发100mm炮弹砸向松林峪，七八发落在阵地上。人都在防炮洞里下线了，没有伤亡。"),
        say("旁白", "值夜的白银之爹撇了撇嘴。"),
        say("白银之爹", "啧，穷鬼！"),
        { ...say("fangchang", "炮击停止，对方八成是打算冲了。"), ifAlive: [FANGCHANG] },
        { ...say("laobai", "所有人，立刻前往战斗位置！准备接敌！"), ifAlive: [LAOBAI] },
        say("旁白", "两公里外的北坡，熊牙挥了下手。一支百人队分左中右三个梯队，借着松林摸了上来。"),
      ],
      spawnUnits: [...assault, ...northCamp],
      difficultySpawns: { veteranOnly: assaultVeteran, hardcore: assaultHardcore },
    },
    // 313：掠夺者被压在坡底
    {
      id: "evt-sp-pinned", trigger: "turn", turn: 6,
      dialogues: [
        { ...say("laobai", "自由开火！重复一遍，自由开火！"), ifAlive: [LAOBAI] },
        say("旁白", "掠夺者被压在坡底，趴进弹坑里对射。北坡上的熊牙干着急。"),
        say("熊牙", "这帮蠢货是没吃饭吗！"),
        say("图门", "……那些人八成是在战壕里挖了防炮洞。"),
        say("图门", "对方有着丰富的野外作战经验，这仗恐怕不好打！"),
      ],
    },
    // 313：迫击炮连自己人一起炸
    {
      id: "evt-sp-mortar", trigger: "turn", turn: 7,
      dialogues: [
        say("熊牙", "迫击炮队听令！目标前方的高地，给老子砸！"),
        say("旁白", "十几发炮弹不到一半落在高地上，剩下的要么砸得太远，要么落在了自己人脸上。"),
        { ...say("fangchang", "战壕里的人太多了，留三支十人队就够了！其他的人先进防炮洞躲着！"), ifAlive: [FANGCHANG] },
      ],
      bombard: { coords: MORTAR, damage: 25, targetFactions: ["alliance", "raiders"] },
    },
    // 313：地精兵团的 130mm 火箭炮从青石县北郊打过来
    {
      id: "evt-sp-rockets", trigger: "turn", turn: 8,
      dialogues: [
        { ...say("wenzi", "MMP！你特么能炸是吧……"), ifAlive: [WENZI] },
        { ...say("wenzi", "地精兵团炮兵组注意！炮击坐标已经更新，一轮火箭齐射——给老子炸！"), ifAlive: [WENZI] },
        { ...say("旁白", "停在青石县北郊的地精兵团炮兵组，照着北坡的坐标打出了一轮齐射。"), ifDead: [WENZI] },
        say("旁白", "头顶传来管风琴似的呼啸。五十枚130mm火箭弹落在松林峪北部，迫击炮阵地立刻闭了嘴。"),
        say("旁白", "熊牙被冲击波掀倒在泥里，顾不上满脸的污泥。"),
        say("熊牙", "妈的，刚才那是什么？！"),
        say("图门", "火箭弹……草，他们把这玩意儿都弄出来了！"),
      ],
      bombard: { coords: ROCKETS, damage: 80, targetFactions: ["raiders"] },
      difficultySpawns: { veteranOnly: coverVeteran, hardcore: coverHardcore },
    },
  ],
};

export const SOUTH_SLOPE_UIDS = { LAOBAI, FANGCHANG, YESHI, KUANGFENG, LAJI, WENZI, SILVER, TIEYA, CORE, REAR, ASSAULT, ASSAULT_ALL, NORTH_CAMP };
export const SOUTH_SLOPE_COORDS = { HEIGHTS, NORTH, ROADHEAD, VOLLEY, MORTAR, ROCKETS };
