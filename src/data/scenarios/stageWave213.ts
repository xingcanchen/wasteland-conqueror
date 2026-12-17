import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 629~634 章：清泉市中心的母巢造出了新的母体西娅，教会它剥夺猎物的呼吸（629）。官网发布“浪潮再临”资料片（629）。
// 浪潮比预期来得早，灰绿色的浓雾沿着街道朝北五环线的防线滚过来；新来的异种会绕路、会把人拖进雾里（630~631）。
// 方长想出“保镖”计划：在 06 号防区的大楼上挂满喇叭，二十四小时放音乐，装成玩家们的“母巢”（633）。
// 西娅果然以为发现了人类的母巢，先佯攻巨石城，再把主力压向 06 号防区（633~634）。风暴兵团的狙击手射爆了三只菌噬死亡爪，
// 啃食者从地铁站的出入口涌出来，暴君冲上台阶把玩家撕成两半；死亡兵团调头直奔北二环线去找西娅，
// 燃烧兵团在二环线边缘的大楼顶上背起了滑翔伞（634）。
// 北为 06 号防区的后方和“保镖”电台，中间是用混凝土墙连起来的火力支点大楼，南边是浪潮涌来的城区。
const MAP = [
  "..u..u.C.u..u...", // 0  155mm 炮阵地(3,0)(12,0)；“保镖”战地电台(7,0)
  ".u..R..RR..R..u.", // 1
  "u...R...R..R...u", // 2
  "C...C...C...C..C", // 3  火力支点大楼(0,3)(4,3)(8,3)(12,3)(15,3)，大楼之间是顶着铁丝网的混凝土墙
  "...R....R....R..", // 4
  ".u.R.u..R..u.R.u", // 5  1、2、3 号阵地
  "u..R..u.R....R..", // 6  地铁站出入口(6,6)(11,7)
  "..uR....R..u.R.u", // 7
  ".u.R.u..R.u..R..", // 8
  "u..R..u.R..u.R.u", // 9
  ".u.R.u..R..u.R..", // 10 浪潮从南边的城区涌来
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", R: "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const RADIO = ax(7, 0);
const BASTION_COLS = [0, 4, 8, 12, 15];
const BASTIONS = BASTION_COLS.map((col) => ax(col, 3));
// 正对着三个前沿阵地的三栋大楼是防线的骨架，丢一栋浪潮就漏进来了
const KEY_BASTIONS = [ax(4, 3), ax(8, 3), ax(12, 3)];
const WALL_COLS = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14];
const POSTS = [ax(3, 5), ax(8, 5), ax(13, 5)];
const SUBWAY = [ax(6, 6), ax(11, 7)];
// 墙外的前沿：泉水、卡卡罗特、坟头捉鬼顶在这里
const FORWARD = [ax(4, 4), ax(8, 4), ax(12, 4)];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 633：方长他们在广播站里守着话筒，外面几十只大喇叭像爬山虎一样挂满了墙
  { ...site(7, 0, "“保镖”战地电台", "alliance", true), ...noIncome },
  { col: 3, row: 0, terrain: "plains", label: "155mm炮阵地" },
  { col: 12, row: 0, terrain: "plains", label: "155mm炮阵地" },
  // 630：一栋栋高楼被顶着铁丝网的混凝土墙连起来，像古典时期棱堡的棱角一样向邻近的街道投射火力
  ...BASTION_COLS.map((col): GridBrush => ({ ...site(col, 3, "火力支点大楼", "alliance", [4, 8, 12].includes(col)), ...noIncome })),
  ...WALL_COLS.map((col): GridBrush => ({ col, row: 3, terrain: "plains", structure: { kind: "trench", faction: "alliance" } })),
  { col: 3, row: 5, terrain: "road", label: "06号防区1号阵地" },
  { col: 8, row: 5, terrain: "road", label: "06号防区2号阵地" },
  { col: 13, row: 5, terrain: "road", label: "06号防区3号阵地" },
  // 634：一只只啃食者从地铁站的出入口涌了出来
  { col: 6, row: 6, terrain: "ruins", label: "地铁站出入口" },
  { col: 11, row: 7, terrain: "ruins", label: "地铁站出入口" },
];
// 墙后和前沿阵地在联盟手里，再往南是浪潮的地盘
const startOwner = (_col: number, row: number) => (row <= 5 ? "alliance" : "mutants");

