import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 443~444 章：行动代号“落霞”。骷髅兵团的 35 辆坦克要在黄昏前赶到失落谷，突击驻着满编万人队的机场。
// 443：军团预判了路线。猎鹰王国第一装甲摩托千人队把 40 辆重坦一字排开埋进沙里当炮台，散兵坑填线，50 辆征服者五号游在两翼。
// 联盟的二号坦克（155mm）和五辆二号 B 型坦克歼击车（60 兆焦电磁炮）从防线南侧捅穿了过去。
// 被打断履带、被击毁的车上下来的人编成 B 组：“哪怕只能拖延他们一分钟，甚至是一秒！”“我们论坛上见！”
// 然后沙丘上立着一辆看不见热源的坦克。五枚钢针齐中，没有一丝划痕；它一炮殉爆了一辆二号 B 型：徘徊者。
// 鼹鼠：二号 B 型编为 C 组随他向西北，其余向西南散开，机场东侧汇合。
// 444：五辆坦歼陆续被击毁；15 辆二号坦克脱离。鼹鼠的车被打穿首下却没炸，半小时后连了回来，驾驶员抢修电容器。
// 伊蕾娜、精灵王富贵和三名装甲掷弹兵打掉摸上来的十人队，发动一辆被 155 震瘫的征服者五号朝徘徊者开炮；
// 斯坦转过车体开火的一瞬间，迈斯纳效应装甲是关着的——鼹鼠的最后一炮把它轰成了两截。伊蕾娜和富贵没能出来。
// 这一关：徘徊者从头到尾立在沙丘上，谁也打不动它（双方互不攻击），它的炮由剧情按回合打出来：
// 第 4 回合起四辆坦歼陆续殉爆，第 6 回合鼹鼠的车中弹，第 7 回合电容器修好。
// 要做的事：占住西南的出口（让二号坦克冲向机场）、击毁徘徊者（电容器修好后占住那辆抛锚的轻坦，用它骗徘徊者开炮）。
// 徘徊者没了之后轻坦丢了也不要紧，最后只看出口在不在手里（制作人定）。玩家比原著那一段多两辆二号坦克（制作人定）。
const MAP = [
  "...M.......u...u", // 0
  ".....M..........", // 1
  "..M..C...u......", // 2 (5,2) 抛锚的征服者五号
  "...M.....u...u..", // 3
  ".M..............", // 4
  "....M....u.....u", // 5 (3,5) 沙丘上的徘徊者
  ".M..........u...", // 6
  "...M.....u......", // 7
  "..M.......C..u..", // 8 (10,8) 被压制的散兵坑
  "C...M...........", // 9 (0,9) 西南的出口
  "..M......u.....u", // 10
];
// M = 沙丘（坦克翻不过去）；u = 弹坑和残骸
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const BAIT = ax(5, 2);
const EXIT = ax(0, 9);
const PIT = ax(10, 8);
const DUNE = ax(3, 5);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
// 443：重坦一字排开埋在沙子里当固定炮台，散兵坑填线
const LINE: Array<[number, number]> = [[9, 1], [9, 2], [9, 3], [9, 4], [9, 5], [9, 6], [9, 7]];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  ...LINE.map(([col, row]): GridBrush => ({ col, row, terrain: TERRAIN[MAP[row][col]], structure: { kind: "trench", faction: "falcon" } })),
  // 444：“西北侧方向有一辆抛锚的轻坦……我没记错的话是被155击毁的。”
  { ...site(5, 2, "抛锚的征服者五号 · 被155震瘫", "falcon", true), ...noIncome },
  // 443：“其余部队向西南方向散开前进！”“我们在机场东侧汇合！”
  { ...site(0, 9, "西南 · 通往失落谷机场", "falcon", true), ...noIncome },
  // 443：B 组占了先前被坦克压制的散兵坑，从里面刨出被沙土埋着的反坦克武器和 10 毫米重机枪
  { ...site(10, 8, "被压制的散兵坑 · 沙里埋着反坦克武器", "falcon"), ...noIncome,
    structure: { kind: "trench", faction: "falcon" } },
];
// 落霞行省的戈壁滩：这一线是猎鹰王国的防区
const startOwner = () => "falcon" as const;

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const falcon = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 | 3 = 1, hp = 1) => u(uid, defId, "falcon", col, row, undefined, hp, vet);
const ours = (uid: string, defId: string, col: number, row: number, hp = 1, generalId?: string) => u(uid, defId, "alliance", col, row, generalId, hp, 2);

