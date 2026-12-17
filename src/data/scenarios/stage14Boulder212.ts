import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// B案：552~553福利院救援已完成；只玩553~554封锁扫黑。格位不代表原著方位。
const brushes: GridBrush[] = [
  ...Array.from({ length: 11 }, (_, row): GridBrush => ({ col: 4, row, terrain: "road", supplyRoad: true })),
  ...Array.from({ length: 10 }, (_, i): GridBrush => ({ col: 2 + i, row: 6, terrain: "road", supplyRoad: true })),
  { ...site(12, 2, "巨壁门检查站", "alliance") },
  { ...site(10, 2, "门前集市封锁点", "alliance") },
  site(4, 1, "第一兵团北方来路", "alliance", false, "road"),
  site(5, 5, "灰屋福利院（救援已完成）", "alliance"),
  site(7, 6, "福利院地下囚室入口", "raiders"),
  { ...site(3, 7, "匕首帮西柳木酒馆", "raiders", true) },
  site(2, 9, "匕首帮安全屋", "raiders", true),
  site(9, 7, "迪恩帮据点", "raiders", true),
  site(10, 9, "毒药帮据点", "raiders", true),
  ...[8, 9, 10].map((row): GridBrush => ({ col: 0, row, terrain: "road", supplyRoad: true })),
];
const gangs = [
  ...[[4, 4], [3, 5], [2, 6], [3, 7], [1, 8], [2, 9], [9, 7], [9, 8], [10, 8], [10, 9]]
    .map(([c, r], i) => ({ ...u(`gang14-${i}`, "slum_gang_gunmen", "raiders", c, r), anchor: { ...ax(c, r), radius: 1 } })),
  // 553活捉：剧情人物不参与自由战斗，避免被捕前提前死亡。
  { ...u("u14-west", "slum_gang_gunmen", "raiders", 2, 7), dormant: true, dormantNote: "剧情人物 · 不参与交火，拿下酒馆就地被捕" },
  { ...u("u14-jeff", "slum_gang_gunmen", "raiders", 1, 9), dormant: true, dormantNote: "剧情人物 · 不参与交火，拿下安全屋就地被捕" },
];

