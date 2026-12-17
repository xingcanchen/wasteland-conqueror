import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第一关，血手氏族视角的逆转推演（第 69~70 章）：211 年秋中午，血手氏族十夫长獾带着九个亲族和心腹、
// 牵着三条猎犬，沿出城高架南下，摸到 404 号避难所前哨基地的北门外。他们朝逃散的居民开枪，把燃烧瓶扔上三米高的
// 围墙，正要用炸药破开木门（69）；林中一声哨响，三十四名玩家从东西两门杀出包抄，楚光带人绕到侧后方，
// 獾后撤五十米就被按住，最后跪地投降（70）。
// 原著里獾输了。狂潮线照“逆转推演”的定位：假如獾在合围之前就炸开了北门，再带着人撤回出城高架呢？
// 只打仗，不写抢人抓奴隶。地图和主线“被肥羊包围 · 前哨基地北门”是同一片地方。
const MAP = [
  "FF.FF.F.R.FF.F.F", // 0 出城高架从北边过来：撤回去的路
  ".F.F..F.R..F.FF.", // 1
  "F..FF...u..FF..F", // 2 出城高架的桥头(8,2)
  ".F..F..F.F..F.F.", // 3 林间空地(8,3)
  "F.F.FF.F..F.FF.F", // 4 北门外的林子
  "~.F.....C.....FF", // 5 北门外的集市(8,5)
  "~.uuuuuuCuuuuu.F", // 6 北墙，北门(8,6)
  "~.u.....R....u..", // 7
  "~.C...C..C...C.F", // 8 西门(2,8)、武器店(6,8)、疗养院(9,8)、东门(13,8)
  "~.u..........u.F", // 9
  "~~uuuuuuuuuuuu.F", // 10 南墙
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road", "~": "river" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const NORTH_GATE = ax(8, 6);
const MARKET = ax(8, 5);
const BRIDGE = ax(8, 2);
const CLEARING = ax(8, 3);
// 出城高架北头：撤回去的路
const EXITS = [ax(7, 0), ax(8, 0), ax(9, 0)];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 6, "前哨基地北门", "alliance", true), ...noIncome },
  { ...site(8, 5, "北门外的集市", "alliance"), ...noIncome },
  { ...site(8, 2, "出城高架的桥头", "raiders"), ...noIncome },
  { ...site(8, 3, "林间空地", "raiders"), ...noIncome },
  { ...site(2, 8, "前哨基地西门", "alliance"), ...noIncome },
  { ...site(13, 8, "前哨基地东门", "alliance"), ...noIncome },
  { ...site(6, 8, "夏盐的武器店", "alliance"), ...noIncome },
  { ...site(9, 8, "疗养院", "alliance"), ...noIncome },
  ...EXITS.map(({ q, r }, i): GridBrush => ({ col: q + (r - (r & 1)) / 2, row: r, terrain: i === 1 ? "road" : "plains", owner: "raiders",
    label: i === 1 ? "出城高架 · 回轮胎厂的路" : "出城高架", isKeyObjective: true })),
];
const startOwner = (_col: number, row: number) => (row <= 4 ? "raiders" : "alliance");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });

// 獾的十人队：十夫长獾和九个亲族、心腹，铁管步枪、转轮步枪和霰弹枪，牵着三条猎犬（69）
const HUAN = "a1-huan";
const KIN = ["a1-kin-1", "a1-kin-2", "a1-kin-3", "a1-kin-4"];
// 十夫长的亲族是“掠夺者老兵或者精英”（69）
const raider = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
const squad = [
  { ...raider(HUAN, 8, 4, 3), generalId: "huan", morale: "high" as const },
  raider(KIN[0], 7, 4), raider(KIN[1], 9, 4), raider(KIN[2], 7, 3), raider(KIN[3], 10, 4),
];

// 前哨基地：三十四名预备役，十五杆转轮步枪两人一杆，躲在围墙和门后等哨声（69~70）；枪法烂、装备差
const militia = (uid: string, col: number, row: number, hp = 0.7) => u(uid, "scavenger_militia", "alliance", col, row, undefined, hp);
const GATE_GUARD = ["a1-gate", "a1-wall-w", "a1-wall-e"];
const garrison = [
  hold(militia(GATE_GUARD[0], 8, 7), 1, NORTH_GATE),
  hold(militia(GATE_GUARD[1], 7, 6), 0),
  hold(militia(GATE_GUARD[2], 9, 6), 0),
];
// 70：哨声一响，十五个小队从东西两门杀出；楚光带四名玩家从西门绕向侧后方的桥头
const CHUGUANG = "a1-chuguang";
const FLANK = [CHUGUANG, "a1-flank-1"];
const whistle = [
  militia("a1-west-1", 3, 7), militia("a1-west-2", 4, 8),
  militia("a1-east-1", 12, 7), militia("a1-east-2", 13, 9),
  charge(u(CHUGUANG, "scavenger_militia", "alliance", 2, 5, "chuguang"), BRIDGE),
  charge(militia(FLANK[1], 1, 4), BRIDGE),
];
// 70：附近的玩家不断赶来加入围剿，垃圾君也在里面
const LAJIJUN = "a1-lajijun";
const latecomers = [militia("a1-more-1", 14, 5), militia("a1-more-2", 1, 6), u(LAJIJUN, "scavenger_militia", "alliance", 14, 7, "lajijun")];

