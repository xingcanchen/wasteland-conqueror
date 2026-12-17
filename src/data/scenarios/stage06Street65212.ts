import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

const brushes: GridBrush[] = [
  site(7, 1, "68号街第1道防线（施工中）", "alliance", true),
  site(9, 0, "68号街临时指挥所", "alliance", false, "ruins"),
  site(7, 5, "65号街阻击阵地", "alliance"),
  site(8, 4, "65号街钟楼（非母巢反攻关）", "mutants", false, "ruins"),
  site(5, 2, "后方楼顶迫击炮阵地", "alliance"),
  ...[2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13].map((col): GridBrush => ({ col, row: 5, terrain: "road" })),
  ...[2, 3, 4, 6, 7, 8, 9, 10].map((row): GridBrush => ({ col: 7, row, terrain: row >= 8 ? "ruins" : "road" })),
  ...[[5, 4], [6, 4], [5, 6], [6, 6], [8, 6], [9, 4], [9, 6], [10, 4]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "ruins" })),
  ...[[2, 4], [3, 4], [11, 4], [12, 4], [2, 6], [3, 6], [11, 6], [12, 6]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "mountain" })),
];

export const STAGE_06_65STREET_212: ScenarioDef = {
  ...blueprint212("all-06-65street-212"), width: 16, height: 11,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "清泉母巢变异体" },
  unlockedUnitIds: ["scavenger_militia", "graycoat_infantry", "mortar_squad"],
  unlockedEliteIds: [], allowedGeneralIds: ["quanshui", "zhandilao"],
  startingResources: { coins: 350, alloy: 75, tech: 15, respawnPoints: 10 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, (_col, row) => row <= 5 ? "alliance" : "mutants"),
  units: [
    u("u-06-quanshui", "graycoat_infantry", "alliance", 7, 5, "quanshui"),
    u("u-06-zhandilao", "graycoat_infantry", "alliance", 7, 6, "zhandilao"),
    u("u-06-b-squad", "graycoat_infantry", "alliance", 6, 4),
    u("u-06-c-squad", "graycoat_infantry", "alliance", 8, 6),
    u("u-06-mortar-1", "mortar_squad", "alliance", 5, 2),
    u("u-06-mortar-2", "mortar_squad", "alliance", 9, 2),
    u("u-06-defense", "scavenger_militia", "alliance", 7, 1),
    u("u-06-reserve", "scavenger_militia", "alliance", 7, 3),
    u("u-06-swarm-1", "crawler_swarm", "mutants", 7, 9),
    u("u-06-swarm-2", "crawler_swarm", "mutants", 6, 9),
    u("u-06-swarm-3", "crawler_swarm", "mutants", 8, 9),
  ],
  objectives: [
    { id: "obj-06-dawn", type: "survive", text: "撑至第12回合结束，68号街防线不得失守", targetCoords: [ax(7, 1)] },
    { id: "obj-06-crossing", type: "capture", text: "额外保住65号街交汇口", targetCoords: [ax(7, 5)], optional: true },
    { id: "obj-06-behemoth", type: "eliminate", text: "击倒第三波缝合巨兽", targetUnitUids: ["u-06-behemoth"], optional: true },
  ],
  introDialogues: [
    say("quanshui", "后方正赶修68号街防线，别让怪漏过去！我们需要坚守至少十二个小时。"),
    say("quanshui", "A班卡死交汇口清路拉铁丝网，B班左楼、C班右楼架火力点，迫击炮在后方楼顶支援。"),
    say("zhandilao", "稳！楼缝被混凝土块堵死了，大部队只能走高架交汇口，准备迎敌！"),
  ],
  victoryDialogues: [
    say("瓦努斯", "天亮了，浪潮在交汇口停顿下来，68号街第一道防线已修成六成……他们是真正的勇士。"),
    say("chuguang", "是的。65号街的勇士们用全员阵亡拖住了一夜，天亮后终于能凭68号街防线迎敌。"),
    say("quanshui", "【论坛】战地佬少吹自爆了，大伙刚叫它腐朽骑士，你那六颗手榴弹也就给人家刮了个痧！"),
  ],
  events: [
    { id: "evt-06-E1", trigger: "turn", turn: 2,
      difficultySpawns: { veteran: [u("u-06-v-e1-1", "crawler_swarm", "mutants", 5, 7), u("u-06-v-e1-2", "crawler_swarm", "mutants", 6, 8), u("u-06-v-e1-3", "crawler_swarm", "mutants", 9, 7), u("u-06-v-e1-4", "crawler_swarm", "mutants", 10, 8)], hardcore: [] },
      spawnUnits: [u("u-06-wave1-a", "crawler_swarm", "mutants", 5, 10), u("u-06-wave1-b", "crawler_swarm", "mutants", 7, 10), u("u-06-wave1-c", "crawler_swarm", "mutants", 9, 10)],
      dialogues: [
        say("zhandilao", "南边浓雾里刷出一大波啃食者！全堵在长菱高架主路上，重机枪跟迫击炮赶紧洗地！"),
        say("quanshui", "这批啃食者试探十分钟就停了阵脚……有什么东西在指挥它们，稳住交汇口，防下一波猛攻！"),
      ] },
    { id: "evt-06-E2", trigger: "turn", turn: 3,
      difficultySpawns: { veteran: [u("u-06-v-e2-1", "crawler_swarm", "mutants", 4, 6), u("u-06-v-e2-2", "crawler_swarm", "mutants", 10, 6), u("u-06-v-e2-3", "crawler_swarm", "mutants", 5, 8), u("u-06-v-e2-4", "crawler_swarm", "mutants", 10, 9)], hardcore: [] },
      spawnUnits: [u("u-06-wave2-a", "crawler_swarm", "mutants", 5, 9, undefined, 1, 3), u("u-06-wave2-b", "crawler_swarm", "mutants", 9, 9),
        // 屠夫（投掷殉爆者的大型变异体）原著无对应 id，按简报用老练的 crawler_swarm 代替
        u("u-06-butcher", "crawler_swarm", "mutants", 9, 8, undefined, 1, 3)],
      bombard: { coords: [ax(6, 4), ax(8, 6)], damage: 30, targetFactions: ["alliance"] },
      dialogues: [
        say("zhandilao", "卧槽，浓雾里飞来十几坨自爆怪！对面把殉爆者当手榴弹扔了吗？！快散开别扎堆！"),
        say("quanshui", "是后排高血量的胖子在扔怪！B班用20毫米高爆弹点杀，其他人清掉扑上来的啃食者！"),
      ] },
    { id: "evt-06-E3", trigger: "turn", turn: 5,
      spawnUnits: [u("u-06-ammo-runners", "scavenger_militia", "alliance", 8, 3)],
      dialogues: [
        say("白银之手", "泉水老哥，68号街全部弹药库存都扛来了！我们二十个新人刚赶到，你挑人补位吧！"),
        say("quanshui", "干得漂亮！弹药分下去补满火力，留下五个新人从北面跟进交汇口补位防线！"),
      ] },
    { id: "evt-06-E4", trigger: "turn", turn: 6,
      difficultySpawns: { veteran: [u("u-06-v-e4-1", "crawler_swarm", "mutants", 5, 6), u("u-06-v-e4-2", "crawler_swarm", "mutants", 9, 6), u("u-06-v-e4-3", "crawler_swarm", "mutants", 4, 8), u("u-06-v-e4-4", "crawler_swarm", "mutants", 10, 10)], hardcore: [u("u-06-h-e4-1", "crawler_swarm", "mutants", 3, 8)] },
      spawnUnits: [u("u-06-behemoth", "stitched_behemoth", "mutants", 7, 8), u("u-06-wave3-a", "crawler_swarm", "mutants", 6, 10), u("u-06-wave3-b", "crawler_swarm", "mutants", 8, 10)],
      dialogues: [
        say("zhandilao", "五层楼高的血肉巨兽从高架南边逼近了！肚子还在往外吐啃食者，打头根本不管用！"),
        say("quanshui", "各小队注意，Boss出现！别打头，37毫米反坦克步枪集火它的左腿，先把它放倒！"),
      ] },
    { id: "evt-06-E5", trigger: "turn", turn: 7,
      bombard: { coords: [ax(7, 6), ax(6, 7), ax(7, 7), ax(8, 7), ax(7, 8), ax(6, 9), ax(7, 9), ax(8, 9)], damage: 600, targetFactions: ["mutants"], targetUnitUids: ["u-06-behemoth"] }, // 原著第269章燃烧弹把缝合巨兽烧死
      dialogues: [
        say("quanshui", "迫击炮打出白磷照明弹了！快看天上，两架飞机扔下十二枚燃烧弹，巨兽后面整条街着火了！"),
        say("chuguang", "总算是赶上了。巨石城民兵团的燃烧弹已吞没巨兽，前线趁火势清理高架南段残敌。"),
      ] },
    { id: "evt-06-E6", trigger: "turn", turn: 9,
      difficultySpawns: { veteran: [u("u-06-v-e6-1", "crawler_swarm", "mutants", 4, 9), u("u-06-v-e6-2", "crawler_swarm", "mutants", 5, 9), u("u-06-v-e6-3", "crawler_swarm", "mutants", 11, 10), u("u-06-v-e6-4", "crawler_swarm", "mutants", 12, 10)], hardcore: [] },
      // 腐朽骑士（被黏菌吞没的旧动力装甲）原著无对应 id，用残血 stitched_behemoth 代替；侧翼爬行者借用 crawler_swarm。
      spawnUnits: [u("u-06-rotten-knight", "stitched_behemoth", "mutants", 8, 8, undefined, 0.8), u("u-06-crawler-left", "crawler_swarm", "mutants", 4, 5, undefined, 1, 3), u("u-06-crawler-right", "crawler_swarm", "mutants", 10, 5, undefined, 1, 3)],
      dialogues: [
        say("quanshui", "不好，两侧楼房同时爬满爬行者！B班、C班立刻回防楼内通道，别让侧面被包抄！"),
        say("zhandilao", "火光里冲出个被黏菌吞没的动力装甲！我拿工兵铲顶不住，拉响这六颗手榴弹跟它换了！"),
        say("quanshui", "战地佬没换掉它！连37毫米穿甲弹都打不穿那怪物，全连卡死北面缺口，死守68号街方向！"),
      ] },
    { id: "evt-06-E7", trigger: "turn", turn: 10,
      bombard: { coords: [ax(7, 5), ax(7, 6), ax(8, 6)], damage: 100, targetFactions: ["mutants"], firedBy: ["u-06-mortar-1", "u-06-mortar-2"] },
      dialogues: [
        say("quanshui", "浓雾里走出个三米高的触须怪物，全场的怪都在听它指挥！交汇口彻底被围死了……"),
        say("女皇", "……拥抱进化吧，踏过这片交汇口，便是净化。"),
        { ...say("quanshui", "炮兵组……向我的位置开炮！把这只司令拖死在交汇口，给68号街争取最后两小时！"), ifAnyAlive: ["u-06-mortar-1", "u-06-mortar-2"] },
      ] },
    { id: "evt-06-E8", trigger: "turn", turn: 12,
      dialogues: [
        say("quanshui", "最后一个钟头了！弹药见底就上刺刀，天一亮，68号街防线就能顶上来！"),
      ] },
  ],
};
