import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 军团线第五关，军团视角（第 737~738 章）：企业三轮强攻断刃山失利后，军团连夜抢攻。炮灰千人队打光，
// 莫德林下令第 31 万人队第二千人队推进，一个小时拿下六处洞口，钻进了坑道（737）。坑道像迷宫，哥布林从狗洞里钻出来捅人，
// 喷火器把坑道里的氧气烧干；120 人的“肃清”小组被截断后路几近全灭，第一千人队顶上去也没能扭转颓势（738）。
// 莫德林请求撤退，利乌姆咬牙同意；变种人追出坑道，哥布林把机枪和短炮扛出来往山下打。
// 六架企业的云蜓从夜幕里杀出来解了围，风暴兵团从黑云山阵地上穿了过去（738）。
// 这一仗军团输了：胜利条件是原著里真做到的事——把负伤的千夫长和第二千人队的弟兄带回黑云山，撑到救兵赶到。
// 地图和主线断刃山是同一片北坡；山地是绝壁，洞里是坑道。
const MAP = [
  "MM..F...R..F..MM", // 0 北：来自马夫镇方向的山路
  "M..CRRRRRRC.F..M", // 1 府山前进营地(3,1) —— 黑云山阵地(10,1)
  "M.F..F.R.F...F.M", // 2
  "MMF.U..R...U.FMM", // 3 断刃山北坡：炮火烧过的林子
  "MM.U.M.R..MU..MM", // 4 北坡上的两道矮山梁，撤退的路比进攻时宽
  "MM..U..RU..U..MM", // 5
  "MMU..U.R.R.U.UMM", // 6
  "MM.SMM.USUMMS.MM", // 7 西洞口(3,7)、北坡主洞口(8,7)、东洞口(12,7)
  "MMU.UUURUUUU.UMM", // 8 坑道
  "MMMUUCURRUUCUMMM", // 9 弹药库(5,9)、铸造室(11,9)
  "MMMMMUUURUUMMMMM", // 10 更深的坑道
];
const TERRAIN: Record<string, TerrainType> = { M: "mountain", F: "forest", R: "road", U: "ruins", ".": "plains", S: "shelter", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const BLACK_CLOUD = ax(10, 1);
const FUSHAN = ax(3, 1);
const MAIN_CAVE = ax(8, 7);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(10, 1, "黑云山阵地", "legion", true), ...noIncome, structure: { kind: "trench", faction: "legion" } },
  { ...site(3, 1, "府山前进营地", "legion", true), ...noIncome },
  { ...site(3, 7, "断刃山西洞口", "mutants", false, "shelter"), ...noIncome },
  { ...site(8, 7, "断刃山北坡洞口的阵地", "legion"), ...noIncome },
  { ...site(12, 7, "断刃山东洞口", "mutants", false, "shelter"), ...noIncome },
  { ...site(5, 9, "弹药库", "mutants"), ...noIncome },
  { ...site(11, 9, "铸造室", "mutants"), ...noIncome },
];
// 北坡和洞口外面已经被第二千人队拿下；坑道深处还是岩斧氏族的
const startOwner = (col: number, row: number) => (row <= 6 || (row === 7 && col >= 6 && col <= 10) ? "legion" as const : "mutants" as const);
const EXITS = [BLACK_CLOUD, FUSHAN];

// 第 31 万人队：莫德林在黑云山阵地上指挥，只留两支百人队守山（738）
const MODELIN = "l5-modelin";
const CHILIARCH = "l5-chiliarch";
const mine = (uid: string, defId: string, col: number, row: number, hp = 1, vet: 1 | 2 | 3 = 2) => u(uid, defId, "legion", col, row, undefined, hp, vet);
const SECOND = ["l5-second-1", "l5-second-2", "l5-second-3", "l5-second-4", "l5-second-5", "l5-second-6"];
const PURGE = "l5-purge";
const legion = [
  { ...u(MODELIN, "graycoat_infantry", "legion", 11, 1, "modelin", 1, 3), morale: "high" as const },
  mine("l5-guard", "graycoat_infantry", 11, 2, 0.8),
  // 第二千人队：千夫长负了伤，被亲卫队护着；十支百人队伤亡过半
  mine(CHILIARCH, "graycoat_infantry", 8, 6, 0.8, 3),
  mine(SECOND[0], "graycoat_infantry", 7, 7, 0.7), mine(SECOND[1], "graycoat_infantry", 9, 7, 0.6),
  mine(SECOND[2], "graycoat_infantry", 6, 8, 0.6), mine(SECOND[3], "graycoat_infantry", 10, 8, 0.7),
  mine(SECOND[4], "graycoat_infantry", 7, 6, 0.5), mine(SECOND[5], "graycoat_infantry", 9, 6, 0.5),
  // 肃清小组被截断在坑道深处
  mine(PURGE, "exo_infantry", 10, 9, 0.35, 3),
  // 第一千人队从黑云山上顶下来接应
  mine("l5-first-1", "graycoat_infantry", 7, 5), mine("l5-first-2", "graycoat_infantry", 8, 7), mine("l5-first-3", "graycoat_infantry", 7, 4),
];

