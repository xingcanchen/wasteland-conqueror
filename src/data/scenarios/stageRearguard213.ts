import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 565~567 章：冠军研究所那一夜之后，奇部落首领伽恩让欧格带五支百人队去尘埃镇，给死在夜十手里的欧鲁报仇（565）。
// 狂风在天上看见五百多个变种人朝尘埃镇开来；燃烧兵团带着居民往北边五十公里外的山区撤。垃圾君、强人所难、
// 我想静静留下断后，刚到的丛林兵团二十名重步兵也留了下来：“咱就是来送死的！”（565）
// 二十人分成五支小队，在林子边上用火箭筒伏击车队，再拿 XB-1“咆哮者”爆弹枪扫；欧格让越野车拉烟掩护步兵冲锋，
// 强人所难的陷阱绊倒了右翼的百人队，他自己拉响了腰上的炸药（566）。变种人冲进林子，午夜杀鸡抡着伐木斧肉搏，
// 垃圾君进场收割，掏了大个子匹多的喉咙；二十三个人打到最后，变种人死了两百二十个（567）。
// 北为尘埃镇（居民刚撤走），中间是林子，南边是变种人车队开过来的旷野；和狂潮线欧格那一关是同一片地方。
const MAP = [
  "..u.CCC.u.......", // 0 尘埃镇(5,0)：居民刚撤走
  "....u.u.........", // 1 镇外的田地
  "FFF.FFFFF.FFFFFF", // 2 森林北缘
  "FFFFF.FFFFFF.FFF", // 3
  "F.FFFFF.FFFF.FFF", // 4
  "FFFF.FFFFF.FFFFF", // 5 林子南缘：丛林兵团的伏击线
  "................", // 6 旷野
  "..M.............", // 7
  "............M...", // 8
  "................", // 9 车队
  "................", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const TOWN = ax(5, 0);
// 林子南缘只有两个口子能把车开进去：西边的小路口、东边丛林兵团守着的林缘阵地
const WEST = ax(4, 5);
const EDGE = ax(10, 5);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(5, 0, "尘埃镇（居民刚撤走）", "alliance"), ...noIncome },
  // 566：二十人分成五支小队，沿着林子边上呈弧形散开；变种人从这两个口子冲进林子，就能追上撤离的居民
  { ...site(4, 5, "林子西边的小路口", "alliance", true), ...noIncome },
  { ...site(10, 5, "丛林兵团的林缘阵地", "alliance", true), ...noIncome },
];
// 林子和镇子在断后的人手里，旷野是变种人的
const startOwner = (_col: number, row: number) => (row <= 5 ? "alliance" : "mutants");

// 林子南缘那一排：强人所难带着鼠小弟们在这里打草结、钉钉子、挖坑（566）
const EDGE_TILES = MAP[5].split("").flatMap((ch, col) => (ch === "F" ? [ax(col, 5)] : []));

// 断后的二十三人：丛林兵团五支小队穿 K-10“铁壁”重型外骨骼、端着爆弹枪（其中一支是反坦克小队），
// 垃圾君披着“猎手”外骨骼，静静扛着老白塞给他的 20mm 骑枪；强人所难带着鼠小弟们埋陷阱（565~566）
const SHAJI = "rg-shaji";
const AT = "rg-at";
const SQUADS = ["rg-j1", "rg-j2", "rg-j3"];
const LAJIJUN = "rg-lajijun";
const JINGJING = "rg-jingjing";
const rearguard = [
  u(SHAJI, "jungle_corps", "alliance", 6, 5, "shaji"),
  u(AT, "k10_heavy_infantry", "alliance", 8, 5),
  // 两个口子上各蹲一支小队：小路口(4,5)和林缘阵地(10,5)
  u(SQUADS[0], "k10_heavy_infantry", "alliance", 4, 5), u(SQUADS[1], "k10_heavy_infantry", "alliance", 12, 5),
  u(SQUADS[2], "k10_heavy_infantry", "alliance", 10, 5),
  // 垃圾君潜伏在林子里，等一个进场收割的机会（566）
  u(LAJIJUN, "tamed_deathclaw", "alliance", 7, 3, "lajijun"),
  u(JINGJING, "graycoat_infantry", "alliance", 5, 3),
];

// 欧格和他的五支百人队：焊着撞角和钢板的卡车打头，两翼游弋着武装越野车，没挤上车的在后面跑（565）
const OUGE = "rg-ouge";
const PIDUO = "rg-piduo";
const TRUCKS = ["rg-t1", "rg-t2", "rg-t3"];
const RAIDERS = ["rg-r1", "rg-r2"];
const GUNNERS = ["rg-m1", "rg-m2", "rg-m3", "rg-m4", "rg-m5", "rg-m6"];
// 欧格要踏平尘埃镇：百人队分两路朝林子的两个口子扑，路上撞见人就打（西边的走小路口，东边的冲林缘阵地）
const toGap = <T extends { q: number; r: number }>(v: T) =>
  ({ ...v, aiOrder: { kind: "attack" as const, target: Math.abs(v.q - WEST.q) + Math.abs(v.r - WEST.r) <= Math.abs(v.q - EDGE.q) + Math.abs(v.r - EDGE.r) ? WEST : EDGE } });
