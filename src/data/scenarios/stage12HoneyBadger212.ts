import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

const retreat = ["retreat-12-1", "retreat-12-2", "retreat-12-3", "retreat-12-4"];
const rearguard = Array.from({ length: 6 }, (_, i) => `honey-rearguard-${i}`);
const bist = ["bist-garrison-1", "bist-garrison-2", "bist-garrison-3"];
const brushes: GridBrush[] = [
  site(3, 10, "骷髅追击进场区", "alliance"), site(11, 10, "三号绿洲南侧", "alliance", true),
  site(4, 6, "撤退纵队截击区", "legion", true),
  site(10, 6, "蜜獾城合金河堤入口", "falcon", true),
  site(11, 5, "蜜獾城主府", "falcon", true), site(12, 5, "蜜獾王宫", "falcon"),
  site(10, 5, "蜜獾城粮仓", "falcon", true),
  site(5, 3, "比斯特东南反坦克桩", "falcon", true),
  site(4, 2, "比斯特物流中心", "falcon", true), site(3, 2, "比斯特机场", "falcon"),
  ...[[3, 8], [4, 7], [5, 4], [6, 3], [3, 0]].map(([col, row]): GridBrush => ({ col, row, terrain: "road", supplyRoad: true })),
];

export const STAGE_12_HONEYBADGER_212: ScenarioDef = {
  ...blueprint212("all-12-honeybadger-212"), width: 16, height: 11, maxTurns: 8,
  hostileFactions: ["legion", "falcon"],
  // 亚德的复国军直取蜜獾城主府，雄狮部队接管俘虏后攻比斯特反坦克桩，都由友军 AI 带
  alliesLabel: "蜜獾复国军",
  // 483、487：纵队及城郊旧部有限重整；比斯特从不开生产。
  enemyProduction: [
    { faction: "legion", unitIds: ["legion_clone", "graycoat_infantry"], startingFunds: { coins: 100, alloy: 10 }, maxAlive: 10, maxProduced: 4, untilTurn: 5 },
  ],
  unlockedUnitIds: ["alliance_tank_2", "exo_infantry"], unlockedEliteIds: ["death_corps_guard"],
  allowedGeneralIds: ["moles", "bianyuan"],
  startingResources: { coins: 300, alloy: 100, tech: 100, respawnPoints: 8 },
  tiles: buildScenarioGrid(16, 11, "alliance", "falcon", brushes, (col, row) => row >= 9 ? "alliance" : col < 8 && row >= 4 ? "legion" : "falcon")
    .map(t => t.label === "蜜獾城主府" || t.label === "蜜獾王宫" ? { ...t, cityLevel: 3 as const } : t.label === "比斯特物流中心" ? { ...t, cityLevel: 2 as const } : t),
  units: [
    u("moles-12", "alliance_tank_2", "alliance", 3, 10, "moles"), u("tank-12-b", "alliance_tank_2b", "alliance", 4, 10),
    u("grenadier-12", "exo_infantry", "alliance", 3, 9), u("truck-12", "armed_pickup", "alliance", 2, 9),
    u("bianyuan-12", "death_corps_guard", "alliance", 10, 10, "bianyuan"),
    u("death-12-1", "exo_infantry", "alliance", 9, 10), u("death-12-2", "exo_infantry", "alliance", 10, 9),
    { ...u("yade-12", "honeybadger_restoration", "allies", 11, 9, "yade"), aiOrder: { kind: "attack", target: ax(11, 5) } },
    { ...u("honey-12-1", "honeybadger_restoration", "allies", 12, 10), aiOrder: { kind: "attack", target: ax(11, 5) } },
    u("relief-12", "graycoat_infantry", "alliance", 13, 10),
    u("retreat-12-1", "legion_clone", "legion", 4, 7), u("retreat-12-2", "graycoat_infantry", "legion", 5, 6),
    ...[[9, 7], [11, 7], [12, 8], [10, 6], [11, 5], [12, 6]].map(([col, row], i) => ({ ...u(rearguard[i], "falcon_infantry", "falcon", col, row), anchor: { ...ax(col, row), radius: 1 } })),
    ...[[5, 3], [4, 2], [3, 2]].map(([col, row], i) => ({ ...u(bist[i], "falcon_infantry", "falcon", col, row), anchor: { ...ax(col, row), radius: 0 } })),
  ],
  difficultyUnits: {
    veteran: [
      u("v-12-1", "graycoat_infantry", "legion", 6, 6),
      u("v-12-2", "legion_clone", "legion", 5, 7),
      u("v-12-3", "falcon_infantry", "falcon", 9, 6),
      { ...u("v-12-t0", "falcon_infantry", "falcon", 10, 7, undefined, 1, 3), anchor: { ...ax(10, 7), radius: 0 } },
      { ...u("v-12-t1", "falcon_infantry", "falcon", 12, 5, undefined, 1, 3), anchor: { ...ax(12, 5), radius: 0 } },
      { ...u("v-12-t2", "falcon_infantry", "falcon", 11, 6, undefined, 1, 3), anchor: { ...ax(11, 6), radius: 0 } },
      { ...u("rl12-0", "falcon_infantry", "falcon", 4, 4, undefined, 1, 3), anchor: { ...ax(4, 4), radius: 2 }, morale: "high" },
      { ...u("rl12-1", "falcon_infantry", "falcon", 5, 4, undefined, 1, 3), anchor: { ...ax(5, 4), radius: 2 }, morale: "high" },
      { ...u("rl12-2", "falcon_infantry", "falcon", 3, 4, undefined, 1, 3), anchor: { ...ax(3, 4), radius: 2 }, morale: "high" },
      { ...u("rl12-3", "falcon_infantry", "falcon", 6, 4, undefined, 1, 3), anchor: { ...ax(6, 4), radius: 2 }, morale: "high" },
      { ...u("rl12-4", "falcon_infantry", "falcon", 3, 3, undefined, 1, 3), anchor: { ...ax(3, 3), radius: 2 }, morale: "high" },
      { ...u("rl12-5", "falcon_infantry", "falcon", 4, 3, undefined, 1, 3), anchor: { ...ax(4, 3), radius: 2 }, morale: "high" },
      { ...u("rl12-6", "falcon_infantry", "falcon", 5, 2, undefined, 1, 3), anchor: { ...ax(5, 2), radius: 2 }, morale: "high" },
      { ...u("rl12-7", "falcon_infantry", "falcon", 6, 2, undefined, 1, 3), anchor: { ...ax(6, 2), radius: 2 }, morale: "high" },
      { ...u("rl12-8", "falcon_infantry", "falcon", 2, 4, undefined, 1, 3), anchor: { ...ax(2, 4), radius: 2 }, morale: "high" },
      { ...u("rl12-12", "falcon_infantry", "falcon", 8, 4, undefined, 1, 3), anchor: { ...ax(8, 4), radius: 2 }, morale: "high" },
      { ...u("rl12-13", "falcon_infantry", "falcon", 9, 4, undefined, 1, 3), anchor: { ...ax(9, 4), radius: 2 }, morale: "high" },
      { ...u("rl12-14", "falcon_infantry", "falcon", 10, 4, undefined, 1, 3), anchor: { ...ax(10, 4), radius: 2 }, morale: "high" },
      { ...u("rl12-15", "falcon_infantry", "falcon", 11, 4, undefined, 1, 3), anchor: { ...ax(11, 4), radius: 2 }, morale: "high" },
      { ...u("rl12-16", "falcon_infantry", "falcon", 12, 4, undefined, 1, 3), anchor: { ...ax(12, 4), radius: 2 }, morale: "high" },
      { ...u("finish12-0", "falcon_infantry", "falcon", 7, 4, undefined, 1, 3), anchor: { ...ax(7, 4), radius: 1 }, morale: "high" },
    ],
    // 纵队前卫：守在截击区北面的公路上，不随纵队投降（第 1 回合就截断纵队时，第 2 回合的纵队尾巴不再开来）
    veteranOnly: [
      { ...u("vo-12-escort-1", "legion_clone", "legion", 4, 5), anchor: { ...ax(4, 5), radius: 1 } },
      { ...u("vo-12-escort-2", "graycoat_infantry", "legion", 3, 5), anchor: { ...ax(3, 5), radius: 1 } },
      { ...u("vo-12-escort-3", "graycoat_infantry", "legion", 7, 6), anchor: { ...ax(7, 6), radius: 1 } },
    ],
    hardcore: [
      { ...u("h-12-escort-1", "legion_clone", "legion", 4, 5, undefined, 1, 2), anchor: { ...ax(4, 5), radius: 0 } },
      { ...u("h-12-escort-2", "graycoat_infantry", "legion", 3, 5, undefined, 1, 2), anchor: { ...ax(3, 5), radius: 0 } },
      { ...u("h-12-escort-3", "legion_clone", "legion", 7, 6, undefined, 1, 2), anchor: { ...ax(7, 6), radius: 0 } },
      { ...u("h-12-escort-4", "graycoat_infantry", "legion", 2, 5, undefined, 1, 2), anchor: { ...ax(2, 5), radius: 0 } },
      { ...u("h-12-escort-5", "graycoat_infantry", "legion", 8, 5, undefined, 1, 2), anchor: { ...ax(8, 5), radius: 1 } },
    ],
  },
  objectives: [
    { id: "retreat-12", type: "capture", text: "截断撤退公路", targetCoords: [ax(4, 6)] },
    { id: "levee-12", type: "capture", text: "控制入口，制止毁堤", targetCoords: [ax(10, 6)] },
    { id: "city-12", type: "capture", text: "收复蜜獾城主府与粮仓", targetCoords: [ax(11, 5), ax(10, 5)] },
    { id: "bist-12", type: "capture", text: "接收比斯特物流枢纽", targetCoords: [ax(5, 3), ax(4, 2)] },
  ],
  introDialogues: [say("moles", "兵分两路开拔！骷髅全力追击，去截住敌军撤退纵队；死亡兵团跟亚德直取蜜獾城，咱们分头抢功！"), say("chuguang", "老白另有北部救援任务，不在这一线。第一兵团负责接管俘虏，并护好随行的救济人员。")],
  victoryDialogues: [say("moles", "比斯特的通行番号、路线图和补给资料全搞到手了！这下咱们往里推进总算有门路了！"), say("chuguang", "蜜獾城已收复，比斯特本地守军也已受降。但猎鹰其余部队仍是敌军，全军立刻准备下一战。")],
  events: [
    { id: "evt-12-E1", trigger: "turn", turn: 2, unlessEventIds: ["evt-12-E2"],
      spawnUnits: [u("retreat-12-3", "legion_clone", "legion", 5, 5), u("retreat-12-4", "graycoat_infantry", "legion", 6, 5)],
      difficultySpawns: {
        veteran: [
          u("v-retreat-12", "legion_clone", "legion", 7, 5),
        ],
        hardcore: [],
      },
      dialogues: [say("moles", "穿山甲给的撤退路线分毫不差！卡车纵队刚窜到公路中段，全团给我包上去，先截死护卫！") ] },
    { id: "evt-12-E2", trigger: "capture", coord: ax(4, 6), surrenderUnitUids: retreat,
      spawnUnits: [{ ...u("lion-12", "lion_regulars", "allies", 1, 7), aiOrder: { kind: "attack", target: ax(5, 3) } }],
      dialogues: [say("moles", "纵队全溃了，丢枪投降的交给雄狮友军看着！剩下的卡车和残骸顺着公路挨个清点，别漏了！") ] },
    { id: "evt-12-E3", trigger: "turn", turn: 4,
      bombard: { coords: [ax(9, 7), ax(11, 7), ax(12, 8)], damage: 65, targetFactions: ["falcon"] },
      dialogues: [say("bianyuan", "W-2正引导钢铁之心轰击城郊碉堡！火力看准了别砸坏合金河堤，地面部队抓紧跟上去！") ] },
    { id: "evt-12-E4", trigger: "capture", coord: ax(10, 6), surrenderUnitUids: ["honey-rearguard-3"],
      dialogues: [say("bianyuan", "合金河堤入口控住了，安炸药的家伙也被按住缴了械！快把装药拆掉，让复国军升起王旗！") ] },
    { id: "evt-12-E5", trigger: "capture", coord: ax(11, 5), surrenderUnitUids: [...rearguard, "v-12-3", "v-12-t0", "v-12-t1", "v-12-t2", "rl12-12", "rl12-13", "rl12-14", "rl12-15", "rl12-16", "finish12-0"],
      dialogues: [say("bianyuan", "断后守军残部全缴械押走了。可惜总督早跑没影了，就截着个管账的仆人，把文件交了出来。"), say("yade", "复国军进驻王宫，立刻清点粮仓！记住咱们不是占领军，别惊扰城里居民，先恢复秩序！") ] },
    { id: "evt-12-E6", trigger: "capture", coord: ax(10, 5),
      dialogues: [say("特蕾莎", "流民也在等着口粮救命！这批配给是早就批准过的，请别拦着，让救济人员继续发放！"), say("yade", "军粮和救济粮必须一起核算清楚！亲卫先维持好现场秩序，我们当面谈出个双方都能执行的方案。"), say("bianyuan", "都把枪口压下来！第一兵团护好民事人员，两边都是自己人，可千万别为分粮吵成擦枪走火！") ] },
    { id: "evt-12-E7", trigger: "capture", coord: ax(5, 3),
      bombard: { coords: [ax(6, 3)], damage: 40, targetFactions: ["falcon"] }, surrenderUnitUids: [...bist, "rl12-0", "rl12-1", "rl12-2", "rl12-3", "rl12-4", "rl12-5", "rl12-6", "rl12-7", "rl12-8"],
      dialogues: [say("moles", "听说这帮人接到死守十五天的死命令？骷髅兵团先轰一轮炮试探试探，看他们到底还打不打！"),
        { ...say("威德利尔", "住手！别再开炮了！白衬衣这就挂出去，我们三百守军全部缴械，劳工也立刻放走！"), ifAlive: ["bist-garrison-2"] },
        { ...say("moles", "镇长带的那队守军已经被击溃了！其余本地守军也全部缴械，那些劳工这就解除征用！"), ifDead: ["bist-garrison-2"] } ] },
  ],
};
