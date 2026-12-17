import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第四关，嚼骨部落黑蛇部视角的逆转推演（第 233~234 章）：212 年 1 月 2 日黄昏，黑蛇的主力在雪原上覆灭时，
// 百夫长钢牙带着一百二三十人沿森林边缘往西走，打算绕过清泉市北部的废墟去远溪镇。刚摸到林子边上，
// 对面雪坡上两百多名玩家和三十多名警卫一齐开火：逆光，半支队伍还在半坡，几个呼吸就倒了四个（234）。
// 钢牙当机立断往北撤进林子；尾巴追到林子边上就跑不动了，穿外骨骼的警卫队副队长柳丁朝林子里开了几枪便撤回去（234）。
// 原著里钢牙逃掉了，天黑后只集合起五十个人。逆转推演：这一次，能不能把十夫长们都带出来？
// 只打仗：撤退战，对面全是拿枪的追兵。
const MAP = [
  "FFFFFFFFFFFFFFFF", // 0 森林深处：往远溪镇
  "FFFFFFFFFFFFFFFF", // 1
  "F.FF.FFF.FFFF.FF", // 2 森林边缘
  "................", // 3 沿森林边缘的雪地：追兵就是顺着这条边走过来的
  ".u...M......u...", // 4 (11,4) 坡顶
  "..M.......C.....", // 5 (10,5) 钢牙站的地方
  "...........M....", // 6
  ".C..u...........", // 7 (1,7) 对面的雪坡，背对着夕阳
  "....M.......u...", // 8
  "..............M.", // 9
  "...u....u.......", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const RIDGE = ax(10, 5);
const WEST_SLOPE = ax(1, 7);
// 林子边上的入口：追兵要堵的就是这里
const TREELINE = ax(8, 2);
// 森林深处，往正北跑：远溪镇
const EXITS = [6, 8, 10, 12, 14].map((col) => ax(col, 0));
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(10, 5, "森林边缘的雪坡", "raiders"), ...noIncome },
  { ...site(1, 7, "对面的雪坡", "alliance"), ...noIncome },
  ...EXITS.map(({ q, r }, i): GridBrush => ({ col: q + (r - (r & 1)) / 2, row: r, terrain: "forest", owner: "raiders",
    label: i === 2 ? "森林深处 · 往远溪镇" : "森林深处", isKeyObjective: true })),
];
// 东边是钢牙刚走过来的路，西边是追兵
const startOwner = (col: number) => (col <= 6 ? "alliance" as const : "raiders" as const);

// 雪坡上第 5~8 行、林子外面的格子：第二排枪落在这里
const SLOPE_TILES = MAP.flatMap((line, row) => row >= 5 && row <= 8 ? [...line].flatMap((ch, col) => (col >= 7 && ch !== "M" ? [ax(col, row)] : [])) : []);
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });

// 钢牙的百人队：十个小队，坡顶一半，半坡一半（234）
const GANGYA = "a4-gangya";
const HELI = "a4-heli";
const TIEXI = "a4-tiexi";
const raider = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2, hp = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, hp, vet);
const TOP = ["a4-top-1", "a4-top-2"];
const SLOPE = ["a4-slope-1", "a4-slope-2", "a4-slope-3", "a4-slope-4", "a4-slope-5"];
const COMPANY = [GANGYA, HELI, TIEXI, ...TOP, ...SLOPE];
const company = [
  { ...raider(GANGYA, 11, 5, 3), morale: "high" as const },
  raider(HELI, 10, 5, 3), raider(TIEXI, 12, 5, 3),
  raider(TOP[0], 9, 5), raider(TOP[1], 13, 5),
  // 半坡上的那一半，第一排枪就落在他们身上
  raider(SLOPE[0], 8, 7), raider(SLOPE[1], 10, 7), raider(SLOPE[2], 12, 7), raider(SLOPE[3], 9, 8), raider(SLOPE[4], 11, 8),
];

// 追兵：两百多名玩家，平均五级，上了刺刀；三十多名警卫，副队长柳丁穿着外骨骼（233~234）
const militia = (uid: string, col: number, row: number) => u(uid, "scavenger_militia", "alliance", col, row);
const guard = (uid: string, col: number, row: number) => u(uid, "town_guard", "alliance", col, row);
const LIUDING = "a4-liuding";
const WEIBA = "a4-weiba";
const SISI = "a4-sisi";
const pursuers = [
  charge(u(LIUDING, "exo_infantry", "alliance", 5, 5, undefined, 1, 2), RIDGE),
  militia("a4-p-1", 4, 6), militia("a4-p-2", 5, 7), militia("a4-p-3", 3, 8),
  charge(militia("a4-p-4", 6, 6), RIDGE), charge(militia("a4-p-5", 5, 9), RIDGE),
  guard("a4-g-1", 3, 5), guard("a4-g-2", 3, 7),
];
// 234：尾巴和斯斯顺着森林边缘追上来，要抢在前面堵住林子
const flankers = [
  charge(u(WEIBA, "scavenger_militia", "alliance", 4, 3, "weiba"), TREELINE),
  charge(u(SISI, "scavenger_militia", "alliance", 3, 3, "sisi"), TREELINE),
  charge(militia("a4-f-1", 2, 3), TREELINE),
];
// 后面的人陆续赶上来：至少两只百人队
const second = [charge(militia("a4-s-1", 1, 6), RIDGE), charge(militia("a4-s-2", 2, 9), RIDGE), charge(guard("a4-s-3", 0, 8), RIDGE)];

