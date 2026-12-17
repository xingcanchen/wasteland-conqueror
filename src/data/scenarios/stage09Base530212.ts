import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 沙丘山体仅用于边缘布景，反斜面火力点另用可通行plains；军事掩体一律city/ruins。
const brushes: GridBrush[] = [
  site(12, 1, "虎鲸运输着陆点（已返航）", "alliance", false, "ruins"),
  site(8, 2, "北侧沙丘反斜面火力点", "alliance", false, "plains"),
  site(11, 3, "东北角机枪防线", "legion", false, "ruins"),
  site(10, 4, "装甲车库（坦克未发动）", "legion", true),
  site(8, 5, "指挥所与防炮掩体", "legion", true),
  site(7, 6, "军火库与后勤仓库", "legion", true),
  site(6, 3, "通讯中继塔", "legion", false, "ruins"),
  site(7, 4, "迫击炮避弹坑", "legion", false, "ruins"),
  site(12, 4, "灰皮变种人分营", "legion", false, "ruins"),
  site(8, 7, "南侧机枪堡垒", "legion"),
  site(8, 10, "复国军反斜面战壕", "alliance", true, "ruins"),
  ...[[0, 0], [1, 0], [0, 1], [6, 1], [7, 1], [14, 0], [15, 0], [5, 10], [11, 10]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "mountain" })),
  ...[[8, 3], [9, 3], [9, 4], [9, 5], [9, 6], [8, 8], [8, 9]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "road", supplyRoad: true })),
];

