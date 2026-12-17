import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 企业外传，企业视角（第 735 章，736~737 章收尾）：十峰山的第三座山头断刃山。早上八点，联盟先往山上倾泻了至少 500 枚 155 毫米重型榴弹；
// 随后企业第七航空队的十二架“云蜓”扑翼机从西侧绕山，三个云间行省雇佣兵步兵连从北侧进攻（735）。
// 云蜓的金属氢飞弹开出一条火路，佣兵一路攻到半山腰；两支攻击编队打光弹药返航之后，变种人里冒出了打穿脑袋也不死的“丧变”，
// 一个连很快被打残（735）。第 100 机械化山地师师长林尚文听了参谋长云松的话，用最后八枚战术导弹掩护，下令佣兵撤退；
// 剩下两个连交替掩护，沿着山路有条不紊地撤了下来（735）。两天一夜里企业又攻了两轮，佣兵伤亡三百多人，山头最后是军团抢走的（737）。
// 这一仗企业没打下来：用原著里做到的事当胜利条件——攻上半山腰，再把佣兵撤回来。第 100 山地师的正规军在黑云峰上没有出手，不在本关。
// 二十多台“地狱犬”无人车没有对应的兵牌，不上场。
const MAP = [
  "MMMMMM.C.MMMMMMM", // 0 (7,0) 断刃山主峰的洞口
  "MMMMM.u.u.MMMMMM", // 1
  "MMMM.F...F.MMMMM", // 2
  "MMM..u.C.u..MMMM", // 3 (7,3) 山腰上的炮洞
  "MMM.F.....F..MMM", // 4
  "MM..u..C..u...MM", // 5 (7,5) 半山腰的变种人阵地
  "MM.F...R...F..MM", // 6
  "MMM..u.R.u...MMM", // 7
  "MM..F..R..F...MM", // 8
  "M.....FR.F.....M", // 9
  "M......C.......M", // 10 (7,10) 佣兵的出发阵地
];
const TERRAIN: Record<string, TerrainType> = { M: "mountain", F: "forest", ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const PEAK = ax(7, 0);
const GUN_CAVE = ax(7, 3);
const HALFWAY = ax(7, 5);
const START = ax(7, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(7, 0, "断刃山主峰的洞口", "mutants"), ...noIncome },
  { ...site(7, 3, "山腰上的炮洞", "mutants"), ...noIncome },
  { ...site(7, 5, "半山腰的变种人阵地", "mutants", true), ...noIncome },
  { ...site(7, 10, "佣兵的出发阵地", "enterprise", true), ...noIncome },
];
// 山脚两排是佣兵的出发地，往上都是变种人的
const startOwner = (_col: number, row: number) => (row >= 9 ? "enterprise" as const : "mutants" as const);

// 三个云间行省雇佣兵步兵连（每连两块牌）；第七航空队的两支云蜓攻击编队
const merc = (uid: string, col: number, row: number) => u(uid, "enterprise_mercenary", "enterprise", col, row, undefined, 1, 3);
const COMPANIES = [["tn4-a-1", "tn4-a-2"], ["tn4-b-1", "tn4-b-2"], ["tn4-c-1", "tn4-c-2"]];
const MERCS = COMPANIES.flat();
const CLOUDWINGS = ["tn4-cloudwing-1", "tn4-cloudwing-2"];
const enterprise = [
  merc(COMPANIES[0][0], 4, 9), merc(COMPANIES[0][1], 5, 10),
  merc(COMPANIES[1][0], 8, 9), merc(COMPANIES[1][1], 6, 10),
  merc(COMPANIES[2][0], 11, 9), merc(COMPANIES[2][1], 9, 10),
  u(CLOUDWINGS[0], "cloudwing_gunship", "enterprise", 2, 10, undefined, 1, 2),
  u(CLOUDWINGS[1], "cloudwing_gunship", "enterprise", 13, 10, undefined, 1, 2),
];

// 火炬教会“天国”的变种人：绿皮大只佬、哥布林、枪手，山洞里还拖出了长枪短炮
const foe = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "mutants", col, row, undefined, 1, 2);
const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const mountain = [
  hold(foe("tn4-half-gun", "mutant_gunner", 7, 5), 1), foe("tn4-half-brute", "mutant_hunter", 5, 5), foe("tn4-half-gob", "mutant_goblin", 10, 5),
  foe("tn4-gob-1", "mutant_goblin", 4, 6), foe("tn4-gun-1", "mutant_gunner", 11, 6),
  foe("tn4-gob-2", "mutant_goblin", 5, 7), foe("tn4-brute-1", "mutant_hunter", 9, 7),
  hold(foe("tn4-recoilless", "mutant_recoilless", 7, 3), 0), foe("tn4-brute-2", "mutant_hunter", 5, 3), foe("tn4-gun-2", "mutant_gunner", 9, 3),
  foe("tn4-gob-3", "mutant_goblin", 4, 4), foe("tn4-gun-3", "mutant_gunner", 10, 4),
  hold(foe("tn4-peak-brute", "mutant_hunter", 6, 1), 1), foe("tn4-peak-gob", "mutant_goblin", 8, 1),
];
// 735：云蜓一走，打穿脑袋也不死的“丧变”混在绿皮里冲了上来
const UNDEAD = [foe("tn4-undead-1", "zombie_mutant", 6, 4), foe("tn4-undead-2", "zombie_mutant", 8, 4)];
// 联盟的 155 毫米重型榴弹先把能洗的位置洗了一遍
const SHELLED = MAP.flatMap((line, row) => (row >= 3 && row <= 7 ? [...line].map((_ch, col) => ax(col, row)) : []));

