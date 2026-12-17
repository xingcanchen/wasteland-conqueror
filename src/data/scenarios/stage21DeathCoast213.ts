import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 786~789 章：龙式 EMP 打断教会通讯，八艘登陆舰把燃烧一营送上死亡海岸。一营破第一道防线，二、三营和工兵上岸建临时码头，
// 两千人的反击被南海联盟舰炮和云蜓打垮；方长带奇美拉从码头上岸赶到六公里外的堡垒镇，裁判庭伏击后撤走，182 号研究所开门投降。
// 784~785（北岛演习）写进开场；791~802（20 号“流沙”、军团会师、罗松山终战）写进胜利对白。
// 内陆在北、海在南是上图示意（原著没写方位）；5 公里纵深和 6 公里外的镇子压缩在一张图里。
const MAP = [
  "MM.FF..R..FF.FMM", // 0 内陆出口(7,0)：只通天国腹地
  "M..M..URCU..M..M", // 1 堡垒镇(8,1)：排屋像城墙，两侧丘陵
  ".F..FFU.CUUFF.F.", // 2 镇中心广场，182 号研究所入口(8,2)
  "..F..FMRCMF..F..", // 3 两座丘陵夹着的路，研究所外观察点(8,3)
  ".......CR....R..", // 4 第二道防线：兵站(7,4)，两翼战壕
  "........C.......", // 5 第一道防线：指挥所(8,5)，两翼战壕
  "..U.....R....U..", // 6 滩头：一营已经上岸，两翼是礁石
  "W.......C......W", // 7 海岸：临时码头施工区(8,7)，二波上岸的地方
  "WWWWWWWWWWWWWWWW", // 8 海：登陆舰
  "WWWWWWWWWWWWWWWW", // 9 海：鱼叉号与护航驱逐舰（场外炮击）
  "WWWWWWWWWWWWWWWW", // 10 海
];
const TERRAIN: Record<string, TerrainType> = { M: "mountain", F: "forest", R: "road", U: "ruins", ".": "plains", W: "river", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const FIRST_LINE = ax(8, 5);
const DOCK = ax(8, 7);
const DEPOT = ax(7, 4);
const OUTPOST = ax(8, 3);
const TOWN = ax(8, 1);
const LAB = ax(8, 2);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 7, "临时码头（施工区）", "alliance", true), incomeCoins: 20, incomeAlloy: 6 },
  { ...site(8, 5, "第一道防线指挥所", "mutants", true), incomeCoins: 20, incomeAlloy: 4 },
  { ...site(7, 4, "第二道防线兵站", "mutants"), incomeCoins: 25, incomeAlloy: 6 },
  { ...site(8, 3, "研究所外观察点", "mutants"), incomeCoins: 10, incomeAlloy: 2 },
  { ...site(8, 1, "堡垒镇", "mutants", true), incomeCoins: 30, incomeAlloy: 8 },
  { ...site(8, 2, "182号研究所入口", "torch", true), incomeCoins: 0, incomeAlloy: 0 },
  // 海岸 5 公里纵深的战壕（787）
  ...[[5, 5], [11, 5], [4, 4], [10, 4]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "mutants" } })),
];
// 绿皮预备队从第二道防线兵站补上来；182 是研究所，不是兵工厂
const CITY_LEVEL: Record<string, 1 | 2 | 3> = {
  "临时码头（施工区）": 1, 第一道防线指挥所: 1, 第二道防线兵站: 3, 研究所外观察点: 1, 堡垒镇: 2, "182号研究所入口": 1,
};
// 一营已经站上滩头和海岸；研究所归火炬，其余是变种人的海岸防区
const startOwner = (col: number, row: number) => (row >= 6 ? "alliance" : col === 8 && row === 2 ? "torch" : "mutants");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 燃烧一营首波：老白（OD-10 龙骑兵）带两个外骨骼连和两栖装甲连的两辆短吻鳄（787）
const firstWave = [
  u("u21-laobai", "power_armor", "alliance", 7, 6, "laobai"),
  u("u21-burn-1", "exo_infantry", "alliance", 5, 6),
  u("u21-burn-2", "exo_infantry", "alliance", 9, 6),
  u("u21-gator-1", "alligator_apc", "alliance", 6, 6),
  u("u21-gator-2", "alligator_apc", "alliance", 8, 6),
];