export const STAGE_09_530BASE_212: ScenarioDef = {
  ...blueprint212("all-09-530base-212"), width: 16, height: 11,
  hostileFactions: ["legion"],
  // 南面的蜜獾复国军由友军 AI 带：亚德领两队步兵反冲南侧机枪堡垒，土炮留守战壕
  alliesLabel: "蜜獾复国军",
  enemyProduction: [{ faction: "legion", unitIds: ["graycoat_infantry","mortar_squad"],
    startingFunds: { coins: 330, alloy: 90 }, incomeMultiplier: 1, maxAlive: 22, maxProduced: 10 }],
  unlockedUnitIds: ["scavenger_militia", "graycoat_infantry", "exo_infantry", "mortar_squad"],
  unlockedEliteIds: ["death_corps_guard"], allowedGeneralIds: ["bianyuan"],
  startingResources: { coins: 460, alloy: 150, tech: 100, respawnPoints: 10 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "alliance", "legion", brushes, (_col, row) => row <= 2 || row >= 9 ? "alliance" : "legion"),
  difficultyUnits: {
    veteran: [
      u("u-09-v-1", "graycoat_infantry", "legion", 9, 4),
      u("u-09-v-2", "mortar_squad", "legion", 9, 5),
      u("rs9-0", "graycoat_infantry", "legion", 8, 6, undefined, 1, 2),
      u("rs9-1", "graycoat_infantry", "legion", 7, 5, undefined, 1, 2),
    ],
    hardcore: [],
  },
  units: [
    u("u-09-bianyuan", "death_corps_guard", "alliance", 12, 1, "bianyuan"),
    u("u-09-a-team", "exo_infantry", "alliance", 11, 2),
    u("u-09-b-team", "exo_infantry", "alliance", 10, 2),
    u("u-09-c-team", "exo_infantry", "alliance", 8, 2),
    u("u-09-support", "mortar_squad", "alliance", 9, 1),
    u("u-09-d-team", "graycoat_infantry", "alliance", 11, 1),
    { ...u("u-09-restoration-1", "honeybadger_restoration", "allies", 8, 10, "yade"), aiOrder: { kind: "attack", target: ax(8, 7) } },
    { ...u("u-09-restoration-2", "honeybadger_restoration", "allies", 7, 9), aiOrder: { kind: "attack", target: ax(8, 7) } },
    { ...u("u-09-gas-mortar", "mortar_squad", "allies", 7, 10), anchor: { ...ax(8, 10), radius: 1 } },
    u("u-09-piman", "graycoat_infantry", "legion", 8, 5),
    u("u-09-garage-crew", "graycoat_infantry", "legion", 10, 4),
    u("u-09-warehouse", "graycoat_infantry", "legion", 7, 6),
    u("u-09-northeast", "graycoat_infantry", "legion", 11, 3),
    u("u-09-mortar-1", "mortar_squad", "legion", 7, 4),
    u("u-09-mortar-2", "mortar_squad", "legion", 6, 4),
    u("u-09-radio", "graycoat_infantry", "legion", 6, 3),
    // 无灰皮雇佣兵id，借raider_mob数值；仍属军团盟军，不借用犀牛/黏菌异种。
    u("u-09-mercenaries", "raider_mob", "legion", 12, 4, undefined, 1, 3),
    u("u-09-south-guns", "graycoat_infantry", "legion", 8, 7),
    u("u-09-sortie", "graycoat_infantry", "legion", 8, 8),
    u("u-09-weasel", "hyena_apc", "legion", 9, 8),
  ],
  objectives: [
    { id: "obj-09-base", type: "capture", text: "攻占指挥所、车库和后勤军火库，搬空530基地", targetCoords: [ax(8, 5), ax(10, 4), ax(7, 6)] },
    { id: "obj-09-restoration", type: "capture", text: "保持复国军南侧战壕，接应南北夹击", targetCoords: [ax(8, 10)] },
    { id: "obj-09-sortie", type: "eliminate", text: "拿下南侧机枪堡垒之前，歼灭出营百人队和黄鼠狼侦察车（挂了白旗的不算）", targetUnitUids: ["u-09-sortie", "u-09-weasel"], optional: true },
  ],
  introDialogues: [
    say("chuguang", "据战地佬探明，530基地是敌前线弹药库。十二架虎鲸放人即返航，天亮前必须拿下。"),
    say("工地少年与砖", "老大，咱们咋不直接跳到敌人头顶开怪？非得在沙丘背后卸车再蹬三轮摸过去？"),
    say("bianyuan", "跳伞可还行，你想被地上的机枪当鸟打吗？A队随我突东北角，直扑指挥所！"),
    say("bianyuan", "C队占北侧沙丘架火力，主力抢先夺下车库和军火库，好和南面复国军夹击！"),
  ],
  victoryDialogues: [
    say("griffin", "151哨所报530成废墟，疑似EMP！取消“雷霆”攻势，前线指挥部彻查内鬼！"),
    say("zhandilao", "我在指挥部食堂听科尔威说530没了差点呛着！老大，下次至少等我走远点儿再炸！"),
    { ...say("chuguang", "此战拔了敌北线后勤支点，审讯皮曼已揭开“雷霆”计划，接下来盯紧9号绿洲南面。"), ifAlive: ["u-09-piman"] },
    { ...say("chuguang", "此战拔了敌北线后勤支点，指挥所文件里翻出了“雷霆”计划，接下来盯紧9号绿洲南面。"), ifDead: ["u-09-piman"] },
  ],
  events: [
    { id: "evt-09-E1", trigger: "turn", turn: 1,
      dialogues: [
        say("亚德·蜜獾", "五发土炮刚响，敌军带“黄鼠狼”扑过来了！联盟怎么没动静？南面战壕危急！"),
        say("bianyuan", "卧槽，复国军提前一小时开火暴露了！各队听令，启动C号方案，全速强攻！"),
        say("bianyuan", "先别管南面，主力赶紧撕开东北角沙袋防线，把敌军兵力拉回来保住复国军战壕！"),
      ] },
    { id: "evt-09-E2", trigger: "turn", turn: 2,
      bombard: { coords: [ax(7, 4), ax(6, 4), ax(6, 3)], damage: 400, targetFactions: ["legion"] },
      dialogues: [
        say("负债大眼", "海鸥进场！两发导弹已端掉迫击炮阵地，再补一发EMP直接瘫痪他们通讯塔！"),
        say("皮曼", "这里是530军事基地，我们遭遇空袭！该死，无线电全是杂音，空指部快回话！"),
        say("bianyuan", "对面断网变瞎子，空指部不会来救了！趁敌军士气大跌，立刻向车库与内圈推进！"),
      ] },
    { id: "evt-09-E3", trigger: "turn", turn: 3,
      bombard: { coords: [ax(10, 4), ax(11, 3)], damage: 180, targetFactions: ["legion"] },
      dialogues: [
        say("负债大眼", "白磷弹命中车库和东北角机枪位！乘员几乎全灭，五十多辆坦克一辆也开不动！"),
        say("bianyuan", "干得漂亮！B队立刻扑向车库占领格位，绝不能给残敌留半点发动征服者十号的机会！"),
      ] },
    { id: "evt-09-E4", trigger: "turn", turn: 4,
      spawnUnits: [u("u-09-merc-counter-1", "raider_mob", "legion", 13, 4, undefined, 1, 3), u("u-09-merc-counter-2", "raider_mob", "legion", 12, 5, undefined, 1, 3)],
      dialogues: [
        say("工地少年与砖", "东北角刚拿下，旁边分营冲出一群灰黑变种人！打中还能愈合，快集火轰碎他们脑袋！"),
        say("滚筒洗头机", "C队在北侧沙丘架好重机枪和37毫米重骑枪了，别跟巨魔硬扛——开火！"),
        say("bianyuan", "把变种人引进C队交叉火力点杀，大部队别停，继续向指挥所和军火库压进！"),
      ] },
    { id: "evt-09-E5", trigger: "turn", turn: 5,
      dialogues: [
        say("负债大眼", "海鸥导弹和机炮弹药打光返航了！别慌，地狱犬和蝴蝶刀无人机已接替掩护推进！"),
        say("bianyuan", "地狱犬火力堪比装甲车，推它们顶在最前面炸掩体，掩护队伍夺取南侧阵地！"),
      ] },
    { id: "evt-09-E6", trigger: "capture", coord: ax(8, 7),
      surrenderUnitUids: ["u-09-weasel"],
      dialogues: [
        { ...say("bianyuan", "D、F队已调转南侧重机枪猛扫敌方卡车！那辆黄鼠狼被RPG打瘫，居然挂白旗了！"), ifAlive: ["u-09-weasel"] },
        { ...say("bianyuan", "D、F队已调转南侧重机枪猛扫敌方卡车，南侧阵地拿下了！"), ifDead: ["u-09-weasel"] },
        say("亚德·蜜獾", "干得好！复国军百人队跟我从南面战壕反冲锋，前后夹击吃掉这伙出营敌军！"),
        say("bianyuan", "南线敌军就快清光了，主力马上向中央指挥所和混凝土防炮掩体合围，活捉敌将！"),
      ] },
    { id: "evt-09-E7", trigger: "capture", coord: ax(8, 5),
      surrenderUnitUids: ["u-09-piman"],
      dialogues: [
        say("工地少年与砖", "震撼弹开路冲进防炮掩体了！后勤官安东尼特刚想自尽，被我用工兵铲一把拦下！"),
        { ...say("皮曼", "别开枪，我是基地守军指挥官皮曼。通讯全断、防线也破了……我投降。"), ifAlive: ["u-09-piman"] },
        { ...say("bianyuan", "看好皮曼和安东尼特，立刻收缴指挥所文件，还没拿下的军火库和仓库赶紧清场！"), ifAlive: ["u-09-piman"] },
        { ...say("bianyuan", "看好安东尼特，立刻收缴指挥所文件，还没拿下的军火库和仓库赶紧清场！"), ifDead: ["u-09-piman"] },
      ] },
    { id: "evt-09-E8", trigger: "capture", coord: ax(7, 6),
      dialogues: [
        say("亚德·蜜獾", "多谢相助！信使让我们把表调成“联盟时区”，可不知怎么竟提前了一小时开火……"),
        say("bianyuan", "就当是误会吧。缴获归你们，带不走的征服者坦克务必毁掉，我们带人证物证北上。"),
        say("亚德·蜜獾", "这四百多俘虏就交给我们吧——我们需要用这些人，交换我们的同胞。"),
      ] },
  ],
};