export const TN04_UIDS = { COMPANIES, MERCS, CLOUDWINGS, UNDEAD: UNDEAD.map((x) => x.uid) };
export const TN04_COORDS = { PEAK, GUN_CAVE, HALFWAY, START, SHELLED };

export const STAGE_TN04_BROKENBLADE_213: ScenarioDef = {
  ...blueprint212("tn-04-brokenblade-213"), playerFaction: "enterprise", width: 16, height: 11,
  // 和主线断刃山是同一片十峰山
  mapArtOrder: 18,
  hostileFactions: ["mutants"],
  factionLabels: { enterprise: "云间佣兵与第七航空队", mutants: "火炬教会“天国”的变种人" },
  // 一个上午的强攻：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["linshangwen", "yunsong"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 11,
  tiles: buildScenarioGrid(16, 11, "enterprise", "mutants", brushes, startOwner),
  units: [...enterprise, ...mountain],
  difficultyUnits: {
    veteran: [foe("tn4-v-1", "mutant_goblin", 6, 6)],
    hardcore: [foe("tn4-h-1", "mutant_goblin", 8, 6), foe("tn4-h-2", "mutant_goblin", 3, 5)],
  },
  objectives: [
    { id: "obj-tn4-retreat", type: "evacuate", text: "攻上半山腰；等师部下令撤退，至少把两个连撤回出发阵地", targetUnitUids: MERCS, targetCoords: [START], minCount: 4, afterEventIds: ["evt-tn4-retreat"] },
    { id: "obj-tn4-all", type: "evacuate", text: "三个连一个不落地撤回来", targetUnitUids: MERCS, targetCoords: [START], afterEventIds: ["evt-tn4-retreat"], optional: true },
    { id: "obj-tn4-gun", type: "eliminate", text: "敲掉炮洞里的无后坐力炮", targetUnitUids: ["tn4-recoilless"], optional: true },
  ],
  introDialogues: [
    say("旁白", "十峰山的第三座山头，断刃山。早上七点起，联盟往山上倾泻了至少五百枚155毫米重型榴弹。"),
    say("旁白", "八点整，企业第七航空队的十二架“云蜓”扑翼机挂满飞弹，从西侧绕了过去。"),
    say("旁白", "三个从云间行省来的雇佣兵步兵连从北坡往上攻。他们要的是理想城的居住资格，还有丰厚的报酬。"),
    say("旁白", "第100机械化山地师的师长林尚文在指挥室里盯着无人机传回的画面。师里的正规军留在黑云峰上。"),
  ],
  victoryDialogues: [
    say("旁白", "剩下的佣兵交替掩护，沿着狭窄的山路有条不紊地撤了下来。"),
    say("旁白", "企业的战报写着：以微弱的伤亡歼灭了上千变种人。"),
    say("旁白", "两天一夜里，企业又攻了两轮。佣兵伤亡三百多人，断刃山还在变种人手里。"),
  ],
  events: [
    {
      id: "evt-tn4-shells", trigger: "turn", turn: 1,
      dialogues: [say("旁白", "联盟的炮火把山腰能洗到的位置洗了一遍。变种人缩在洞里，一个个又钻了出来。")],
      bombard: { coords: SHELLED, damage: 25, targetFactions: ["mutants"] },
    },
    {
      id: "evt-tn4-halfway", trigger: "capture", coord: HALFWAY,
      dialogues: [
        say("旁白", "在云蜓的掩护下，佣兵势如破竹，打到了半山腰。"),
        say("旁白", "黑云峰上，第100山地师一团的小伙子们看得热血沸腾，可长官只说了一句：等我让你们上的时候。"),
      ],
    },
    // 735：两支攻击编队打光弹药返航；“丧变”冲上来
    {
      id: "evt-tn4-undead", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "云蜓的两支攻击编队打光了弹药，开始返航。"),
        say("旁白", "绿皮里冒出了些不一样的东西：打穿了脑袋也不死，发了狂一样往上冲。"),
      ],
      withdrawUnitUids: CLOUDWINGS,
      withdrawLog: "{n} 支云蜓攻击编队打光弹药返航",
      spawnUnits: UNDEAD,
      difficultySpawns: { veteran: [foe("tn4-v-2", "mutant_hunter", 9, 5)] },
    },
    // 735：攻上半山腰之后，林尚文用最后八枚战术导弹掩护佣兵撤退
    {
      id: "evt-tn4-retreat", trigger: "turn", turn: 5, afterEventIds: ["evt-tn4-halfway"],
      dialogues: [
        say("旁白", "站在一旁的参谋长云松同样一脸凝重。他当过第26突击队的队长，很清楚变种人有多难对付。"),
        say("云松", "还有最后八枚战术导弹，掩护他们撤退吧。"),
        say("林尚文", "让前线的佣兵撤退。"),
      ],
      bombard: { coords: SHELLED, damage: 30, targetFactions: ["mutants"] },
    },
  ],
};