export const STAGE_14_BOULDER_212: ScenarioDef = {
  ...blueprint212("all-14-boulder-212"), width: 16, height: 11,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "掠夺者帮派（匕首帮 / 迪恩帮 / 毒药帮）" },
  // 巨石城民兵由友军 AI 带，守巨壁门一线的外围封锁
  alliesLabel: "巨石城民兵",
  // 553：电子干扰后打手各自为战，封锁初期还能从巷子里拉出零星打手；第 5 回合后封锁合拢不再补人。
  enemyProduction: [{ faction: "raiders", unitIds: ["slum_gang_gunmen"], startingFunds: { coins: 40, alloy: 0 }, maxAlive: 40, maxProduced: 3, untilTurn: 5 }],
  unlockedUnitIds: ["exo_infantry", "alliance_wheeled_apc"], unlockedEliteIds: [],
  allowedGeneralIds: ["banshou", "laobai", "yeshi"],
  startingResources: { coins: 300, alloy: 100, tech: 70, respawnPoints: 8 }, maxTurns: 7,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, (c, r) => r <= 3 || c >= 12 ? "alliance" : "raiders")
    .map(t => t.terrain === "city" ? { ...t, cityLevel: (t.label?.includes("酒馆") || t.label?.includes("集市") || t.label?.includes("检查站") ? 2 : 1) as 1 | 2 }
      : t.terrain === "plains" && t.r >= 4 ? { ...t, terrain: "ruins" as const } : t),
  units: [
    u("u14-banshou", "exo_infantry", "alliance", 3, 1, "banshou"),
    u("u14-first", "exo_infantry", "alliance", 4, 0),
    u("u14-apc", "alliance_wheeled_apc", "alliance", 4, 1),
    u("u14-laobai", "power_armor", "alliance", 5, 2, "laobai"),
    u("u14-yeshi", "power_armor", "alliance", 6, 2, "yeshi"),
    u("u14-burning-1", "exo_infantry", "alliance", 5, 3),
    u("u14-burning-2", "exo_infantry", "alliance", 6, 3),
    { ...u("u14-militia-1", "boulder_exo_militia", "allies", 12, 2), anchor: { ...ax(12, 2), radius: 1 } },
    { ...u("u14-militia-2", "boulder_exo_militia", "allies", 10, 2), anchor: { ...ax(10, 2), radius: 1 } },
    u("u14-x16", "x16_android", "alliance", 5, 5), ...gangs,
  ],
  difficultyUnits: {
    veteran: [
      { ...u("v14-0", "slum_gang_gunmen", "raiders", 3, 6, undefined, 1, 3), anchor: { ...ax(3, 6), radius: 0 } },
      { ...u("v14-1", "slum_gang_gunmen", "raiders", 4, 7, undefined, 1, 3), anchor: { ...ax(4, 7), radius: 0 } },
      { ...u("v14-2", "slum_gang_gunmen", "raiders", 2, 8, undefined, 1, 3), anchor: { ...ax(2, 8), radius: 0 } },
      { ...u("v14-3", "slum_gang_gunmen", "raiders", 8, 6, undefined, 1, 3), anchor: { ...ax(8, 6), radius: 0 } },
      { ...u("v14-4", "slum_gang_gunmen", "raiders", 9, 9, undefined, 1, 3), anchor: { ...ax(9, 9), radius: 0 } },
      { ...u("v14-5", "slum_gang_gunmen", "raiders", 11, 8, undefined, 1, 3), anchor: { ...ax(11, 8), radius: 0 } },
      { ...u("v14-6", "slum_gang_gunmen", "raiders", 2, 5, undefined, 1, 3), anchor: { ...ax(2, 5), radius: 0 } },
      { ...u("v14-7", "slum_gang_gunmen", "raiders", 4, 5, undefined, 1, 3), anchor: { ...ax(4, 5), radius: 0 } },
      { ...u("v14-8", "slum_gang_gunmen", "raiders", 1, 6, undefined, 1, 3), anchor: { ...ax(1, 6), radius: 0 } },
      { ...u("v14-9", "slum_gang_gunmen", "raiders", 4, 8, undefined, 1, 3), anchor: { ...ax(4, 8), radius: 0 } },
      { ...u("v14-10", "slum_gang_gunmen", "raiders", 1, 10, undefined, 1, 3), anchor: { ...ax(1, 10), radius: 0 } },
      { ...u("v14-11", "slum_gang_gunmen", "raiders", 3, 10, undefined, 1, 3), anchor: { ...ax(3, 10), radius: 0 } },
      { ...u("v14-12", "slum_gang_gunmen", "raiders", 8, 7, undefined, 1, 3), anchor: { ...ax(8, 7), radius: 0 } },
      { ...u("v14-13", "slum_gang_gunmen", "raiders", 8, 9, undefined, 1, 3), anchor: { ...ax(8, 9), radius: 0 } },
      { ...u("v14-14", "slum_gang_gunmen", "raiders", 9, 10, undefined, 1, 3), anchor: { ...ax(9, 10), radius: 0 } },
      { ...u("rf14-0", "slum_gang_gunmen", "raiders", 2, 10, undefined, 1, 3), anchor: { ...ax(2, 10), radius: 1 } },
      { ...u("rf14-1", "slum_gang_gunmen", "raiders", 9, 6, undefined, 1, 3), anchor: { ...ax(9, 6), radius: 1 } },
      { ...u("rf14-2", "slum_gang_gunmen", "raiders", 0, 10, undefined, 1, 3), anchor: { ...ax(0, 10), radius: 1 } },
    ],
    hardcore: [
      { ...u("end14-0", "slum_gang_gunmen", "raiders", 11, 7, undefined, 1, 3), anchor: { ...ax(11, 7), radius: 0 } },
    ],
  },
  objectives: [
    { id: "obj-14-gangs", type: "capture", text: "封锁并控制三帮据点，接受投降、拘捕头目", targetCoords: [ax(3, 7), ax(2, 9), ax(9, 7), ax(10, 9)] },
    { id: "obj-14-victims", type: "capture", text: "交接地下囚室的九十七名受害者", targetCoords: [ax(7, 6)], optional: true },
  ],
  introDialogues: [
    say("旁白", "居民起义与民兵倒戈掀翻了巨石城旧秩序；巨石大厦也因AI越界触发安全条款，自毁坍塌。"),
    say("banshou", "军工已经移交联盟接管！第一兵团听令，配合燃烧兵团和巨石城民兵，即刻封锁巨壁外贫民窟！"),
    say("laobai", "福利院刚救下来，风清反杀麦尔斯，霍拉卡也降了！X-16和鸽式飞弹刚清完援匪，该进巷了！"),
    say("yeshi", "这身OD-10穿起来太带劲了！别光顾着稀罕装备，今晚目标明确：匕首帮、迪恩帮、毒药帮！"),
  ],
  victoryDialogues: [
    say("banshou", "清剿一直打到半夜才收网，共逮捕四千七百一十三人、击毙六百七十一人，俘虏还在继续筛查。"),
    say("旁白", "次日清晨，查明罪行的帮派头目受到处置；受害者得到妥善救助，后续审讯仍在继续进行。"),
  ],
  events: [
    { id: "evt-14-E1", trigger: "turn", turn: 1,
      dialogues: [say("banshou", "北侧和巨壁门同时给我封死！电子干扰已经切断帮派联络，全员优先抓活口，绝不许误伤居民！"),
        say("laobai", "五百多燃烧玩家分组进巷清剿，正规军和民兵在外围死死压住！都记牢了，这回俘虏比人头值钱！")] },
    { id: "evt-14-E2", trigger: "turn", turn: 2,
      spawnUnits: [u("u14-first21", "exo_infantry", "alliance", 6, 5)],
      dialogues: [say("banshou", "第二十一百人队已经进福利院接防了。把霍拉卡移交出去看押，救出的民众先妥善安置再登记。")] },
    { id: "evt-14-E3", trigger: "turn", turn: 3,
      spawnUnits: [u("u14-tank", "alliance_tank_1", "alliance", 3, 0)],
      dialogues: [say("banshou", "北方调来的一号坦克到了！把装甲顶在巷口掩护，炮手都长点眼，绝不许往关人质的屋里乱轰！")] },
    { id: "evt-14-E4", trigger: "turn", turn: 4,
      spawnUnits: [{ ...u("u14-militia-3", "boulder_exo_militia", "allies", 11, 2), anchor: { ...ax(11, 2), radius: 1 } }],
      dialogues: [say("banshou", "民兵已经增援到三支千人队，整条封锁线总算补严实了！各卡口逐一核对身份，逃散武装分开看押。")] },
    { id: "evt-14-E5", trigger: "capture", coord: ax(3, 7),
      surrenderUnitUids: ["u14-west", "gang14-2"],
      dialogues: [
        { ...say("laobai", "哈，韦斯特居然拎着箱子出来求饶了！门口放枪的打手一并缴械，楼里还在拒捕的继续清过去！"), ifAlive: ["u14-west"] },
        { ...say("laobai", "韦斯特已经毙命！立刻控制整座酒馆收缴武器，门口放枪的一律缴械，楼内拒捕的继续清干净！"), ifDead: ["u14-west"] },
      ] },
    { id: "evt-14-E6", trigger: "capture", coord: ax(2, 9),
      surrenderUnitUids: ["u14-jeff", "gang14-4", "gang14-5"],
      dialogues: [
        { ...say("laobai", "安全屋拿下了，杰夫成功被捕！武器和通信设备全收走，死死看住这俘虏，别让他再发半句号令！"), ifAlive: ["u14-jeff"] },
        { ...say("laobai", "杰夫已经打死了，安全屋归咱们控制！剩下打手全缴械，赃物就地封存，快继续搜找被囚的居民！"), ifDead: ["u14-jeff"] },
      ] },
    { id: "evt-14-E7", trigger: "capture", coord: ax(9, 7),
      surrenderUnitUids: ["gang14-6", "gang14-7"],
      dialogues: [say("banshou", "迪恩帮据点已经控制住了！丢下枪投降的打手全部收拢，立刻押往封锁线那头逐一甄别！")] },
    { id: "evt-14-E8", trigger: "capture", coord: ax(10, 9),
      surrenderUnitUids: ["gang14-8", "gang14-9"],
      dialogues: [say("banshou", "毒药帮据点拿下了，肯投降的就地缴械！仔细搜查人口买卖线索，绝不能把普通居民算成帮众！")] },
    { id: "evt-14-E9", trigger: "capture", coord: ax(7, 6),
      dialogues: [say("banshou", "地下囚室里的九十七人已经交接完毕！优先救助再做询问，让孩子和平民尽快撤出交火区！")] },
  ],
};
