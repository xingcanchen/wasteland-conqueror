import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 749~751 章：血山的战役落下帷幕，卫府荒原上的激战才进入白热化。
// 兽王在卫府荒原展开了“天国”：被纳果唤醒的亡骸从土里爬出来，打死了沉进泥土，过一阵又长出来（749）。
// 上万只蝠翼人散在雾里，不跟联盟的飞机纠缠，直奔卫府军事基地，尤其是机场；防空阵地和机枪阵地被卷了进去。
// 蝠翼人靠混在里面、穿生物学动力装甲的家伙当“通讯节点”指挥（749）。
// 小羽同化了血山的母巢，用子实体当苗床培育克制纳果的 B 型菌株；灰绿色的洪流沿着山路涌来，
// 基地南侧的天国开始崩塌（749~750）。人皇下令撤退，兽王却夺了使徒库博的身体，让蝠翼人发狂，
// 自己撞穿临时研究所的外墙杀了进去（750）。楚光在走廊里两拳打翻他，一锤砸碎（750~751）。
// 骷髅兵团的装甲编队杀到基地北面，天亮前战斗结束（751）。
// 地图和狂潮线“兽王 · 夜袭卫府”是同一片卫府基地：北边铁路口，中间指挥部和研究所，东边机场，南边林子和荒原。
const MAP = [
  "...u...=...u....", // 0  马夫镇方向的铁路口：骷髅兵团的装甲从这里来
  ".u...u.=..u...u.", // 1
  "...C...=........", // 2  (3,2) 昆镇方向的营区
  "..u....=...u....", // 3
  "....u..=....C...", // 4  (12,4) 机场和防空阵地
  "..u....C..u.....", // 5  (7,5) 联军指挥部
  "....u...C...u...", // 6  (8,6) 临时研究所
  "..u.....=....u..", // 7  基地边缘的机枪阵地
  ".F..F...=...F..F", // 8  基地南边的林子
  "FF.FF...=..FF.FF", // 9
  "FFF.....=.....FF", // 10 南边的荒原：灰绿色的雾
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", F: "forest", C: "city", "=": "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "=" ? { supplyRoad: true } : {}) })));

const LAB = ax(8, 6);
const COMMAND = ax(7, 5);
const AIRFIELD = ax(12, 4);
const CAMP = ax(3, 2);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 原本是预备医疗设施，后来改成联盟与企业研究员驻扎的临时研究所（751）
  { ...site(8, 6, "卫府基地的临时研究所", "alliance", true), ...noIncome },
  { ...site(7, 5, "联军指挥部", "alliance"), ...noIncome },
  { ...site(12, 4, "机场防空阵地", "alliance"), ...noIncome },
  { ...site(3, 2, "昆镇方向的营区", "alliance"), ...noIncome },
];
// 基地在联军手里，南边的林子和荒原被天国的雾罩着
const startOwner = (_col: number, row: number) => (row >= 8 ? "torch" as const : "alliance" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const rush = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });

// 研究所里外：楚光、吕北带的近卫兵团，泉水拿着 20mm“骑枪”守在门口（750）；楚光守在通往指挥部的那一侧
const CHUGUANG = "wf-chuguang";
const LVBEI = "wf-lvbei";
const QUANSHUI = "wf-quanshui";
// 落羽的雷霆：4 枚对地 TV 导弹已经打光，机炮弹药还剩 300 发（749）
const LUOYU = "wf-luoyu";
const AA_FIELD = "wf-aa-field";
const MG = ["wf-mg-1", "wf-mg-2"];
const garrison = [
  u(CHUGUANG, "power_armor", "alliance", 8, 5, "chuguang", 1, 3),
  u(LVBEI, "guard_corps", "alliance", 7, 6, "lvbei", 1, 2),
  u("wf-guard-2", "guard_corps", "alliance", 9, 5, undefined, 1, 2),
  u(QUANSHUI, "exo_infantry", "alliance", 9, 6, "quanshui", 1, 2),
  u(LUOYU, "thunder_fighter", "alliance", 12, 3, "luoyu", 0.75, 2),
  u(AA_FIELD, "aa_quad_truck", "alliance", 12, 4, undefined, 0.8, 2),
  u(MG[0], "exo_infantry", "alliance", 5, 7, undefined, 0.85),
  u(MG[1], "exo_infantry", "alliance", 11, 7, undefined, 0.85),
];
// 南方建设兵团守着研究所、指挥部和营区（研究所原本是他们修的预备医疗设施，751）；
// 企业的二十架云蜓在天上跟蝠翼人缠斗（749），不在图上
const LAB_CORPS = "wf-corps-lab";
const ALLIES = [LAB_CORPS, "wf-corps-1", "wf-corps-2"];
const allies = [
  hold(u(LAB_CORPS, "graycoat_infantry", "allies", 8, 6, undefined, 1, 2), 0),
  hold(u(ALLIES[1], "graycoat_infantry", "allies", 7, 5), 0),
  hold(u(ALLIES[2], "graycoat_infantry", "allies", 3, 2), 1),
];

