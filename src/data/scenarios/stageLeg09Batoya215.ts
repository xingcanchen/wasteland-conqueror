import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 军团线第九关，军团视角（第 964 章，965 章开头收尾）：数月前因为拒绝向同胞开枪、被迫撤到威兰特行省的第 117 万人队，
// 在柏菲卡万夫长的带领下乘登陆艇杀回了巴托亚行省北岸。南海联盟的舰炮和巡航导弹先把滩头的掩体撕成碎片；
// 冲上滩头的除了步兵，还有南海联盟北岛产的“短吻鳄”两栖装甲车和“海狮”动力装甲。
// 守滩的仆从军第 10 万人队（穆尔）几乎一触即溃，只能朝亚文特城的方向撤退。正常打赢。
// 第 965 章：海滩上原来的犀牛角小镇已经没了，柏菲卡让士兵把粮食分给沿途的幸存者，再交给组建隔离区的部队。
// “海狮”动力装甲沿用龙骑兵动力装甲的数值、换了自己的兵牌；仆从军借“城防军”这一方当敌人（同第八关）；柏菲卡、穆尔没有立绘，只在旁白里出现。
const MAP = [
  "WWWWWWWWWWWWWWWW", // 0 漩涡海，南海联盟的舰队一字排开
  "................", // 1 滩头：第117万人队从这里上岸
  "..u....=....u...", // 2
  "...u...=...u....", // 3 滩头的混凝土碉堡(4,3)/(11,3)
  "..u....C....u...", // 4 (7,4) 北滩滩头阵地
  ".u..u..=..u...u.", // 5
  "..C....=....u...", // 6 (2,6) 犀牛角镇的幸存者
  ".u..u..=..u..u..", // 7
  "...u...C...u....", // 8 (7,8) 仆从军第10万人队指挥部
  "..u....=....u..u", // 9
  "u......=.......u", // 10 往南是亚文特城
];
const TERRAIN: Record<string, TerrainType> = { W: "river", u: "ruins", ".": "plains", "=": "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const BEACHHEAD = ax(7, 4);
const HQ = ax(7, 8);
const SURVIVORS = ax(2, 6);
const BUNKERS = [ax(4, 3), ax(11, 3)];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(7, 4, "北滩滩头阵地", "townguard", true), ...noIncome },
  { ...site(7, 8, "仆从军第10万人队指挥部", "townguard", true), ...noIncome },
  { ...site(2, 6, "犀牛角镇幸存者的营地", "townguard"), ...noIncome },
  ...[4, 11].map((col): GridBrush => ({ col, row: 3, terrain: "plains", structure: { kind: "bunker", faction: "townguard" } })),
];
// 滩头一排是登陆的第117万人队，往南都是仆从军的防区
const startOwner = (_col: number, row: number) => (row <= 1 ? "legion" as const : "townguard" as const);

// 第 117 万人队：步兵坐登陆艇上岸，“短吻鳄”和“海狮”跟着冲（964）
const BAFFICA = "l9-baffica";
const mine = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "legion", col, row, undefined, 1, 2);
const ALLIGATORS = ["l9-alligator-1", "l9-alligator-2"];
const legion = [
  mine(BAFFICA, "graycoat_infantry", 7, 1),
  mine(ALLIGATORS[0], "alligator_apc", 5, 1), mine(ALLIGATORS[1], "alligator_apc", 10, 1),
  mine("l9-sealion", "power_armor", 8, 1),
  mine("l9-inf-1", "graycoat_infantry", 2, 1), mine("l9-inf-2", "graycoat_infantry", 4, 1),
  mine("l9-inf-3", "graycoat_infantry", 11, 1), mine("l9-inf-4", "graycoat_infantry", 13, 1),
  mine("l9-exo-1", "exo_infantry", 6, 1), mine("l9-exo-2", "exo_infantry", 9, 1),
  mine("l9-decurion", "legion_decurion", 3, 1), mine("l9-mortar", "mortar_squad", 12, 1),
];

// 仆从军第 10 万人队（穆尔）守滩
const foe = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "townguard", col, row, undefined, 1, 2);
const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const tenth = [
  hold(foe("l9-bunker-w", "servant_troops", 4, 3), 0), hold(foe("l9-bunker-e", "servant_troops", 11, 3), 0),
  foe("l9-beach-1", "servant_troops", 2, 2), foe("l9-beach-2", "servant_troops", 7, 3), foe("l9-beach-3", "servant_troops", 13, 2),
  hold(foe("l9-head", "servant_troops", 7, 4), 1),
  foe("l9-mid-1", "servant_troops", 4, 5), foe("l9-mid-2", "servant_troops", 10, 5),
  foe("l9-mortar-1", "mortar_squad", 5, 6), foe("l9-mortar-2", "mortar_squad", 9, 6),
  hold(foe("l9-hq-1", "servant_troops", 7, 8), 1), hold(foe("l9-hq-2", "servant_troops", 8, 7), 1),
  foe("l9-town", "servant_troops", 2, 6),
];
// 穆尔从后面压上来反扑
const COUNTER = [foe("l9-counter-1", "servant_troops", 5, 10), foe("l9-counter-2", "servant_troops", 9, 10), foe("l9-counter-3", "servant_troops", 12, 9)];
// 第二批登陆艇
const SECOND_WAVE = [mine("l9-wave-1", "graycoat_infantry", 1, 1), mine("l9-wave-2", "graycoat_infantry", 14, 1), mine("l9-wave-3", "exo_infantry", 15, 1)];
// 舰炮和巡航导弹：滩头的掩体
const SHORE = MAP.flatMap((line, row) => (row >= 2 && row <= 4 ? [...line].map((_ch, col) => ax(col, row)) : []));

