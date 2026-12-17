import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 企业外传，南海联盟海军视角（第 772~775 章）：南海联盟海军司令李明辉写下“拉肯”计划。礁石号驱逐舰假装叛逃回北岛，
// 舰长章若文心里清楚自己是诱饵；北联邦派来“接应”的不是飞鱼号，而是拉肯号巡洋舰——埋伏在附近的鲨齿号攻击型核潜艇一枚鱼雷，
// 十五分钟就把拉肯号送进了海底（773~774）。查拉斯这才察觉，急令海涯号战列舰回防（774）。
// 海涯号在飞鱼号、捍卫号的掩护下迎上南海联盟的舰队：鱼叉号巡洋舰（吴蒙）没开偏导护盾，靠迈斯纳效应装甲用舰身硬挨了两轮三连射的质量弹；
// 一枚贴着浪尖飞的反舰导弹撕开了飞鱼号的点防御，鲨齿号趁缺口连发鱼雷，海涯号沉没，捍卫号举白旗投降（775）。正常打赢。
// 李明辉在安乐岛的海军指挥部指挥全局，不在海上带兵；吴蒙、海涯号舰长威克没有立绘，只在旁白里出现；章若文用自己的立绘说原话。
// 鱼叉号沿用拉肯级巡洋舰的数值（原著没写明是否同级），鲨齿号等攻击型核潜艇沿用海豚号潜航器的数值，都换了自己的兵牌。北联邦舰队借“城防军”这一方当敌人。
// 联盟登陆北岛、夺机场和总统府是主线的仗，不在本关。
const MAP = [
  ".u..C...WWW..u..", // 0 北岛南岸：(4,0) 北岛海军基地
  "WW..WWWWWWWWWWWW", // 1
  "WWWWWWWWWWWWWWWW", // 2
  "WWWWWWWWWWW..WWW", // 3 (11,3)/(12,3) 礁石
  "WWWWWWWWWWWWWWWW", // 4
  "WWWW..WWWWWWWWWW", // 5 (4,5)/(5,5) 礁石
  "WWWWWWWWWWWWWWWW", // 6
  "WWWWWWWWWWWWWWWW", // 7
  "WWWWWWWWWW..WWWW", // 8 (10,8)/(11,8) 礁石
  "WWWWWWWWWWWWWWWW", // 9
  "..u..C..WWW..u..", // 10 安乐岛北岸：(5,10) 安乐岛海军基地
];
const TERRAIN: Record<string, TerrainType> = { W: "river", u: "ruins", ".": "plains", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const NORTH_BASE = ax(4, 0);
const ANLE_BASE = ax(5, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(4, 0, "北岛海军基地", "townguard"), ...noIncome },
  { ...site(5, 10, "安乐岛海军基地", "enterprise"), ...noIncome },
];
// 南半边是南海联盟的海域，北半边是北联邦的
const startOwner = (_col: number, row: number) => (row >= 5 ? "enterprise" as const : "townguard" as const);

// 南海联盟舰队：鱼叉号巡洋舰、两艘驱逐舰、礁石号，还有鲨齿号和另外两艘攻击型核潜艇（774~775）
const mine = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, defId, "enterprise", col, row, undefined, 1, vet);
const HARPOON = "tn5-harpoon";
const REEF = "tn5-reef";
const SHARKTOOTH = "tn5-sharktooth";
const fleet = [
  mine(HARPOON, "kraken_cruiser", 7, 8),
  mine("tn5-destroyer-1", "federal_destroyer", 5, 8), mine("tn5-destroyer-2", "federal_destroyer", 9, 9),
  // 礁石号：装作叛逃回北岛的诱饵
  { ...mine(REEF, "federal_destroyer", 13, 5), generalId: "zhangruowen" },
  mine(SHARKTOOTH, "dolphin_sub", 12, 4, 3), mine("tn5-sub-2", "dolphin_sub", 3, 7), mine("tn5-sub-3", "dolphin_sub", 10, 6),
];

// 北联邦舰队（查拉斯）
const foe = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "townguard", col, row, undefined, 1, 2);
const KRAKEN = "tn5-kraken";
const HAIYA = "tn5-haiya";
const FLYINGFISH = "tn5-flyingfish";
const GUARDIAN = "tn5-guardian";
const north = [
  // 拉肯号诈称飞鱼号，去“接应”礁石号
  foe(KRAKEN, "kraken_cruiser", 14, 2),
  foe("tn5-patrol", "federal_destroyer", 2, 2),
];
// 774：查拉斯急令海涯号回防，飞鱼号、捍卫号护航
const HOME_FLEET = [foe(HAIYA, "haiya_battleship", 7, 1), foe(FLYINGFISH, "federal_destroyer", 5, 1), foe(GUARDIAN, "federal_destroyer", 9, 1)];

