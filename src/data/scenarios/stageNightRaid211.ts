import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, looksFromMap, withLooks, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 79~82 章：獾的十人队一个也没回去。熊让十夫长猹去查；猹和獾不一样，从不轻敌（71、79）。
// 楚光提高了掠夺者的悬赏，十夫长翻倍（77）。牛马小队拿搬石头的玩家当诱饵，在工地旁的烂尾楼里蹲了一天半；
// 猹放了六个奴隶沿小巷绕过来，被牛马小队从三楼用标枪、弓箭、燃烧瓶和一个塞满火药的易拉罐打垮，
// 死三俘三（79）。猹看穿工地是陷阱，决定午夜动手；当天四十名萌新在围墙外挖完了战壕（79~80）。
// 午夜，小柒的红外摄像头看见北面 521 米十一个人、西北 611 米十个人（80）。刀疤男给奴隶打兴奋剂冲北门，
// 冲到十米内，战壕里一轮齐射倒下三分之一；猹带人摸向靠着菱湖的西墙，看见 Z 字形的战壕就下令撤退，
// 被围墙上的火箭照亮，战壕里的玩家哨声一响冲了出来；猹丢下手下逃向集合点，撞上提着锤子的楚光，
// 一锤“B模式”没了脑袋，其余人投降（81）。参战 67 人轻伤 5 人；掠夺者 21 人死 14 降 7（81）。
// 82 的拍卖会写进胜利对白。北边是猹趴着观察的废墟和工地，南边是前哨基地，西边是菱湖。
const MAP = [
  "F.FF.F.F.uu.FF.F", // 0 猹举着望远镜趴着的废墟(9,0)
  ".F.F.F.F..u.u.F.", // 1 西北林子里的集合点(2,1)
  "F..F..F.F..Cu..F", // 2 牛马小队蹲守的烂尾楼(11,2)
  ".F.F.F..F..u.C.F", // 3 废弃工地(13,3)
  "~.F.F.FF..F...F.", // 4 北墙外的林子
  "~.....t.t.t.t...", // 5 Z 字形的战壕，离围墙十米
  "~.uuuuuuCuuuuu.F", // 6 北墙，北门(8,6)
  "~.u.....R....u..", // 7
  "~.C...C..C...C.F", // 8 西门(2,8)、武器店(6,8)、疗养院(9,8)、东门(13,8)
  "~.u..........u.F", // 9
  "~~uuuuuuuuuuuu.F", // 10 南墙
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road", "~": "river", t: "ruins" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

// 地图画面：一圈三米高的围墙（北墙、南墙和东西两侧），北门、西门、东门是墙上的门
const LOOKS = {
  ...looksFromMap(MAP, "u", "wall", { rows: [6, 10], cols: [2, 13] }),
  "8,6": "gate", "2,8": "gate", "13,8": "gate",
} as const;

const NORTH_GATE = ax(8, 6);
const WEST_GATE = ax(2, 8);
const BUILDING = ax(11, 2);
const RALLY = ax(2, 1);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const trench = { structure: { kind: "trench" as const, faction: "alliance" as const } };
// 呈 Z 字形蜿蜒的战壕：一段在前、一段在后，横在林子和围墙之间（80~81）
const TRENCH_TILES: [number, number][] = [[3, 5], [4, 5], [5, 5], [6, 4], [6, 5], [7, 5], [9, 5], [10, 5], [10, 4], [11, 5], [12, 5]];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  ...TRENCH_TILES.map(([col, row]): GridBrush => ({ col, row, terrain: row === 4 ? "plains" : "ruins", ...trench })),
  { ...site(8, 6, "前哨基地北门", "alliance", true), ...noIncome },
  // 西边靠着菱湖，本该是防御最薄弱的一侧；猹要带人摸到墙下点炸药包（81）
  { ...site(2, 8, "前哨基地西门", "alliance", true), ...noIncome },
  { ...site(13, 8, "前哨基地东门", "alliance"), ...noIncome },
  { ...site(6, 8, "夏盐的武器店", "alliance"), ...noIncome },
  { ...site(9, 8, "疗养院", "alliance"), ...noIncome },
  // 废弃工地旁的烂尾楼：牛马小队蹲在三楼（79）
  { ...site(11, 2, "工地旁的烂尾楼", "alliance", false, "ruins"), ...noIncome },
  { ...site(13, 3, "废弃工地", "alliance", false, "ruins"), ...noIncome },
  // “所有人往集合点撤退！”（81）
  { ...site(2, 1, "掠夺者的集合点", "raiders", false, "plains"), ...noIncome },
];
// 围墙以北的林子是掠夺者摸过来的地方；工地和烂尾楼是玩家搬石头的地方
const startOwner = (col: number, row: number) => (row <= 4 && !(col >= 10 && row >= 2) ? "raiders" : "alliance");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });
const militia = (uid: string, col: number, row: number, generalId?: string) => u(uid, "scavenger_militia", "alliance", col, row, generalId);
const raider = (uid: string, col: number, row: number, vet: 0 | 1 | 2 = 1, hp = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, hp, vet);