// 火炬：蝠翼人一拨一拨散在雾里，直奔机场（749）；穿生物学动力装甲的使徒混在里面当通讯节点
const bat = (uid: string, col: number, row: number) => u(uid, "batwing", "torch", col, row, undefined, 1, 2);
const BATS = ["wf-bat-1", "wf-bat-2", "wf-bat-3", "wf-bat-4", "wf-bat-5", "wf-bat-6"];
const swarm = [
  rush(bat(BATS[0], 13, 8), AIRFIELD), rush(bat(BATS[1], 11, 9), AIRFIELD), rush(bat(BATS[2], 14, 10), AIRFIELD),
  bat(BATS[3], 4, 8), bat(BATS[4], 6, 9), bat(BATS[5], 9, 10),
];
const NODES = ["wf-node-1", "wf-node-2", "wf-node-3"];
const nodes = [
  u(NODES[0], "torch_exo_raider", "torch", 3, 9, undefined, 1, 2),
  u(NODES[1], "torch_exo_raider", "torch", 7, 10, undefined, 1, 2),
  u(NODES[2], "torch_exo_raider", "torch", 12, 10, undefined, 1, 2),
];
// 被纳果唤醒的亡骸、被纳果腐蚀的鼠族人：从土里一批批钻出来（749）
const DEAD = ["wf-dead-1", "wf-dead-2", "wf-dead-3", "wf-dead-4"];
const dead = [
  u(DEAD[0], "zombie_mutant", "torch", 1, 8), u(DEAD[1], "zombie_mutant", "torch", 5, 8),
  u(DEAD[2], "zombie_mutant", "torch", 10, 8), u(DEAD[3], "zombie_mutant", "torch", 15, 8),
];
const DEAD_WAVE = ["wf-dead-5", "wf-dead-6", "wf-dead-7"];
const deadWave = [
  u(DEAD_WAVE[0], "zombie_mutant", "torch", 2, 9), u(DEAD_WAVE[1], "zombie_mutant", "torch", 8, 9), u(DEAD_WAVE[2], "zombie_mutant", "torch", 13, 9),
];
// 750：小羽的子实体大军，带着 B 型菌株的啃食者和爬行者，从血山沿山路下来
const TIDE = ["wf-tide-1", "wf-tide-2", "wf-tide-3", "wf-tide-4"];
const tide = [
  u(TIDE[0], "crawler_swarm", "allies", 4, 10), u(TIDE[1], "crawler_swarm", "allies", 6, 10),
  u(TIDE[2], "crawler_swarm", "allies", 10, 10), u(TIDE[3], "crawler_swarm", "allies", 13, 10),
];
// 750：心灵干涉让蝠翼人发狂，一窝蜂扑向研究所；十拳超人拖来从南侧防空阵地拆下的四联装防空炮
const FRENZY = ["wf-bat-7", "wf-bat-8", "wf-bat-9"];
const frenzy = [rush(bat(FRENZY[0], 5, 10), LAB), rush(bat(FRENZY[1], 9, 9), LAB), rush(bat(FRENZY[2], 11, 10), LAB)];
const TENFIST = "wf-aa-tenfist";
// 兽王夺了库博的身体：三米高、长着肉翅和倒刺尾巴的生物学动力装甲，撞穿研究所的外墙（750）
const VESSEL = "wf-vessel";
const vessel = { ...rush(u(VESSEL, "plague_champion", "torch", 9, 7, "shouwang", 1, 3), LAB), morale: "high" as const };
// 751：骷髅兵团的装甲编队杀到军事基地北面
const SKULL = ["wf-skull-1", "wf-skull-2"];
const skull = [u(SKULL[0], "skeleton_panzer", "alliance", 6, 0, undefined, 1, 2), u(SKULL[1], "skeleton_panzer", "alliance", 8, 0, undefined, 1, 2)];

