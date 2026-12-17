import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 军团线第八关，军团视角（第 940~941 章）：巴托亚行省北岸，第 117 万人队的营地负责把难民装船。
// 万夫长奥弗莱看到所谓的“船”是捆成一排的木头，下令取消当天的航班、烧掉木筏，拒绝把一个人赶进海里（940）。
// 当晚“铁弩”快速反应部队来要解释，被顶了回去；随后一发炮弹落在奥弗莱身边，他当场身亡。喇叭里喊话要第 117 万人队投降、接受仆从军第 10 万人队的整编（940）。
// 年轻的副官柏菲卡接过指挥：“我们绝不投降！”他用阶梯状的火力网打退了穆尔的第 10 万人队一轮又一轮的冲锋，激战一整晚（941）。
// 天亮时第 120 万人队的炮弹全打偏了，穆尔伤亡惨重、停止进攻；联合邦的舰队出现在海平面上，凯旋城征调过的大小船只跟着过来，
// 营地里的数十万幸存者排着队上了船，第 117 万人队坐最后一条船走（941）。这一仗第 117 万人队守住了：正常打赢。
// 仆从军和“铁弩”在原著里也归南方军团，游戏里借“城防军”这一方来当敌人；柏菲卡、穆尔没有立绘，只在旁白里出现。
const MAP = [
  "WWWWWWWWWWWWWWWW", // 0 漩涡海
  "WWWWWW..CWWWWWWW", // 1 (8,1) 海滩码头
  "...u.C..C..C.u..", // 2 (5,2)/(11,2) 难民营地，(8,2) 第117万人队指挥部
  "..u.....=....u..", // 3
  "....u...=...u...", // 4
  "..u..u..C..u..u.", // 5 (8,5) 营地南门的阵地
  "................", // 6
  ".u..u...=..u..u.", // 7 营地外的开阔地
  "..u..u..=..u..u.", // 8
  "........=.......", // 9
  "u.......=......u", // 10 仆从军第10万人队从南面压上来
];
const TERRAIN: Record<string, TerrainType> = { W: "river", u: "ruins", ".": "plains", "=": "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const DOCK = ax(8, 1);
const HQ = ax(8, 2);
const CAMPS = [ax(5, 2), ax(11, 2)];
const GATE = ax(8, 5);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 1, "海滩码头", "legion", true), ...noIncome },
  { ...site(8, 2, "第117万人队指挥部", "legion"), ...noIncome },
  { ...site(5, 2, "西难民营地", "legion", true), ...noIncome },
  { ...site(11, 2, "东难民营地", "legion", true), ...noIncome },
  { ...site(8, 5, "营地南门的阵地", "legion"), ...noIncome },
  // 营地南边挖好的战壕：阶梯状火力网的第一级
  ...[4, 7, 9, 12].map((col): GridBrush => ({ col, row: 5, terrain: "plains", structure: { kind: "trench", faction: "legion" } })),
];
// 背靠大海：营地和海滩是第117万人队的，南面是仆从军
const startOwner = (_col: number, row: number) => (row <= 6 ? "legion" as const : "townguard" as const);

// 第 117 万人队：柏菲卡在指挥部，步兵守南门和营地两侧，迫击炮在后面排成阶梯状的火力网（941）
const BAFFICA = "l8-baffica";
const mine = (uid: string, defId: string, col: number, row: number, hp = 1) => u(uid, defId, "legion", col, row, undefined, hp, 2);
const legion = [
  mine(BAFFICA, "graycoat_infantry", 8, 2),
  mine("l8-gate-1", "graycoat_infantry", 7, 5), mine("l8-gate-2", "graycoat_infantry", 9, 5), mine("l8-gate-3", "legion_decurion", 8, 5),
  mine("l8-west-1", "graycoat_infantry", 4, 5), mine("l8-west-2", "graycoat_infantry", 5, 2),
  mine("l8-east-1", "graycoat_infantry", 12, 5), mine("l8-east-2", "graycoat_infantry", 11, 2),
  mine("l8-mortar-1", "mortar_squad", 6, 3), mine("l8-mortar-2", "mortar_squad", 10, 3),
  mine("l8-exo", "exo_infantry", 8, 4), mine("l8-exo-2", "exo_infantry", 6, 4),
];

// 仆从军第 10 万人队（穆尔）一轮又一轮地冲；“铁弩”快速反应部队（海因斯）在后面督战
const foe = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "townguard", col, row, undefined, 1, defId === "servant_troops" ? 1 : 2);
const IRONBOW = ["l8-ironbow"];
const tenth = [
  foe("l8-10th-1", "servant_troops", 6, 8), foe("l8-10th-2", "servant_troops", 8, 8), foe("l8-10th-3", "servant_troops", 10, 8),
  foe("l8-10th-4", "servant_troops", 3, 9), foe("l8-10th-5", "servant_troops", 13, 9),
  foe(IRONBOW[0], "iron_crossbow", 12, 10),
];
const CHARGE_2 = [foe("l8-10th-8", "servant_troops", 6, 10), foe("l8-10th-9", "servant_troops", 10, 10), foe("l8-10th-10", "servant_troops", 1, 9)];
const CHARGE_3 = [foe("l8-10th-11", "servant_troops", 8, 10), foe("l8-10th-12", "servant_troops", 14, 10), foe("l8-10th-13", "servant_troops", 2, 10)];

