import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 598~605 章：锦河北城区第四日反攻与地表巢穴解放。前三日巷战、尘埃镇、松果木农庄写进开场对白。
// 北上西左，格位为压缩示意（简报第 5 节）。没有菌毯持续伤害：灰绿孢子雾只是画面。
const roads: GridBrush[] = [
  ...[4, 9, 13].flatMap((col) => [0, 1, 2, 3].map((row): GridBrush => ({ col, row, terrain: "road", supplyRoad: true }))),
  ...[5, 6, 7, 8].map((col): GridBrush => ({ col, row: 4, terrain: "road", supplyRoad: true })),
  ...[6, 7].map((row): GridBrush => ({ col: 11, row, terrain: "road", supplyRoad: true })),
  { col: 10, row: 6, terrain: "road", supplyRoad: true },
  { col: 9, row: 5, terrain: "road", supplyRoad: true },
];
const ruins: GridBrush[] = [
  ...[0, 1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 14, 15].map((col): GridBrush => ({ col, row: 2, terrain: "ruins" })),
  ...[[0, 4], [2, 4], [3, 3], [6, 3], [7, 3], [12, 3], [14, 4], [15, 5], [0, 5], [5, 6], [7, 6], [8, 6], [9, 7], [12, 7], [14, 7],
    [0, 8], [3, 8], [5, 8], [7, 8], [9, 9], [14, 9], [0, 10], [2, 10], [6, 10], [8, 10], [15, 8], [13, 6], [1, 4], [3, 9], [10, 10]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "ruins" })),
];
const brushes: GridBrush[] = [
  ...ruins,
  ...roads,
  site(2, 1, "联盟行动补给点", "alliance"),
  { ...site(9, 4, "百货大楼防线", "mutants", true), incomeCoins: 45 },
  site(11, 3, "半塌高架", "mutants", false, "ruins"),
  site(4, 5, "3号车路口", "mutants"),
  site(4, 6, "地铁入口", "mutants", false, "ruins"),
  site(1, 6, "狙击楼", "mutants", false, "ruins"),
  site(1, 7, "学院楼顶", "mutants"),
  site(8, 8, "旧城哨卡", "mutants", false, "ruins"),
  site(11, 8, "地表巢穴围墙入口", "mutants", true),
  site(11, 9, "旧居民安置点", "mutants"),
  { ...site(12, 9, "关押商场", "mutants", true), incomeCoins: 45 },
  site(13, 10, "通研究所出口", "mutants", false, "ruins"),
];
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 联盟行动补给点: 1, 百货大楼防线: 2, 地表巢穴围墙入口: 2, 旧居民安置点: 2, 关押商场: 3 };

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 奇部落（千夫长德禄）：百货楼反攻、西侧夹击、巢穴与商场守军。第三日补的 30 辆武装车、1000 兵按兵牌缩编。
const qiTribe = [
  hold(u("u15-store-1", "mutant_gunner", "mutants", 9, 4), 1),
  hold(u("u15-store-2", "mutant_gunner", "mutants", 8, 5), 1),
  hold(u("u15-store-cyborg", "mutant_cyborg", "mutants", 10, 5), 2),
  hold(u("u15-delu", "mutant_cyborg", "mutants", 12, 5, "delu"), 3),
  u("u15-tech-1", "mutant_technical", "mutants", 13, 5),
  hold(u("u15-flank-w", "mutant_gunner", "mutants", 2, 6), 1),
  hold(u("u15-flank-e", "mutant_gunner", "mutants", 6, 6), 1),
  hold(u("u15-sniper-tower", "mutant_gunner", "mutants", 1, 6), 0),
  hold(u("u15-bombzone-1", "mutant_gunner", "mutants", 2, 7), 1),
  hold(u("u15-bombzone-2", "mutant_cyborg", "mutants", 3, 7), 1),
  hold(u("u15-checkpoint", "mutant_gunner", "mutants", 8, 8), 1),
  hold(u("u15-nest-gate", "mutant_cyborg", "mutants", 11, 8), 1),
  hold(u("u15-nest-wall", "mutant_gunner", "mutants", 10, 8), 1),
  hold(u("u15-camp", "mutant_gunner", "mutants", 10, 9), 1),
  hold(u("u15-mall", "mutant_cyborg", "mutants", 12, 9), 0),
];