export const TN05_UIDS = { HARPOON, REEF, SHARKTOOTH, KRAKEN, HAIYA, FLYINGFISH, GUARDIAN };
export const TN05_COORDS = { NORTH_BASE, ANLE_BASE };

const STAGE_TN05_NORTHISLAND_213_BASE: ScenarioDef = {
  ...blueprint212("tn-05-shazhou-213"), playerFaction: "enterprise", width: 16, height: 11,
  // 和主线沙洲岛同在南部海域
  mapArtOrder: 20,
  hostileFactions: ["townguard"],
  factionLabels: { enterprise: "南海联盟海军", townguard: "查拉斯的北联邦舰队" },
  // 一场海战：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["zhangruowen"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "enterprise", "townguard", brushes, startOwner),
  units: [...fleet, ...north],
  difficultyUnits: {
    veteran: [foe("tn5-v-1", "federal_destroyer", 12, 1)],
    hardcore: [foe("tn5-h-1", "federal_destroyer", 0, 1)],
  },
  objectives: [
    { id: "obj-tn5-kraken", type: "eliminate", text: "鲨齿号埋伏在礁石号附近，击沉来“接应”的拉肯号", targetUnitUids: [KRAKEN] },
    { id: "obj-tn5-haiya", type: "eliminate", text: "击沉回防的海涯号战列舰和护航的飞鱼号", targetUnitUids: [HAIYA, FLYINGFISH] },
    { id: "obj-tn5-harpoon", type: "protect", text: "鱼叉号不能沉", targetUnitUids: [HARPOON] },
    { id: "obj-tn5-reef", type: "protect", text: "当诱饵的礁石号也要保住", targetUnitUids: [REEF], optional: true },
  ],
  introDialogues: [
    say("旁白", "南部海域。查拉斯在北岛政变之后，和火炬教会勾结在了一起。"),
    say("liminghui", "猎杀拉肯的渔船和鱼叉都已经擦亮。南海联盟的舰队，已经做好了夺回一切的准备。"),
    say("旁白", "礁石号驱逐舰装作叛逃，正往北岛开。舰长章若文取出望远镜，望了一眼北边。"),
    say("章若文", "我们只是诱饵，一场代号名为‘拉肯’的决战已经开始了！"),
    say("旁白", "北联邦派去“接应”它的，不会是一艘驱逐舰。鲨齿号潜艇已经埋伏在附近。"),
  ],
  victoryDialogues: [
    say("旁白", "鲨齿号连发三枚鱼雷，海涯号——南部海域最大的战舰——沉进了海里。"),
    say("旁白", "仅剩的捍卫号举起了白旗。吴蒙下令停火，接受了昔日战友的投降。"),
    say("liminghui", "那艘战列舰……可惜了。"),
    say("旁白", "北联邦的海上力量打光了。联盟的动力装甲正坐着海螺号潜母，往北岛的机场去。"),
  ],
  events: [
    // 774：查拉斯察觉南海联盟的动向，急令海涯号回防
    {
      id: "evt-tn5-homefleet", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "查拉斯终于察觉到了南海联盟的动向：让海涯号立刻回防！"),
        say("liminghui", "海涯号的舰员们，现在投降，还来得及。"),
        say("旁白", "海涯号的舰长威克切断了通讯：将你们变成废墟，算不算意义？"),
      ],
      spawnUnits: HOME_FLEET,
    },
    // 775：海涯号的电磁炮三连射，鱼叉号没开偏导护盾，靠迈斯纳效应装甲硬挨
    {
      id: "evt-tn5-salvo-1", trigger: "turn", turn: 4, whileAlive: [HAIYA],
      dialogues: [say("旁白", "一道白光跨过海浪。海涯号的电磁炮连发三枚质量弹，砸在鱼叉号的舰身上。")],
      bombard: { coords: [], damage: 60, targetUnitUids: [HARPOON], targetFactions: ["enterprise"] },
    },
    {
      id: "evt-tn5-salvo-2", trigger: "turn", turn: 6, whileAlive: [HAIYA],
      dialogues: [say("旁白", "海涯号不信邪，又来了一轮三连射。鱼叉号的迈斯纳效应装甲还是扛了下来。")],
      bombard: { coords: [], damage: 60, targetUnitUids: [HARPOON], targetFactions: ["enterprise"] },
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_TN05_NORTHISLAND_213: ScenarioDef = dressUnits(STAGE_TN05_NORTHISLAND_213_BASE, [
  { uids: [HARPOON], art: "harpoon_cruiser", label: "鱼叉号" },
  { uids: [SHARKTOOTH], art: "nuclear_sub", label: "鲨齿号" },
  { defId: "dolphin_sub", art: "nuclear_sub", label: "攻击型核潜艇" },
]);