export const LEG08_UIDS = { BAFFICA, IRONBOW, CHARGE_2: CHARGE_2.map((x) => x.uid), CHARGE_3: CHARGE_3.map((x) => x.uid) };
export const LEG08_COORDS = { DOCK, HQ, CAMPS, GATE };

export const STAGE_LEG08_117TH_214: ScenarioDef = {
  ...blueprint212("leg-08-117th-214"), playerFaction: "legion", width: 16, height: 11,
  // 和拉文卡同在巴托亚行省
  mapArtOrder: 24,
  hostileFactions: ["townguard"],
  factionLabels: { legion: "南方军团第117万人队（柏菲卡）", townguard: "仆从军第10万人队与“铁弩”" },
  // 背靠大海守一整晚：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "legion", "townguard", brushes, startOwner),
  units: [...legion, ...tenth],
  difficultyUnits: {
    veteran: [foe("l8-v-1", "servant_troops", 5, 9)],
    hardcore: [foe("l8-h-1", "servant_troops", 11, 9), foe("l8-h-2", "servant_troops", 8, 9)],
  },
  objectives: [
    { id: "obj-l8-camps", type: "survive", text: "守住两座难民营地和海滩码头，撑到天亮", targetCoords: [...CAMPS, DOCK], untilEventIds: ["evt-l8-dawn"] },
    { id: "obj-l8-baffica", type: "protect", text: "柏菲卡不能倒下", targetUnitUids: [BAFFICA] },
    { id: "obj-l8-gate", type: "survive", text: "营地南门的阵地一整晚都不丢", targetCoords: [GATE], untilEventIds: ["evt-l8-dawn"], optional: true },
    { id: "obj-l8-ironbow", type: "eliminate", text: "打掉督战的“铁弩”", targetUnitUids: IRONBOW, optional: true },
  ],
  introDialogues: [
    say("旁白", "巴托亚行省北岸。第117万人队的营地负责把难民装船，送过漩涡海。"),
    say("旁白", "所谓的船，是用绳子捆成一排的木头。万夫长奥弗莱取消了当天的航班，烧掉了木筏。"),
    say("haines", "奥弗莱将军，我需要一个解释。为什么你管理的营地今天一艘船都没有发出去？"),
    say("旁白", "奥弗莱顶了回去：在看到能渡海的船之前，别想让他把一个人赶进海里。"),
    say("旁白", "当晚，一发炮弹落在指挥部门口。奥弗莱将军当场身亡。"),
    say("旁白", "营地南边的喇叭在喊：放下武器走出营地，接受仆从军第10万人队的整编。"),
    say("旁白", "年轻的副官柏菲卡抓起通讯器：“我们绝不投降！全员拿起武器，和他们战斗到底！”"),
  ],
  victoryDialogues: [
    say("旁白", "天边亮起了一抹鱼肚白。第120万人队的炮弹终于落下，却全都打偏了。"),
    say("旁白", "穆尔伤亡惨重，停止了进攻。海平面上，联合邦的舰队一艘接一艘地出现。"),
    say("旁白", "柏菲卡从战壕里站了起来：“弟兄们！接我们回家的船来了！”"),
    say("旁白", "大大小小的船只把营地里的数十万幸存者送上了军舰。第117万人队坐最后一条船离开。"),
  ],
  events: [
    {
      id: "evt-l8-charge-2", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "穆尔的第10万人队又冲了一轮。阶梯状的火力网把他们打了回去。"),
        say("旁白", "柏菲卡：“提尔把元帅的孩子们赶进海里！我们绝不把营地里的人交出去！”"),
      ],
      spawnUnits: CHARGE_2,
      difficultySpawns: { veteran: [foe("l8-v-2", "servant_troops", 4, 8)] },
    },
    {
      id: "evt-l8-charge-3", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "海滩变成了绞肉机。穆尔杀红了眼，还在一轮一轮地往上填人。"),
        say("旁白", "穆尔在通讯器里咆哮：“我的部下伤亡惨重，我们需要火炮支援！”"),
      ],
      spawnUnits: CHARGE_3,
    },
    {
      id: "evt-l8-dawn", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "天快亮了。远处的海平面上浮现出一道道巍峨的影子。"),
        say("旁白", "是援军！"),
      ],
    },
  ],
};
