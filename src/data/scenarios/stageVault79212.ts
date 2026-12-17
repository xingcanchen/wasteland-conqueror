import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 385~392 章：军团的“钢铁之心”号悬在瑞谷市上空，麦克伦想要香菱街那头两层楼高的死亡之爪的脑袋（385）。
// 斯斯和芝麻糊在市立图书馆二楼找到一台收音机，自称 79 号避难所管理者的“永氏”打开大门，
// 请她们去城中心的研究区取“能逆转变异的血清”；门后是一座沦陷的地下都市（385）。
// 白熊骑士团推了百分之三：狼蛛、野人的冷箭，斯斯肩膀中箭；她上论坛摇人（386）。
// 军团的百人队打不动那头死爪；死亡兵团二十五人跳伞赶到，三天后过百（387）。
// 战地佬混进扈从军，拿风暴兵团让出的人头当上十夫长（388）。
// 行政楼遭遇战后斯斯读到实验日志，被永氏锁在办公室里灭口；日志上了论坛（389~390）。
// 死爪巢穴；边缘划水在楼下遇到自称“大角鹿神”的死爪之母，也就是真正的管理者（392）。
// 取出血清、约在雾天交货写进胜利对白（393 前半）；雾中血战是下一关。
const MAP = [
  "MMMMMMMMMMMMMMMM", // 0  M＝大厦之间深不见底的空处，过不去
  "MMMuuuMuuuMuuMMM", // 1
  "MMMu.uRu.uRuuMMM", // 2  R＝大楼之间的天桥
  "uuMuuuMuCuMuuMuu", // 3  行政楼办公区(8,3)
  "uuRu.uMu.uMu.Ruu", // 4
  "uCRuCuRu.uRuCRuC", // 5  大门缓冲室(1,5) 登记大厅(4,5) 死爪巢穴(12,5) 研究区样品库(15,5)
  "uuRu.uMu.uMu.Ruu", // 6
  "uuMuuuMuuuMuuMuu", // 7
  "MMMu.uRu.uRuuMMM", // 8
  "MMMuuuMuuuMuuMMM", // 9
  "MMMMMMMMMMMMMMMM", // 10
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", R: "road", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

// 大门缓冲室(1,5)：图书馆二楼那部电梯下来的地方，唯一还能走的入口。异种各守各的楼，不来抢它
const HALL = ax(4, 5);
const ADMIN = ax(8, 3);
const NEST = ax(12, 5);
const LAB = ax(15, 5);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(1, 5, "79号避难所大门 · 缓冲室", "alliance"), ...noIncome },
  { ...site(4, 5, "登记大厅", "mutants"), ...noIncome },
  { ...site(8, 3, "行政楼 · 办公区", "mutants", true), ...noIncome },
  { ...site(12, 5, "死亡之爪的巢穴", "mutants"), ...noIncome },
  { ...site(15, 5, "中央研究区 · 样品库", "mutants", true), ...noIncome },
];
// 大门缓冲室和它外面的天桥归我们，其余都是异种和野人的地盘
const startOwner = (col: number) => (col <= 2 ? "alliance" : "mutants");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const spider = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "vault79_tarantula", "mutants", col, row, undefined, 1, vet);
const wild = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "vault79_wildmen", "mutants", col, row, undefined, 1, vet);
const claw = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "wild_deathclaw", "mutants", col, row, undefined, 1, vet);

