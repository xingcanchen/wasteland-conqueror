import type { AxialCoord, ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 737~739 章：断刃山救援与夺山。府山首战（727~729）、黑云峰之战（732~733）、企业与军团的失败强攻（735~737）写进开场对白；
// 府山前进营地与黑云峰开局就在联军手里。北上西左，格位为压缩示意（简报第 5 节）。
// 山地是绝壁（地面部队过不去），断刃山北坡只有西、中、东三条路通到三个洞口；洞里是坑道（废墟/道路），弹药库与铸造室在最深处。
const MAP = [
  "MM..F...R..F..MM", // 0 北：来自马夫镇方向的山路
  "M..CRRRRRRC.F..M", // 1 府山前进营地(3,1) —— 黑云峰(10,1)
  "M.F..F.R.F...F.M", // 2
  "MMF.U..R...U.FMM", // 3 断刃山北坡：炮火烧过的林子
  "MM.U.MMR.MM.U.MM", // 4 两道山梁把北坡分成西、中、东三条路
  "MM..UM.RU.MU..MM", // 5
  "MMU..MU.R.MM.UMM", // 6 第二千人队被困在中路坡上
  "MM.SMM.USUMMS.MM", // 7 西洞口(3,7)、北坡主洞口(8,7)、东洞口(12,7)
  "MMU.UUURUUUU.UMM", // 8 坑道
  "MMMUUCURRUUCUMMM", // 9 弹药库(5,9)、铸造室(11,9)
  "MMMMMUUURUUMMMMM", // 10 通往血山的坑道(8,10)
];
const TERRAIN: Record<string, TerrainType> = { M: "mountain", F: "forest", R: "road", U: "ruins", ".": "plains", S: "shelter", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const brushes: GridBrush[] = [
  ...terrainBrushes,
  site(3, 1, "府山前进营地", "alliance"),
  // 733：第 31 万人队拿下黑云峰；738 时只剩两百人守
  { ...site(10, 1, "黑云峰", "alliance", true), structure: { kind: "trench", faction: "alliance" } },
  site(3, 7, "断刃山西洞口", "mutants", false, "shelter"),
  { ...site(8, 7, "断刃山北坡洞口", "mutants", true, "shelter"), incomeCoins: 20 },
  site(12, 7, "断刃山东洞口", "mutants", false, "shelter"),
  site(5, 9, "弹药库", "mutants"),
  { ...site(11, 9, "铸造室", "mutants", true), incomeCoins: 45, incomeAlloy: 12 },
  site(8, 10, "通血山坑道", "mutants", false, "ruins"),
];
const CITY_LEVEL: Record<string, 1 | 2> = { 府山前进营地: 1, 黑云峰: 1, 弹药库: 1, 铸造室: 2 };
const BLACK_CLOUD = ax(10, 1);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 风暴兵团（泉水）：六式盾牌突击组为主，外骨骼轻步兵与迫击炮跟进。738 从府山经黑云峰投入。
const storm = [
  u("u18-quanshui", "storm_shield_squad", "alliance", 7, 2, "quanshui"),
  u("u18-storm-2", "storm_shield_squad", "alliance", 6, 2),
  u("u18-storm-3", "exo_infantry", "alliance", 8, 2),
  u("u18-storm-mortar", "mortar_squad", "alliance", 6, 1),
  u("u18-storm-4", "exo_infantry", "alliance", 4, 2),
];

// 友军：第 31 万人队（莫德林）守黑云峰；第二千人队残部困在北坡中路；企业外包佣兵仍在东路进攻。
const TRAPPED = "u18-31st-trapped";
const allies = [
  hold(u("u18-modelin", "exo_infantry", "allies", 10, 1, "modelin"), 0),
  hold(u("u18-31st-guard", "exo_infantry", "allies", 11, 2, undefined, 0.6), 1),
  hold(u(TRAPPED, "exo_infantry", "allies", 7, 6, undefined, 0.45), 0),
  { ...u("u18-merc-1", "enterprise_mercenary", "allies", 12, 2, undefined, 0.7), aiOrder: { kind: "attack" as const, target: ax(12, 7) } },
  { ...u("u18-merc-2", "enterprise_mercenary", "allies", 13, 3, undefined, 0.6), aiOrder: { kind: "attack" as const, target: ax(12, 7) } },
];

// 岩斧氏族：追打第二千人队的绿皮与哥布林、三个洞口的守军、坑道伏兵，欧隆守铸造室。735 的丧变少量预置。
const OULONG = "u18-oulong";
const rockAxe = [
  u("u18-chase-1", "mutant_gunner", "mutants", 6, 5),
  u("u18-chase-2", "mutant_goblin", "mutants", 8, 5),
  u("u18-chase-3", "zombie_mutant", "mutants", 8, 6),
  u("u18-chase-4", "mutant_goblin", "mutants", 6, 6),
  u("u18-west-1", "mutant_gunner", "mutants", 3, 5),
  u("u18-west-2", "mutant_goblin", "mutants", 2, 6),
  hold(u("u18-west-cave", "mutant_gunner", "mutants", 3, 7), 1),
  u("u18-east-1", "mutant_gunner", "mutants", 12, 5),
  u("u18-east-2", "mutant_goblin", "mutants", 13, 6),
  hold(u("u18-east-cave", "mutant_gunner", "mutants", 12, 7), 1),
  hold(u("u18-main-cave", "zombie_mutant", "mutants", 8, 7), 1),
  hold(u("u18-tunnel-w", "mutant_goblin", "mutants", 7, 8), 1),
  hold(u("u18-tunnel-e", "mutant_goblin", "mutants", 10, 8), 1),
  hold(u("u18-depot", "mutant_gunner", "mutants", 5, 9), 0),
  hold(u("u18-exit", "mutant_gunner", "mutants", 8, 10), 1),
  hold(u("u18-forge-guard", "mutant_gunner", "mutants", 12, 9), 1),
  hold(u(OULONG, "oulong_brute", "mutants", 11, 9, "oulong"), 1),
];

const coordsOf = (cells: [number, number][]): AxialCoord[] => cells.map(([c, r]) => ax(c, r));

export const STAGE_18_BROKENBLADE_213: ScenarioDef = {
  ...blueprint212("all-18-tenpeaks-213"), width: 16, height: 11,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "岩斧氏族（变种人）" },
  alliesLabel: "企业佣兵与第31万人队",
  // 坑道里连着弹药库与炸药坊：只补普通绿皮和哥布林；拿下弹药库就断了补给（739）
  enemyProduction: [{ faction: "mutants", unitIds: ["mutant_gunner", "mutant_goblin"], startingFunds: { coins: 150, alloy: 30 },
    maxAlive: 22, maxProduced: 4, fromTurn: 2, untilTurn: 9 }],
  // 泉水的重迫击炮是他个人的火力平台（738），开局一门，不能成批招
  unlockedUnitIds: ["storm_shield_squad", "exo_infantry"], unlockedEliteIds: [],
  allowedGeneralIds: ["quanshui", "bianyuan"],
  startingResources: { coins: 360, alloy: 110, tech: 90, respawnPoints: 6 }, maxTurns: 14,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, (_c, r) => (r <= 2 ? "alliance" : "mutants"))
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...storm, ...allies, ...rockAxe],
  difficultyUnits: {
    veteran: [u("v18-0", "mutant_gunner", "mutants", 12, 4), u("v18-1", "mutant_goblin", "mutants", 4, 8)],
    // 只在老玩家档：坑道里再多一层伏兵（硬核另有更高血量与造兵，不叠加这一组）
    veteranOnly: [
      hold(u("vo18-1", "mutant_gunner", "mutants", 13, 8), 1),
      hold(u("vo18-2", "mutant_goblin", "mutants", 6, 8), 1),
    ],
    hardcore: [hold(u("h18-0", "zombie_mutant", "mutants", 2, 8), 1), hold(u("h18-1", "mutant_gunner", "mutants", 3, 8), 1)],
  },
  objectives: [
    { id: "obj-18-mountain", type: "capture", text: "守住黑云峰，攻占断刃山北坡洞口与铸造室",
      targetCoords: [BLACK_CLOUD, ax(8, 7), ax(11, 9)], afterEventIds: ["evt-18-storm"] },
    { id: "obj-18-oulong", type: "eliminate", text: "击倒岩斧酋长欧隆", targetUnitUids: [OULONG] },
    { id: "obj-18-depot", type: "capture", text: "夺下弹药库，救出被关押的幸存者", targetCoords: [ax(5, 9)], optional: true },
  ],
  introDialogues: [
    say("旁白", "213年夏，十峰山。联军先在府山击溃石角氏族，又拿下了黑云峰。"),
    say("旁白", "企业佣兵三轮强攻断刃山失利，军团连夜抢攻，第31万人队两个千人队陷在了坑道口。"),
    say("modelin", "第二千人队被堵在北坡，肃清小组几乎打光了。黑云峰只剩两百人守。"),
    say("quanshui", "风暴兵团进场！前排架盾、炎龙跟紧掩护，先把军团的人捞出来再进洞！"),
    say("oulong", "铁皮罐头又送上门了？来得好，铸造室的炉子正缺柴火。"),
  ],
  victoryDialogues: [
    say("quanshui", "天亮了，把旗插上去。断刃山，拿下了！"),
    say("旁白", "清晨，风暴兵团把断刃山交给企业第100山地师。十峰山北段的三座山头都已在联军手里。"),
    say("modelin", "第31万人队记下这份人情。血山那一仗，算我们一份。"),
    say("shouwang", "岩斧这群蠢货……也好。血山深处那位，可没有它们这么好对付。"),
  ],
  events: [
    // 738：企业第七航空队六架云蜓救场，先压住追打军团的绿皮
    { id: "evt-18-cloudwing", trigger: "turn", turn: 2,
      bombard: { coords: coordsOf([[6, 5], [8, 5], [8, 6], [6, 6], [7, 5], [7, 7]]), damage: 40, targetFactions: ["mutants"] },
      dialogues: [say("林尚文", "第七航空队六架云蜓全压上去！火力掩护，把坑口的军团接应出来。"),
        { ...say("modelin", "企业的人？……告诉他们，第31万人队欠他们一次。"), ifAlive: [TRAPPED] },
        { ...say("modelin", "来晚了一步……第二千人队没撑到。"), ifDead: [TRAPPED] }] },
    // 738~739：泉水带风暴后续梯队经黑云峰投入（卡卡罗特带队）
    { id: "evt-18-storm", trigger: "turn", turn: 3,
      spawnUnits: [u("u18-kakarot", "storm_shield_squad", "alliance", 7, 0), u("u18-storm-5", "storm_shield_squad", "alliance", 6, 0),
        u("u18-storm-6", "exo_infantry", "alliance", 9, 0)],
      dialogues: [say("旁白", "风暴兵团后续梯队赶到。卡卡罗特带着六式盾牌组和炎龙霰弹枪手压了上来。"),
        say("quanshui", "都按编组上！一盾配两炎龙，三人一组别掉队，一层一层往洞里平推！")] },
    // 737 忠诚号的膛射火箭：本关作为场外支援打西洞口
    { id: "evt-18-loyalty", trigger: "turn", turn: 4,
      bombard: { coords: coordsOf([[3, 7], [2, 7], [3, 6], [2, 6], [4, 6], [3, 8]]), damage: 50, targetFactions: ["mutants"] },
      dialogues: [say("liumu", "忠诚号火箭齐射，目标西洞口。别指望我们再打第二轮，弹药要留给血山。")] },
    // 739：垃圾君深入敌后切断退路，被火箭筒打下山崖；拖慢了变种人撤退
    { id: "evt-18-lajijun", trigger: "turn", turn: 6,
      bombard: { coords: coordsOf([[7, 8], [8, 8], [9, 8], [8, 9], [9, 9], [8, 10]]), damage: 45, targetFactions: ["mutants"] },
      dialogues: [say("旁白", "捡垃圾99级独自摸到敌后，连撕二十多只绿皮，最后肩上挨了一发火箭筒，摔下了山崖。"),
        say("quanshui", "垃圾君把退路搅乱了，别白费这波！趁绿皮往回挤，追进去！")] },
    // 739：拿下北坡洞口，炎龙和温压弹破开第一层；第二千人队残部撤回黑云峰
    { id: "evt-18-rescue", trigger: "capture", coord: ax(8, 7),
      defectUnitUids: [TRAPPED], defectToFaction: "allies", defectAnchor: { ...BLACK_CLOUD, radius: 1 },
      dialogues: [say("quanshui", "北坡洞口拿下了！温压弹往里打，炸开第一层。"),
        { ...say("modelin", "第二千人队还有人喘气！伤员抬回黑云峰，剩下的交给你们了。"), ifAlive: [TRAPPED] },
        { ...say("modelin", "第二千人队没等到你们……这笔血债，找洞里那群畜生讨回来！"), ifDead: [TRAPPED] }] },
    // 739：弹药库与关押点，救出五百多名幸存者；断了绿皮的补给
    { id: "evt-18-depot", trigger: "capture", coord: ax(5, 9),
      endProductionFactions: ["mutants"],
      dialogues: [say("旁白", "弹药库拿下了。里面关着五百多名幸存者，还有成堆的粗制弹药。"),
        say("quanshui", "它们的补给断了。剩下的绿皮打一只少一只，往铸造室压！")] },
    // 739：欧隆亲自下铸造室；风暴往他身上砸了十枚温压弹都没放倒他（指名打击，打不死），最后靠燃烧火力压住再生
    { id: "evt-18-oulong", trigger: "turn", turn: 8,
      bombard: { coords: [], targetUnitUids: [OULONG], damage: 160, targetFactions: ["mutants"] },
      dialogues: [{ ...say("oulong", "就这点火？岩斧的崽子们，跟我把这些铁皮踩扁！"), ifAlive: [OULONG] },
        { ...say("quanshui", "那家伙挨了好几发温压弹还在长肉！燃烧弹集火，别给他回血的时间！"), ifAlive: [OULONG] },
        { ...say("quanshui", "欧隆已经倒了，剩下的绿皮没了头领。清坑道，天亮前插旗！"), ifDead: [OULONG] }] },
  ],
};
