import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 696~699 章：金加仑港。凌晨四点先遣队已拿下钟楼和警卫局，海豚号货运潜艇靠港放下主力，
// 燃烧拿下总督府（尼哈克投降），拉西带获释的奴隶拿枪，正午攻破罗威尔营地。
// 658~695（首次海战、海豚号入盟、薯条港反击）写进开场；灰狼反扑（704~708）另有一关，停火和南海政变写在那一关的胜利对白里。
// 北上西左，东、南两面是海（水格画成海），格位为压缩示意：总督府在港区西北，罗威尔营地在东北（699）。
const MAP = [
  "MF.URCRUU.F.WWWW", // 0 北城区兵营(5,0)：城防预备役从这里补
  "F.UUURUUUU..WWWW", // 1 贫民窟
  ".UU.RUUR.U..WWWW", // 2 贫民窟里的城防残部与街口火炮
  ".F.UR.UR.C..WWWW", // 3 罗威尔营地(9,3)
  "F..RCRRRR...WWWW", // 4 总督府(4,4)、黑水街
  "..FRRRCRRRR.WWWW", // 5 郁金香街、银行(6,5)
  "...U..RCR..WWWWW", // 6 钟楼与警卫局(7,6)：先遣队已拿下
  "......RCRCWWWWWW", // 7 港口(7,7)、奴隶船泊位(9,7)
  "..WWWWWWRRRWWWWW", // 8 最南头的码头(8~10,8)：海豚号靠这里
  "WWWWWWWWWWWWWWWW", // 9 海
  "WWWWWWWWWWWWWWWW", // 10 海
];
const TERRAIN: Record<string, TerrainType> = { M: "mountain", F: "forest", R: "road", U: "ruins", ".": "plains", W: "river", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const PORT = ax(7, 7);
const PALACE = ax(4, 4);
const CAMP = ax(9, 3);
const BERTH = ax(9, 7);
const BARRACKS = ax(5, 0);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  site(5, 0, "北城区兵营", "falcon"),
  { ...site(9, 3, "罗威尔营地", "falcon", true), incomeCoins: 40, incomeAlloy: 8 },
  { ...site(4, 4, "总督府", "falcon", true), incomeCoins: 50, incomeAlloy: 12 },
  site(6, 5, "郁金香街银行", "falcon"),
  { ...site(7, 6, "钟楼与警卫局", "alliance"), incomeCoins: 20 },
  { ...site(7, 7, "金加仑港码头", "falcon", true), incomeCoins: 45, incomeAlloy: 10 },
  { ...site(9, 7, "奴隶船泊位", "falcon"), incomeCoins: 15 },
  // 营地大门前的工事（699 五炮破门）
  { col: 9, row: 4, terrain: "plains", structure: { kind: "bunker", faction: "falcon" } },
];
// 预备役从北城区兵营补上来（698 可动员近万），兵营等级最高，补兵出在这里；港口和营地都没有造船厂
const CITY_LEVEL: Record<string, 1 | 2 | 3> = {
  北城区兵营: 3, 罗威尔营地: 2, 总督府: 2, 郁金香街银行: 2, 钟楼与警卫局: 1, 金加仑港码头: 2, 奴隶船泊位: 1,
};
// 开局：钟楼一带已归先遣队，其余都是帝国的
const startOwner = (col: number, row: number) => (row >= 6 && col >= 5 && col <= 8 ? "alliance" : "falcon");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 燃烧：老白、方长和第一梯队（五式外骨骼），迫击炮近似 88mm（695~697）
const burning = [
  u("u17-laobai", "exo_infantry", "alliance", 6, 6, "laobai"),
  u("u17-fangchang", "exo_infantry", "alliance", 5, 6, "fangchang"),
  u("u17-liulao", "exo_infantry", "alliance", 7, 6),
  u("u17-vanguard-2", "exo_infantry", "alliance", 8, 6),
  u("u17-burn-5", "exo_infantry", "alliance", 6, 7),
  u("u17-mortar", "mortar_squad", "alliance", 5, 7),
];

