import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第二关，血手氏族视角的逆转推演（第 89~92 章）：211 年秋，奴隶贩子海恩带着一箱指骨回到废弃轮胎厂，
// 把楚光编好的故事讲给了大酋长熊（90）。当晚十一点，熊骑着变异犀牛，带着五个十夫长、五十五名掠夺者从湿地公园北门压进林子，
// 派心腹十夫长“马”带十人往西奔袭河边砖窑（91）。砖窑是个火药陷阱，马的人被炸得七零八落；熊回援时撞上战壕，
// 两挂鞭炮夹着步枪点射，把掠夺者全吓趴在地上。熊听出来那不是枪声，喊人冲锋，却没一个人听他的；
// 蚊子的五十枚木火箭落下来，掠夺者的士气崩了，熊被楚光一锤砸倒（91~92）。
// 逆转推演：假如这一次，手下听了熊的话，冲进了战壕呢？只打仗，不写抓人抢奴隶。
// 同一场仗的联盟视角是主线“湿地决战”。
const MAP = [
  "FF.F..F.R.F.FF.F", // 0 湿地公园北门(8,0)
  "F.F.F.FFRF.F.F.F", // 1
  ".~..F.F.R.FF.F.F", // 2
  ".~.F.F..R..F.F..", // 3
  "F~.C..F.R.F..F.F", // 4 河边砖窑(3,4)
  ".~....F.F.F.F..F", // 5
  "F.~.F..F..F.F...", // 6
  ".F~.uuuCuuu..F.F", // 7 战壕，正中(7,7)是楚光的阵地
  "F.......F....F..", // 8
  "..F..F......F..F", // 9
  "uuuuuuuCuuuuuuuu", // 10 前哨基地北墙，北门(7,10)
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road", "~": "river" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const TRENCH = ax(7, 7);
const KILN = ax(3, 4);
const PARK_GATE = ax(8, 0);
const OUTPOST_GATE = ax(7, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const TRENCH_LINE = [4, 5, 6, 8, 9, 10];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  ...TRENCH_LINE.map((col): GridBrush => ({ col, row: 7, terrain: "ruins", structure: { kind: "trench", faction: "alliance" } })),
  { ...site(7, 7, "林间战壕 · 楚光的阵地", "alliance", true), ...noIncome, structure: { kind: "trench", faction: "alliance" } },
  { ...site(3, 4, "河边砖窑（火药陷阱）", "raiders"), ...noIncome },
  { ...site(8, 0, "湿地公园北门", "raiders"), ...noIncome },
  { ...site(7, 10, "前哨基地北门", "alliance"), ...noIncome },
];
// 北半边是掠夺者压进来的林子，南半边是蓝外套挖好的阵地
const startOwner = (_col: number, row: number) => (row >= 6 ? "alliance" as const : "raiders" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });

// 熊骑着拴鼻环的变异犀牛，扛着双管猎枪；五个十夫长带着五十五名精锐（91）
const XIONG = "a2-xiong";
const raider = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2, hp = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, hp, vet);
const DECURIONS = ["a2-dec-1", "a2-dec-2", "a2-dec-3", "a2-dec-4"];
const main = [
  { ...u(XIONG, "bloodhand_rhino", "raiders", 8, 1, "xiong", 1, 3), morale: "high" as const },
  raider(DECURIONS[0], 7, 1), raider(DECURIONS[1], 9, 1), raider(DECURIONS[2], 7, 2), raider(DECURIONS[3], 9, 2),
  raider("a2-mob-1", 6, 1, 1), raider("a2-mob-2", 10, 1, 1),
];
// 马带着十个人奔袭砖窑，被火药桶炸得七零八落（91）
const MA = "a2-ma";
const MA_SQUAD = [MA, "a2-ma-2"];
const maSquad = [raider(MA, 3, 4, 3, 0.55), raider(MA_SQUAD[1], 4, 4, 2, 0.45)];

// 蓝外套：弧形散开在林子里，挖了散兵坑和简易战壕（91）
const CHUGUANG = "a2-chuguang";
const militia = (uid: string, col: number, row: number, generalId?: string) => u(uid, "scavenger_militia", "alliance", col, row, generalId);
const trench = [
  hold(militia("a2-trench-c", 7, 7), 0),
  hold(militia("a2-trench-w", 5, 7), 1),
  hold(militia("a2-trench-e", 9, 7), 1),
  hold(militia(CHUGUANG, 7, 8, "chuguang"), 1, TRENCH),
];
// 砖窑对岸放火矢的那几个，等马的人逃出火海就从西边的树丛里杀出来（91）
const FANGCHANG = "a2-fangchang";
const kilnAmbush = [
  charge(militia(FANGCHANG, 0, 3, "fangchang"), KILN),
  charge(militia("a2-laobai", 0, 5, "laobai"), KILN),
];
// 枪声掩护下，战壕两翼的人离开掩体，从东西两面包抄（91）
const flanks = [
  militia("a2-flank-e1", 12, 5), militia("a2-flank-e2", 13, 6),
  militia("a2-flank-w", 3, 6, "yeshi"),
];
// 蚊子的木质蜂巢：五十枚黑火药木火箭（91~92）
const WENZI = "a2-wenzi";
const rockets = [u(WENZI, "goblin_rocket", "alliance", 4, 8, "wenzi")];
// 哨声一响，后面的人从前哨基地北门涌出来
const reserves = [militia("a2-reserve-1", 7, 9), militia("a2-reserve-2", 8, 9)];