// 老玩家、硬核：雾里的蝠翼人和亡骸更多（双方的数量差距完全不在一个数量级，749）
const swarmVeteran = [bat("wf-bv-1", 2, 10), bat("wf-bv-2", 10, 9), u("wf-dv-1", "zombie_mutant", "torch", 6, 8), u("wf-nv-1", "torch_exo_raider", "torch", 14, 9, undefined, 1, 2)];
const swarmHardcore = [bat("wf-bh-1", 1, 9), rush(bat("wf-bh-2", 15, 9), AIRFIELD), u("wf-dh-1", "zombie_mutant", "torch", 12, 8)];

export const STAGE_WEIFU_213: ScenarioDef = {
  ...blueprint212("all-213-weifu"), width: 16, height: 11,
  // 十峰山一带：沿用断刃山那一关的山地画面
  mapArtOrder: 18,
  hostileFactions: ["torch"],
  factionLabels: { torch: "火炬教会（兽王、蝠翼人与天国的傀儡）" },
  alliesLabel: "南方建设兵团与小羽的子实体",
  // 基地里能动的人都上了：不征兵；玩家死了能从存档点回来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["chuguang", "lvbei", "quanshui", "luoyu"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 2 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "alliance", "torch", brushes, startOwner),
  units: [...garrison, ...allies, ...swarm, ...nodes, ...dead],
  difficultyUnits: { veteran: swarmVeteran, hardcore: swarmHardcore },
  objectives: [
    { id: "obj-wf-lab", type: "survive", wholeBattle: true, text: "守住临时研究所：研究员们躲在地下室里", targetCoords: [LAB] },
    { id: "obj-wf-vessel", type: "eliminate", text: "击毙夺了库博身体、撞进研究所的兽王", targetUnitUids: [VESSEL], afterEventIds: ["evt-wf-crash"] },
    { id: "obj-wf-airfield", type: "capture", text: "机场别丢：丢了机场，飞机就没处补给", targetCoords: [AIRFIELD], optional: true },
    { id: "obj-wf-nodes", type: "eliminate", text: "揪出混在蝠翼人里、穿生物学动力装甲的通讯节点", targetUnitUids: NODES, optional: true },
  ],
  introDialogues: [
    say("旁白", "213年夏。血山的战役落下了帷幕，卫府荒原上的激战却才刚刚进入白热化。"),
    say("旁白", "兽王在荒原上展开了“天国”。被纳果唤醒的亡骸从土里爬出来，杀死了过一阵又会长出来。"),
    say("旁白", "上万只蝠翼人散在灰雾里，不跟联盟的飞机纠缠，直奔卫府军事基地，尤其是机场。"),
    say("旁白", "落羽的雷霆打光了对地导弹。指挥蝠翼人的，是混在里面、穿生物学动力装甲的家伙。"),
    say("旁白", "楚光就在基地的临时研究所。联盟和企业的研究员们躲在地下室里。"),
  ],
  victoryDialogues: [
    say("chuguang", "就这？"),
    say("chuguang", "下地狱去吧。"),
    say("旁白", "战锤落下。他引以为豪的生物学动力装甲，脆得像纸糊的一样。"),
    say("chuguang", "我们的敌人也是强弩之末，色厉内荏的疯狂掩饰不了他们的虚弱！"),
    say("chuguang", "他们的“兽王”已经死在了我的锤下！"),
    say("chuguang", "如果他们还想来送死！那就让我们成全他们！"),
    say("旁白", "回应他的是一声声震耳欲聋的呐喊。天边泛起了鱼肚白，基地里的士兵们厮杀了一夜。"),
    say("旁白", "李锦荣一瘸一拐地来报伤亡。损失最重的是西岚帝国的远征军。"),
    say("李锦荣", "算上失踪的人……加起来得有14700人。"),
    say("旁白", "血蹄残部南撤，企业第100山地师一团进驻莱山。十峰山的门户打开了，战争还没完。"),
  ],
  events: [
    // 749：小羽同化了血山的母巢；落羽想到借子实体当苗床培育 B 型菌株。荒原上的亡骸又长出来一批
    {
      id: "evt-wf-xiaoyu", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "被杀死的亡骸沉入泥土，又一批从土里钻了出来。"),
        say("旁白", "沉寂许久的通讯频道里，传来一声“咿唔！”——小羽那边搞定了。"),
        say("落羽", "你能感知到你周围的那些孢子吗？纳果菌丝分泌的孢子！"),
        say("旁白", "血山的母巢能借子实体当苗床。带着B型菌株的子实体，就是纳果傀儡的克星。"),
        say("落羽", "快！再多生一些出来！"),
      ],
      spawnUnits: deadWave,
    },
    // 750：灰绿色的洪流沿着山路涌来，钻出土壤的菌丝纷纷枯萎；基地南侧落入小羽的子实体手里
    {
      id: "evt-wf-tide", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "一道灰绿色的洪流沿着蜿蜒的山路涌来。所过之处，钻出土壤的菌丝纷纷枯萎。"),
        say("旁白", "那些亡骸发出一声沙哑的叫喊。爬行者们不理会，反倒扑了上去。"),
        say("落羽", "干得漂亮！"),
      ],
      spawnUnits: tide,
      bombard: { coords: [], damage: 70, targetUnitUids: [...DEAD, ...DEAD_WAVE, "wf-dv-1", "wf-dh-1"] },
    },
    // 750：人皇下令撤退；兽王从库博的生物学动力装甲里接管了他，用心灵干涉让蝠翼人发狂。十拳超人拖来防空炮
    {
      id: "evt-wf-hijack", trigger: "turn", turn: 4,
      dialogues: [
        say("库博", "先行者大人，我们该怎么办？"),
        say("旁白", "人皇下令撤退。话音未落，一道狼狈的声音接入了库博的意识之海。"),
        say("shouwang", "把身体的控制权给我……借我用一下，用完了还你。"),
        say("库博", "……等等，你这家伙做了什么！？快放开我！"),
        say("shouwang", "用你们的獠牙，用你们的利爪，剖开那些人类的胸膛！"),
        say("旁白", "蝠翼人尖叫着陷入狂乱，一窝蜂扑向了临时研究所。"),
        say("quanshui", "……但侧面也说明，他们已经黔驴技穷，使不出来新的花样了。"),
        say("旁白", "十拳超人开着卡车杀到研究所门口，拖着从南侧防空阵地拆下来的四联装防空炮。"),
      ],
      spawnUnits: [...frenzy, u(TENFIST, "aa_quad_truck", "alliance", 7, 7, undefined, 1, 2)],
    },
    // 750：一台生物学动力装甲从空中坠落，撞穿了研究所的外墙；楚光在走廊尽头等着他
    {
      id: "evt-wf-crash", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "一台生物学动力装甲从空中坠落，撞穿了研究所的外墙。窗口的近卫兵当场毙命。"),
        say("shouwang", "我知道你就在这里！哈哈哈哈！想不到吧，我来找你了！"),
        say("chuguang", "你在找我？"),
        say("shouwang", "……没错，我在找你，我找你找的好辛苦啊，尊敬的管理者先生。"),
        say("shouwang", "你不该穿着这件动力装甲……上一个穿着这玩意儿的人，二十三年前就输在了我们的手上。"),
        say("chuguang", "你的废话有点多。"),
      ],
      spawnUnits: [vessel],
      bombard: { coords: [], damage: 40, targetUnitUids: [LAB_CORPS, LVBEI] },
    },
    // 751：骷髅兵团的装甲编队杀到军事基地北面
    {
      id: "evt-wf-skull", trigger: "turn", turn: 7,
      dialogues: [say("旁白", "北面亮起了车灯。骷髅兵团的装甲编队杀到了军事基地的北面。")],
      spawnUnits: skull,
    },
  ],
};

export const WEIFU_UIDS = { LAB_CORPS, CHUGUANG, LVBEI, QUANSHUI, LUOYU, MG, ALLIES, BATS, NODES, DEAD, DEAD_WAVE, TIDE, FRENZY, TENFIST, VESSEL, SKULL };
export const WEIFU_COORDS = { LAB, COMMAND, AIRFIELD, CAMP };