const MOLES = "lx-moles";
// 五辆二号 B 型坦克歼击车：鼹鼠坐其中一辆
const TDS = ["lx-td-1", "lx-td-2", "lx-td-3", "lx-td-4"];
const TANKS = ["lx-tank-1", "lx-tank-2", "lx-tank-3", "lx-tank-4", "lx-tank-5", "lx-tank-6", "lx-tank-7", "lx-tank-8", "lx-tank-9"];
const column = [
  ours(TANKS[0], "alliance_tank_2", 12, 5),
  ours(TANKS[1], "alliance_tank_2", 12, 6),
  ours(TANKS[2], "alliance_tank_2", 13, 4),
  ours(TANKS[3], "alliance_tank_2", 13, 7),
  ours(TANKS[4], "alliance_tank_2", 12, 7),
  ours(TANKS[5], "alliance_tank_2", 13, 5),
  ours(TANKS[6], "alliance_tank_2", 13, 6),
  ours(TANKS[7], "alliance_tank_2", 12, 4),
  ours(TANKS[8], "alliance_tank_2", 15, 5),
  ours(MOLES, "alliance_tank_2b", 14, 6, 1, "moles"),
  ours(TDS[0], "alliance_tank_2b", 14, 4),
  ours(TDS[1], "alliance_tank_2b", 14, 5),
  ours(TDS[2], "alliance_tank_2b", 14, 7),
  ours(TDS[3], "alliance_tank_2b", 15, 6),
  // 运兵卡上的步兵紧跟在坦克后面
  ours("lx-inf-1", "exo_infantry", 15, 4),
  ours("lx-inf-2", "exo_infantry", 15, 7),
];
// 443：十支步兵小队被迫下车，还活着的只剩 79 个，编成 B 组
const B_GROUP = ["lx-bgroup-1", "lx-bgroup-2"];
// 444：伊蕾娜趴在散兵坑里被一发高爆弹震晕过，她和精灵王富贵、三名装甲掷弹兵在 B 组里
const IRENA = B_GROUP[0];
const bGroup = [ours(IRENA, "exo_infantry", 11, 4, 0.6, "irena"), ours(B_GROUP[1], "exo_infantry", 11, 7, 0.6)];
const AT_SQUAD = "lx-at";
const atSquad = ours(AT_SQUAD, "exo_infantry", 11, 9, 0.7);

// 立在沙丘上的黑影：迈斯纳效应装甲，谁也打不动它
const WANDERER = "lx-wanderer";
const wanderer = { ...hold(u(WANDERER, "wanderer_tank", "legion", 3, 5, "stan"), 0), dormant: true, dormantNote: "剧情里打不动 · 等电容器修好，用那辆轻坦骗它开炮" };