// 牛马小队四人：方长拿弓、老白握标枪、夜十和狂风点燃烧瓶（79）
const FANGCHANG = "nr-fangchang";
const ox = [
  militia(FANGCHANG, 11, 2, "fangchang"),
  militia("nr-laobai", 12, 2, "laobai"),
  militia("nr-yeshi", 10, 2, "yeshi"),
  militia("nr-kuangfeng", 11, 3, "kuangfeng"),
];
// 前哨基地里的玩家；楚光在疗养院三楼熬到了十二点（80）
const CHUGUANG = "nr-chuguang";
const base = [
  militia(CHUGUANG, 9, 7, "chuguang"),
  militia("nr-base-1", 6, 7),
  militia("nr-base-2", 4, 8),
];

// 79：六个赤着上身的奴隶，拿生锈的砍刀、镶钉子的木棒，沿烂尾楼之间的小巷绕过来，没有一把枪
const SLAVES = ["nr-slave-1", "nr-slave-2"];
const slaves = [charge(raider(SLAVES[0], 14, 1, 0, 0.8), BUILDING), charge(raider(SLAVES[1], 15, 2, 0, 0.8), BUILDING)];

// 80~81：北面十一个人——刀疤男督战，打了兴奋剂的奴隶冲北门；西北十个人跟着猹摸向西墙
const SCAR = "nr-scar";
const DRUGGED = ["nr-drug-1", "nr-drug-2", "nr-drug-3"];
const WEST = ["nr-west-1", "nr-west-2"];
const drugged = (uid: string, col: number, row: number, vet: 0 | 1 = 0, hp = 1) => ({ ...charge(raider(uid, col, row, vet, hp), NORTH_GATE), morale: "high" as const });
const northGroup = [hold(raider(SCAR, 8, 2, 2), 1), drugged(DRUGGED[0], 6, 3), drugged(DRUGGED[1], 7, 2), drugged(DRUGGED[2], 9, 3)];
// 猹带的人摸到林子边缘，看见战壕就停了下来（81）：守在林边，不往西门冲
const westGroup = [hold(raider(WEST[0], 1, 2), 1, ax(1, 3)), hold(raider(WEST[1], 2, 3), 1, ax(1, 3))];
// 81：哨声一响，猹丢下手下，独自往集合点跑
const CHA = "nr-cha";
const cha = [charge({ ...raider(CHA, 1, 4, 2), morale: "high" as const }, RALLY)];
// 80~81：小柒报信之后，玩家钻进战壕埋伏，围墙上也有人
const TRENCH_SQUADS = ["nr-trench-1", "nr-trench-2", "nr-trench-3"];
// “这是什么玩意儿？！我怎么还看到了蜥蜴？！和人待在一起？！”——垃圾君也在战壕里（81）
const LAJIJUN = "nr-lajijun";
const ambush = [militia(TRENCH_SQUADS[0], 5, 5), militia(TRENCH_SQUADS[1], 7, 5), militia(TRENCH_SQUADS[2], 10, 5), militia("nr-wall-w", 3, 7),
  militia(LAJIJUN, 4, 5, "lajijun")];

// 难度：老玩家、硬核多出来的掠夺者（原著北面十一人、西面十人，这是难度层面的加码）
const VO_DRUGGED = ["nr-vo-drug-1", "nr-vo-drug-2"];
const VO_WEST = ["nr-vo-west-1", "nr-vo-west-2", "nr-vo-west-3"];
const HC_DRUGGED = ["nr-h-drug-1", "nr-h-drug-2"];
const HC_WEST = ["nr-h-west-1", "nr-h-west-2", "nr-h-west-3"];