const toRadio = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: RADIO } });
// 冲着正面的大楼去：按出发的列分给西、中、东三栋
const toLine = <T extends { q: number; r: number }>(v: T) => {
  const col = v.q + Math.floor(v.r / 2);
  return { ...v, aiOrder: { kind: "attack" as const, target: KEY_BASTIONS[col < 6 ? 0 : col < 10 ? 1 : 2] } };
};

// 风暴兵团守 06 号防区：泉水指挥官、卡卡罗特、坟头捉鬼；还有防区的正规军和 155mm 火炮（630~634）
const QUANSHUI = "wv-quanshui";
const KAKA = "wv-kaka";
const FENTOU = "wv-fentou";
const SNIPERS = "wv-snipers";
const REGULARS = ["wv-r1", "wv-r2"];
const GUNS = ["wv-g1", "wv-g2"];
const defenders = [
  u(QUANSHUI, "storm_shield_squad", "alliance", 8, 4, "quanshui"),
  u(KAKA, "storm_shield_squad", "alliance", 4, 4), u(FENTOU, "exo_infantry", "alliance", 12, 4),
  u(SNIPERS, "exo_infantry", "alliance", 8, 3),
  u(REGULARS[0], "graycoat_infantry", "alliance", 4, 3), u(REGULARS[1], "graycoat_infantry", "alliance", 12, 3),
  u(GUNS[0], "field_gun_155", "alliance", 3, 0), u(GUNS[1], "field_gun_155", "alliance", 12, 0),
];

// 浪潮：啃食者和爬行者打头，暴君跟在后面（634）
const FRONT = ["wv-f1", "wv-f2", "wv-f3", "wv-f4", "wv-f5"];
const TYRANTS = ["wv-t1", "wv-t2", "wv-t3"];
const tide = [
  toLine(u(FRONT[0], "crawler_swarm", "mutants", 2, 8)), toLine(u(FRONT[1], "crawler_swarm", "mutants", 6, 8)),
  toLine(u(FRONT[2], "crawler_swarm", "mutants", 9, 7)), toLine(u(FRONT[3], "crawler_swarm", "mutants", 12, 8)),
  toLine(u(FRONT[4], "crawler_swarm", "mutants", 14, 7)),
  toLine(u(TYRANTS[0], "mold_tyrant", "mutants", 8, 9)),
];
// 634：大量子实体从地下通道涌出
const SURGE = ["wv-s1", "wv-s2", "wv-s3", "wv-s4"];
const surge = [
  toLine(u(SURGE[0], "crawler_swarm", "mutants", 6, 6)), toLine(u(SURGE[1], "crawler_swarm", "mutants", 11, 7)),
  toLine(u(SURGE[2], "crawler_swarm", "mutants", 4, 10)), toLine(u(SURGE[3], "crawler_swarm", "mutants", 13, 10)),
];
// 634：三只菌噬死亡爪沿着大楼的边缘，带着数十只被黏菌侵蚀的异种摸过来
const CLAWS = ["wv-c1", "wv-c2", "wv-c3"];
const claws = [
  toRadio(u(CLAWS[0], "mold_deathclaw", "mutants", 0, 6)), toRadio(u(CLAWS[1], "mold_deathclaw", "mutants", 1, 7)),
  toRadio(u(CLAWS[2], "mold_deathclaw", "mutants", 0, 8)),
];
// 634：母巢命令西娅不要犹豫，浪潮的主力压上来
const MAIN = ["wv-m1", "wv-m2", "wv-m3", "wv-m4"];
const main = [
  toLine(u(MAIN[0], "crawler_swarm", "mutants", 3, 9)), toLine(u(MAIN[1], "crawler_swarm", "mutants", 10, 9)),
  toLine(u(MAIN[2], "crawler_swarm", "mutants", 15, 9)),
  toLine(u(TYRANTS[1], "mold_tyrant", "mutants", 6, 10)), toLine(u(TYRANTS[2], "mold_tyrant", "mutants", 12, 10)),
  toLine(u(MAIN[3], "crawler_swarm", "mutants", 8, 10)),
];
// 老玩家、硬核：浪潮更厚
// 634：浪潮一波接一波，冲过了火力网的封锁
const SECOND = ["wv-n1", "wv-n2", "wv-n3", "wv-n4"];
const second = [
  toLine(u(SECOND[0], "crawler_swarm", "mutants", 2, 10)), toLine(u(SECOND[1], "crawler_swarm", "mutants", 9, 10)),
  toLine(u(SECOND[2], "crawler_swarm", "mutants", 14, 10)), toLine(u(SECOND[3], "mold_tyrant", "mutants", 11, 9)),
];
const veteranExtra = [toLine(u("wv-mv1", "crawler_swarm", "mutants", 4, 7)), toLine(u("wv-mv2", "crawler_swarm", "mutants", 10, 8))];
const hardcoreExtra = [toLine(u("wv-mh1", "mold_tyrant", "mutants", 5, 9)), toLine(u("wv-mh2", "crawler_swarm", "mutants", 15, 8))];

