import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 军团线第四关，军团视角（第 732~733 章）：联盟拿下府山之后，利乌姆万夫长在作战会议上把夺取黑云峰的任务“抢”了过来。
// 白天，光荣军的千人队在“野牛”步行机的炮火之后冲上山，推到半山腰就被挡住；帝国远征军的鼠族人千人队连友军的屁股都没摸到（732）。
// 入夜，第 31 万人队的第一千人队与“肃清”小组再攻黑云峰，22:10 控制整个山头，付出 112 人伤亡；
// 残余的绿皮大只佬和哥布林躲进地道，或者退往第三座山头断刃山（733）。这一仗军团打赢了：正常打赢。
// 利乌姆一直在“忠诚号”飞艇的舰桥上，不下山带兵；黄昏时舰艏主炮轰山头（山上还有人在打）不写进这一关。
// “肃清”小组近三米高、披黑色防弹衬片和外骨骼、端着重机枪边走边打，沿用外骨骼步兵的数值、换了自己的兵牌（733）。
const MAP = [
  "MMMMMMM..RMMMMMM", // 0 往北是第三座山头断刃山
  "MMMMMM.uCu.MMMMM", // 1 (8,1) 黑云峰山顶
  "MMMMM.u.u.u.MMMM", // 2
  "MMMM.F..R..u.MMM", // 3
  "MMMM..C.R.F..MMM", // 4 (6,4) 西侧的坑道口
  "MMMMM.F.R..u.MMM", // 5
  "MMMM..u.C.F.MMMM", // 6 (8,6) 半山腰：白天光荣军被挡在这里
  "MMMMM.F.R.u..MMM", // 7
  "MMMM..F.R..F.MMM", // 8
  "MMM..F..R..F..MM", // 9
  "MMM....CR.....MM", // 10 (7,10) 府山方向的出发阵地
];
const TERRAIN: Record<string, TerrainType> = { M: "mountain", F: "forest", ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const PEAK = ax(8, 1);
const MIDSLOPE = ax(8, 6);
const TUNNEL = ax(6, 4);
const START = ax(7, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 1, "黑云峰山顶", "mutants", true), ...noIncome },
  { ...site(8, 6, "半山腰的变种人阵地", "mutants", true), ...noIncome },
  { ...site(6, 4, "西侧的坑道口", "mutants"), ...noIncome },
  { ...site(7, 10, "府山方向的出发阵地", "legion"), ...noIncome },
];
// 山脚两排是军团的出发地，往上都是变种人的
const startOwner = (_col: number, row: number) => (row >= 9 ? "legion" as const : "mutants" as const);

// 第 31 万人队第一千人队：东方军团的直属部队，配备自动火力的威兰特人精锐；“肃清”小组跟着步兵往前推（733）
const mine = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, defId, "legion", col, row, undefined, 1, vet);
const PURGE = ["l4-purge-1", "l4-purge-2"];
const legion = [
  mine(PURGE[0], "exo_infantry", 7, 9, 3), mine(PURGE[1], "exo_infantry", 9, 9, 3),
  mine("l4-first-1", "graycoat_infantry", 5, 9), mine("l4-first-2", "graycoat_infantry", 6, 10),
  mine("l4-first-3", "graycoat_infantry", 10, 10), mine("l4-first-4", "graycoat_infantry", 11, 9),
  mine("l4-first-5", "graycoat_infantry", 4, 10), mine("l4-first-6", "graycoat_infantry", 12, 10),
  mine("l4-first-7", "graycoat_infantry", 5, 10), mine("l4-first-8", "graycoat_infantry", 3, 9),
  mine("l4-decurion", "legion_decurion", 9, 10),
  mine("l4-mortar", "mortar_squad", 8, 10),
];

// 火炬教会“天国”的变种人：绿皮大只佬居高临下开火，哥布林从掩体背后跳出来扔石块和炸药包（732）
// 白天和光荣军、鼠族人打了一整天，山上的变种人也带着伤
const foe = (uid: string, defId: string, col: number, row: number, hp = 1) => u(uid, defId, "mutants", col, row, undefined, hp, 2);
const brute = (uid: string, col: number, row: number, hp = 1) => foe(uid, "mutant_hunter", col, row, hp);
const goblin = (uid: string, col: number, row: number, hp = 1) => foe(uid, "mutant_goblin", col, row, hp);
const gunner = (uid: string, col: number, row: number, hp = 1) => foe(uid, "mutant_gunner", col, row, hp);
const PEAK_BRUTE = "l4-brute-peak";
const mountain = [
  brute(PEAK_BRUTE, 8, 1), gunner("l4-gun-1", 7, 1), gunner("l4-gun-2", 9, 1),
  goblin("l4-gob-1", 6, 2), gunner("l4-gun-3", 10, 2),
  brute("l4-brute-1", 8, 3), goblin("l4-gob-2", 5, 3),
  gunner("l4-gun-4", 6, 4), goblin("l4-gob-3", 10, 4),
  brute("l4-brute-2", 8, 5, 0.7), goblin("l4-gob-4", 11, 5, 0.6),
  gunner("l4-gun-5", 8, 6, 0.6), brute("l4-brute-3", 6, 6, 0.6),
];
// 732：哥布林从掩体背后突然跳出来；坑道里还在往外钻
const AMBUSH = [goblin("l4-ambush-1", 4, 8), goblin("l4-ambush-2", 12, 8)];
const BURROW = [brute("l4-burrow-1", 5, 4), goblin("l4-burrow-2", 7, 4)];