const mutant = (uid: string, col: number, row: number) => toGap(u(uid, "mutant_gunner", "mutants", col, row));
const warband = [
  // 欧格坐在敞篷越野车上，拿大口径机枪对着林子乱扫
  { ...u(OUGE, "mutant_cyborg", "mutants", 7, 10, undefined, 1, 3), anchor: { ...ax(7, 10), radius: 1 } },
  // 567：近四米高的巨型变种人，脊柱插着三根玻璃罐
  toGap(u(PIDUO, "mutant_cyborg", "mutants", 8, 9, undefined, 1, 2)),
  u(TRUCKS[0], "mutant_technical", "mutants", 5, 8), u(TRUCKS[1], "mutant_technical", "mutants", 8, 7),
  u(TRUCKS[2], "mutant_technical", "mutants", 10, 8),
  toGap(u(RAIDERS[0], "mutant_technical", "mutants", 2, 8)), toGap(u(RAIDERS[1], "mutant_technical", "mutants", 14, 8)),
  mutant(GUNNERS[0], 4, 9), mutant(GUNNERS[1], 6, 9), mutant(GUNNERS[2], 10, 9),
  mutant(GUNNERS[3], 12, 9), mutant(GUNNERS[4], 5, 10), mutant(GUNNERS[5], 11, 10),
];
// 566：被炸停的卡车里，十几只变种人摔出车外，爬起来就朝林子冲
const CREW = ["rg-c1", "rg-c2", "rg-c3"];
const crew = [
  toGap(u(CREW[0], "mutant_gunner", "mutants", 4, 8, undefined, 0.8)), toGap(u(CREW[1], "mutant_gunner", "mutants", 7, 8, undefined, 0.8)),
  toGap(u(CREW[2], "mutant_gunner", "mutants", 11, 8, undefined, 0.8)),
];
// 566：后面的百人队跑上来了
const TIDE = ["rg-w1", "rg-w2", "rg-w3", "rg-w4"];
const tide = [mutant(TIDE[0], 3, 10), mutant(TIDE[1], 6, 10), mutant(TIDE[2], 9, 10), mutant(TIDE[3], 13, 10)];
// 567：潮水般的变种人扑进林子，咕噜百夫长带着他的人打头
const GULU = "rg-gulu";
const LAST = ["rg-l1", "rg-l2", "rg-l3"];
const last = [
  toGap(u(GULU, "mutant_gunner", "mutants", 8, 10, undefined, 1, 3)),
  mutant(LAST[0], 1, 9), mutant(LAST[1], 12, 10), mutant(LAST[2], 15, 9),
];
// 老玩家、硬核：冲上来的百人队更满
const veteranExtra = [mutant("rg-mv1", 1, 10), mutant("rg-mv2", 14, 10)];
const hardcoreExtra = [mutant("rg-mh1", 3, 9), mutant("rg-mh2", 13, 9)];

