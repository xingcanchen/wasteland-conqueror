import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 企业外传，南海联盟海军视角（第 923 章；前因见 917、922 章，后续见 929~930 章）：南方军团的“海啸”计划要拿下薯条港、封锁百越海峡，
// 再把舰队和浅水重炮艇开进去。开往百越海峡的南方军团舰队——二十三艘舰艇，外加五艘钢铁飞艇在空中支援——
// 在距离百越海峡不到五百海里的无名海域、赛里克岛附近撞上了南海联盟的舰队：一艘鱼叉号巡洋舰、四艘驱逐舰、三艘核动力潜艇，
// 外加一台提前部署在赛里克岛上的陆基反舰电磁炮。南方军团压根没把对手当回事，昂首阔步地迎了上去。
// 南海联盟借助反舰导弹和炮射无人机放风筝，几乎无伤地把二十三艘舰艇全部沉入海底；岛上的电磁炮打掉了两艘飞艇，剩下三艘仓皇逃离。照原著打赢。
// 李明辉司令在鱼叉号的舰桥上，带着鱼叉号；副官、参谋没有名字也没有立绘，只在旁白里转述原话。驱逐舰和潜艇原著这一章没点名，不起舰名。
// 鱼叉号沿用拉肯级巡洋舰的数值（同北岛海战一关），核动力潜艇沿用海豚号潜航器的数值；陆基反舰电磁炮沿用 400mm 重炮阵地的数值（固定在岛上、打得远）；都换了自己的兵牌。
// 南方军团的近海支援舰（三分之二，原文说一半是柴油动力、船上都是火炮）沿用“肉肉号”武装炮船的数值、换了自己的兵牌，其余战舰暂用南群岛联邦驱逐舰的兵牌；
// 二十三艘按兵牌缩成九支编队（六支近海支援舰、三支战舰，每支两三艘）。钢铁飞艇用重型浮空战列舰的兵牌：三艘在舰队后面掩护，两艘从南边绕过来压鱼叉号。
// 原著只写了结果，回合节奏是按结果排的：先放风筝，飞艇绕过来被引进电磁炮的射程，最后剩下的飞艇逃走、海面清空。
const MAP = [
  "WWWWWWWWWWWWWWWW", // 0 南方军团舰队从西边的婆罗海开过来
  "WWWWWWWWWWWWWWWW", // 1
  "WWWWWWWWWWWWWWWW", // 2
  "WWWWWWWWWWWWWWWW", // 3
  "WWWWWWWWWWWWWWWW", // 4
  "WWWWWWWWWWWWWWWW", // 5 南海联盟舰队在东边拦着去百越海峡的路
  "WWWWWWWWWWWWWWWW", // 6
  "WWWWWWWWWWWWWWWW", // 7
  "WWWWWWWWWWCfWWWW", // 8 赛里克岛：(10,8) 陆基反舰电磁炮阵地，(11,8) 岛上的树林
  "WWWWWWWWWWCWWWWW", // 9 (10,9) 电磁炮炮组的营地
  "WWWWWWWWWWWWWWWW", // 10
];
const TERRAIN: Record<string, TerrainType> = { W: "river", C: "city", f: "forest" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const RAILGUN_SITE = ax(10, 8);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(10, 8, "赛里克岛电磁炮阵地", "enterprise"), ...noIncome },
  { ...site(10, 9, "电磁炮炮组营地", "enterprise"), ...noIncome },
  { col: 11, row: 8, terrain: "forest", owner: "enterprise", label: "赛里克岛" },
];
// 西半边是南方军团舰队开过来的海面，东半边是南海联盟舰队的海面
const startOwner = (col: number, _row: number) => (col <= 7 ? "legion" as const : "enterprise" as const);