export const LEG09_UIDS = { BAFFICA, ALLIGATORS, COUNTER: COUNTER.map((x) => x.uid), SECOND_WAVE: SECOND_WAVE.map((x) => x.uid) };
export const LEG09_COORDS = { BEACHHEAD, HQ, SURVIVORS, BUNKERS, SHORE };

const STAGE_LEG09_BATOYA_215_BASE: ScenarioDef = {
  ...blueprint212("leg-09-batoya-215"), playerFaction: "legion", width: 16, height: 11,
  // 和拉文卡、第117万人队一关同在巴托亚行省
  mapArtOrder: 24,
  hostileFactions: ["townguard"],
  factionLabels: { legion: "第117万人队（柏菲卡）", townguard: "仆从军第10万人队（穆尔）" },
  // 抢滩登陆：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "legion", "townguard", brushes, startOwner),
  units: [...legion, ...tenth],
  difficultyUnits: {
    veteran: [foe("l9-v-1", "servant_troops", 6, 5)],
    hardcore: [foe("l9-h-1", "servant_troops", 9, 4), foe("l9-h-2", "mortar_squad", 11, 7)],
  },
  objectives: [
    { id: "obj-l9-beach", type: "capture", text: "拿下北滩滩头阵地，再打下仆从军第10万人队的指挥部", targetCoords: [BEACHHEAD, HQ] },
    { id: "obj-l9-baffica", type: "protect", text: "柏菲卡不能倒下", targetUnitUids: [BAFFICA] },
    { id: "obj-l9-town", type: "capture", text: "找到犀牛角镇的幸存者，把粮食分给他们", targetCoords: [SURVIVORS], optional: true },
    { id: "obj-l9-alligators", type: "protect", text: "两辆“短吻鳄”都要开上岸", targetUnitUids: ALLIGATORS, optional: true },
  ],
  introDialogues: [
    say("旁白", "几个月前，第117万人队因为拒绝向同胞开枪，被迫撤到了威兰特行省。"),
    say("旁白", "现在，柏菲卡万夫长带着他们坐登陆艇杀了回来。"),
    say("旁白", "海上，南海联盟的舰队一字排开。守滩的穆尔看着那些军舰，脸上写满了绝望。"),
    say("旁白", "柏菲卡在通讯频道里吼道：“让我们将同胞从地狱中拯救出来！”"),
  ],
  victoryDialogues: [
    say("旁白", "第10万人队几乎一触即溃。穆尔只能朝亚文特城的方向撤退。"),
    say("旁白", "先登陆的只是第117万人队，很快还有二十支万人队要奔赴前线。"),
    say("旁白", "十几万大军沿着第117万人队打开的突破口鱼贯而入，往南推进。"),
  ],
  events: [
    // 964：舰炮与巡航导弹一股脑砸在滩头的阵地上
    {
      id: "evt-l9-fleet", trigger: "turn", turn: 1,
      dialogues: [say("旁白", "粗长的舰炮和巡航导弹一股脑砸在了滩头。掩体被撕成了碎片。")],
      bombard: { coords: SHORE, damage: 40, targetFactions: ["townguard"] },
    },
    {
      id: "evt-l9-second", trigger: "turn", turn: 3,
      dialogues: [say("旁白", "第二批登陆艇冲上了沙滩。")],
      spawnUnits: SECOND_WAVE,
    },
    {
      id: "evt-l9-counter", trigger: "turn", turn: 4, unlessEventIds: ["evt-l9-hq"],
      dialogues: [say("旁白", "穆尔把指挥部后面的人全都压了上来，想把第117万人队赶回海里。")],
      spawnUnits: COUNTER,
      difficultySpawns: { veteran: [foe("l9-v-2", "servant_troops", 3, 9)], hardcore: [foe("l9-h-3", "servant_troops", 13, 10)] },
    },
    {
      id: "evt-l9-beachhead", trigger: "capture", coord: BEACHHEAD,
      dialogues: [
        say("旁白", "第117万人队又登上了他们曾经逃走的地方！"),
        say("旁白", "通讯频道里的吼声此起彼伏：“为了尤里乌斯元帅的荣耀！为了解放！”"),
      ],
    },
    {
      id: "evt-l9-town", trigger: "capture", coord: SURVIVORS,
      dialogues: [
        say("旁白", "原来的犀牛角小镇已经没了，只剩下被炸烂的碉堡和弹坑。"),
        say("旁白", "柏菲卡让士兵把粮食分给幸存者，再把他们交给组建隔离区的部队。"),
      ],
    },
    {
      id: "evt-l9-hq", trigger: "capture", coord: HQ,
      dialogues: [say("旁白", "仆从军第10万人队的指挥部拿下了。")],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_LEG09_BATOYA_215: ScenarioDef = dressUnits(STAGE_LEG09_BATOYA_215_BASE, [
  { uids: ["l9-sealion"], art: "sealion_armor", label: "“海狮”动力装甲" },
]);