export const STAGE_WAVE_213: ScenarioDef = {
  ...blueprint212("all-213-wave"), width: 16, height: 11,
  // 清泉市北四环外的街区：沿用 65 号街那一关的画面
  mapArtOrder: 6,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "西娅掀起的浪潮" },
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["quanshui"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 1 as const } : t)),
  units: [...defenders, ...tide],
  difficultyUnits: { veteran: veteranExtra, hardcore: hardcoreExtra },
  objectives: [
    { id: "obj-wv-radio", type: "survive", text: "守住“保镖”电台和正面的三栋火力支点大楼，把浪潮拖在06号防区", targetCoords: [RADIO, ...KEY_BASTIONS], untilEventIds: ["evt-wv-hold"] },
    { id: "obj-wv-claws", type: "eliminate", text: "打掉摸过来的菌噬死亡爪", targetUnitUids: CLAWS, optional: true },
    { id: "obj-wv-tyrants", type: "eliminate", text: "放倒冲上台阶的暴君", targetUnitUids: TYRANTS, optional: true },
  ],
  introDialogues: [
    say("旁白", "清泉市中心，母巢造出了新的母体西娅，在它身上倾注了额外的心血。"),
    say("旁白", "官网公告：“浪潮再临”资料片发布！这可能将是开服以来最严峻的考验！"),
    say("旁白", "浪潮比生物研究所预期的来得早。灰绿色的浓雾如同山洪崩塌，朝北五环线滚了过来。"),
    say("chuguang", "不必在意我的安危，你该在意的是这道防线背后的所有人。"),
    say("旁白", "这回的异种学会了绕路，还会把人拖进雾里。泉水开始怀疑：这次强化的是脑子？"),
    say("旁白", "方长的“保镖”计划：06号防区的大楼挂满喇叭，整天放音乐，装成玩家们的“母巢”。"),
    say("旁白", "蚊子抢过话筒：“只因——”几个力量系玩家赶紧把他架出了门。"),
    say("旁白", "西娅对它的母亲说：“我发现他们的母巢了。”"),
    say("quanshui", "我们的敌人已经上钩了！"),
    say("quanshui", "猎物正在蠢蠢欲动，一场硬仗就要来了！"),
  ],
  victoryDialogues: [
    say("旁白", "06号防区顶住了浪潮最凶的一轮冲击，喇叭里的歌还在放。"),
    say("旁白", "三千名死亡兵团的玩家坐着武装卡车调转方向，直奔北二环线去找那个西娅。"),
    say("旁白", "二环线边缘的大楼楼顶，两架蝰蛇放下了燃烧兵团的玩家和二十只滑翔机。"),
    say("laobai", "你小子想好了？你这身装备可不便宜。"),
    say("yeshi", "嗐，多大点事儿。"),
    say("laobai", "确实，一件装备而已……对了，我的斧子要是掉了，记得帮我捡回来。"),
    say("旁白", "清泉市中心，那个开服以来便存在着的“地狱级难度”关卡。"),
  ],
  events: [
    // 634：西娅一声令下；带着绿烟的肉块落在阵地附近，炸开带腐蚀性的酸雾
    {
      id: "evt-wv-surge", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "西娅注视着自己的孩子们：“上吧，孩子们。吞噬他们！”"),
        say("旁白", "一枚枚拖着绿烟的肉块落在阵地附近，炸开了一团团带腐蚀性的酸雾。"),
      ],
      bombard: { coords: FORWARD, damage: 25, targetFactions: ["alliance"] },
    },
    // 634：大量子实体从地下通道涌出
    {
      id: "evt-wv-subway", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "通讯频道炸开了锅：“大量子实体正从地下通道涌出！数量预计在百万以上！”"),
        say("旁白", "“妈耶……全城的异种都跑出来了吗？！”“哈哈，来的正好！”"),
      ],
      spawnUnits: surge,
    },
    // 634：三只菌噬死亡爪沿着大楼的边缘摸过来
    {
      id: "evt-wv-claws", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "三只菌噬死亡爪沿着大楼的边缘移动，带着数十只被黏菌侵蚀的异种摸了过来。"),
      ],
      spawnUnits: claws,
    },
    // 634：早已等候多时的风暴兵团开火，一只菌噬死亡爪当场被射爆了头颅
    {
      id: "evt-wv-snipe", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "早已等候多时的风暴兵团开了火。一只菌噬死亡爪当场被射爆了头颅。"),
        say("旁白", "趴在窗户后面的坟头捉鬼嘿嘿笑了声。"),
        say("坟头捉鬼", "感觉这母体的微操技术不怎么行啊。"),
        say("卡卡罗特", "别放松警惕，这才刚开始，后面还等着一群呢！"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [CLAWS[0]] },
    },
    // 634：母巢命令西娅不要犹豫；浪潮的主力压了上来
    {
      id: "evt-wv-main", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "母巢对西娅说：“不要犹豫——那只会招致更多的死亡！这便是我们的宿命！”"),
        say("旁白", "啃食者涌到大厦下方。“兄弟们！抄家伙！”“跟它们拼了！！”"),
      ],
      spawnUnits: main,
    },
    // 634：死亡兵团接到新任务，调头直奔北二环线
    {
      id: "evt-wv-death", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "原本要来06号防区支援的死亡兵团，接到了新的任务。"),
        say("bianyuan", "我们的任务是帮他们一把，不过不是去帮他们解围。"),
        say("bianyuan", "前进！！"),
        say("旁白", "浪潮一波接一波地冲过火力网的封锁，涌到了大楼底下。"),
      ],
      spawnUnits: second,
    },
    // 634：西娅察觉到那群人类直奔北二环线而来，有些慌了
    {
      id: "evt-wv-panic", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "西娅慌了：“母亲……他们发现我了。”母巢安慰它：“我已经向你的方向派出了增援。”"),
        say("旁白", "通讯频道里传来：“坚持住！最终的胜利一定属于我们！”"),
      ],
    },
    {
      id: "evt-wv-hold", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "枪声与火炮的喧嚣揉碎了清泉市的夜晚。“保镖”电台还在放歌。"),
      ],
    },
  ],
};

export const WAVE_UIDS = { QUANSHUI, KAKA, FENTOU, SNIPERS, REGULARS, GUNS, FRONT, TYRANTS, SURGE, CLAWS, MAIN, SECOND, RADIO, BASTIONS, KEY_BASTIONS, POSTS, SUBWAY, FORWARD };