export const LEG04_UIDS = { PURGE, PEAK_BRUTE, AMBUSH: AMBUSH.map((x) => x.uid), BURROW: BURROW.map((x) => x.uid) };
export const LEG04_COORDS = { PEAK, MIDSLOPE, TUNNEL, START };

const STAGE_LEG04_BLACKCLOUD_213_BASE: ScenarioDef = {
  ...blueprint212("leg-04-blackcloud-213"), playerFaction: "legion", width: 16, height: 11,
  // 和主线断刃山是同一片十峰山
  mapArtOrder: 18,
  hostileFactions: ["mutants"],
  factionLabels: { legion: "东方军团第31万人队与“肃清”小组", mutants: "火炬教会“天国”的变种人" },
  // 一夜的夺山：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "legion", "mutants", brushes, startOwner),
  units: [...legion, ...mountain],
  difficultyUnits: {
    veteran: [gunner("l4-v-1", 9, 3)],
    hardcore: [brute("l4-h-1", 7, 2), gunner("l4-h-2", 11, 4)],
  },
  objectives: [
    { id: "obj-l4-peak", type: "capture", text: "拿下半山腰的阵地，把军团的旗帜插上黑云峰山顶", targetCoords: [MIDSLOPE, PEAK] },
    { id: "obj-l4-tunnel", type: "capture", text: "先封住西侧的坑道口，别让变种人从地道里钻出来", targetCoords: [TUNNEL], optional: true },
    { id: "obj-l4-purge", type: "protect", text: "“肃清”小组的两队人都要活着走上山顶", targetUnitUids: PURGE, optional: true },
  ],
  introDialogues: [
    say("旁白", "十峰山的第二座山头，黑云峰。只有一条羊肠小道通到山顶，两侧都是悬崖。"),
    say("旁白", "白天，光荣军的千人队冲到半山腰就被挡住了。帝国远征军的鼠族人连友军的屁股都没摸到。"),
    say("旁白", "挨了一整轮炮击的绿皮大只佬和哥布林，就像没事人一样。"),
    say("liumu", "一群丢人的废物！早知道就让莫德林将军上了！"),
    say("旁白", "入夜，第31万人队的第一千人队和“肃清”小组摸上了山。"),
    say("旁白", "肃清小组一共一百人，个个近三米高，端着重机枪边走边打。"),
  ],
  victoryDialogues: [
    say("旁白", "22点10分，军团的旗帜插上了黑云峰的山顶。"),
    say("旁白", "第一千人队和肃清小组付出了112人的伤亡。东方军团的直属部队，还是有两把刷子的。"),
    say("旁白", "残余的绿皮大只佬和哥布林钻进了地道，或者退往第三座山头——断刃山。"),
  ],
  events: [
    {
      id: "evt-l4-ambush", trigger: "turn", turn: 3, unlessEventIds: ["evt-l4-tunnel"],
      dialogues: [say("旁白", "哥布林从掩体背后跳了出来，手里攥着石块、匕首和炸药包。")],
      spawnUnits: AMBUSH,
      difficultySpawns: { veteran: [goblin("l4-v-2", 11, 3)], hardcore: [goblin("l4-h-3", 5, 5), goblin("l4-h-4", 12, 4)] },
    },
    {
      id: "evt-l4-burrow", trigger: "turn", turn: 5, unlessEventIds: ["evt-l4-tunnel"],
      dialogues: [say("旁白", "坑道口又钻出来一个绿皮大只佬，后面跟着一串哥布林。")],
      spawnUnits: BURROW,
    },
    {
      id: "evt-l4-tunnel", trigger: "capture", coord: TUNNEL,
      dialogues: [say("旁白", "西侧的坑道口封住了。地道里的变种人再也钻不出来。")],
    },
    {
      id: "evt-l4-midslope", trigger: "capture", coord: MIDSLOPE,
      dialogues: [
        say("旁白", "半山腰的阵地拿下了。白天，光荣军就倒在这里。"),
        say("liumu", "很好。告诉莫德林将军，天亮之前，我要在山顶看见军团的旗帜。"),
      ],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_LEG04_BLACKCLOUD_213: ScenarioDef = dressUnits(STAGE_LEG04_BLACKCLOUD_213_BASE, [
  { uids: PURGE, art: "purifier_squad", label: "“肃清”小组" },
]);