export const STAGE_NIGHT_RAID_211: ScenarioDef = {
  ...blueprint212("all-211-nightraid"), width: 16, height: 11,
  // 菱湖湿地公园：和血手之乱是同一片林子
  mapArtOrder: 1,
  mapLight: "night",
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "血手氏族 · 猹的人" },
  // 前哨基地的一场夜袭：不征兵、不复活，血手氏族的老巢不在图上
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["fangchang", "laobai", "yeshi", "kuangfeng", "chuguang", "lajijun"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: withLooks(buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner), LOOKS),
  units: [...ox, ...base, ...slaves],
  objectives: [
    { id: "obj-nr-north", type: "survive", wholeBattle: true, text: "北门不能丢（失守即失败）", targetCoords: [NORTH_GATE] },
    { id: "obj-nr-west", type: "survive", wholeBattle: true, text: "西门不能丢：别让他们在墙下点着炸药包（失守即失败）", targetCoords: [WEST_GATE] },
    // 奴隶兵打了兴奋剂，不知道怕，猹死了也不投降；猹那一幕之后全部打垮才算赢
    { id: "obj-nr-drugged", type: "eliminate", text: "打垮打了兴奋剂冲锋的奴隶兵", targetUnitUids: [...DRUGGED, ...VO_DRUGGED, ...HC_DRUGGED],
      afterEventIds: ["evt-nr-hammer"] },
    { id: "obj-nr-building", type: "survive", text: "牛马小队守住烂尾楼，直到把冲进来的奴隶捆起来", targetCoords: [BUILDING],
      untilEventIds: ["evt-nr-bind"], optional: true },
    { id: "obj-nr-scar", type: "eliminate", text: "在掠夺者投降之前，放倒督战的刀疤男", targetUnitUids: [SCAR], optional: true },
  ],
  introDialogues: [
    say("旁白", "獾的十人队一个也没回去。血手氏族的十夫长猹奉命来查——他和獾不一样，从不轻敌。"),
    say("旁白", "404号避难所提高了掠夺者悬赏：抓俘虏或带尸体回来都有银币和贡献，十夫长翻倍。"),
    say("旁白", "猹趴在废墟上，举着缠满胶带的单筒望远镜，看着工地上推车运石头的人。他还在等。"),
    say("旁白", "工地旁的烂尾楼里，牛马小队拿搬石头的玩家当诱饵，昨天蹲了一整天，今天一大早又来了。"),
    say("laobai", "咋还没有人来？"),
    say("fangchang", "你别问我，问夜十。"),
    say("yeshi", "没有……我感应不到，倒是地下室里有两只变异蟑螂，要去把怪清了吗？"),
    say("kuangfeng", "没必要。"),
    say("fangchang", "对方比我们想象中的还要狡猾……这些人到底在等什么？"),
    say("旁白", "废墟那边，猹身边背着大铲子的驼背男人凑了过来，小声低语。"),
    say("驼背", "要不咱们放几个奴隶冲过去试探一下？"),
  ],
  victoryDialogues: [
    say("旁白", "战斗不到二十分钟就结束了。参战六十七名玩家，轻伤五人，无人阵亡。"),
    say("旁白", "掠夺者二十一人，死十四，降七。缴获十二把枪、二十一件冷兵器和皮甲，还有二十七枚白色筹码。"),
    say("旁白", "战利品在北门口拍卖，楚光亲自当拍卖官。握把上刻着“猹”字的蝎式冲锋枪，起拍价五十银。"),
    say("旁白", "“我出70！”“100！”喊出一百银币天价的是蚊子。楚光看着这位隐形的富豪，一时无话。"),
    say("旁白", "拍卖筹到六百三十一枚银币。扣掉一成税，楚光把五百六十七枚分给了全部六十七名参战玩家。"),
    say("chuguang", "好了，避难所的勇士们，你们成功捍卫了文明的希望，向你们致敬！"),
    say("旁白", "凌晨两点，玩家们回到休眠舱下线，转头就全冲进了官网论坛。"),
    say("lajijun", "我从战壕里冲出来，上去直接一个滑铲，把那个掠夺者的腿直接咬了下来！"),
    say("工地少年与砖", "哎，好想要那把铁管全自动啊，结果被人80银封顶价直接秒了就离谱！"),
  ],
  events: [
    // 79：夜十听见脚步声；六个奴隶贴着围墙沿小巷靠过来，被牛马小队从三楼砸了个措手不及
    {
      id: "evt-nr-ambush", trigger: "turn", turn: 1,
      dialogues: [
        say("yeshi", "嘘，你们都别出声……这附近好像有动静。"),
        say("旁白", "楼下，六个赤着上身的奴隶贴墙沿小巷摸向工地，手里只有砍刀、木棒和缠锯子的球棍，没有一把枪。"),
        say("fangchang", "三……二……一，开团！"),
        say("旁白", "标枪、箭矢和燃烧瓶一齐从三楼窗口飞了下去，最前面的壮汉胸口被标枪戳了个大洞。"),
      ],
      bombard: { coords: [], damage: 40, targetUnitUids: SLAVES },
    },
    // 79：奴隶们嗷嗷叫着冲进楼里，冲到二楼，楼上滚下来一个冒烟的易拉罐
    {
      id: "evt-nr-can", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "想到逃跑的下场，剩下的奴隶还是嗷嗷叫着冲进了烂尾楼。刚上到二楼，楼上滚下来个冒烟的易拉罐。"),
        say("旁白", "嘭的一声，刺鼻的硝烟裹着铁片在楼道里炸开。烟还没散，楼梯上已经躺满了人。"),
        { ...say("laobai", "卧槽……这，这玩意儿威力这么大的？"), ifAlive: ["nr-laobai"] },
        { ...say("fangchang", "废话，你也不想想塞了多少火药进去。"), ifAlive: [FANGCHANG] },
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: SLAVES },
    },
    // 79：剩下的奴隶被捆了；猹看穿工地是陷阱，决定等到午夜
    {
      id: "evt-nr-bind", trigger: "turn", turn: 3,
      dialogues: [
        { ...say("fangchang", "别傻站着了，赶紧把人捆了……"), ifAlive: [FANGCHANG] },
        say("旁白", "几百米外，猹的脸色沉了下来：整个工地都是那伙蓝外套设下的陷阱！"),
        say("旁白", "胸口纹着刀疤的男人要杀过去，驼背的男人鄙夷地看了他一眼。"),
        say("驼背", "他们明显是把人放进去了宰！鬼晓得里面还藏着多少。"),
        say("旁白", "猹阴沉着脸，吩咐手下再牵十个跑得快的奴隶过来，备些燃烧瓶和针。"),
        say("猹", "等到晚上，等到他们钻进被窝。"),
        say("猹", "等到午夜十二点，给他们一个惊喜！"),
      ],
      surrenderUnitUids: SLAVES,
      surrenderLog: "{n} 队奴隶被捆了起来",
    },
    // 79~80：楚光认出奴隶额头上刻的字，发了赏金；四十名萌新在围墙外挖完了最后一铲战壕
    {
      id: "evt-nr-dusk", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "俘虏押回来后，楚光认出他们额头上歪歪扭扭刻着“猹”字——是血手氏族的奴隶。"),
        say("旁白", "楚光掏出一袋银币递给方长，按悬赏给牛马小队结了账。"),
        say("chuguang", "避难所会记住你们的贡献，这里是106枚银币5铜币。"),
        say("旁白", "傍晚，四十名扛着铲子的萌新在围墙外挖完了最后一铲战壕，领到了十枚银币和一百点贡献。"),
        say("chuguang", "欢迎来到废土。以后，这里就是你们的第二家园。"),
      ],
    },
    // 80：凌晨十二点，小柒的红外摄像头看见了摸过来的人
    {
      id: "evt-nr-midnight", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "凌晨十二点，深夜的第一轮换班开始了。楚光伸了个懒腰，抱起机器人小柒去充电。"),
        say("小柒", "主人，距离我们北侧围墙521米左右，大概有11个人。"),
        say("小柒", "还有10个人绕到了我们西北侧，正在向西侧移动，直线距离611米。"),
        say("chuguang", "……啥？我怎么啥也没看见。"),
        say("小柒", "因为我的摄像头能捕捉红外光呀，一般来讲大多数摄像头都行的吧？"),
        say("旁白", "搞偷袭？本来还有些困的楚光，瞬间就不困了。"),
      ],
      spawnUnits: [...northGroup, ...westGroup, ...ambush],
      difficultySpawns: {
        veteranOnly: [drugged(VO_DRUGGED[0], 5, 3), drugged(VO_DRUGGED[1], 4, 3),
          charge(raider(VO_WEST[0], 1, 3), WEST_GATE), charge(raider(VO_WEST[1], 3, 2), WEST_GATE), charge(raider(VO_WEST[2], 0, 3, 0, 0.8), WEST_GATE)],
        hardcore: [drugged(HC_DRUGGED[0], 5, 3, 1), drugged(HC_DRUGGED[1], 4, 3, 1),
          charge(raider(HC_WEST[0], 1, 3, 2), WEST_GATE), charge(raider(HC_WEST[1], 3, 2), WEST_GATE), charge(raider(HC_WEST[2], 0, 3, 0, 0.8), WEST_GATE)],
      },
    },
    // 81：刀疤男给奴隶打兴奋剂，开枪催冲锋；冲到十米内，战壕里的脑袋一齐冒了出来
    {
      id: "evt-nr-volley", trigger: "turn", turn: 5,
      dialogues: [
        { ...say("旁白", "北门外不到两百米，刀疤男蹲在草丛里，压低声音做着冲锋前的动员。"), ifAlive: [SCAR] },
        { ...say("刀疤男", "看到前面的火光了吗？"), ifAlive: [SCAR] },
        { ...say("刀疤男", "现在，把针传下去，每人注射三分之一，别打多了……"), ifAlive: [SCAR] },
        { ...say("刀疤男", "去吧，都跑起来，向前冲锋！"), ifAlive: [SCAR] },
        { ...say("旁白", "北门外不到两百米，剩下的掠夺者给奴隶们打了兴奋剂，赶着他们向北门冲锋。"), ifDead: [SCAR] },
        say("旁白", "八十米，五十米。离围墙不到十米的小土坡后，忽然冒出一个个脑袋，弓箭、弩和枪管一齐对准了前方。"),
        say("旁白", "“开火！”一轮齐射，冲在前面的奴隶兵倒下了三分之一。刀疤男想不明白：这些战壕是哪来的？"),
      ],
      bombard: { coords: [], damage: 45, targetUnitUids: [...DRUGGED, ...VO_DRUGGED, ...HC_DRUGGED] },
    },
    // 81：猹看见 Z 字形的战壕，下令撤退；围墙上射出火箭，战壕里哨声一响玩家冲了出来
    {
      id: "evt-nr-retreat", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "西边，猹摸到林子边缘，看见围墙前十米处，多了一道蜈蚣一样呈Z字形蜿蜒的战壕。"),
        say("猹", "停……不，撤退！所有人后撤！"),
        say("旁白", "几支带火的箭从围墙上飞出，把他们照了个通亮。"),
        say("旁白", "战壕里一声哨响：“冲！”“别让他们跑了！”“德玛西亚！”“为了部落！”“奥利给！”"),
        say("猹", "撤退！撤退！不要停下来跟他们打！所有人往集合点撤退！"),
        say("旁白", "陷入肉搏的外围弟兄被直接抛弃。"),
      ],
      spawnUnits: cha,
    },
    // 81：猹跑到了最前面，前面站着一道人影；二十发子弹打不穿护盾，锤子一抡，B模式
    {
      id: "evt-nr-hammer", trigger: "turn", turn: 7, afterEventIds: ["evt-nr-retreat"],
      dialogues: [
        { ...say("旁白", "猹跑在最前面，忽然迎面撞上一道人影：东拼西凑的盔甲，手里提着一柄古怪的锤子。"), ifAlive: [CHA] },
        { ...say("猹", "给爷死开！"), ifAlive: [CHA] },
        { ...say("旁白", "蝎式冲锋枪二十发子弹倾泻而出，连那人的锤子都没打出一道划痕。"), ifAlive: [CHA] },
        { ...say("chuguang", "哎，真是浪费。"), ifAlive: [CHA] },
        { ...say("旁白", "锤子以不可思议的速度突到猹面前。“B模式——”风瞬间静止，猹的脑袋没了。"), ifAlive: [CHA] },
        { ...say("chuguang", "卧槽……威力这么大吗？"), ifAlive: [CHA] },
        { ...say("旁白", "跟在管理者旁边的玩家们看傻了：“护盾！爆炸！我就看到这俩技能。”“老大牛逼！！”"), ifAlive: [CHA] },
        say("旁白", "见头儿死了，余下的掠夺者腿都吓软了，纷纷丢下武器放弃了抵抗。"),
        say("旁白", "只有打了兴奋剂的奴隶兵忘了怕死，还红着眼往前冲。"),
      ],
      bombard: { coords: [], damage: 400, targetUnitUids: [CHA] },
    },
    // 81：其余人投降；打了兴奋剂的奴隶兵不知道怕，不在投降之列
    {
      id: "evt-nr-surrender", trigger: "turn", turn: 7, afterEventIds: ["evt-nr-hammer"],
      dialogues: [],
      surrenderUnitUids: [SCAR, ...WEST, ...VO_WEST, ...HC_WEST],
    },
  ],
};

export const NIGHT_RAID_UIDS = { FANGCHANG, CHUGUANG, SLAVES, SCAR, DRUGGED, WEST, CHA, TRENCH_SQUADS, LAJIJUN, VO_DRUGGED, VO_WEST, HC_DRUGGED, HC_WEST };