// 西岚帝国港防军（借 falcon 阵营槽，显示为西岚帝国）：城防农奴兵、港警与狱卒、城防 100mm 炮
const ABINAN = "u17-abinan";
const WARDEN = "u17-warden";
const PALACE_GUARDS = ["u17-palace-2", "u17-palace-gun"];
const CAMP_GUARDS = ["u17-camp-w", "u17-camp-e", "u17-camp-gate"];
const xilan = [
  hold(u("u17-port-guard", "town_guard", "falcon", 7, 7), 0),
  hold(u("u17-berth-guard", "town_guard", "falcon", 9, 7), 0),
  hold(u("u17-bank", "xilan_conscript", "falcon", 6, 5), 1),
  hold(u("u17-tulip", "xilan_conscript", "falcon", 8, 5), 1),
  // 总督府卫队与府内的城防炮（697）
  hold(u("u17-palace-1", "town_guard", "falcon", 4, 4), 0),
  hold(u("u17-palace-2", "town_guard", "falcon", 5, 4), 1),
  hold(u("u17-palace-gun", "howitzer_100mm", "falcon", 4, 3), 1),
  // 阿比南带着城防军在贫民窟（697 溃退进贫民窟，699 三门炮部署在贫民窟）
  u(ABINAN, "xilan_conscript", "falcon", 5, 2),
  u("u17-city-2", "xilan_conscript", "falcon", 7, 2),
  hold(u("u17-slum-gun", "howitzer_100mm", "falcon", 8, 2), 1),
  u("u17-slum-1", "xilan_conscript", "falcon", 2, 2),
  u("u17-slum-2", "xilan_conscript", "falcon", 3, 5),
  u("u17-slum-3", "xilan_conscript", "falcon", 6, 2),
  u("u17-slum-4", "xilan_conscript", "falcon", 4, 1),
  // 罗威尔营地：狱长苏尼尔在塔楼督战，狱卒守门（699）
  hold(u(WARDEN, "town_guard", "falcon", 9, 3), 0),
  hold(u("u17-camp-w", "town_guard", "falcon", 8, 3), 1),
  hold(u("u17-camp-e", "town_guard", "falcon", 10, 3), 1),
  hold(u("u17-camp-gate", "xilan_conscript", "falcon", 9, 4), 0),
  hold(u("u17-camp-n", "town_guard", "falcon", 9, 2), 1),
  hold(u("u17-camp-gun", "howitzer_100mm", "falcon", 10, 2), 1),
  hold(u("u17-barracks", "xilan_conscript", "falcon", 5, 0), 1),
];

// 拉西与获释的奴隶（699）：复仇者民兵，由友军 AI 带着打营地
const LAXI = "u17-laxi";
const toCamp = { kind: "attack" as const, target: CAMP };
const militia = [
  { ...u(LAXI, "scavenger_militia", "allies", 9, 6, "laxi"), aiOrder: toCamp },
  { ...u("u17-militia-2", "scavenger_militia", "allies", 10, 6), aiOrder: toCamp },
  { ...u("u17-militia-3", "scavenger_militia", "allies", 11, 5), aiOrder: toCamp },
  { ...u("u17-militia-4", "scavenger_militia", "allies", 10, 5), aiOrder: toCamp },
];

const landing = [
  u("u17-landing-1", "exo_infantry", "alliance", 8, 8),
  u("u17-landing-2", "exo_infantry", "alliance", 9, 8),
  u("u17-landing-3", "exo_infantry", "alliance", 10, 8),
];