// 南海联盟舰队：鱼叉号（李明辉在舰桥上）、四艘驱逐舰、三艘核动力潜艇，岛上一台陆基反舰电磁炮
const mine = (uid: string, defId: string, col: number, row: number, generalId?: string) => u(uid, defId, "enterprise", col, row, generalId, 1, 2);
const HARPOON = "tns-harpoon";
const RAILGUN = "tns-railgun";
const DESTROYERS = ["tns-destroyer-1", "tns-destroyer-2", "tns-destroyer-3", "tns-destroyer-4"];
const SUBS = ["tns-sub-1", "tns-sub-2", "tns-sub-3"];
const fleet = [
  mine(HARPOON, "kraken_cruiser", 13, 5, "liminghui"),
  mine(DESTROYERS[0], "federal_destroyer", 12, 3), mine(DESTROYERS[1], "federal_destroyer", 12, 7),
  mine(DESTROYERS[2], "federal_destroyer", 14, 2), mine(DESTROYERS[3], "federal_destroyer", 14, 8),
  // 潜艇在两翼，从侧后打大船
  mine(SUBS[0], "dolphin_sub", 15, 1), mine(SUBS[1], "dolphin_sub", 15, 9), mine(SUBS[2], "dolphin_sub", 14, 6),
  mine(RAILGUN, "heavy_artillery_400", 10, 8),
];

// 南方军团舰队：扇面压过来，近海支援舰在前，战舰在后
const foe = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 = 1) => u(uid, defId, "legion", col, row, undefined, 1, vet);
const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const SUPPORT = [
  foe("tns-support-1", "armed_freighter", 3, 1), foe("tns-support-2", "armed_freighter", 4, 3),
  foe("tns-support-3", "armed_freighter", 4, 5), foe("tns-support-4", "armed_freighter", 3, 7),
  foe("tns-support-5", "armed_freighter", 3, 9), foe("tns-support-6", "armed_freighter", 2, 4),
];
const WARSHIPS = [
  foe("tns-warship-1", "federal_destroyer", 1, 2), foe("tns-warship-2", "federal_destroyer", 1, 5),
  foe("tns-warship-3", "federal_destroyer", 1, 8),
];
// 三艘钢铁飞艇在舰队后面掩护，不离开后方
const REAR_AIRSHIPS = [
  hold(foe("tns-airship-rear-1", "iron_heart_airship", 0, 1, 2), 2),
  hold(foe("tns-airship-rear-2", "iron_heart_airship", 0, 5, 2), 2),
  hold(foe("tns-airship-rear-3", "iron_heart_airship", 0, 9, 2), 2),
];
// 另外两艘从南边绕过来，想压住鱼叉号
const FLANK_AIRSHIPS = [foe("tns-airship-flank-1", "iron_heart_airship", 5, 10, 2), foe("tns-airship-flank-2", "iron_heart_airship", 7, 10, 2)];
// 老玩家、硬核多出来的舰艇（也要击沉）
const VETERAN = [foe("tns-v-1", "federal_destroyer", 0, 3)];
const HARDCORE = [foe("tns-h-1", "armed_freighter", 2, 8), foe("tns-h-2", "federal_destroyer", 0, 7)];
const SHIPS = [...SUPPORT, ...WARSHIPS].map((x) => x.uid);
const ALL_SHIPS = [...SHIPS, ...[...VETERAN, ...HARDCORE].map((x) => x.uid)];
// 反舰导弹和炮射无人机每一轮打在每艘舰艇上的伤害
const KITE_DAMAGE = 50;

export const TNSERIK_UIDS = {
  HARPOON, RAILGUN, DESTROYERS, SUBS, SHIPS,
  REAR_AIRSHIPS: REAR_AIRSHIPS.map((x) => x.uid), FLANK_AIRSHIPS: FLANK_AIRSHIPS.map((x) => x.uid),
  EXTRA_SHIPS: [...VETERAN, ...HARDCORE].map((x) => x.uid),
};
export const TNSERIK_COORDS = { RAILGUN_SITE };