// 岩斧氏族：欧隆把威兰特人放进山洞里，坑道是它们自己挖的（738）
const foe = (uid: string, defId: string, col: number, row: number, hp = 1) => u(uid, defId, "mutants", col, row, undefined, hp, 2);
const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const OULONG = "l5-oulong";
const tribe = [
  hold(foe(OULONG, "oulong_brute", 11, 9), 2),
  foe("l5-brute-1", "mutant_hunter", 5, 9), foe("l5-brute-2", "mutant_hunter", 3, 8), foe("l5-brute-3", "mutant_hunter", 12, 8),
  foe("l5-gob-1", "mutant_goblin", 2, 8), foe("l5-gob-2", "mutant_goblin", 13, 8),
  foe("l5-gob-4", "mutant_goblin", 12, 9), foe("l5-gob-5", "mutant_goblin", 8, 9),
  foe("l5-zom-1", "zombie_mutant", 7, 9), foe("l5-zom-2", "zombie_mutant", 6, 10), foe("l5-zom-3", "zombie_mutant", 10, 10),
  foe("l5-gun-1", "mutant_gunner", 3, 7), foe("l5-gun-2", "mutant_gunner", 12, 7),
];
// 738：撤退一开始，坑道里的变种人分批追了出来
const CHASE = [foe("l5-chase-1", "mutant_hunter", 7, 10), foe("l5-chase-2", "mutant_goblin", 9, 10), foe("l5-chase-3", "mutant_goblin", 8, 10)];
// 738：风暴兵团一声招呼也不打，从黑云山阵地上穿了过去
const STORM = [
  { ...u("l5-storm-1", "storm_shield_squad", "allies", 7, 2), aiOrder: { kind: "attack" as const, target: MAIN_CAVE } },
  { ...u("l5-storm-2", "storm_shield_squad", "allies", 9, 2), aiOrder: { kind: "attack" as const, target: MAIN_CAVE } },
  { ...u("l5-storm-3", "exo_infantry", "allies", 8, 1), aiOrder: { kind: "attack" as const, target: MAIN_CAVE } },
];
// 坑道口外面的变种人：六架云蜓的火箭弹和机炮扫过去（738）
const SLOPE = MAP.flatMap((line, row) => (row >= 3 && row <= 8 ? [...line].flatMap((ch, col) => (ch !== "M" ? [ax(col, row)] : [])) : []));

export const LEG05_UIDS = { MODELIN, CHILIARCH, SECOND, PURGE, OULONG, CHASE: CHASE.map((x) => x.uid), STORM: STORM.map((x) => x.uid) };
export const LEG05_COORDS = { BLACK_CLOUD, FUSHAN, MAIN_CAVE, EXITS };