// 埋在沙里的重坦：不动。443：防线南侧已经挨了 155 和电磁炮的头几轮齐射，“命中炮塔！”
const HEAVIES = ["lx-heavy-1", "lx-heavy-2", "lx-heavy-3", "lx-heavy-4"];
const line = [
  hold(falcon(HEAVIES[0], "conqueror_11", 9, 1), 0),
  hold(falcon(HEAVIES[1], "conqueror_10", 9, 3, 1, 0.7), 0),
  hold(falcon(HEAVIES[2], "conqueror_11", 9, 5, 1, 0.6), 0),
  hold(falcon(HEAVIES[3], "conqueror_10", 9, 7, 1, 0.5), 0),
  hold(falcon("lx-pit-1", "falcon_infantry", 9, 2), 0),
  hold(falcon("lx-pit-2", "falcon_infantry", 9, 4), 0),
  hold(falcon("lx-pit-3", "falcon_infantry", 9, 6), 0),
  hold(falcon("lx-pit-4", "falcon_infantry", 10, 8), 0),
];
// 敌军不听“进攻目标”：离要守的格子最近的那一队会自己回去守（哪怕它是埋着不动的），其余的扑向我方。
// 所以谁去守出口和轻坦，是靠出场位置定的：两翼的轻坦都出在防线以东，离得比防线上的人远，只管冲我方的队列；
// 第 5 回合的追兵、第 7 回合的步兵队出在防线以西，一出场就是离那两处最近的人。
// 游在两翼的征服者五号：打不穿二号的正面，但打得断履带
const wings = [falcon("lx-light-1", "conqueror_5", 11, 0), falcon("lx-light-2", "conqueror_5", 11, 10)];
const extraWings = {
  veteranOnly: [falcon("lx-vo-1", "conqueror_5", 10, 1), hold(falcon("lx-vo-2", "falcon_infantry", 9, 9, 2), 0)],
  hardcore: [falcon("lx-h-1", "conqueror_5", 10, 1), hold(falcon("lx-h-2", "falcon_infantry", 9, 9), 0)],
};
const flankers = [falcon("lx-light-3", "conqueror_5", 10, 0), falcon("lx-light-4", "conqueror_5", 10, 10)];
const flankersVeteran = [falcon("lx-light-v1", "conqueror_5", 10, 9)];
const flankersHardcore = [falcon("lx-light-h1", "conqueror_5", 10, 9)];
// 444：散在十数公里战线上的重坦离开掩体，调转方向，一边追击一边集结
const pursuit = [falcon("lx-chase-1", "conqueror_10", 7, 0), falcon("lx-chase-2", "conqueror_5", 7, 10, 1, 0.7)];
const pursuitVeteran = [falcon("lx-chase-v2", "conqueror_5", 4, 10)];
// 444：第十一步兵队九个人从沙丘上走下来，背着反坦克火箭筒
const squad11 = [falcon("lx-squad11", "falcon_infantry", 2, 3, 2)];
const squad11Veteran = [falcon("lx-squad11-v", "falcon_infantry", 2, 7, 2)];

