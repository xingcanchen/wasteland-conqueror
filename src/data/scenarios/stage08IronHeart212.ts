import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

const brushes: GridBrush[] = [
  site(14, 3, "79号避难所", "alliance", false, "shelter"),
  site(9, 1, "泉水前线指挥所", "alliance", false, "ruins"),
  site(2, 2, "落叶营地", "legion", true),
  site(4, 3, "钢铁之心锚地 · 航空陆战队营地", "legion", true),
  site(8, 7, "417号小镇医院", "alliance", true),
  site(11, 2, "瑞谷城区", "alliance", false, "ruins"),
  ...[[0, 0], [1, 0], [0, 1], [1, 1], [7, 0], [8, 0]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "mountain" })),
  ...[5, 6, 7, 8, 9, 10].map((col): GridBrush => ({ col, row: 3, terrain: "road", supplyRoad: true })),
  ...[4, 5, 6].map((row): GridBrush => ({ col: 8, row, terrain: "road", supplyRoad: true })),
  ...[[7, 7], [9, 7], [7, 8], [8, 8], [9, 8], [11, 5], [12, 4]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "ruins" })),
  ...Array.from({ length: 16 }, (_, col): GridBrush => ({ col, row: 9, terrain: "forest", owner: "alliance" })),
];

export const STAGE_08_IRONHEART_212: ScenarioDef = {
  ...blueprint212("all-08-ironheart-212"), width: 16, height: 11,
  hostileFactions: ["legion"],
  // 扈从军起义后由友军 AI 带，坚守落叶营地一带
  alliesLabel: "落叶营地扈从军",
  // Regular graycoats and auxiliary militia only; eight replacements cap.
  enemyProduction: [{ faction: "legion", unitIds: ["graycoat_infantry", "scavenger_militia"],
    startingFunds: { coins: 170, alloy: 30 }, incomeMultiplier: 1, maxAlive: 18, maxProduced: 8 }],
  unlockedUnitIds: ["scavenger_militia", "graycoat_infantry", "exo_infantry", "armed_pickup", "aa_quad_truck", "mortar_squad", "goblin_rocket", "howitzer_100mm", "mosquito_bomber", "glider_airborne"],
  unlockedEliteIds: ["death_corps_guard"],
  allowedGeneralIds: ["quanshui", "laobai", "yeshi", "fangchang", "kuangfeng", "moles", "chuguang", "bianyuan", "shaji", "sisi", "weiba"],
  startingResources: { coins: 520, alloy: 160, tech: 120, respawnPoints: 16 }, maxTurns: 14,
  tiles: buildScenarioGrid(16, 11, "alliance", "legion", brushes, (col, row) => col >= 11 || row >= 7 ? "alliance" : "legion"),
  difficultyUnits: {
    veteran: [
      { ...u("u-08-v-8", "scorpion_ifv", "legion", 5, 0), anchor: { ...ax(4, 3), radius: 3 } },
      { ...u("u-08-v-9", "scorpion_ifv", "legion", 3, 0), anchor: { ...ax(2, 2), radius: 2 } },
      { ...u("u-08-v-1", "scorpion_ifv", "legion", 3, 3, undefined, 1, 3), anchor: { ...ax(3, 3), radius: 0 } },
      { ...u("u-08-v-2", "scorpion_ifv", "legion", 4, 4, undefined, 1, 3), anchor: { ...ax(4, 4), radius: 0 } },
      { ...u("u-08-v-3", "exo_infantry", "legion", 2, 1, undefined, 1, 3), anchor: { ...ax(2, 1), radius: 0 } },
      { ...u("u-08-v-4", "scorpion_ifv", "legion", 1, 2, undefined, 1, 3), anchor: { ...ax(1, 2), radius: 0 } },
      { ...u("u-08-v-5", "graycoat_infantry", "legion", 3, 4), anchor: { ...ax(3, 4), radius: 1 } },
    ],
    hardcore: [],
    // 只在老玩家档：镇北两翼各一支机动部队压医院（硬核另有更高血量、科技和造兵，不再叠加）
    veteranOnly: [
      u("u-08-vo-1", "scorpion_ifv", "legion", 10, 4),
      u("u-08-vo-2", "exo_infantry", "legion", 5, 6),
    ],
  },
  units: [
    u("u-08-hospital", "graycoat_infantry", "alliance", 8, 7, undefined, 1, 3),
    u("u-08-town-left", "scavenger_militia", "alliance", 7, 8),
    u("u-08-town-right", "scavenger_militia", "alliance", 9, 8),
    u("u-08-quanshui", "graycoat_infantry", "alliance", 9, 1, "quanshui"),
    u("u-08-sisi", "armed_pickup", "alliance", 5, 9, "sisi"),
    u("u-08-weiba", "exo_infantry", "alliance", 11, 9, "weiba"),
    // 舰长只在过场对白出现，避免夺舰时把逃生的麦克伦一并变成我方将领。
    // 飞艇系泊在锚地上空，登舰前不参战
    { ...u("u-08-ironheart", "iron_heart_airship", "legion", 4, 2), dormant: true, dormantNote: "系泊在锚地上空 · 登舰夺下之前不参战" },
    { ...u("u-08-anchor-guard", "exo_infantry", "legion", 4, 3), anchor: { ...ax(4, 3), radius: 0 } },
    { ...u("u-08-camp-guard", "graycoat_infantry", "legion", 2, 2), anchor: { ...ax(2, 2), radius: 0 } },
    // 扈从军早被暗哨策反：起义前按兵不动，双方互不攻击
    { ...u("u-08-auxiliary-1", "scavenger_militia", "legion", 2, 3), dormant: true },
    { ...u("u-08-auxiliary-2", "scavenger_militia", "legion", 3, 2), dormant: true },
    u("u-08-leichier", "exo_infantry", "legion", 8, 5),
    u("u-08-scorpion-1", "scorpion_ifv", "legion", 7, 5),
    u("u-08-scorpion-2", "scorpion_ifv", "legion", 9, 5),
    u("u-08-hyena-1", "hyena_apc", "legion", 6, 6),
    u("u-08-hyena-2", "hyena_apc", "legion", 10, 6),
    u("u-08-marine-west", "exo_infantry", "legion", 6, 7),
    u("u-08-marine-east", "exo_infantry", "legion", 10, 7),
  ],
  objectives: [
    { id: "obj-08-anchor", type: "capture", text: "攻占锚地，钩索登舰夺取钢铁之心", targetCoords: [ax(4, 3)] },
    { id: "obj-08-camp", type: "capture", text: "攻破落叶营地、解放扈从军", targetCoords: [ax(2, 2)] },
    { id: "obj-08-hospital", type: "capture", text: "保住417号小镇医院", targetCoords: [ax(8, 7)] },
    { id: "obj-08-armor", type: "eliminate", text: "击败雷契尔及镇北装甲群", targetUnitUids: ["u-08-leichier", "u-08-scorpion-1", "u-08-scorpion-2"], optional: true },
  ],
  introDialogues: [
    say("quanshui", "七月暴雨正好开团，启动B方案‘鲸落’！混编队先死守417镇医院，撑到主力反攻。"),
    say("瓦努斯", "飞艇偏导护盾挡高速炮弹，别硬轰舰体；它弱点在腹部，必须占下锚泊点从下方夺舰！"),
    say("mcclen", "雷契尔，率三个千人队、第一装甲中队和两千扈从军踏平那座镇子！高炮盯死天空！"),
    say("chuguang", "79号避难所指挥部已就绪。前线先拖住雷契尔主力，等掩护一到，立刻夺取飞艇！"),
  ],
  victoryDialogues: [
    say("chuguang", "已登舰俘虏后勤长官菲诺德与约500名船员，飞艇降至百米高度，海量弹药军需尽入囊中。"),
    say("quanshui", "首次万人级大会战拿下了！燃烧兵团贡献第一，落羽全场最佳，俘虏工程师五天就能修好机翼。"),
    say("laobai", "光400mm主炮弹就缴了50发！等恢复20节航速开回清泉北郊，咱也能坐大飞艇开庆典了！"),
  ],
  events: [
    { id: "evt-08-E1", trigger: "turn", turn: 2,
      dialogues: [
        say("落羽", "第一兵团在西区山地铺满烟雾箔条！我挂吊舱冒充600架战机，趁机掩护空降！"),
        say("mcclen", "休想用假信号瞒天过海！主副炮校准西区山地，把联盟炮兵阵地给我彻底抹平！"),
        say("quanshui", "西区30门火炮全哑了！还好20门火箭炮没暴露，先别开火，等伞兵毁掉主炮再洗地！"),
      ] },
    { id: "evt-08-E2", trigger: "turn", turn: 2,
      spawnUnits: [u("u-08-laobai", "glider_airborne", "alliance", 3, 1, "laobai", 0.65), u("u-08-yeshi", "glider_airborne", "alliance", 5, 1, "yeshi", 0.65), u("u-08-fangchang", "glider_airborne", "alliance", 5, 2, "fangchang", 0.65)],
      dialogues: [
        say("不专业反馒", "22架‘蜻蜓’拉烟俯冲掩护！飞艇防空太密，兄弟们跳伞！剩下的一公里，靠你们了！"),
        say("落羽", "引擎朝天吹散伞兵？看我驾‘凌云’减速穿盾，撞断它右翼螺旋桨！你们趁乱贴近飞艇！"),
        say("laobai", "伤亡过半也值了，老子降落伞直接砸上艇顶！燃烧兵团跟我冲，目标400mm主炮！"),
      ] },
    { id: "evt-08-E3", trigger: "turn", turn: 4,
      bombard: { coords: [ax(7, 5), ax(8, 5), ax(9, 5)], damage: 80, targetFactions: ["legion"] },
      spawnUnits: [u("u-08-rockets-1", "goblin_rocket", "alliance", 7, 1), u("u-08-rockets-2", "goblin_rocket", "alliance", 8, 1), u("u-08-kuangfeng", "glider_airborne", "alliance", 6, 2, "kuangfeng", 0.7)],
      dialogues: [
        say("fangchang", "弓箭放倒出舱敌兵，再钻进炮管炸碎装填机构！400mm主炮哑火，地面兄弟顶住！"),
        say("kuangfeng", "前炮舱12门100mm对地炮也被我炸烂了！没了飞艇火力压制，下面可以放心反推！"),
        say("quanshui", "反击的时刻到了！隐蔽的‘暴风雨’火箭炮全弹发射，优先洗掉417镇北的蝎式战车！"),
      ] },
    { id: "evt-08-E4", trigger: "turn", turn: 5,
      // 第404~405章：五辆一号车缩编两牌，玛卡巴子等车组受鼹鼠指挥；20辆四联卡车缩编两牌。
      spawnUnits: [u("u-08-tank-1", "alliance_tank_1", "alliance", 10, 1), u("u-08-tank-2", "alliance_tank_1", "alliance", 11, 1), u("u-08-moles", "aa_quad_truck", "alliance", 9, 2, "moles"), u("u-08-aa-support", "aa_quad_truck", "alliance", 10, 2), u("u-08-chuguang", "exo_infantry", "alliance", 11, 6, "chuguang"), u("u-08-bianyuan", "tamed_deathclaw", "alliance", 12, 5, "bianyuan"), u("u-08-storm-support", "graycoat_infantry", "alliance", 6, 9), u("u-08-mercenary-support", "scavenger_militia", "alliance", 10, 9)],
      // 雷契尔令第一、第二千人队收拢防线：高难度把收拢的千人队和第一装甲中队余部做成实际增援，抵消一号车进场。
      difficultySpawns: {
        veteran: [u("u-08-v-e4-1", "exo_infantry", "legion", 7, 4), u("u-08-v-e4-2", "exo_infantry", "legion", 9, 4), u("u-08-v-e4-3", "scorpion_ifv", "legion", 6, 5)],
        hardcore: [u("u-08-h-e4-2", "scorpion_ifv", "legion", 8, 4)],
      },
      dialogues: [
        say("moles", "骷髅兵团从北面进场！5辆‘一号车’配20辆四联装卡车只管平射，先把镇北敌阵冲垮！"),
        say("雷契尔", "蝎式快被打光了！军团没有懦夫！第一、第二千人队收拢防线，给我拦住北面车队！"),
        say("chuguang", "妮蔻，突击！我穿动力装甲持氮气动力锤，随狼骑兵直取镇北敌将雷契尔！"),
        say("bianyuan", "狼骑兵出笼咯！17只死亡之爪跟我一起啃穿侧翼，顺便解救417镇医院残部！"),
        say("sisi", "风暴兵团带三支佣兵队从南郊森林杀出啦！快从两翼截住溃兵，配合骷髅兵团合围！"),
      ] },
    { id: "evt-08-E5", trigger: "turn", turn: 6,
      spawnUnits: [u("u-08-shaji", "exo_infantry", "alliance", 5, 3, "shaji")],
      dialogues: [
        say("shaji", "向管理者大人献出心脏！丛林兵团穿KV-1外骨骼穿过城区，已杀到飞艇下方！"),
        say("mcclen", "哪里冒出的外骨骼部队？锚地守备队给我死守，绝不能让这群疯子摸到艇腹！"),
        say("shaji", "晚了大叔！大伙先拔掉锚地营地这两百守军，踩住锚泊点就射钩索上舰！"),
      ] },
    { id: "evt-08-E6", trigger: "turn", turn: 7,
      defectUnitUids: ["u-08-auxiliary-1", "u-08-auxiliary-2"], defectToFaction: "allies",
      defectAnchor: { ...ax(2, 2), radius: 1 },
      dialogues: [
        say("kewei", "扈从军竟敢抢弹药库造反！‘穿山甲’，快护送我撤往落霞，别管这群炮灰了！"),
        say("zhandilao", "‘穿山甲’这就护送大人撤离——另外暗哨已动手，友军趁扈从军倒戈快压进落叶营地！"),
        say("负债大眼", "弹药库归我们啦！扈从军弟兄们全部倒戈，大伙配合友军主力拿下落叶营地！"),
      ] },
    { id: "evt-08-E7", trigger: "capture", coord: ax(4, 3),
      defectUnitUids: ["u-08-ironheart"], defectToFaction: "alliance",
      dialogues: [
        say("mcclen", "车库和舰桥都失守了……舰可以丢，舰长不能落进蛮夷手里。……前往逃生舱。"),
        say("shaji", "舰桥挂上联盟旗啦！麦克伦坐逃生舱往西跑了，‘钢铁之心’号归我们，快清理残敌！"),
        say("wenzi", "地精蚊式编队起飞追击溃兵！锚地守军已经垮了，大伙顺手把零星抵抗清干净就行！"),
      ] },
    { id: "evt-08-E8", trigger: "capture", coord: ax(2, 2),
      dialogues: [
        say("moles", "南门破了，500名军团残部全被赶上落叶岭山头挨炮轰！落叶营地今天起改叫落叶城！"),
        say("irena", "起义和投降的扈从军一律赦免，原地留守！其余友军迅速整队，立刻去支援主战场！"),
      ] },
  ],
};