export const STAGE_17_GOLDGALLON_213: ScenarioDef = {
  ...blueprint212("all-17-goldgallon-213"), width: 16, height: 11,
  hostileFactions: ["falcon"],
  factionLabels: { falcon: "西岚帝国港防军" },
  alliesLabel: "金加仑港复仇者民兵",
  // 城防预备役从北城区兵营补普通农奴兵和港警（698 可动员近万）；没有海军产线
  enemyProduction: [{ faction: "falcon", unitIds: ["xilan_conscript", "town_guard"], startingFunds: { coins: 200, alloy: 0 },
    maxAlive: 24, maxProduced: 10, fromTurn: 1, untilTurn: 8 }],
  unlockedUnitIds: ["exo_infantry", "mortar_squad"], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "fangchang"],
  startingResources: { coins: 220, alloy: 80, tech: 90, respawnPoints: 4 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "alliance", "falcon", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...burning, ...xilan],
  difficultyUnits: {
    veteran: [u("v17-0", "xilan_conscript", "falcon", 3, 3), u("v17-1", "town_guard", "falcon", 11, 2)],
    // 只在老玩家档：总督府外多一层城防（硬核另有更高血量与造兵，不叠加这一组）
    veteranOnly: [hold(u("vo17-1", "xilan_conscript", "falcon", 6, 3), 1), hold(u("vo17-2", "xilan_conscript", "falcon", 3, 4), 1),
      hold(u("vo17-3", "town_guard", "falcon", 10, 4), 1)],
    hardcore: [hold(u("h17-0", "howitzer_100mm", "falcon", 6, 1), 1), u("h17-1", "town_guard", "falcon", 11, 4)],
  },
  objectives: [
    { id: "obj-17-port", type: "capture", text: "拿下港口、总督府和罗威尔营地，解放营地里的人",
      targetCoords: [PORT, PALACE, CAMP], afterEventIds: ["evt-17-landing", "evt-17-laxi", "evt-17-camp"] },
    { id: "obj-17-barracks", type: "capture", text: "攻下北城区兵营，断掉城防预备役", targetCoords: [BARRACKS], optional: true },
  ],
  introDialogues: [
    say("旁白", "213年夏，南部海域。肉肉号和帝国战舰打了第一场海战，海豚号潜艇加入了联盟。"),
    say("旁白", "帝国两船兵偷袭薯条港，被燃烧和丛林打了回去，千人队长迪让被俘。"),
    say("旁白", "凌晨四点，海豚号载着五百多名燃烧玩家，悄悄摸进了金加仑港。"),
    say("墙角老六", "钟楼和警卫局拿下了，一枪没响！码头上还剩几个岗哨。"),
    say("laobai", "好！海豚号马上靠码头，后面的兄弟全部上来。"),
    say("fangchang", "目标是总督府，还有北边的罗威尔营地——那里关着好几万人。"),
    say("阿比南", "哪来的海盗，也敢闯金加仑港？城防军，给我碾过去！"),
  ],
  victoryDialogues: [
    say("旁白", "罗威尔营地的大门被炮弹轰开，近五万人走出了营地。"),
    say("laxi", "从今天起，我们不再是任何人的奴隶。"),
    say("旁白", "可天都的电报已经送到前线，阿赖扬的灰狼军五支万人队正朝金加仑港压过来。"),
  ],
  events: [
    // 697：城防军反扑，府内的 100mm 城防炮朝钟楼开火
    {
      id: "evt-17-dawn", trigger: "turn", turn: 2,
      // 总督府后院的城防炮先被打掉了，就没有这一轮
      whileAlive: ["u17-palace-gun"],
      dialogues: [
        { ...say("阿比南", "警卫局丢了？！炮兵，给我轰钟楼！"), ifAlive: [ABINAN] },
        say("旁白", "总督府后院的城防炮开火了，炮弹落在钟楼周围。"),
        say("fangchang", "城防炮在总督府里，迫击炮往那边轰！"),
      ],
      bombard: { coords: [ax(5, 6), ax(6, 6), ax(7, 6), ax(8, 6), ax(6, 7)], damage: 25, targetFactions: ["alliance"] },
    },
    // 696：海豚号上浮靠最南头的码头，第二梯队走舷梯上岸（潜艇按时靠港，不等码头拿下）
    {
      id: "evt-17-landing", trigger: "turn", turn: 2,
      dialogues: [
        say("陈建宏", "海豚号上浮完毕，靠稳最南头的码头，放舷梯！"),
        say("laobai", "第一百人队上岸！三分钟展开，往总督府压！"),
      ],
      spawnUnits: landing,
    },
    // 697：总督府拿下，尼哈克在府里投降被捕，卫队放下武器；阿比南带城防残部退进贫民窟
    {
      id: "evt-17-palace", trigger: "capture", coord: PALACE,
      dialogues: [
        say("旁白", "总督府的卫兵扔了枪。尼哈克总督在自己的收藏室里被揪了出来。"),
        say("nihake", "别开枪！我是总督……我投降！"),
        { ...say("阿比南", "总督府丢了……都退进贫民窟，守住北城！"), ifAlive: [ABINAN] },
      ],
      surrenderUnitUids: PALACE_GUARDS,
    },
    // 699：码头边的奴隶船打开底舱，拉西获释，方长发枪，两千人跟着拉西去打营地
    {
      id: "evt-17-laxi", trigger: "capture", coord: BERTH, afterEventIds: ["evt-17-landing"],
      dialogues: [
        say("旁白", "奴隶船的底舱打开了，锁链一条条被剪断。"),
        say("fangchang", "谁愿意拿枪？罗威尔营地就在北边，去把你们的人救出来！"),
        say("laxi", "我叫拉西，给我枪！营地里还关着我们几万族人！"),
        { ...say("苏尼尔", "这帮奴隶敢反？！塔楼准备，敢靠近的往死里打，一个别放进来！"), ifAlive: [WARDEN] },
      ],
      spawnUnits: militia,
    },
    // 699：总督府缴获的城防炮交给民兵，燃烧现场教他们装填
    {
      id: "evt-17-guns", trigger: "capture", coord: PALACE, afterEventIds: ["evt-17-laxi"],
      dialogues: [
        say("旁白", "缴获的100mm炮推上了郁金香街，燃烧老兵手把手教民兵装填。"),
        say("laxi", "炮口对准营地大门！"),
      ],
      spawnUnits: [hold(u("u17-militia-gun", "howitzer_100mm", "allies", 9, 5), 1)],
    },
    // 699：营地大门被轰开，狱长苏尼尔死在塔楼下，狱卒扔枪，近五万人获释
    {
      // 拉西获释、拿到枪之后才轮到营地：先打进营地的话，等拉西那边的事件触发后接着播
      id: "evt-17-camp", trigger: "capture", coord: CAMP, afterEventIds: ["evt-17-laxi"],
      dialogues: [
        { ...say("旁白", "狱长苏尼尔死在塔楼下，剩下的狱卒扔下了枪。"), ifDead: [WARDEN] },
        { ...say("旁白", "狱长苏尼尔还想在塔楼上督战，被冲进来的人群打死了。"), ifAlive: [WARDEN] },
        say("laxi", "门开了……都出来吧，你们自由了！"),
      ],
      surrenderUnitUids: CAMP_GUARDS,
      bombard: { coords: [], damage: 999, targetUnitUids: [WARDEN] },
    },
  ],
};