export const STAGE_WANDERER_212: ScenarioDef = {
  ...blueprint212("all-212-wanderer"), width: 16, height: 11,
  // 失落谷以东的戈壁滩：和「失落谷」同一片沙漠，用同一套画面
  mapArtOrder: 10,
  mapLight: "dusk",
  hostileFactions: ["falcon", "legion"],
  factionLabels: { falcon: "猎鹰王国 · 第一装甲摩托千人队", legion: "军团 · 斯坦的“徘徊者”" },
  // 长途奔袭的装甲矛头：不能征兵，被击毁掉线的人今晚回不来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["moles", "irena"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "alliance", "falcon", brushes, startOwner),
  units: [...column, wanderer, ...line, ...wings],
  difficultyUnits: extraWings,
  objectives: [
    { id: "obj-lx-exit", type: "capture", text: "向西南散开：占住出口，让二号坦克冲向机场", targetCoords: [EXIT] },
    { id: "obj-lx-wanderer", type: "eliminate", text: "击毁徘徊者：等电容器修好，占住沙丘北边那辆抛锚的征服者五号，发动它骗徘徊者开炮", targetUnitUids: [WANDERER] },
    { id: "obj-lx-pit", type: "capture", text: "占下被压制的散兵坑，把沙里的反坦克武器刨出来", targetCoords: [PIT], optional: true },
  ],
  introDialogues: [
    say("旁白", "行动代号“落霞”。黄昏前骷髅兵团要赶到失落谷东侧，在“云蜓”扑翼机掩护下突击万人队驻守的机场。"),
    say("旁白", "路上每耽误一秒，联盟本土的威胁就多一分。"),
    say("旁白", "军团预判了这条路。猎鹰王国第一装甲摩托千人队把重坦埋进沙里当炮台，散兵坑填线，轻坦游在两翼。"),
    say("旁白", "他们没算到一件事：联盟把60兆焦的电磁炮装上了二号B型坦克歼击车。那本来是战舰上的舰炮。"),
    say("旁白", "一辆想包抄左翼的征服者五号轻坦挨了一发155高爆弹，乘员被震死，车抛锚在弹坑旁。"),
    say("旁白", "二号坦克里嚷成一片：“命中炮塔！”“哈哈哈哈！这155的威力简直太牛逼了！”"),
    say("旁白", "“别废话了，那个力量系的赶紧装弹！”“草，老子有ID！”"),
    say("moles", "不要恋战，继续前进！"),
  ],
  victoryDialogues: [
    { ...say("旁白", "徘徊者的车长斯坦到死都不知道发生了什么。那辆轻坦里的伊蕾娜和富贵，这回也死得不能再死了。"), ifAlive: [IRENA] },
    { ...say("旁白", "徘徊者的车长斯坦到死都不知道发生了什么。那辆轻坦里的富贵他们，这回也死得不能再死了。"), ifDead: [IRENA] },
    { ...say("旁白", "趴在电容器旁的驾驶员被电得直抽，爬到观察窗前一看：“成了……？”“牛逼！！！兄弟，怎么办到的？”"), ifAlive: [MOLES] },
    { ...say("moles", "只要在它开火的一瞬间开火，只要在它的护甲重新生效前命中它……就有希望将它击毁。"), ifAlive: [MOLES] },
    { ...say("moles", "当然……这只是我的推测。"), ifAlive: [MOLES] },
    { ...say("旁白", "“……但你猜对了。”"), ifAlive: [MOLES] },
    { ...say("moles", "准确的说，是赌对了……"), ifAlive: [MOLES] },
    { ...say("旁白", "它开炮的那一瞬间，护甲是关着的——这是鼹鼠留在频道里的推测。赌对了。"), ifDead: [MOLES] },
    say("旁白", "十五辆二号坦克脱离了战场。剩下近一百公里的越野路，两三个小时，赶得上太阳落山前到机场。"),
    { ...say("旁白", "鼹鼠恍惚看见一行金色的弹窗：【恭喜“峡谷在逃鼹鼠”……等一众玩家，拿下“徘徊者”坦克首杀！】"), ifAlive: [MOLES] },
    say("旁白", "论坛上，听说鼹鼠要单挑徘徊者，云玩家们正嚷着开盘下注。"),
    say("irena", "你们别赌了，鼹鼠这么久没下来，我估计八成已经搞定了，这时候开盘不是送钱吗。"),
    say("wenzi", "你咋知道他不是因为丢人了不好意思上论坛？"),
    say("yeshi", "我靠！有道理啊！"),
    say("旁白", "而失落谷那头，等不到坦克的“云蜓”扑翼机已经独自扑向了机场。"),
  ],
  events: [
    // 443：两翼的轻坦
    {
      id: "evt-lx-wings", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "游在两翼的征服者五号扑了上来。六十毫米炮打不穿二号坦克的正面，但足以打断履带。"),
        say("旁白", "两辆断了履带的二号坦克不再抢修，把自己当成固定炮台：“别管我们——”“你们继续前进！”"),
      ],
      spawnUnits: flankers,
      difficultySpawns: { veteranOnly: flankersVeteran, hardcore: flankersHardcore },
    },
    // 443：B 组
    {
      id: "evt-lx-bgroup", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "四辆坦克、五辆运兵卡、两辆补给卡被击毁。十支步兵小队被迫下车，还活着的只剩七十九个。"),
        { ...say("moles", "各小队注意，所有失去机动能力的单位编成B组……"), ifAlive: [MOLES] },
        { ...say("moles", "用你们能想到的一切方式，攻击距离你们最近的敌方单位，哪怕只能拖延他们一分钟，甚至是一秒！"), ifAlive: [MOLES] },
        { ...say("moles", "我们论坛上见！"), ifAlive: [MOLES] },
        { ...say("旁白", "指挥车失联了。失去机动能力的人自发编成B组，在频道里呼应：拖住最近的敌人，论坛上见！"), ifDead: [MOLES] },
        say("旁白", "“B组1小队收到！”“2队收到！”“嗷嗷嗷！3队冲了！”“永不撤退！！”"),
      ],
      spawnUnits: bGroup,
    },
    // 443：沙丘上的黑影开炮了
    {
      id: "evt-lx-wanderer", trigger: "turn", turn: 4,
      dialogues: [
        say("精灵王富贵", "发现敌方坦克……那玩意儿是坦克吗？奇怪，我看不见它的热源。"),
        { ...say("moles", "前方2.5公里目标！坦歼车组开火！"), ifAlive: [MOLES] },
        say("旁白", "五声音爆，五枚二十公斤重的钢针齐齐命中。那辆坦克的外壳上，连一丝火花和划痕都没有。"),
        say("精灵王富贵", "卧槽……"),
        say("旁白", "一枚弹壳从对面的车体里抛了出来。队列左侧的一辆二号B型，殉爆成了一团火球。"),
        { ...say("moles", "草……是徘徊者！"), ifAlive: [MOLES] },
        { ...say("moles", "2号B型坦克编为C组，随我向西北方向前进！"), ifAlive: [MOLES] },
        { ...say("moles", "其余部队向西南方向散开前进！我们在机场东侧汇合！"), ifAlive: [MOLES] },
        { ...say("旁白", "是徘徊者。剩下的人不用谁下令：坦歼向西北引开它，其余向西南散开，机场东侧汇合。"), ifDead: [MOLES] },
      ],
      bombard: { coords: [], damage: 9999, targetUnitUids: [TDS[0]] },
    },
    // 444：坦歼陆续被击毁；重坦离开掩体追上来
    {
      id: "evt-lx-shots", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "迈斯纳效应装甲：炮弹根本碰不到它，贴上去之前就被磁场弹飞了。六十兆焦的钢针也一样。"),
        say("旁白", "它每转一次车体，就有一辆坦歼变成火球。趁坦歼还能开炮，能多轰掉多少敌人算多少。"),
        say("旁白", "防线上的重坦离开了掩体，调转方向，一边追击一边集结。"),
      ],
      bombard: { coords: [], damage: 9999, targetUnitUids: [TDS[1], TDS[2]] },
      spawnUnits: pursuit,
      difficultySpawns: { veteranOnly: pursuitVeteran },
    },
    {
      id: "evt-lx-shot4", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "论坛上一片哀嚎：“妈的！那玩意儿是不是锁血了？！”“六十兆焦啊！舰炮都干不穿吗？！”"),
      ],
      bombard: { coords: [], damage: 9999, targetUnitUids: [TDS[3]] },
    },
    // 444：鼹鼠的车被打穿了首下，却没有炸
    {
      id: "evt-lx-hit", trigger: "turn", turn: 6,
      dialogues: [
        { ...say("旁白", "最后一辆坦歼也中弹了。鼹鼠只觉脚底下一抖，眼前就多了一行淡蓝色的【连接断开】。"), ifAlive: [MOLES] },
        { ...say("旁白", "炮弹打穿了右侧首下，离金属氢电池只差一点点：这台“打火机”没有炸。可电容器坏了。"), ifAlive: [MOLES] },
        // 鼹鼠的车先被别人打趴了：还是这一辆，没炸
        { ...say("旁白", "最后一辆坦歼早就趴在了反斜面下：首下被打穿，却没有炸。可电容器坏了。"), ifDead: [MOLES] },
      ],
      bombard: { coords: [], damage: 125, targetUnitUids: [MOLES] },
    },
    // 444：电容器修好了；第十一步兵队摸了上来
    {
      id: "evt-lx-capacitor", trigger: "turn", turn: 7,
      dialogues: [
        { ...say("旁白", "半小时后，鼹鼠居然连了回来。驾驶员也在，正把电容器上断了的线头一根根接回去。"), ifAlive: [MOLES] },
        { ...say("moles", "反正也就一次机会……虽然不一定管用，但我想再试一次。"), ifAlive: [MOLES] },
        { ...say("irena", "……卧槽？你还活着？"), ifAlive: [MOLES, IRENA] },
        { ...say("moles", "嘿嘿，非酋当久了，欧皇一回不是很正常？"), ifAlive: [MOLES, IRENA] },
        { ...say("irena", "那……现在咋整？"), ifAlive: [MOLES, IRENA] },
        { ...say("moles", "听好了……不管能不能成功，我们现在还有一次机会，而且只有一次。"), ifAlive: [MOLES] },
        { ...say("moles", "你们现在的位置，西北侧方向有一辆抛锚的轻坦……我没记错的话是被155击毁的。"), ifAlive: [MOLES] },
        { ...say("irena", "然后呢？"), ifAlive: [MOLES, IRENA] },
        { ...say("moles", "想办法发动它！"), ifAlive: [MOLES] },
        { ...say("irena", "我靠……我没开过坦克啊。"), ifAlive: [MOLES, IRENA] },
        { ...say("moles", "不要紧！你们听我指挥就好……"), ifAlive: [MOLES, IRENA] },
        { ...say("旁白", "反斜面下那辆没炸的二号B型里，有人把电容器上断了的线头接了回去。还能再充一次能。"), ifDead: [MOLES] },
        { ...say("旁白", "频道里翻出鼹鼠留的猜测：开炮瞬间它护甲可能关着！去占西北那辆抛锚轻坦诱敌，机会只有一次。"), ifDead: [MOLES] },
        say("旁白", "沙丘上走下来九个猎鹰王国的轻步兵，拎着步枪、背着反坦克火箭筒，朝那辆没炸的坦歼围了过来。"),
      ],
      spawnUnits: squad11,
      difficultySpawns: { veteranOnly: squad11Veteran },
    },
    // 444：轻坦开炮，徘徊者转过车体——开火的一瞬间，鼹鼠松开了开关
    {
      id: "evt-lx-kill", trigger: "capture", coord: BAIT, afterEventIds: ["evt-lx-capacitor"],
      dialogues: [
        { ...say("旁白", "伊蕾娜和富贵钻进了那辆征服者五号。六十毫米的炮弹刮过徘徊者的侧面，像牙签刮在黑板上。"), ifAlive: [IRENA] },
        { ...say("旁白", "富贵带着装甲掷弹兵钻进了那辆征服者五号。六十毫米的炮弹刮过徘徊者，像牙签刮在黑板上。"), ifDead: [IRENA] },
        say("stan", "……几只垂死挣扎的虫子罢了。"),
        say("旁白", "徘徊者的车体左转了六十度，黑洞洞的炮口对了过来。"),
        { ...say("irena", "打中了没？"), ifAlive: [IRENA] },
        { ...say("精灵王富贵", "中了！"), ifAlive: [IRENA] },
        { ...say("irena", "有用吗？"), ifAlive: [IRENA] },
        { ...say("精灵王富贵", "有……个锤子用啊！"), ifAlive: [IRENA] },
        { ...say("irena", "问这个已经没意义了，只能信他一回了……总之，死之前再来一发？"), ifAlive: [IRENA, MOLES] },
        say("精灵王富贵", "老子跟你拼了！"),
        { ...say("旁白", "徘徊者一炮把轻坦轰成了火球——就在它开火的那一瞬间，鼹鼠的食指松开了开关。"), ifAlive: [MOLES] },
        { ...say("旁白", "徘徊者一炮把轻坦轰成了火球——就在它开火的那一瞬间，反斜面下那辆二号B型里，有人松开了开关。"), ifDead: [MOLES] },
        say("旁白", "二十公斤的钢针像敲在年糕上的棒槌：楔形装甲向内折叠，徘徊者的车体被直接轰成了两截。"),
      ],
      // 开火的一瞬间护甲是关着的：先让它不再“打不动”，再挨这一炮
      defectToFaction: "legion", defectUnitUids: [WANDERER],
      bombard: { coords: [], damage: 9999, targetUnitUids: [WANDERER] },
    },
    // 443：散兵坑里的反坦克武器
    {
      id: "evt-lx-pit", trigger: "capture", coord: PIT,
      dialogues: [
        say("旁白", "拿下了早先被压制的散兵坑，从沙土里刨出反坦克武器和10毫米重机枪，立刻多出一队反坦克步兵。"),
      ],
      spawnUnits: [atSquad],
    },
  ],
};

export const WANDERER_UIDS = { MOLES, IRENA, TDS, TANKS, B_GROUP, AT_SQUAD, WANDERER, HEAVIES };
export const WANDERER_COORDS = { BAIT, EXIT, PIT, DUNE, LINE };