export const STAGE_LEG05_CAVE_213: ScenarioDef = {
  ...blueprint212("leg-05-cave-213"), playerFaction: "legion", width: 16, height: 11,
  // 和主线断刃山是同一片北坡
  mapArtOrder: 18,
  hostileFactions: ["mutants"],
  factionLabels: { legion: "东方军团第31万人队", mutants: "岩斧氏族" },
  alliesLabel: "风暴兵团",
  // 撤下来的人就这么多：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["modelin"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "legion", "mutants", brushes, startOwner),
  units: [...legion, ...tribe],
  difficultyUnits: {
    veteran: [foe("l5-v-1", "mutant_goblin", 13, 7)],
    hardcore: [foe("l5-h-1", "mutant_hunter", 2, 7), foe("l5-h-2", "mutant_goblin", 5, 8)],
  },
  objectives: [
    { id: "obj-l5-chiliarch", type: "evacuate", text: "把负伤的千夫长抬回黑云山", targetUnitUids: [CHILIARCH], targetCoords: EXITS, afterEventIds: ["evt-l5-retreat"] },
    { id: "obj-l5-second", type: "evacuate", text: "第二千人队至少撤回来三支百人队", targetUnitUids: SECOND, targetCoords: EXITS, minCount: 3, afterEventIds: ["evt-l5-retreat"] },
    { id: "obj-l5-hold", type: "survive", text: "守住黑云山阵地，撑到救兵赶来", targetCoords: [BLACK_CLOUD], untilEventIds: ["evt-l5-storm"] },
    { id: "obj-l5-modelin", type: "protect", text: "莫德林将军不能倒下", targetUnitUids: [MODELIN] },
    { id: "obj-l5-purge", type: "evacuate", text: "把被截断在坑道里的“肃清”小组也带出来", targetUnitUids: [PURGE], targetCoords: EXITS, afterEventIds: ["evt-l5-retreat"], optional: true },
  ],
  introDialogues: [
    say("旁白", "企业的佣兵三轮强攻断刃山，全都败了。军团连夜抢攻。"),
    say("旁白", "一整支炮灰千人队很快打光。第31万人队的第二千人队一个小时拿下六处洞口，钻进了坑道。"),
    say("旁白", "坑道像迷宫，哥布林从西瓜大的狗洞里钻出来捅人。喷火器把坑道里的氧气都烧干了。"),
    say("liumu", "莫德林那家伙在磨蹭什么！必要时动用黑云山上的第一千人队！"),
    say("modelin", "第一千人队，向前！第二千人队的弟兄们遇上了麻烦。"),
  ],
  victoryDialogues: [
    say("旁白", "负伤的千夫长被亲卫队抬回了黑云山。第二千人队活下来的人，也跟着撤了下来。"),
    say("modelin", "风暴兵团……是联盟的人。"),
    say("旁白", "救了他们的是企业的云蜓和联盟的兵团。莫德林怎么都高兴不起来。"),
    say("旁白", "天亮之前，风暴兵团钻进了断刃山的坑道。"),
  ],
  events: [
    // 738：再打下去只是徒增伤亡；利乌姆咬着牙同意撤退
    {
      id: "evt-l5-retreat", trigger: "turn", turn: 2,
      dialogues: [
        say("modelin", "将军，坑道里打不下去了。请求撤退。"),
        say("liumu", "……撤。全部撤回黑云山。"),
        say("旁白", "坑道里的变种人分批追了出来，嚎叫着扑向往山下撤的威兰特人。"),
      ],
      spawnUnits: CHASE,
      difficultySpawns: { hardcore: [foe("l5-h-3", "mutant_hunter", 5, 10), foe("l5-h-4", "mutant_goblin", 3, 9)] },
    },
    // 738：哥布林把山洞里的机枪和短炮扛出来，往山下招呼
    {
      id: "evt-l5-guns", trigger: "turn", turn: 3,
      dialogues: [say("旁白", "哥布林把藏在山洞里的机枪和短炮都扛了出来，朝着山下一股脑地招呼。")],
      bombard: { coords: SLOPE.filter((c) => c.r <= 6), damage: 15, targetFactions: ["legion"] },
    },
    // 738：六架云蜓从夜幕中杀出来
    {
      id: "evt-l5-cloudwing", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "六架云蜓扑翼机忽然从夜幕里杀了出来，数十枚火箭弹砸在追兵中间。"),
        say("modelin", "企业的飞机？"),
      ],
      bombard: { coords: SLOPE, damage: 60, targetFactions: ["mutants"] },
    },
    {
      id: "evt-l5-storm", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "一队人一声招呼也不打，从黑云山阵地上穿了过去，直奔断刃山。"),
        say("modelin", "你们是哪个部分的？"),
        say("旁白", "“风暴兵团！”"),
      ],
      spawnUnits: STORM,
    },
  ],
};