// 死亡海岸守军：火炬控制的绿皮，北岛造的厚钢板和大口径武器，夹着少量丧变（787）
const LAB_GUARDS = ["u21-lab-1", "u21-lab-2"];
const LINE_HP = 0.4;
const SECOND_HP = 0.7;
const coastGuard = [
  // 第一道防线：挨过 EMP 后的空袭和舰炮火力准备，开局带伤（786）
  hold(u("u21-line-1", "mutant_gunner", "mutants", 5, 5, undefined, LINE_HP), 1),
  hold(u("u21-line-cp", "mutant_gunner", "mutants", 8, 5, undefined, LINE_HP), 0),
  hold(u("u21-line-3", "mutant_gunner", "mutants", 11, 5, undefined, LINE_HP), 1),
  hold(u("u21-line-4", "mutant_gunner", "mutants", 4, 5, undefined, LINE_HP), 1),
  hold(u("u21-line-rr", "mutant_recoilless", "mutants", 10, 5, undefined, LINE_HP), 1),
  u("u21-line-z", "zombie_mutant", "mutants", 3, 5, undefined, LINE_HP),
  // 第二道防线
  hold(u("u21-second-1", "mutant_gunner", "mutants", 4, 4, undefined, SECOND_HP), 1),
  hold(u("u21-depot", "mutant_gunner", "mutants", 6, 4, undefined, SECOND_HP), 0),
  hold(u("u21-second-3", "mutant_gunner", "mutants", 10, 4, undefined, SECOND_HP), 1),
  hold(u("u21-second-rr", "mutant_recoilless", "mutants", 8, 4, undefined, SECOND_HP), 0),
  u("u21-reserve-w", "mutant_gunner", "mutants", 1, 4),
  u("u21-reserve-e", "mutant_gunner", "mutants", 14, 4),
  // 夹道与镇子（堡垒镇约百名变种人）
  hold(u("u21-outpost", "mutant_gunner", "mutants", 8, 3), 0),
  hold(u("u21-pass", "mutant_gunner", "mutants", 7, 3), 0),
  hold(u("u21-town-1", "mutant_gunner", "mutants", 8, 1), 0),
  hold(u("u21-town-2", "mutant_gunner", "mutants", 9, 1), 1),
  // 182 号研究所的守卫（火炬直属）
  hold(u(LAB_GUARDS[0], "mutant_gunner", "torch", 8, 2), 0),
  hold(u(LAB_GUARDS[1], "mutant_gunner", "torch", 7, 2), 1),
];

// 787：二、三营和工兵在码头西边上岸（码头东边留给后面卸车）
const secondWave = [
  u("u21-wave2-1", "exo_infantry", "alliance", 4, 7),
  u("u21-wave2-2", "exo_infantry", "alliance", 5, 7),
  u("u21-wave2-3", "exo_infantry", "alliance", 6, 7),
  u("u21-wave2-mortar", "mortar_squad", "alliance", 7, 7),
];

// 787：两千人的反击，打头的是北岛造的坦克，从两翼沿海岸压上来
const TANK = "u21-counter-tank";
const counterAttack = [
  u(TANK, "mutant_heavy_tank", "mutants", 13, 4),
  u("u21-counter-rr", "mutant_recoilless", "mutants", 13, 3),
  u("u21-counter-1", "mutant_gunner", "mutants", 12, 4),
  u("u21-counter-2", "mutant_gunner", "mutants", 14, 5),
  u("u21-counter-3", "mutant_gunner", "mutants", 15, 4),
  u("u21-counter-4", "mutant_gunner", "mutants", 2, 4),
  u("u21-counter-5", "mutant_gunner", "mutants", 0, 5),
  u("u21-counter-6", "mutant_gunner", "mutants", 1, 3),
];
const COUNTER_INFANTRY = counterAttack.filter((x) => x.defId === "mutant_gunner").map((x) => x.uid);

// 788：浮动码头能卸车了，方长带一连奇美拉上岸
const fangchangCompany = [
  u("u21-fangchang", "power_armor", "alliance", 9, 7, "fangchang"),
  u("u21-chimera-1", "chimera_ifv", "alliance", 10, 7),
  u("u21-chimera-2", "chimera_ifv", "alliance", 11, 7),
  u("u21-company-4", "exo_infantry", "alliance", 12, 7),
];