// 白熊骑士团：斯斯、骑着肉肉架机枪的尾巴、芝麻糊（386）
const SISI = "v79-sisi";
const WEIBA = "v79-weiba";
const ZHIMAHU = "v79-zhimahu";
const bears = [
  u(SISI, "exo_infantry", "alliance", 1, 4, "sisi"),
  u(WEIBA, "exo_infantry", "alliance", 1, 6, "weiba"),
  u(ZHIMAHU, "graycoat_infantry", "alliance", 0, 5),
];
// 死亡兵团第一批二十五人：凌晨跳伞落在二十公里外的山里（387）
const BIANYUAN = "v79-bianyuan";
const FIRST = [BIANYUAN, "v79-death-1", "v79-death-2", "v79-death-3"];
const first = [
  u(BIANYUAN, "graycoat_infantry", "alliance", 0, 4, "bianyuan", 1, 2),
  u(FIRST[1], "graycoat_infantry", "alliance", 0, 6, undefined, 1, 2),
  u(FIRST[2], "graycoat_infantry", "alliance", 0, 3, undefined, 1, 2),
  u(FIRST[3], "graycoat_infantry", "alliance", 0, 7, undefined, 1, 2),
];
// 三天里陆续赶到，过了一百人；力量系穿着焊了钢板的 KV-1、握着链锯顶在前排（387、392）
const HUNDRED = ["v79-kv-1", "v79-kv-2", "v79-death-4", "v79-death-5", "v79-death-6", "v79-death-7", "v79-death-8"];
const hundred = [
  u(HUNDRED[0], "exo_infantry", "alliance", 1, 3, undefined, 1, 2),
  u(HUNDRED[1], "exo_infantry", "alliance", 1, 7, undefined, 1, 2),
  u(HUNDRED[2], "graycoat_infantry", "alliance", 2, 4, undefined, 1, 2),
  u(HUNDRED[3], "graycoat_infantry", "alliance", 2, 6, undefined, 1, 2),
  u(HUNDRED[4], "graycoat_infantry", "alliance", 2, 5, undefined, 1, 2),
  u(HUNDRED[5], "graycoat_infantry", "alliance", 1, 5, undefined, 1, 2),
  u(HUNDRED[6], "graycoat_infantry", "alliance", 3, 7, undefined, 1, 2),
];

// 登记大厅那栋楼：高到腰部的大型狼蛛（386）
const hallSpiders = [
  spider("v79-sp-1", 3, 4), spider("v79-sp-2", 3, 6), spider("v79-sp-3", 3, 5),
  hold(spider("v79-sp-hall", 4, 5), 0),
  hold(spider("v79-sp-4", 5, 3), 2, HALL), hold(spider("v79-sp-5", 5, 7), 2, HALL),
  hold(spider("v79-sp-6", 4, 2), 1),
];
// 橱窗外放冷箭的野人（386）
const ARCHERS = ["v79-arch-1", "v79-arch-2"];
const archers = [hold(wild(ARCHERS[0], 5, 4), 2, HALL), hold(wild(ARCHERS[1], 5, 6), 2, HALL)];
// 行政楼：野人的地盘，隔着防弹玻璃还看得见一只死爪（386、389）
const adminBlock = [
  hold(wild("v79-wm-admin", 8, 3), 0),
  hold(wild("v79-wm-1", 7, 2), 2, ADMIN), hold(wild("v79-wm-2", 9, 4), 2, ADMIN),
  hold(claw("v79-claw-glass", 9, 8), 1),
];
// 老玩家档：行政楼南半边也住满了
const adminSouth = [hold(wild("v79-wm-3", 7, 5), 2), hold(wild("v79-wm-4", 9, 6), 2), hold(spider("v79-sp-8", 8, 7), 2)];
// 等玩家都进了大厅才动手的那群野人（389）
const AMBUSH = ["v79-amb-1", "v79-amb-2", "v79-amb-3"];
const ambush = [wild(AMBUSH[0], 7, 3), wild(AMBUSH[1], 9, 3), wild(AMBUSH[2], 8, 2)];
// 挡在研究区前面的大厦：死亡之爪的巢穴（392）
const NEST_CLAWS = ["v79-claw-nest", "v79-claw-1", "v79-claw-2"];
const nest = [
  hold(claw(NEST_CLAWS[0], 12, 5), 0),
  hold(claw(NEST_CLAWS[1], 11, 4), 1), hold(claw(NEST_CLAWS[2], 11, 6), 1),
];