export const ADV01_UIDS = { HUAN, KIN, GATE_GUARD, CHUGUANG, FLANK, LAJIJUN, WHISTLE: whistle.map((x) => x.uid), LATE: latecomers.map((x) => x.uid) };
export const ADV01_COORDS = { NORTH_GATE, MARKET, BRIDGE, CLEARING, EXITS };

export const STAGE_ADV01_BADGER_211: ScenarioDef = {
  ...blueprint212("adv-01-bloodhand-211"), playerFaction: "raiders", width: 16, height: 11,
  mapArtOrder: 1,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "404号避难所前哨基地" },
  // 一支十人队的突袭：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["huan"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "raiders", "alliance", brushes, startOwner),
  units: [...squad, ...garrison],
  objectives: [
    { id: "obj-a1-gate", type: "capture", text: "赶在合围之前，用炸药炸开前哨基地的北门", targetCoords: [NORTH_GATE] },
    { id: "obj-a1-out", type: "evacuate", text: "炸开北门之后，带獾撤回出城高架", targetUnitUids: [HUAN], targetCoords: EXITS, afterEventIds: ["evt-a1-breach"] },
    { id: "obj-a1-flank", type: "eliminate", text: "打掉从西门绕向桥头的那一队", targetUnitUids: FLANK, optional: true },
    { id: "obj-a1-market", type: "capture", text: "占住北门外的集市", targetCoords: [MARKET], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从血手氏族那边打，结局不照原著。"),
    say("旁白", "211年秋，中午。十个人牵着三条狗，沿着出城高架的废墟往南走。"),
    say("旁白", "领头的叫獾，血手氏族的十夫长；手下九人大多是他的亲族和心腹。"),
    say("旁白", "林子南边是一圈三米高的围墙，围墙里住着一伙穿蓝外套的幸存者。"),
    say("旁白", "密集的枪声对非职业军人的士气，打击几乎是毁灭性的。獾是这么想的。"),
  ],
  victoryDialogues: [
    say("旁白", "木门被炸开了。等林子里的哨声连成一片，獾的人已经退回了出城高架。"),
    say("旁白", "当晚，废弃轮胎厂。熊斜靠在椅子上。"),
    say("xiong", "獾那边的情况怎么样了，战利品都押回来了么？"),
    say("旁白", "这一次，獾自己回来了，带回了那座前哨基地的底细：枪不多，人却多得出奇。"),
    say("xiong", "三十人的幸存者据点？哪来这么多人……"),
  ],
  events: [
    // 69：燃烧瓶落满围墙上的掩体
    {
      id: "evt-a1-fire", trigger: "turn", turn: 1,
      dialogues: [
        { ...say("旁白", "獾朝围墙上的掩体开火，咧嘴一笑。"), ifAlive: [HUAN] },
        { ...say("獾", "来点火，给他们助助兴！"), ifAlive: [HUAN] },
        say("旁白", "燃烧瓶划出一道弧线，落在围墙的掩体上。第二支，第三支，围墙上的火连成一片。"),
      ],
      bombard: { coords: [], damage: 30, targetUnitUids: GATE_GUARD.slice(1) },
    },
    // 69~70：林中一声哨响，十五个小队从东西两门杀出
    {
      id: "evt-a1-whistle", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "林中响起一声尖锐的哨声。几乎同时，密集的枪声从两侧炸开。"),
        say("chuguang", "自由开火！重复一遍，自由开火！"),
        { ...say("旁白", "獾赶紧卧倒在树桩后，声嘶力竭地呐喊。"), ifAlive: [HUAN] },
        { ...say("獾", "全体隐蔽！散开后撤一百米集结！！快！！！"), ifAlive: [HUAN] },
        say("旁白", "枪声明显在朝侧后方移动：有人要绕到桥头，把退路堵死。"),
      ],
      spawnUnits: whistle,
      difficultySpawns: {
        veteran: [charge(militia("a1-v-2", 3, 5), BRIDGE)],
        hardcore: [militia("a1-h-1", 11, 7)],
      },
    },
    // 炸开北门：退路就在身后
    {
      id: "evt-a1-breach", trigger: "capture", coord: NORTH_GATE,
      dialogues: [
        say("旁白", "炸药掀翻了木门。门后的人比獾想的多得多。"),
        say("旁白", "獾啐了一口，下令所有人撤回出城高架。"),
      ],
    },
    // 70：附近的玩家不断赶来，垃圾君也在里面
    {
      id: "evt-a1-more", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "附近的蓝外套不断赶来，很有默契地加入了围剿。人群里还有一条绿皮大蜥蜴。"),
      ],
      spawnUnits: latecomers,
    },
    // 70：蚊子的“地狱火0.2”点着了林子
    {
      id: "evt-a1-flame", trigger: "turn", turn: 5,
      dialogues: [
        say("wenzi", "哈哈哈哈！感受老子的火热吧！"),
        say("旁白", "火蛇喷进林子，点着了枯枝落叶。浓烟滚滚，熏得人几乎无法瞄准。"),
      ],
      bombard: { coords: [CLEARING, ax(7, 3), ax(9, 3), ax(8, 4), ax(9, 4), ax(7, 4)], damage: 30, targetFactions: ["raiders"] },
    },
  ],
};