export const ADV04_UIDS = { GANGYA, HELI, TIEXI, TOP, SLOPE, COMPANY, LIUDING, WEIBA, SISI, FLANK: flankers.map((x) => x.uid), SECOND: second.map((x) => x.uid) };
export const ADV04_COORDS = { RIDGE, WEST_SLOPE, TREELINE, EXITS };

export const STAGE_ADV04_GANGYA_212: ScenarioDef = {
  ...blueprint212("adv-04-gangya-212"), playerFaction: "raiders", width: 16, height: 11,
  // 和主线“雪原春雷”是同一片雪原
  mapArtOrder: 4,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "404避难所的追兵" },
  // 一支逃兵百人队：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 9,
  tiles: buildScenarioGrid(16, 11, "raiders", "alliance", brushes, startOwner),
  units: [...company, ...pursuers],
  difficultyUnits: {
    veteran: [charge(militia("a4-v-1", 6, 4), TREELINE)],
    hardcore: [charge(militia("a4-h-1", 6, 3), TREELINE), charge(militia("a4-h-2", 6, 7), RIDGE)],
  },
  objectives: [
    { id: "obj-a4-out", type: "evacuate", text: "带钢牙往正北撤，冲进森林深处", targetUnitUids: [GANGYA], targetCoords: EXITS },
    // 原著里天黑后只集合起五十个人：这一次要带出一大半
    { id: "obj-a4-company", type: "evacuate", text: "十个小队至少撤出六个，别让追兵把半坡上的人都留下", targetUnitUids: COMPANY, targetCoords: EXITS, minCount: 6 },
    { id: "obj-a4-decurions", type: "evacuate", text: "十夫长河狸和铁膝也要跟着撤进林子", targetUnitUids: [HELI, TIEXI], targetCoords: EXITS, optional: true },
    { id: "obj-a4-weiba", type: "eliminate", text: "把冲在最前面、想堵住林子的尾巴打回去", targetUnitUids: [WEIBA], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从嚼骨部落黑蛇部那边打，结局不照原著。"),
    say("旁白", "212年1月2日，黄昏。百夫长钢牙带着一百多人，沿森林边缘往西走。"),
    say("旁白", "照他的计划，绕开清泉市北部的废墟，往北去远溪镇。"),
    say("旁白", "刚摸到林子边上，对面雪坡上的枪声就像撒豆子一样响了起来。"),
    say("旁白", "逆光。半支队伍还在半坡，钢牙连对面有多少人都数不清。"),
    say("旁白", "钢牙大喝：“往北边撤！冲进树林里！”"),
  ],
  victoryDialogues: [
    say("旁白", "追兵停在了林子边上。有人朝林子里开了几枪，便撤回去了。"),
    say("旁白", "天黑之后，钢牙把部下集合起来。这一次，跟上来的人比他想的多。"),
    say("旁白", "河狸提议扎营，等一等掉队的人。没有人敢生火。"),
    say("旁白", "黑暗里有人举着双手走过来，是羽。他带来的消息只有三个字：全完了。"),
  ],
  events: [
    // 234：上百只步枪同时开火，几个呼吸就倒了四个
    {
      id: "evt-a4-volley", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "上百只步枪几乎同时开火，子弹雨点一样落在半坡上。"),
        say("旁白", "“头儿！前面好多人！”“整个北郊的人都来了吗？！”"),
      ],
      bombard: { coords: [], damage: 30, targetUnitUids: SLOPE },
    },
    // 233~234：尾巴看得最远；她和斯斯顺着林子边追上来
    {
      id: "evt-a4-flank", trigger: "turn", turn: 2,
      dialogues: [
        say("weiba", "前面！好多人！可恶，数不清了，至少一百个！"),
        say("sisi", "他们要往林子里跑。阿尾，绕过去！"),
        say("旁白", "河狸回头望了一眼：明晃晃的刺刀在雪里泛着白光。这些人都是疯子吗？！"),
      ],
      // 第二排枪：还在坡上的人最危险
      bombard: { coords: SLOPE_TILES, damage: 25, targetFactions: ["raiders"] },
      spawnUnits: flankers,
      difficultySpawns: {
        veteran: [charge(militia("a4-v-2", 2, 2), TREELINE)],
        hardcore: [charge(militia("a4-h-3", 1, 2), TREELINE)],
      },
    },
    // 234：后面的人陆续赶上来
    {
      id: "evt-a4-second", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "暮色里至少两只百人队，茫茫雪原上到处都是人。"),
        say("旁白", "铁膝气喘吁吁：“我们到底是在和什么样的对手作战……”"),
      ],
      spawnUnits: second,
    },
    // 234：林子里的积雪埋到膝盖，追兵也跑不动
    {
      id: "evt-a4-snow", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "林子里的积雪埋到小腿，有的地方埋到膝盖。谁都跑不快。"),
        say("旁白", "钢牙咬着牙没有回头：“朝着正北方向跑！我们在远溪镇集合！”"),
      ],
    },
  ],
};
