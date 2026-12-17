import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 军团线第六关，军团视角（第 796~797 章）：听说广田市的废墟里可能藏着完型生命体项目的资料，利乌姆抽调了最近的第 37 万人队去攻坚。
// 进攻方是科尔威的第 37 万人队和一支三万人的光荣军；守方是火炬的“烈焰”骑士团和“瘸腿”氏族——天生的猎手，常年活跃在崎岖的山林里。
// 上百辆征服者五号切断了废墟通往荒野的所有入口，威兰特人步兵和克隆人在炮火掩护下从十几个方向同时进攻（796）。
// 最初吃了不少埋伏的苦头；摸清对面就那几个花样之后，科尔威让克隆人先去试探、可疑的地方先打几发炮弹，一点一点压缩。
// 打了整整三天，第三天突破最后一道防线，剩下的两百名火炬教徒和不到一千名变种人被困在一栋废弃的商业百货大楼里，火炬的指挥官拒绝投降（796）。
// 正常打赢。体育馆里关着变种人和火炬抓来的俘虏，科尔威下令集中起来等黏共体的救助机构安排（796）；只写解救，不写细节。
// “烈焰”骑士团沿用裁判庭行刑者的数值，火炬教徒沿用变种人枪手的数值（和主线死亡海岸一样），都换了自己的兵牌和名字。
const MAP = [
  "u.u.uu.=.uu.u.uu", // 0 往北的出城口已经被征服者五号堵死
  ".uu.u..=..u.uu.u", // 1
  "u..uu.uCu..uu..u", // 2 (7,2) 体育馆
  "..u..u.=.u..u.u.", // 3
  "u.==u=====u==.uu", // 4 环城路
  ".u.u.uuCCu.u.u..", // 5 (7,5) 最后一道防线；(8,5) 商业百货大楼
  "u..u.u.=.u..u.u.", // 6
  ".uu.==u===u==.u.", // 7
  "u..u..u=.u.uu..u", // 8
  ".u.uu..=..u..u.u", // 9
  "u..u.C.=..u.u..u", // 10 (5,10) 第37万人队的前线指挥部
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", "=": "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const STORE = ax(8, 5);
const LINE = ax(7, 5);
const STADIUM = ax(7, 2);
const HQ = ax(5, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 5, "废弃的商业百货大楼", "torch", true), ...noIncome },
  { ...site(7, 5, "火炬的最后一道防线阵地", "torch", true), ...noIncome },
  { ...site(7, 2, "广田体育馆", "torch"), ...noIncome },
  { ...site(5, 10, "第37万人队前线指挥部", "legion"), ...noIncome },
];
// 军团从南面和东西两侧同时压进来，城里是火炬和变种人的
const startOwner = (col: number, row: number) => (row >= 8 || col <= 1 || col >= 14 ? "legion" as const : "torch" as const);

// 第 37 万人队与光荣军：征服者五号、威兰特人步兵、克隆人和榴弹炮（796）
const KEWEI = "l6-kewei";
const mine = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "legion", col, row, undefined, 1, 2);
const GLORY = ["l6-glory-1", "l6-glory-2", "l6-glory-3", "l6-glory-4"];
const legion = [
  { ...u(KEWEI, "graycoat_infantry", "legion", 5, 10, "kewei", 1, 3), morale: "high" as const },
  mine("l6-tank-1", "conqueror_5", 3, 8), mine("l6-tank-2", "conqueror_5", 10, 8), mine("l6-tank-3", "conqueror_5", 14, 6),
  mine("l6-inf-1", "graycoat_infantry", 6, 9), mine("l6-inf-2", "graycoat_infantry", 8, 9),
  mine("l6-inf-3", "graycoat_infantry", 1, 5), mine("l6-inf-4", "graycoat_infantry", 14, 4),
  mine(GLORY[0], "legion_clone", 4, 9), mine(GLORY[1], "legion_clone", 11, 9), mine(GLORY[2], "legion_clone", 0, 3), mine(GLORY[3], "legion_clone", 15, 3),
  mine("l6-howitzer", "howitzer_100mm", 7, 10),
];