// 788：猎手的裁判庭小组在镇外林子里伏击搜索排
const EXECUTIONERS = ["u21-exec-1", "u21-exec-2"];
const ambush = [
  u(EXECUTIONERS[0], "inquisitor_executioner", "torch", 5, 3),
  u(EXECUTIONERS[1], "inquisitor_executioner", "torch", 10, 3),
];

export const STAGE_21_DEATHCOAST_213: ScenarioDef = {
  ...blueprint212("all-21-deathcoast-213"), width: 16, height: 11,
  hostileFactions: ["mutants", "torch"],
  factionLabels: { mutants: "死亡海岸变种人守军", torch: "火炬教会裁判庭与182号研究所" },
  // 绿皮预备役从第二道防线兵站补；坦克、炮和裁判庭不量产
  enemyProduction: [{ faction: "mutants", unitIds: ["mutant_gunner", "zombie_mutant"], startingFunds: { coins: 150, alloy: 30 },
    maxAlive: 22, maxProduced: 6, fromTurn: 3, untilTurn: 10 }],
  unlockedUnitIds: ["exo_infantry", "mortar_squad"], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "fangchang"],
  startingResources: { coins: 240, alloy: 90, tech: 90, respawnPoints: 5 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...firstWave, ...coastGuard],
  // 难度加兵（两组不同场）：老玩家第二道防线多两队、东翼多一只丧变；硬核血量另有加码，第二道防线多一队（带伤）、东翼多一只丧变
  difficultyUnits: {
    veteranOnly: [
      hold(u("vo21-1", "mutant_gunner", "mutants", 9, 4), 1),
      hold(u("vo21-2", "mutant_gunner", "mutants", 5, 4), 1),
      hold(u("vo21-3", "zombie_mutant", "mutants", 12, 5), 1),
    ],
    hardcore: [
      hold(u("h21-1", "mutant_gunner", "mutants", 9, 4, undefined, 0.8), 1),
      hold(u("h21-2", "zombie_mutant", "mutants", 12, 5), 1),
    ],
  },
  objectives: [
    { id: "obj-21-coast", type: "capture", text: "突破海岸防线、建起码头，攻下堡垒镇和182号研究所",
      targetCoords: [FIRST_LINE, DOCK, TOWN, LAB], afterEventIds: ["evt-21-wave2", "evt-21-dock", "evt-21-town", "evt-21-lab"] },
    { id: "obj-21-depot", type: "capture", text: "攻下第二道防线兵站，断掉绿皮预备队", targetCoords: [DEPOT], optional: true },
  ],
  introDialogues: [
    say("旁白", "213年冬。燃烧兵团在北岛北滩反复演习了两个多月，如今挤满了八艘登陆舰。"),
    say("旁白", "北岛的龙式EMP先打断了火炬教会的通讯中继，空军随后把节点一个个炸掉。"),
    say("liminghui", "鱼叉号就位，护航舰的炮口全部对准海岸。老白，祝你们好运。"),
    say("nihake", "天哪……这、这就是联盟的登陆？！"),
    say("laobai", "一营上滩！短吻鳄在前，步兵跟车。先拿下第一道防线！"),
  ],
  victoryDialogues: [
    say("旁白", "阿尔祖被押上了船，182号的硬盘资料一份不少。"),
    say("旁白", "几天后，燃烧按卡莲的情报奔袭百公里外的20号避难所。"),
    say("旁白", "佯攻的一营四百多人只剩五十余人。老白杀了猎手，方长击碎了圣子的地面身体。"),
    say("旁白", "可圣子的意识早已上传，远在一百五十万公里外。"),
    say("旁白", "军团科尔威部第37万人队打到海北，联盟让出炎洞废城区，20号仍归联盟。"),
    say("旁白", "丛林与风暴在罗松山会师，人皇的最后阵地被炮火吞没。楚光宣布：地表战争胜利。"),
    say("laobai", "地上的仗打完了。天上那些家伙，还没完。"),
  ],
  events: [
    // 787：第一道防线被突破，二、三营和工兵上岸；丛林的帝王蟹在海底截住了扑向登陆艇的蓝皮鱼人
    {
      id: "evt-21-wave2", trigger: "capture", coord: FIRST_LINE,
      dialogues: [
        say("旁白", "第一道防线破了。二营、三营和工兵在二十架云蜓掩护下冲上海岸，开始搭浮动码头。"),
        say("旁白", "蓝皮鱼人从水下扑向登陆艇，被潜伏在海底的丛林帝王蟹截住。"),
        say("laobai", "工兵抓紧搭码头！一营继续往前压！"),
      ],
      spawnUnits: secondWave,
    },
    // 787：两千人的反击从两翼压上来，打头的是一辆四米高的北岛造坦克
    {
      id: "evt-21-counter", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "两千人的绿皮反击部队从两翼压上来，打头的是一辆四米高的坦克。"),
        say("laobai", "北岛造的大家伙！短吻鳄别硬碰，等舰炮！"),
      ],
      spawnUnits: counterAttack,
    },
    // 787：南海联盟驱逐舰的 150mm 炮击毁坦克，云蜓扫射反击队
    {
      id: "evt-21-naval-guns", trigger: "turn", turn: 5,
      dialogues: [
        say("liminghui", "驱逐舰150炮，坐标收到——放！"),
        { ...say("旁白", "舰炮直接砸在那辆坦克上，它歪倒在沙地里，再也没动。"), ifAlive: [TANK] },
        { ...say("旁白", "坦克已经被打掉了，舰炮转去轰击后面的反击队。"), ifDead: [TANK] },
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [TANK] },
    },
    {
      id: "evt-21-cloudwing", trigger: "turn", turn: 5,
      dialogues: [say("旁白", "云蜓编队压低扫射，反击的绿皮一片片倒下。")],
      bombard: { coords: [], damage: 50, targetUnitUids: COUNTER_INFANTRY, targetFactions: ["mutants"] },
    },
    // 788：浮动码头能卸车了，方长带一连奇美拉上岸，直奔六公里外的堡垒镇
    {
      id: "evt-21-dock", trigger: "capture", coord: DOCK, afterEventIds: ["evt-21-wave2", "evt-21-naval-guns"],
      dialogues: [
        say("旁白", "浮动码头搭好了，第一批奇美拉从登陆舰开上岸。"),
        say("fangchang", "一连跟我走，去堡垒镇！"),
      ],
      spawnUnits: fangchangCompany,
    },
    // 788：搜索排摸到镇外，林子里冒出一队看不见的人——猎手的裁判庭小组
    {
      id: "evt-21-ambush", trigger: "capture", coord: OUTPOST, afterEventIds: ["evt-21-dock"],
      dialogues: [
        say("旁白", "两个排正朝堡垒镇搜索前进，林子里突然冒出一队穿光学迷彩的外骨骼兵。"),
        say("旁白", "无线电里传来一个冷冰冰的声音：裁判庭在此，异端止步。"),
        say("fangchang", "是裁判庭！呼叫两架云蜓支援！"),
      ],
      spawnUnits: ambush,
    },
    // 788：云蜓到了，猎手带裁判庭撤走；182 号的大门从里面打开
    {
      id: "evt-21-town", trigger: "capture", coord: TOWN, afterEventIds: ["evt-21-ambush"],
      dialogues: [
        say("旁白", "两架云蜓飞临堡垒镇上空。"),
        { ...say("旁白", "猎手见势不妙，带着裁判庭的人退进了内陆的林子。"), ifAlive: [EXECUTIONERS[0]] },
        { ...say("旁白", "猎手见势不妙，带着裁判庭的人退进了内陆的林子。"), ifDead: [EXECUTIONERS[0]], ifAlive: [EXECUTIONERS[1]] },
        { ...say("旁白", "伏击的裁判庭小组被打光了，无线电里再没有声音。"), ifDead: EXECUTIONERS },
        say("旁白", "广场公厕下面，182号研究所的大门从里面打开了。"),
      ],
      withdrawUnitUids: EXECUTIONERS,
      endProductionFactions: ["mutants"],
    },
    // 789：阿尔祖投降被俘，托米勒交出硬盘，研究员逐个登记
    {
      id: "evt-21-lab", trigger: "capture", coord: LAB, afterEventIds: ["evt-21-town"],
      dialogues: [
        say("阿尔祖", "我投降。别伤害这里的研究员，他们只是被迫的。"),
        say("旁白", "研究所的运营人员托米勒交出了全部硬盘。燃烧用医疗枪把阿尔祖麻醉带走。"),
        say("fangchang", "研究员一个个登记，谁干了什么，回去慢慢查。"),
      ],
      surrenderUnitUids: LAB_GUARDS,
    },
  ],
};

export const STAGE_21_EXECUTIONERS = EXECUTIONERS;