export const ADV02_UIDS = { XIONG, DECURIONS, MA, MA_SQUAD, CHUGUANG, FANGCHANG, WENZI, FLANKS: flanks.map(x => x.uid), RESERVES: reserves.map(x => x.uid) };
export const ADV02_COORDS = { TRENCH, KILN, PARK_GATE, OUTPOST_GATE };

export const STAGE_ADV02_WETLAND_211: ScenarioDef = {
  ...blueprint212("adv-02-wetland-211"), playerFaction: "raiders", width: 16, height: 11,
  // 和主线“湿地决战”是同一片林子（地区画面编号是画面表里的号，不是主线关序号）
  mapArtOrder: 1,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "404号避难所的蓝外套" },
  // 倾巢南下的一夜：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["xiong"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "raiders", "alliance", brushes, startOwner),
  units: [...main, ...maSquad, ...trench, ...kilnAmbush],
  difficultyUnits: {
    veteran: [hold(militia("a2-v-trench", 10, 7), 1)],
    hardcore: [hold(militia("a2-h-trench", 4, 7), 1), militia("a2-h-1", 8, 8)],
  },
  objectives: [
    { id: "obj-a2-trench", type: "capture", text: "冲进他们的战壕：拿下林子正中楚光的阵地", targetCoords: [TRENCH] },
    { id: "obj-a2-xiong", type: "protect", text: "熊不能倒下", targetUnitUids: [XIONG] },
    { id: "obj-a2-ma", type: "protect", text: "把马从砖窑带回来，别让他死在河边", targetUnitUids: [MA], optional: true },
    { id: "obj-a2-wenzi", type: "eliminate", text: "打掉那个放火箭的", targetUnitUids: [WENZI], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从血手氏族那边打，结局不照原著。"),
    say("旁白", "211年秋，晚上十一点，大雪稍停。湿地公园北门外站着黑压压的一片人。"),
    say("旁白", "熊骑在一头拴着鼻环的变异犀牛背上，扛着双管猎枪，身后是五个十夫长、五十五名血手精锐。"),
    say("旁白", "海恩说，那伙人只是三十来个拾荒者，枪不多，弹药更少，夜里最松懈。"),
    say("xiong", "让我们将毁灭，带去他们的头顶！所有人，前进！"),
    say("旁白", "熊派心腹十夫长马带十个人往西，奔袭河边的砖窑，自己带主力往南。"),
  ],
  victoryDialogues: [
    say("旁白", "这一次，掠夺者们听了熊的话，从地上爬起来，跟着他冲进了战壕。"),
    say("旁白", "那两挺“机枪”哑了火，只剩一地炸碎的纸屑。"),
    say("旁白", "蓝外套们退回了围墙后面。他们没有慌，只是退得很有秩序。"),
    say("xiong", "老子回去第一件事儿，就是把那个海恩给剁了！"),
  ],
  events: [
    // 91：砖窑是个火药陷阱
    {
      id: "evt-a2-kiln", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "西北方的河边接连传来五声爆炸，火光冲天。"),
        say("旁白", "马的人挑开窝棚的门帘，里面只有一只只涂满木焦油的铁桶。火矢从小河对岸飞了过来。"),
        say("xiong", "该死！所有人向西北方向前进！都跑起来！"),
      ],
    },
    // 91：两挂鞭炮夹着步枪点射；战壕两翼的人趁机包抄
    {
      id: "evt-a2-firecracker", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "火光照着的泥地里，探出一颗颗人脸。一声厉喝，枪声噼噼啪啪连成了一片。"),
        say("旁白", "掠夺者们全趴在了地上：对面怕不是搬来了两挺机枪。"),
        say("xiong", "不对！这不是枪声！"),
        say("xiong", "都别趴着了，那根本不是枪声！所有人跟我一起上，冲进他们的战壕！"),
        say("旁白", "余光里，有人影正离开战壕，往两翼移动。"),
      ],
      spawnUnits: flanks,
      difficultySpawns: {
        veteran: [militia("a2-v-flank", 12, 6)],
        hardcore: [militia("a2-h-flank", 3, 8)],
      },
    },
    // 91~92：蚊子的五十枚木火箭
    {
      id: "evt-a2-rockets", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "西侧阵地传来一道道刺耳的长啸，火舌划破黑暗，推着拳头大的炮仗洒落下来。"),
        say("wenzi", "哈哈哈哈。艺术——就是爆炸！"),
      ],
      spawnUnits: rockets,
      bombard: { coords: [ax(6, 4), ax(7, 4), ax(8, 4), ax(6, 5), ax(7, 5), ax(8, 5), ax(9, 5), ax(7, 6), ax(8, 6)], damage: 25, targetFactions: ["raiders"] },
    },
    // 92：尖锐的哨声，后面的人从前哨基地涌出来
    {
      id: "evt-a2-whistle", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "尖锐的哨声响彻树林。前哨基地的北门开了，又涌出一批蓝外套。"),
      ],
      spawnUnits: reserves,
    },
    {
      id: "evt-a2-trench", trigger: "capture", coord: TRENCH,
      dialogues: [
        say("旁白", "熊第一个跳进了战壕，用枪托砸开了挡在面前的人。"),
      ],
    },
  ],
};