// 火炬的“烈焰”骑士团守着最后的据点；“瘸腿”氏族的猎手散在废墟里打埋伏（796）
const foe = (uid: string, defId: string, faction: "torch" | "mutants", col: number, row: number) => u(uid, defId, faction, col, row, undefined, 1, 2);
const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const KNIGHTS = ["l6-knight-1", "l6-knight-2"];
const defenders = [
  hold(foe(KNIGHTS[0], "inquisitor_executioner", "torch", 8, 5), 0), hold(foe(KNIGHTS[1], "inquisitor_executioner", "torch", 7, 5), 1),
  foe("l6-cult-1", "mutant_gunner", "torch", 9, 5), foe("l6-cult-2", "mutant_gunner", "torch", 6, 4), foe("l6-cult-3", "mutant_gunner", "torch", 9, 4),
  // 瘸腿氏族的猎手
  foe("l6-hunter-1", "mutant_hunter", "mutants", 3, 6), foe("l6-hunter-2", "mutant_hunter", "mutants", 12, 6),
  foe("l6-hunter-3", "mutant_hunter", "mutants", 5, 3), foe("l6-hunter-4", "mutant_hunter", "mutants", 10, 3),
  foe("l6-gun-1", "mutant_gunner", "mutants", 2, 2), foe("l6-gun-2", "mutant_gunner", "mutants", 12, 2),
  foe("l6-gob-1", "mutant_goblin", "mutants", 4, 7), foe("l6-gob-2", "mutant_goblin", "mutants", 11, 7),
  // 体育馆
  hold(foe("l6-stadium-1", "mutant_hunter", "mutants", 7, 2), 1), foe("l6-stadium-2", "mutant_gunner", "mutants", 8, 2),
];
// 796：攻势最初，瘸腿氏族的猎手从废墟里摸到了军团身后
const AMBUSH = [foe("l6-ambush-1", "mutant_hunter", "mutants", 0, 7), foe("l6-ambush-2", "mutant_hunter", "mutants", 15, 8)];
// 炮火掩护：环城路以南的废墟先挨一轮
const BARRAGE = MAP.flatMap((line, row) => (row >= 6 && row <= 7 ? [...line].map((_ch, col) => ax(col, row)) : []));

export const LEG06_UIDS = { KEWEI, GLORY, KNIGHTS, AMBUSH: AMBUSH.map((x) => x.uid) };
export const LEG06_COORDS = { STORE, LINE, STADIUM, HQ, BARRAGE };