export const STAGE_VAULT79_212: ScenarioDef = {
  ...blueprint212("all-212-vault79"), width: 16, height: 11,
  // 地下都市：大厦之间的空处、天桥和楼层（画面表 28 号），不见天日，按夜里亮灯画
  mapArtOrder: 28,
  mapLight: "night",
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "79号避难所的异种与野人" },
  // 这座避难所不是我们的：不能征兵。阵亡的玩家三天后在曙光城复活，这一关里回不来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["sisi", "weiba", "bianyuan"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 22,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 2 as const } : t)),
  units: [...bears, ...hallSpiders, ...adminBlock, ...nest],
  difficultyUnits: { veteranOnly: adminSouth },
  objectives: [
    { id: "obj-v79-admin", type: "capture", text: "拿下行政楼", targetCoords: [ADMIN] },
    { id: "obj-v79-lab", type: "capture", text: "打通到中央研究区，取出血清",
      targetCoords: [LAB], afterEventIds: ["evt-v79-lab"] },
    { id: "obj-v79-nest", type: "eliminate", text: "清空死亡之爪的巢穴", targetUnitUids: NEST_CLAWS, optional: true },
  ],
  introDialogues: [
    say("旁白", "212年7月。军团的飞艇“钢铁之心”号悬在瑞谷市上空，四天里搬空了十七座聚居地。"),
    say("旁白", "香菱街79号的市立图书馆里住着两三百名幸存者。街上游荡着一头两层楼高的死亡之爪。"),
    say("旁白", "军团划掉了这个聚居地。可麦克伦将军在舰桥上看见了那头怪物，想要它的脑袋。"),
    say("旁白", "白熊骑士团的斯斯和芝麻糊在图书馆二楼找到一台收音机。那头的人自称79号避难所的管理者。"),
    say("旁白", "他说自己叫永氏，还说：“这片土地上一半的野蛮，都能在我这儿追根溯源。”"),
    say("旁白", "书架后的升降梯通向一条隧道。尽头是齿轮状的合金巨门，门后是一座沦陷的地下都市。"),
    say("旁白", "永氏说，城中心银白色的研究区里存着能逆转变异的血清，请她们带到外面去。"),
    say("heya", "逆转变异？只改变一两个生物的性状没有任何意义……我不太理解这个研究项目。"),
    say("chuguang", "所以他在说谎？存放在79号避难所中的研究成果，并不像他坦白的那么简单。"),
    say("sisi", "【论坛】79号避难所开荒车队求组！要求等级LV10以上，装备不限，感兴趣的童鞋速度私！"),
  ],
  victoryDialogues: [
    say("旁白", "线索串了起来。这里的实验把人的意识移植进了死亡之爪，改良过的实验体和克隆人逃到了外面。"),
    say("旁白", "血手氏族的“熊”、嚼骨部落的“金牙”，那些异于常人的体格，源头都在这里。"),
    say("旁白", "避难所里的是大角鹿神；自称永氏的，是香菱街上那头死亡之爪。它进不了避难所，只能骗人取血清。"),
    say("weiba", "尊敬的永氏先生，我们已经成功拿到了血清！"),
    say("旁白", "收音机里的惊喜几乎要溢出来：“真的？！”它约在后天早晨交货，说那天会起雾。"),
    say("旁白", "芝麻糊说，她倒是有个主意。尾巴问都没问，就竖起了大拇指。"),
    say("weiba", "喔！那就按你说的来好了！"),
  ],
  events: [
    // 386：沿永氏给的路线推进，回廊里涌来大型狼蛛
    {
      id: "evt-v79-gate", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "升降梯年久失修，只能走楼梯和大楼之间的天桥。永氏把最近的路线下载进了VM。"),
        { ...say("weiba", "我giao！这些家伙到底是什么东西？！"), ifAlive: [WEIBA] },
        say("旁白", "高到腰部的大型狼蛛涌来。穿钢甲的白熊肉肉一爪拍飞两头，它们坠进了走廊外的深渊。"),
        { ...say("sisi", "是蜘蛛……如果可以的话，我真不想对付这种玩意儿。"), ifAlive: [SISI] },
        { ...say("weiba", "咦？斯居然怕蜘蛛！"), ifAlive: [WEIBA, SISI] },
      ],
    },
    // 386：登记大厅，野人的冷箭；斯斯数出二十六根肋骨，问永氏介不介意多喊点人
    {
      id: "evt-v79-hall", trigger: "capture", coord: HALL,
      dialogues: [
        say("旁白", "登记大厅有三四个篮球场大。活动门刚关上，橱窗外嗖嗖飞来三支箭。"),
        { ...say("旁白", "两支被防弹衣挡下，一支扎进了斯斯的肩膀。她把箭杆从中间折断，没有拔。"), ifAlive: [SISI] },
        { ...say("sisi", "……26根肋骨。正常人是24根，这家伙至少和我们不是同一类。带一具回去研究看看。"), ifAlive: [SISI] },
        say("旁白", "放箭的人穿着树叶和藤条，肤色苍白。永氏说：“只是退化成动物的野人，当成猴子就好。”"),
        { ...say("sisi", "这样下去不是个办法，我们人手不够……你介意我们多喊点人过来吗？"), ifAlive: [SISI] },
        { ...say("旁白", "“不介意，这有什么好介意的。”他理解的“多喊点人”，和斯斯说的不是一个意思。"), ifAlive: [SISI] },
      ],
      bombard: { coords: [], damage: 25, targetFactions: ["alliance"], targetUnitUids: [SISI] },
      spawnUnits: archers,
    },
    // 387：军团的百人队打不动那头死爪，尾巴和肉肉趴在图书馆天台上看
    {
      id: "evt-v79-legion", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "当晚，图书馆南边的街上枪声大作。军团的一支百人队来割那头死亡之爪的脑袋。"),
        say("旁白", "一发100mm炮弹炸在近处，没几分钟它就愈合了。小队伤亡过半，百夫长科尔威下令撤退。"),
        { ...say("weiba", "喔！大号垃圾君加油！"), ifAlive: [WEIBA] },
        { ...say("weiba", "好样的大号垃圾君！"), ifAlive: [WEIBA] },
        { ...say("肉肉", "垃圾君听见了会哭的……"), ifAlive: [WEIBA] },
        { ...say("旁白", "垃圾君是玩家里的一只蜥蜴人。"), ifAlive: [WEIBA] },
      ],
    },
    // 387：死亡兵团第一批二十五人到了
    {
      id: "evt-v79-death", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "第二天一早，论坛摇来的二十五名死亡兵团玩家到了图书馆北墙外。他们凌晨跳伞落在二十公里外。"),
        say("负债大眼", "哟，富婆雷吼啊！"),
        { ...say("sisi", "我都说了我不是啊……"), ifAlive: [SISI] },
        say("bianyuan", "对了，后面还有一百来个好兄弟呢。车队要是快满了，记得提前和我说一声。"),
        { ...say("sisi", "不存在的，人越多越好。79号避难所相当于一座地下都市，光靠我们几个探索不完。"), ifAlive: [SISI] },
        say("bianyuan", "军团那边其实不用太担心，对面有我们的人。有什么大动作，他会提前给我们报信。"),
        say("bianyuan", "兄弟萌！冲了！"),
      ],
      spawnUnits: first,
    },
    // 388：战地佬混进扈从军的狩猎队，拿风暴兵团让出的人头当上十夫长
    {
      id: "evt-v79-mole", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "落叶营地。军团悬赏：谁把那头死爪的脑袋拖回来，赏十个奴隶和百夫长的头衔。"),
        say("旁白", "卧底玩家战地气氛组化名穿山甲，混进扈从军的狩猎队，把当天的计划泄露给了风暴兵团。"),
        say("旁白", "一百二十一人的队伍半路遇伏，死了三十一个。风暴兵团的坟头捉鬼把自己的人头让给他去交差。"),
        say("zhandilao", "好兄弟，对不住了。"),
        say("zhandilao", "……就这一个。"),
        say("kewei", "从今天开始，我任命你为扈从军的十夫长。好好表现，我看好你！"),
      ],
    },
    // 387：三天后驻在香菱镇的玩家过了一百；永氏沉默三天后第一次开口
    {
      id: "evt-v79-hundred", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "三天里死亡兵团陆续赶到，驻在香菱镇的玩家过了一百。烤肉的香味馋坏了当地人。"),
        say("旁白", "第四天早上，沉默了三天的收音机忽然响了：“……你们到底来了多少人？！”"),
        { ...say("sisi", "百来个吧……怎么了？"), ifAlive: [SISI] },
        say("旁白", "“用得着这么多人吗？！我的意思是……把图书馆里的藏书给弄坏了怎么办？”"),
        { ...say("sisi", "说起来，你的声音怎么听起来有点儿怪怪的？感觉……比之前更沙哑了。"), ifAlive: [SISI] },
        { ...say("旁白", "收音机里咳了两声：“这两天有点感冒……小问题。”"), ifAlive: [SISI] },
        say("旁白", "百来名玩家下到地下城。力量系穿着焊了钢板的KV-1顶到前排，手里握着链锯。"),
      ],
      spawnUnits: hundred,
    },
    // 389：行政楼大厅的遭遇战
    {
      id: "evt-v79-admin", trigger: "capture", coord: ADMIN,
      dialogues: [
        say("旁白", "行政楼的大厅。等玩家都进了屋，埋伏在四周的野人突然动手。他们只会用弓箭和长矛。"),
        say("工地少年与砖", "妈耶……这家伙力气还挺大！"),
      ],
      spawnUnits: ambush,
    },
    // 392：永氏假惺惺地道歉，白熊骑士团忍着笑。写在灭口那段前面：同一回合里先查到它时前置还没发生，所以晚一回合才播
    {
      id: "evt-v79-mourn", trigger: "turn", afterEventIds: ["evt-v79-sealed"],
      dialogues: [
        { ...say("旁白", "永氏以为斯斯死了。收音机里说：“你朋友的事我很难过，抱歉……可惜我只继承了部分权限。”"), ifAlive: [SISI] },
        { ...say("weiba", "我们会怀念斯斯的！"), ifAlive: [WEIBA, SISI] },
        { ...say("肉肉", "我也是！"), ifAlive: [WEIBA, SISI] },
        { ...say("旁白", "肉肉举了下手。那不像在哀悼，倒像在发誓。芝麻糊忍着没笑出声。"), ifAlive: [WEIBA, SISI] },
        say("旁白", "收音机那头一直在催：拿到血清，早点离开这个是非之地。"),
      ],
    },
    // 389~390：斯斯在办公区读到实验日志，被永氏锁在屋里；日志上了论坛
    {
      id: "evt-v79-sealed", trigger: "turn", afterEventIds: ["evt-v79-admin"],
      dialogues: [
        { ...say("bianyuan", "前面疑似是死亡之爪的巢穴，我们的弹药已经不多了……我建议明天继续攻略。"), ifAlive: [BIANYUAN] },
        { ...say("sisi", "这里房间还不少，不如我们稍微探索一下再回去吧。"), ifAlive: [SISI] },
        { ...say("旁白", "楼上的办公区没有异种，门全敞着。斯斯在抽屉里找到一枚存储器：79号避难所研究日志。"), ifAlive: [SISI] },
        { ...say("旁白", "她刚点开第一篇，身后的合金门落了下来。步枪打不出一丝弹痕，出风口也没了声音。"), ifAlive: [SISI] },
        { ...say("sisi", "打算灭口么……"), ifAlive: [SISI] },
        { ...say("旁白", "那个声音说：“你是个聪明的女孩，可惜好奇心害了你。永别了，不要怪我。”"), ifAlive: [SISI] },
        { ...say("旁白", "屋里的氧气够用几天，斯斯没打算干等。她读完最后一篇日志，对着太阳穴扣了扳机，下线发帖。"), ifAlive: [SISI] },
        { ...say("旁白", "行政楼办公区的抽屉里有一枚存储器：79号避难所研究日志。当晚它被搬上了论坛。"), ifDead: [SISI] },
        say("旁白", "日志写着：79号是研究型避难所，不庇护任何人，要造出一位永生而道德完美的君王。"),
        say("旁白", "第二任管理者上台后转向激进，大量克隆人被投入实验，还改出了不同的亚人种。"),
        { ...say("weiba", "【论坛】呜呜呜，我的斯斯死的好惨！可恶……这个混蛋！我要去他避难所里放火！"), ifAlive: [WEIBA, SISI] },
        say("fangchang", "【论坛】那个“永氏”未必就在避难所里。否则他为何不自己去拿那个血清？"),
        say("lajijun", "【论坛】其实我刚才就在想，有没有一种可能……那家伙，其实根本不是人？"),
      ],
      withdrawUnitUids: [SISI],
      withdrawLog: "斯斯被锁在行政楼的办公室里，三天上不了线",
    },
    // 392：死爪巢穴里的“鱼塘”，和楼下的嚎叫
    {
      id: "evt-v79-nest", trigger: "capture", coord: NEST,
      dialogues: [
        say("旁白", "挡在研究区前面的大厦成了死亡之爪的巢穴。走廊狭窄，成年的死爪施展不开。"),
        say("工地少年与砖", "妈的……老子差点就没了。"),
        say("滚筒洗头机", "这儿到底有多少只死爪？"),
        say("负债大眼", "我突然发现……这儿挺适合做鱼塘的。一条走廊就两头，根本没地方跑……嘿嘿。"),
        say("旁白", "“卧槽？！你当抓宝可梦呢？”“牛逼……智力系又他妈要崛起了？”"),
        { ...say("bianyuan", "哎，不当人。全序列都在加强，就感知系没动过……这特么合理吗？！"), ifAlive: [BIANYUAN] },
        say("旁白", "楼梯口传来一声凄厉的嚎叫。收音机里的声音带着一丝忌惮：“死爪之母……”"),
        say("旁白", "“别管那些东西了，你们不需要下楼。穿过前面那条走廊，就是研究区的门。”"),
      ],
    },
    // 392~393：白熊骑士团进研究区；边缘划水下楼，见到自称“大角鹿神”的管理者
    {
      id: "evt-v79-lab", trigger: "capture", coord: LAB, afterEventIds: ["evt-v79-sealed"],
      dialogues: [
        { ...say("旁白", "白熊骑士团进了研究区。边缘划水靠近楼梯，听见楼下有心脏跳动的声音，独自走了下去。"), ifAlive: [BIANYUAN] },
        { ...say("旁白", "白熊骑士团进了研究区。死亡兵团的人靠近楼梯，听见楼下有心脏跳动的声音。"), ifDead: [BIANYUAN] },
        say("旁白", "漆黑的大厅里趴着一头十几米长的死亡之爪，头顶两支大得离谱的长角。它开口说了人话。"),
        { ...say("bianyuan", "卧槽，垃圾君？！"), ifAlive: [BIANYUAN] },
        say("死爪之母", "永生不灭的帝皇……他的名字——或者说代号就叫永氏。"),
        say("死爪之母", "不过那个疯狂的计划已经失败了，你也看见现在外面变成什么鬼样了。"),
        say("死爪之母", "不装了，其实说了这么多，你大概也猜到了……我就是这儿的管理者。"),
        say("死爪之母", "当然……也有人称我为大角鹿神。"),
        { ...say("weiba", "giao！？大角鹿神？！"), ifAlive: [WEIBA] },
        say("旁白", "样品库里有整整一箱血清，二十六支。它不逆转变异，只会让死亡之爪朝更极端的方向进化。"),
      ],
    },
  ],
};

export const VAULT79_UIDS = { SISI, WEIBA, ZHIMAHU, BIANYUAN, FIRST, HUNDRED, ARCHERS, AMBUSH, NEST_CLAWS };