const STAGE_TN_SERIK_214_BASE: ScenarioDef = {
  ...blueprint212("tn-214-serik"), playerFaction: "enterprise", width: 16, height: 11,
  // 和北岛海战同一片南部海域的画面：热带海面和小岛
  mapArtOrder: 20,
  hostileFactions: ["legion"],
  factionLabels: { enterprise: "南海联盟海军", legion: "南方军团舰队" },
  // 一场海战：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["liminghui"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "enterprise", "legion", brushes, startOwner),
  units: [...fleet, ...SUPPORT, ...WARSHIPS, ...REAR_AIRSHIPS],
  difficultyUnits: { veteran: VETERAN, hardcore: HARDCORE },
  objectives: [
    { id: "obj-tns-fleet", type: "eliminate", text: "放风筝，把南方军团的二十三艘舰艇全部击沉", targetUnitUids: ALL_SHIPS },
    { id: "obj-tns-airships", type: "eliminate", text: "把从南边绕过来的两艘钢铁飞艇引进岛上电磁炮的射程，打掉它们", targetUnitUids: FLANK_AIRSHIPS.map((x) => x.uid) },
    { id: "obj-tns-harpoon", type: "protect", text: "鱼叉号不能沉", targetUnitUids: [HARPOON] },
    { id: "obj-tns-railgun", type: "protect", text: "赛里克岛上的陆基反舰电磁炮不能被毁", targetUnitUids: [RAILGUN] },
    { id: "obj-tns-nolosses", type: "protect", text: "几乎无伤：一艘船都不丢", targetUnitUids: [...DESTROYERS, ...SUBS], optional: true },
  ],
  introDialogues: [
    say("旁白", "南方军团的“海啸”计划：拿下薯条港，封锁百越海峡，把舰队和浅水重炮艇开进去。"),
    say("旁白", "开往百越海峡的南方军团舰队，共有二十三艘舰艇，还有五艘钢铁飞艇在空中支援。"),
    say("旁白", "刚经历过内战的南海联盟元气大伤，作为核心战斗力的战列舰更是被沉进了海底。"),
    say("旁白", "南海联盟只有鱼叉号巡洋舰、四艘驱逐舰、三艘核动力潜艇，外加岛上一台陆基反舰电磁炮。"),
    say("旁白", "赛里克岛附近的无名海域。南方军团压根没将对手当一回事，直接昂首阔步地迎了上来。"),
  ],
  victoryDialogues: [
    say("旁白", "一望无际的海面上，燃烧的钢铁连成一片，将暴雨后的晴空点缀成了夕阳。"),
    say("旁白", "鱼叉号的舰桥内，副官举着望远镜感慨：“没想到南方军团也不过如此……”"),
    say("旁白", "参谋点了下头：“除了五艘钢铁飞艇勉强算个威胁，其他的连威胁都算不上。”"),
    say("liminghui", "这一战之后，南方军团已经不足为惧，我们的假想敌战略也该做出调整了。"),
    say("旁白", "副官问：“您是说……西方军团吗？”"),
    say("liminghui", "这次是我们赢了，但我有种预感，这会成为军团觉醒的开始……"),
    say("liminghui", "南方军团是他们推出来的牺牲品，在这之后还有更麻烦的家伙。"),
    say("旁白", "联盟对南方军团正式宣战，远东企业也在同一时间宣战。"),
    say("旁白", "南海联盟的舰队护送着企业的远洋登陆舰，往永夜港开去。"),
    say("旁白", "永夜港的史丹佛还不知道，己方舰队已经在赛里克岛附近海域全军覆没。"),
  ],
  events: [
    // 923：南海联盟借助反舰导弹和炮射无人机放风筝；一半是柴油动力的舰艇，一发导弹过去直接窜出了黑烟
    {
      id: "evt-tns-kite", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "南海联盟不跟对面贴近，借助反舰导弹和炮射无人机展开了风筝。"),
        say("旁白", "这些舰艇竟然有一半是柴油动力，一发导弹过去直接窜出了黑烟。"),
      ],
      bombard: { coords: [], damage: KITE_DAMAGE, targetUnitUids: ALL_SHIPS, targetFactions: ["legion"] },
    },
    // 923：几个拉扯之下
    {
      id: "evt-tns-kite-2", trigger: "turn", turn: 2,
      dialogues: [say("旁白", "南海联盟的舰队又拉开了距离，第二轮反舰导弹和炮射无人机飞了过去。")],
      bombard: { coords: [], damage: KITE_DAMAGE, targetUnitUids: ALL_SHIPS, targetFactions: ["legion"] },
    },
    // 两艘飞艇从南边绕过来，想压住鱼叉号
    {
      id: "evt-tns-flank", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "两艘钢铁飞艇从南边绕了过来，想压住鱼叉号，正往赛里克岛的方向飞。"),
        say("旁白", "联盟教给南海联盟的打法：隔远了就用反舰电磁炮过载，近了就用相位炮破盾。"),
      ],
      spawnUnits: FLANK_AIRSHIPS,
    },
    // 923：飞艇被引进赛里克岛电磁炮的射程
    {
      id: "evt-tns-railgun", trigger: "turn", turn: 4,
      dialogues: [
        { ...say("旁白", "赛里克岛上的陆基反舰电磁炮过载开火，砸在那两艘钢铁飞艇上！"), ifAlive: FLANK_AIRSHIPS.map((x) => x.uid) },
        { ...say("旁白", "赛里克岛上的陆基反舰电磁炮过载开火，砸在剩下那艘钢铁飞艇上！"), ifAlive: [FLANK_AIRSHIPS[0].uid], ifDead: [FLANK_AIRSHIPS[1].uid] },
        { ...say("旁白", "赛里克岛上的陆基反舰电磁炮过载开火，砸在剩下那艘钢铁飞艇上！"), ifAlive: [FLANK_AIRSHIPS[1].uid], ifDead: [FLANK_AIRSHIPS[0].uid] },
      ],
      bombard: { coords: [], damage: 150, targetUnitUids: FLANK_AIRSHIPS.map((x) => x.uid), targetFactions: ["legion"] },
    },
    // 923：剩下的三艘飞艇只能仓皇逃离战场
    {
      id: "evt-tns-flee", trigger: "turn", turn: 6,
      dialogues: [
        // 绕过来的两艘已经打掉：照原文
        { ...say("旁白", "剩下的三艘飞艇只能仓皇逃离战场！"), ifAlive: REAR_AIRSHIPS.map((x) => x.uid), ifDead: FLANK_AIRSHIPS.map((x) => x.uid) },
        // 还没打掉：只说后面那三艘先跑了
        { ...say("旁白", "在后面掩护的三艘飞艇只能仓皇逃离战场！"), ifAlive: [...REAR_AIRSHIPS.map((x) => x.uid), FLANK_AIRSHIPS[0].uid] },
        { ...say("旁白", "在后面掩护的三艘飞艇只能仓皇逃离战场！"), ifAlive: [...REAR_AIRSHIPS.map((x) => x.uid), FLANK_AIRSHIPS[1].uid], ifDead: [FLANK_AIRSHIPS[0].uid] },
      ],
      withdrawUnitUids: REAR_AIRSHIPS.map((x) => x.uid),
      withdrawLog: "{n} 艘钢铁飞艇仓皇逃离战场",
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_TN_SERIK_214: ScenarioDef = dressUnits(STAGE_TN_SERIK_214_BASE, [
  { uids: [HARPOON], art: "harpoon_cruiser", label: "鱼叉号" },
  { uids: [RAILGUN], art: "coastal_railgun", label: "反舰电磁炮" },
  { defId: "dolphin_sub", art: "nuclear_sub", label: "攻击型核潜艇" },
  { defId: "armed_freighter", faction: "legion", art: "legion_gunboat", label: "近海炮船" },
]);