const STAGE_LEG06_GUANGTIAN_213_BASE: ScenarioDef = {
  ...blueprint212("leg-06-guangtian-213"), playerFaction: "legion", width: 16, height: 11,
  // 和主线死亡海岸是同一片海涯行省
  mapArtOrder: 21,
  hostileFactions: ["torch", "mutants"],
  factionLabels: { legion: "第37万人队与光荣军", torch: "火炬“烈焰”骑士团", mutants: "“瘸腿”氏族" },
  // 三天的攻坚：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["kewei"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "legion", "torch", brushes, startOwner),
  units: [...legion, ...defenders],
  difficultyUnits: {
    veteran: [],
    hardcore: [foe("l6-h-1", "mutant_hunter", "mutants", 4, 2), foe("l6-h-2", "mutant_gunner", "torch", 12, 3)],
  },
  objectives: [
    { id: "obj-l6-store", type: "capture", text: "突破最后一道防线，拿下火炬困守的商业百货大楼", targetCoords: [LINE, STORE] },
    { id: "obj-l6-kewei", type: "protect", text: "科尔威将军不能倒下", targetUnitUids: [KEWEI] },
    { id: "obj-l6-stadium", type: "capture", text: "拿下体育馆，把关在里面的俘虏放出来", targetCoords: [STADIUM], optional: true },
    { id: "obj-l6-knights", type: "eliminate", text: "打掉“烈焰”骑士团", targetUnitUids: KNIGHTS, optional: true },
  ],
  introDialogues: [
    say("旁白", "海涯行省，广田市的废墟。繁荣纪元时，这里住着八百多万人。"),
    say("旁白", "这座城里可能藏着完型生命体项目的资料。利乌姆抽调了最近的第37万人队来攻坚。"),
    say("旁白", "上百辆征服者五号切断了废墟通往荒野的所有入口。光荣军的三万名克隆人跟在后面。"),
    say("kewei", "火炬已经油尽灯枯。别急，一点一点压。"),
    say("旁白", "守在城里的是火炬的“烈焰”骑士团，还有“瘸腿”氏族——名字滑稽，却是天生的猎手。"),
  ],
  victoryDialogues: [
    say("旁白", "打了整整三天，商业百货大楼里的最后一点抵抗也熄了。"),
    say("kewei", "军团要的是火炬的研究员，还有完型生命体项目的资料。把楼里翻一遍。"),
    say("旁白", "当晚，军需官送来了两只撒满孜然的烤羔羊。科尔威割下一条羊腿，扔给了跑腿的通讯兵。"),
  ],
  events: [
    // 796：火炮掩护，步兵从十几个方向同时进攻
    {
      id: "evt-l6-barrage", trigger: "turn", turn: 1,
      dialogues: [say("旁白", "火炮先开了口。威兰特人步兵和克隆人从十几个方向同时往城里压。")],
      bombard: { coords: BARRAGE, damage: 30, targetFactions: ["torch", "mutants"] },
    },
    // 796：攻势最初吃了埋伏的苦头
    {
      id: "evt-l6-ambush", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "瘸腿氏族的猎手从废墟里摸到了军团身后。第37万人队在这帮“瘸子”手上吃了不少苦头。"),
      ],
      spawnUnits: AMBUSH,
      difficultySpawns: { veteran: [foe("l6-v-2", "mutant_goblin", "mutants", 6, 7)], hardcore: [foe("l6-h-3", "mutant_goblin", "mutants", 9, 7), foe("l6-h-4", "mutant_hunter", "mutants", 13, 5)] },
    },
    // 796：摸清了对面的花样之后，可疑的地方先打几发炮弹
    {
      id: "evt-l6-careful", trigger: "turn", turn: 4,
      dialogues: [
        say("kewei", "碰上可能有埋伏的地方，先让克隆人去试探，或者干脆打几发炮弹炸一遍。"),
        say("旁白", "变种人翻来覆去就那几个花样。摸清之后，剩下的事情就好办多了。"),
      ],
    },
    {
      id: "evt-l6-stadium", trigger: "capture", coord: STADIUM,
      dialogues: [
        say("旁白", "体育馆拿下了。变种人把抓来的俘虏关在这里。"),
        say("kewei", "把俘虏先集中起来，等黏共体的救助机构来安排，看是送去卫府城，还是就在附近给他们找个新家。"),
      ],
    },
    // 796：最后一道防线破了；火炬的指挥官拒绝投降
    {
      id: "evt-l6-line", trigger: "capture", coord: LINE,
      dialogues: [
        say("旁白", "最后一道防线破了。剩下的火炬教徒和变种人全退进了商业百货大楼。"),
        say("旁白", "通讯兵来报：火炬的指挥官拒绝投降，说要战斗到最后一刻。"),
        say("kewei", "我们尊重他的选择。开炮。"),
      ],
      bombard: { coords: [STORE], damage: 80, targetFactions: ["torch", "mutants"] },
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_LEG06_GUANGTIAN_213: ScenarioDef = dressUnits(STAGE_LEG06_GUANGTIAN_213_BASE, [
  { uids: KNIGHTS, art: "torch_paladin", label: "“烈焰”骑士" },
  { defId: "mutant_gunner", faction: "torch", art: "torch_zealot", label: "火炬教徒" },
]);
