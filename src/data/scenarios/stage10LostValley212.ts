import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 445—446：战役压缩图；机场、西线不是等距战术战场。
// 东侧的徘徊者伏击、轻坦诱饵和云蜓空袭是 443~444 章，在“铁与血的碰撞 · 徘徊者”一关；这里从 H-55 起飞时被击中开始。
const camp = ["mcclen-10", "adjutant-10", "camp-10-1", "camp-10-2", "west-10-1", "west-10-2", "south-10"];
const brushes: GridBrush[] = [
  site(0, 5, "佩特拉方向", "alliance", true),
  site(8, 2, "失落谷机场跑道", "falcon", true),
  site(8, 3, "麦克伦指挥所", "falcon", true),
  site(9, 3, "机场营地", "legion"),
  site(7, 7, "失落谷遗迹深坑", "falcon", true),
  ...[4, 5, 6, 7, 8, 9, 10, 11, 12].map((col): GridBrush => ({ col, row: 4, terrain: "road", supplyRoad: true })),
  ...[5, 6].map((row): GridBrush => ({ col: 7, row, terrain: "ruins", supplyRoad: true })),
  ...[[5, 7], [5, 8], [10, 0], [11, 0]].map(([col, row]): GridBrush => ({ col, row, terrain: "mountain" })),
];