export const STAGE_REARGUARD_213: ScenarioDef = {
  ...blueprint212("all-213-rearguard"), width: 16, height: 11,
  // 尘埃镇南边的林子：沿用锦河那一关的画面
  mapArtOrder: 15,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "奇部落欧格的五支百人队" },
  // 二十三个人断后：没有援兵，存档工具已经跟着居民走了
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["shaji", "lajijun"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 6,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 1 as const } : t)),
  units: [...rearguard, ...warband],
  difficultyUnits: { veteran: veteranExtra, hardcore: hardcoreExtra },
  objectives: [
    { id: "obj-rg-gaps", type: "survive", text: "拖住欧格：撤离的居民走进山区之前，守住林子南缘的两个口子", targetCoords: [WEST, EDGE], untilEventIds: ["evt-rg-escape"] },
    { id: "obj-rg-piduo", type: "eliminate", text: "放倒大个子匹多", targetUnitUids: [PIDUO], optional: true },
    { id: "obj-rg-gulu", type: "eliminate", text: "打死带头冲进林子的咕噜百夫长", targetUnitUids: [GULU], optional: true },
  ],
  introDialogues: [
    say("旁白", "冠军研究所那一夜，奇部落丢了十九个战士，其中还有一名义体化的百夫长。"),
    say("jiaen", "你带上五支百人队，去北边那个叫尘埃镇的聚居地，给你的兄弟报仇。"),
    say("jiaen", "那儿的人类——一个不留！"),
    say("旁白", "五十公里外的尘埃镇还笼罩在晨雾中。丛林兵团的二十名玩家刚从蝰蛇上跳下来。"),
    say("kuangfeng", "市区中的变种人部落有新的动向……正朝着我们的方向前进。"),
    say("旁白", "静静咽了口唾沫，声音有些发颤。"),
    say("我想静静", "……多少人？"),
    say("kuangfeng", "算下来至少五百。"),
    say("laobai", "我们需要立刻开始组织居民转移，大概有半小时的时间收拾东西……"),
    say("lajijun", "我打算留下来。"),
    say("强人所难", "难得和这头蠢蜥蜴想到一块去……我也留下来好了。"),
    say("旁白", "我想静静也站了出来。"),
    say("我想静静", "算我一个。"),
    say("laobai", "你们想清楚了……这和送死没什么区别。"),
    say("laobai", "LD-47对付变种人不太管用，用这个吧。"),
    say("旁白", "老白把一支改装过的20mm“骑枪”塞到了静静手里。"),
    say("lajijun", "在官网上等老子的消息，今天特么的不杀二三十个，爷的名字倒着写！"),
    say("shaji", "哈哈，这么有意思的事情怎么能少了我们！"),
    say("shaji", "咱就是来送死的！"),
    say("lajijun", "那些居民就拜托你们了。"),
    say("laobai", "我保证，等你再回来的时候，你的信徒还是那么多，一个不少。"),
  ],
  victoryDialogues: [
    say("旁白", "无人机的画面里，撤离的队伍已经走进了北边的山区。林子里的厮杀还在继续。"),
    { ...say("lajijun", "二十……抱歉了兄弟，这人头我先看上的。"), ifDead: [PIDUO] },
    { ...say("shaji", "十六……你赢了。"), ifDead: [PIDUO] },
    say("旁白", "二十三个人打到了最后一个。欧格问午夜杀鸡的名字，被呸了一口带血的唾沫。"),
    say("shaji", "你爸爸。"),
    say("旁白", "变种人死了两百二十个，重伤五十个，还丢了一个百夫长、一个大个子和五辆车。"),
    say("旁白", "镇子上空无一人，那个杀了欧鲁、穿着动力装甲的人类从头到尾都没有出现。"),
    say("旁白", "欧格下令烧了尘埃镇，一栋屋子不留，转头扑向东边三十公里外的希望镇。"),
    say("旁白", "不远处的山坡上，一双墨绿色的瞳孔静静注视着这一切，又悄无声息地遁入了树林。"),
  ],
  events: [
    // 566：反坦克小队四发火箭轰向车队，三辆卡车当场抛锚；摔出车外的变种人爬起来就朝林子冲
    {
      id: "evt-rg-ambush", trigger: "turn", turn: 1,
      dialogues: [
        say("shaji", "开火！！"),
        say("旁白", "四道火箭拖着粗长的白烟轰向车队，三辆卡车当场抛锚，十几只变种人被甩出车外。"),
        say("shaji", "自由开火——！"),
      ],
      spawnUnits: crew,
      bombard: { coords: [], damage: 999, targetUnitUids: TRUCKS },
    },
    // 566：欧格让越野车冲到步兵前面拉烟；后面的百人队跑上来了
    {
      id: "evt-rg-smoke", trigger: "turn", turn: 2,
      dialogues: [
        say("ouge", "冲进去！！杀光他们！！"), say("旁白", "欧格抢过机枪朝林子一顿乱扫。"),
        say("旁白", "越野车放下拖在车后的尾巴，在旷野上蛇形游弋，扬起的尘土遮住了冲锋的步兵。"),
      ],
      spawnUnits: tide,
    },
    // 566：冲在最前面的变种人被打了死结的枯草绊倒；强人所难拉响了腰上的炸药
    {
      id: "evt-rg-traps", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "枯草都被打上了死结，草里撒着钉子、钉着绳子，冲在最前面的变种人摔了个狗啃泥。"),
        say("旁白", "强人所难咬着匕首扑上去，最后拉响了腰上的半公斤炸药。"),
        say("强人所难", "管理者大人万岁！"),
        say("我想静静", "难兄！！"),
        say("旁白", "趴在林子里的静静怒吼了一声，食指死死焊在了骑枪的扳机上。"),
      ],
      bombard: { coords: EDGE_TILES, damage: 30, targetFactions: ["mutants"] },
    },
    // 567：变种人冲进林子；午夜杀鸡拔出伐木斧，垃圾君进场收割
    {
      id: "evt-rg-melee", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "丢下上百具尸体之后，变种人终于杀进了林子。爆弹枪贴得太近，已经没法用了。"),
        say("旁白", "午夜杀鸡松开“咆哮者”，拔出了挂在外骨骼上的伐木斧。"),
        say("lajijun", "迎接死亡吧！！"),
      ],
      spawnUnits: last,
    },
    // 567：撤离的队伍走进了北边的山区
    {
      id: "evt-rg-escape", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "无人机传回画面：背着大包小包的居民已经走进了北边的山区。"),
      ],
    },
  ],
};

export const REARGUARD_UIDS = { SHAJI, AT, SQUADS, LAJIJUN, JINGJING, OUGE, PIDUO, TRUCKS, RAIDERS, GUNNERS, CREW, TIDE, GULU, LAST, TOWN, WEST, EDGE, EDGE_TILES };