// 联盟：燃烧（老白、方长）、丛林重步兵（午夜杀鸡）、死亡（边缘划水）、白银残部（银手不足十人撤出，599）。
const alliance = [
  u("u15-burning-laobai", "exo_infantry", "alliance", 3, 0, "laobai"),
  u("u15-burning-fang", "exo_infantry", "alliance", 4, 1, "fangchang"),
  u("u15-jungle-shaji", "k10_heavy_infantry", "alliance", 7, 1, "shaji"),
  u("u15-jungle-2", "k10_heavy_infantry", "alliance", 6, 1),
  u("u15-jungle-3", "k10_heavy_infantry", "alliance", 8, 1),
  u("u15-death-bianyuan", "exo_infantry", "alliance", 12, 1, "bianyuan"),
  u("u15-death-2", "graycoat_infantry", "alliance", 11, 1),
  u("u15-death-3", "graycoat_infantry", "alliance", 13, 1),
  u("u15-silver-hand", "exo_infantry", "alliance", 10, 3, undefined, 0.4),
];

export const STAGE_15_JINHE_213: ScenarioDef = {
  ...blueprint212("all-15-jinhe-213"), width: 16, height: 11,
  hostileFactions: ["mutants", "torch"],
  factionLabels: { mutants: "奇部落（变种人）" },
  // 599：第三日伽恩调来 30 车、1000 兵、20 吨弹药，是后备上限；南郊仓库经地铁送货，只补普通枪手。
  enemyProduction: [{ faction: "mutants", unitIds: ["mutant_gunner"], startingFunds: { coins: 160, alloy: 30 }, maxAlive: 24, maxProduced: 3, untilTurn: 7 }],
  unlockedUnitIds: ["exo_infantry", "graycoat_infantry", "k10_heavy_infantry"], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "fangchang", "shaji", "bianyuan", "moles", "irena", "lajijun"],
  startingResources: { coins: 360, alloy: 110, tech: 90, respawnPoints: 8 }, maxTurns: 14,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, (_c, r) => (r <= 2 ? "alliance" : "mutants"))
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...alliance, ...qiTribe],
  difficultyUnits: {
    // 只在老玩家档：德禄反攻线与巢穴外再压一层（硬核另有更高血量与造兵，不叠加这一组）
    veteranOnly: [
      hold(u("vo15-0", "mutant_cyborg", "mutants", 12, 8), 1),
      hold(u("vo15-1", "mutant_gunner", "mutants", 10, 4), 1),
      hold(u("vo15-2", "mutant_cyborg", "mutants", 7, 7), 1),
      u("vo15-3", "mutant_technical", "mutants", 14, 6),
    ],
    hardcore: [
      hold(u("h15-0", "mutant_cyborg", "mutants", 13, 8), 1),
      u("h15-1", "mutant_technical", "mutants", 14, 7),
    ],
  },
  objectives: [
    { id: "obj-15-front", type: "capture", text: "夺回百货大楼防线，突破地表巢穴围墙入口，解放关押商场",
      targetCoords: [ax(9, 4), ax(11, 8), ax(12, 9)], afterEventIds: ["evt-15-armor", "evt-15-emp"] },
    { id: "obj-15-roof", type: "capture", text: "接应学院楼顶的蒋雪洲", targetCoords: [ax(1, 7)], optional: true },
    { id: "obj-15-camp", type: "capture", text: "解救旧居民安置点", targetCoords: [ax(11, 9)], optional: true },
  ],
  introDialogues: [
    say("旁白", "213年元月，锦河市北城区。灰绿孢子雾压在废楼之间，能见度不足二十米。"),
    say("laobai", "尘埃镇和松果木农庄都扛过来了，结果打了三天巷战，又给压回百货楼一线了！"),
    say("白银之手", "银爹和银剑都没了……白银只剩不到十个人，我先带兄弟们往后撤！"),
    say("shaji", "第四天了，换个打法！丛林重步兵顶在中间，燃烧和死亡从两翼包抄。"),
    say("chuguang", "鼹鼠的装甲车队已经过了城北，坚持住。这次不再退，一路打到地表巢穴。"),
    say("delu", "跟着德禄！把这些铁皮人赶出百货楼，去砍下他们的脑袋！"),
  ],
  victoryDialogues: [
    say("bianyuan", "地面总算清光了！剩下的变种人全钻回地下，往研究所那边逃了。"),
    say("旁白", "商场里关着的两百多名旧居民获救。锦河北城区的地表巢穴被拔除，地下核心仍在运转。"),
    say("寒霜", "近万名居民需要安置，这件事交给我。康茂会提供临时住所和净化设备。"),
    { ...say("delu", "这只是第一座巢穴……伽恩会让你们在天上也睡不着觉。"), ifAlive: ["u15-delu"] },
    say("chuguang", "各兵团就地休整，伤员送回钢铁之心。教会不会善罢甘休，夜里提高警戒。"),
  ],
  events: [
    { id: "evt-15-armor", trigger: "turn", turn: 2,
      spawnUnits: [u("u15-chimera-moles", "chimera_ifv", "alliance", 9, 0, "moles"),
        u("u15-chimera-2", "chimera_ifv", "alliance", 10, 0),
        u("u15-chimera-3", "chimera_ifv", "alliance", 8, 0)],
      dialogues: [say("moles", "骷髅兵团到了！三十辆奇美拉分批进城，37毫米速射炮给我对准街口！"),
        say("shaji", "装甲车顶在前面，重步兵跟着车走。别在雾里散开，一栋楼一栋楼地清。")] },
    { id: "evt-15-store", trigger: "capture", coord: ax(9, 4),
      spawnUnits: [u("u15-car3", "chimera_ifv", "alliance", 4, 4, undefined, 0.55)],
      dialogues: [say("moles", "百货楼拿回来了！可3号车冲得太深，在西边路口被两头夹住了！"),
        say("旁白", "3号车履带被炸断，车组顶着重火力和冷枪死守待援。")] },
    { id: "evt-15-bomb", trigger: "turn", turn: 4,
      bombard: { coords: [ax(1, 6), ax(2, 6), ax(2, 7), ax(3, 7)], damage: 60, targetFactions: ["mutants"] },
      dialogues: [say("不专业反馒", "十二架蜻蜓到位，按航速公式投弹！西边那栋狙击楼周围全给我炸平！"),
        say("fangchang", "爆炸吹开了一片雾，可楼里那俩狙击手还活着，钻进楼梯间溜了！")] },
    { id: "evt-15-car3", trigger: "capture", coord: ax(4, 5),
      dialogues: [
        { ...say("moles", "路口打通了！贝塔修车时中了冷枪，舒克扑掉炸药包也没了……3号车保住了。"), ifAlive: ["u15-car3"] },
        { ...say("moles", "路口打通了，可惜3号车还是没撑住。车组的兄弟们，记住这个路口。"), ifDead: ["u15-car3"] },
        say("laobai", "燃烧搜敌队继续往西摸，学院的人就在那边楼顶上。")] },
    { id: "evt-15-goliath", trigger: "turn", turn: 6,
      spawnUnits: [u("u15-goliath-1", "goliath_bioweapon", "torch", 3, 10), u("u15-goliath-2", "goliath_bioweapon", "torch", 5, 9)],
      difficultySpawns: { hardcore: [u("h15-goliath-3", "goliath_bioweapon", "torch", 4, 10)] },
      dialogues: [say("阿尔祖", "放出歌利亚！让这群不信神的蝼蚁看看，什么才是天国的力量！"),
        say("laobai", "雾里钻出几个大家伙！教会的生物兵器，燃烧的兄弟别硬刚，拉开打！")] },
    // 604：蒋雪洲在学院楼顶用小汪放出 EMP，拆掉干扰；燃烧随后与装甲车汇合
    { id: "evt-15-emp", trigger: "turn", turn: 7,
      bombard: { coords: [ax(1, 7), ax(0, 7), ax(2, 7), ax(1, 6), ax(2, 6), ax(1, 8), ax(2, 8), ax(3, 7), ax(3, 8)], damage: 40, targetFactions: ["mutants", "torch"] },
      dialogues: [say("jiangxuezhou", "小汪，释放脉冲。——干扰源已清除，你们的通讯恢复了。"),
        say("laobai", "频道通了！鼹鼠，派车来接燃烧，我们一起往巢穴打。")] },
    { id: "evt-15-roof", trigger: "capture", coord: ax(1, 7),
      dialogues: [say("jiangxuezhou", "你们来了。小汪电池还剩一半，楼下那些生物兵器的神经信号，我还能再干扰一次。"),
        say("laobai", "蒋博士先跟车撤到后面，学院的人一个都不能少。")] },
    { id: "evt-15-nest", trigger: "capture", coord: ax(11, 8),
      endProductionFactions: ["mutants"],
      dialogues: [say("shaji", "围墙破了！巢穴里的绿皮在往地下钻，别追进地道，先把地面清干净！"),
        { ...say("delu", "撤！都撤到研究所去！这里守不住了！"), ifAlive: ["u15-delu"] },
        { ...say("bianyuan", "德禄已经被干掉了！没了指挥，这帮变种人彻底乱套了！"), ifDead: ["u15-delu"] }] },
    { id: "evt-15-mall", trigger: "capture", coord: ax(12, 9),
      dialogues: [say("lajijun", "商场里关着的人都在！别怕，我这爪子是吓人，但我是来救你们的！")] },
  ],
};