export const STAGE_10_LOSTVALLEY_212: ScenarioDef = {
  ...blueprint212("all-10-lostvalley-212"), width: 16, height: 11, maxTurns: 11,
  hostileFactions: ["falcon", "legion"],
  // 驼峰王国的佩特拉守军（塞恩）坚守西线，胸甲骑兵随行白熊的车队，都由友军 AI 带
  alliesLabel: "驼峰王国",
  // 445：现有步兵有限重整，机场不制造坦克；投降前截止。
  enemyProduction: [
    { faction: "falcon", unitIds: ["falcon_infantry"], startingFunds: { coins: 60, alloy: 10 }, maxAlive: 13, maxProduced: 2, untilTurn: 4 },
    { faction: "legion", unitIds: ["graycoat_infantry"], startingFunds: { coins: 90, alloy: 15 }, maxAlive: 5, maxProduced: 1, untilTurn: 4 },
  ],
  unlockedUnitIds: ["exo_infantry", "alliance_tank_2"], unlockedEliteIds: [],
  allowedGeneralIds: ["moles", "sisi"],
  startingResources: { coins: 400, alloy: 160, tech: 80, respawnPoints: 8 },
  tiles: buildScenarioGrid(16, 11, "alliance", "falcon", brushes, (col, row) => row >= 8 || col <= 2 ? "alliance" : col >= 12 ? "legion" : "falcon"),
  units: [
    ...[
      u("saien-10", "camel_garrison", "allies", 1, 5, "saien"),
      u("petra-10-1", "camel_garrison", "allies", 1, 6), u("petra-10-2", "camel_garrison", "allies", 2, 6),
    ].map((g) => ({ ...g, anchor: { ...ax(0, 5), radius: 2 } })),
    ...[6, 7, 8, 9].map((col, i) => ({ ...u(`cavalry-10-${i}`, "petra_cuirassier", "allies", col, 8), aiOrder: { kind: "follow" as const } })),
    u("sisi-10", "armed_pickup", "alliance", 8, 9, "sisi"),
    u("moles-10", "alliance_tank_2", "alliance", 14, 9, "moles"),
    u("grenadier-10", "exo_infantry", "alliance", 13, 9),
    u("east-10-5a", "conqueror_5", "falcon", 12, 7), u("east-10-5b", "conqueror_5", "falcon", 15, 7),
    u("east-10-10", "conqueror_10", "falcon", 13, 6), u("east-10-11", "conqueror_11", "falcon", 15, 6),
    u("east-10-infantry", "falcon_infantry", "falcon", 12, 6),
    u("mcclen-10", "graycoat_infantry", "legion", 8, 3, "mcclen"),
    u("adjutant-10", "graycoat_infantry", "legion", 9, 3),
    u("camp-10-1", "falcon_infantry", "falcon", 8, 2), u("camp-10-2", "falcon_infantry", "falcon", 9, 2),
    u("west-10-1", "falcon_infantry", "falcon", 4, 5), u("west-10-2", "falcon_infantry", "falcon", 5, 4),
    u("south-10", "falcon_infantry", "falcon", 8, 5),
  ],
  difficultyUnits: {
    veteran: [
      u("v-10-1", "falcon_infantry", "falcon", 11, 6, undefined, 1, 3),
      u("v-10-3", "falcon_infantry", "falcon", 7, 3),
      { ...u("rt10-0", "falcon_infantry", "falcon", 9, 4, undefined, 1, 2), anchor: { ...ax(9, 4), radius: 1 } },
      { ...u("rf10-0", "falcon_infantry", "falcon", 7, 2), anchor: { ...ax(7, 2), radius: 0 } },
      { ...u("rf10-1", "falcon_infantry", "falcon", 10, 2), anchor: { ...ax(10, 2), radius: 0 } },
      { ...u("edge10-2", "falcon_infantry", "falcon", 8, 1, undefined, 1, 2), anchor: { ...ax(8, 1), radius: 1 } },
    ],
    // 只在老玩家档：玩家与友军能联手夹击后，补两队压营地与东线（硬核另有更高血量和造兵，不叠加这一组）
    veteranOnly: [
      { ...u("vo-10-1", "falcon_infantry", "falcon", 10, 3, undefined, 1, 3), anchor: { ...ax(10, 3), radius: 1 } },
      { ...u("vo-10-2", "conqueror_5", "falcon", 11, 5), anchor: { ...ax(11, 5), radius: 1 } },
      // (10,3) 那队在营地边上，随营地一起受降；(12,3) 这队属东线，不受降
      { ...u("vo-10-3", "falcon_infantry", "falcon", 12, 3, undefined, 1, 3), anchor: { ...ax(12, 3), radius: 1 } },
    ],
    hardcore: [
      u("h-10-1", "conqueror_5", "falcon", 11, 4),
      { ...u("h-10-2", "falcon_infantry", "falcon", 13, 4, undefined, 1, 3), anchor: { ...ax(13, 4), radius: 1 } },
    ],
  },
  objectives: [
    { id: "runway-10", type: "capture", text: "夺取跑道，切断核投送", targetCoords: [ax(8, 2)] },
    { id: "camp-10", type: "capture", text: "控制机场指挥所", targetCoords: [ax(8, 3)] },
    { id: "pit-10", type: "capture", text: "完成深坑送弹与撤离", targetCoords: [ax(7, 7)] },
  ],
  introDialogues: [say("chuguang", "核情报可能是诱饵，但不能赌。白熊从南侧入谷，先切断这座机场的投送能力。"), say("moles", "佩特拉主力在西线牵制着呢！骷髅从东侧进场，这波轮到咱们装甲开路了！"), say("sisi", "白熊走南线！先让骑兵一口气穿过火力带，再把核弹彻底送离人口中心！")],
  victoryDialogues: [
    { ...say("sisi", "卡车总算冲出深坑了！身后核爆还是炸了，好在车上的人都在，麦克伦也活捉带回来了！"), ifAlive: ["mcclen-10"] },
    { ...say("sisi", "卡车总算冲出深坑了！核爆还是没拦住，好在咱们跑出来了，只是麦克伦没能活着带回来。"), ifDead: ["mcclen-10"] },
    say("chuguang", "格里芬降半旗只是误报，别信。落羽如今只是失联，没见到人绝不算牺牲，继续搜寻！"),
  ],
  events: [
    // 444 的结局只用旁白衔接；445：云蜓最后一枚导弹掀翻了正在起飞的 H-55
    { id: "evt-10-E1", trigger: "turn", turn: 1,
      dialogues: [say("旁白", "徘徊者那一仗刚打完。佩刀战机击落云蜓，星河不入梦阵亡，落羽弹射后失联。"), say("sisi", "最后一弹掀翻了H-55，它飞不起来了！柯伦启动了延时引爆，人已经没了。") ] },
    // 445：失去机枪阵地和侦察车的掩护，营地南侧防线被佩特拉骑兵踏碎
    { id: "evt-10-E2", trigger: "turn", turn: 2,
      dialogues: [say("旁白", "失去了机枪阵地和侦察车的掩护，军团营地南侧的防线被佩特拉骑兵踏碎；骑兵把燃烧瓶扔进营帐，营地里一片火海。")] },
    // 445：维思德百夫长从西线分出一支扈从军杀回机场
    { id: "evt-10-E3", trigger: "turn", turn: 3,
      spawnUnits: [u("return-10-1", "falcon_infantry", "falcon", 6, 4)],
      difficultySpawns: {
        veteran: [
          u("v-return-10", "falcon_infantry", "falcon", 5, 3),
        ],
        hardcore: [],
      },
      dialogues: [say("旁白", "看到营地起火，维思德百夫长从西线分出一支千人扈从军，重新集结后杀回机场。")] },
    // 445：前面脱出伏击区的二号车赶到，一轮齐射打垮回援的扈从军
    { id: "evt-10-E4", trigger: "turn", turn: 3,
      spawnUnits: [u("skeleton-arrival-10-1", "alliance_tank_2", "alliance", 12, 4), u("skeleton-arrival-10-2", "alliance_tank_2", "alliance", 11, 3)],
      dialogues: [say("moles", "救星来了！前面脱出伏击区的十五辆二号车到了！先顶住西线回援队，再一口气向西救援！") ] },
    { id: "evt-10-E5", trigger: "capture", coord: ax(8, 3), surrenderUnitUids: [...camp.filter(id => id !== "mcclen-10" && id !== "adjutant-10"), "rt10-0", "rf10-0", "rf10-1", "edge10-2", "vo-10-1"],
      dialogues: [say("sisi", "机场营地全垮了，丢下枪的守军统统蹲一边别动！白熊快动手拆支架，把核弹运去深坑！") ] },
    // 先拿下机场指挥所、拆走核弹，才有送弹入坑；深坑先占也要等这一步。
    { id: "evt-10-E6", trigger: "capture", coord: ax(7, 7), afterEventIds: ["evt-10-E5"], surrenderUnitUids: ["mcclen-10", "adjutant-10"],
      dialogues: [
        { ...say("sisi", "麦克伦和副官在遗迹里投降了，快押上卡车！核弹已经送进深坑，所有人立刻往外撤！"), ifAlive: ["mcclen-10"] },
        { ...say("sisi", "麦克伦已经死在战火里了，把活着的俘虏带走！核弹已经送进深坑，所有人立刻撤离！"), ifDead: ["mcclen-10"] },
        say("旁白", "撤离卡车刚驶出深坑，核弹便在遗迹深坑内引爆；落羽遭到掩埋，生死尚未确认。"),
      ] },
  ],
};
