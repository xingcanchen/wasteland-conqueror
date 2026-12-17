import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 475~481 章：落羽的“鹰式”坠毁在彷徨沼泽边上，带着小羽熬了两天。企业派“虎鲸”运输机来接，燃烧兵团二十人随机护送（475）。
// 学院调查司的“信标”小队（队长郑昊，D级勘探员）奉命回收那架“鹰式”，真正的目标是小羽这个黏菌母体；
// 蒋雪洲操纵侦察无人机撞进虎鲸的左侧引擎，飞机迫降（475）。老白下令：狂风放无人机、夜十找高点架枪、
// 戒烟带五组往东北找飞行员，其余小队守住坠机点（476）。郑昊让玄枫带B组六人去湿地拦截“目标”，又向坠机点投送“蜂巢”，
// 被老白一枚EMP手雷废掉；狂风报告一支小队不到八百米，老白：“三组、四组就地防御，一组、二组随我迎击！”（476）
// 芦苇荡里五组只有三个人，戒烟被山坡上的狙击手赵啸一枪撂倒；夜十摸上附近唯一的高点，手雷逼得赵啸缴枪，
// 玄枫的螳螂刀差点要了夜十的命，小羽的触须从芦苇荡里射出缠住了他；落羽俘虏了赵啸（476）。
// A组和燃烧兵团硬碰硬，付出四人伤亡后郑昊下令撤退（477）。老白“不杀俘虏”；楚光要企业再派四架飞机降落在8号绿洲（478~479），
// 最后真放了人，玄枫没装“知性插件”算装备被扣下，陈雨桐决定留下（481）。
// 西南是虎鲸的坠机点，北边是郑昊的A组扑过来的方向，东北是芦苇荡，芦苇荡东侧的山坡是附近唯一的高点。
const MAP = [
  "..F.....F...F...", // 0
  ".....F.......F..", // 1  A组从北边压下来，B组从东北绕向湿地
  "..F........F....", // 2
  "......F..FF..M..", // 3
  "...F...FFFF.MM..", // 4  芦苇荡(7~10,4~6)
  "..u...FFFFF.C...", // 5  芦苇荡东侧的山坡(12,5)：背后是走不上去的山脊
  "......FFWFF.....", // 6
  "...C..F.WW......", // 7  虎鲸坠机点(3,7)
  "..u..WW.....F...", // 8
  ".WW.....F....WW.", // 9
  "................", // 10
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", F: "forest", M: "mountain", W: "river", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const CRASH = ax(3, 7);
const HILL = ax(12, 5);
const REEDS = ax(9, 5);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 飞行员和孙泽在抢修设备：飞机修好之前要守住这里；玩家们四人一组散开，拿机身当掩体（476）
  { ...site(3, 7, "“虎鲸”运输机坠机点", "alliance", true), ...noIncome, structure: { kind: "trench", faction: "alliance" } },
  // 夜十：“这附近就这么一个高点。”（476）
  { ...site(12, 5, "芦苇荡东侧的山坡（附近唯一的高点）", "institute", true), ...noIncome },
  { ...site(9, 5, "一人高的芦苇荡", "alliance", false, "forest"), ...noIncome },
];
// 坠机点到芦苇荡一带是燃烧兵团散开控制的地方；北边、东边是学院小队压过来的方向
const startOwner = (col: number, row: number) => (row >= 5 && col <= 10 ? "alliance" : "institute");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const at = (target: { q: number; r: number }) => <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target } });
const exo = (uid: string, col: number, row: number, general?: string, vet: 1 | 2 | 3 = 1) => u(uid, "exo_infantry", "alliance", col, row, general, 1, vet);

// 燃烧兵团：十九套外骨骼加老白的动力装甲，三三制的小队（476）
const LAOBAI = "oc-laobai";
const KUANGFENG = "oc-kuangfeng";
const YESHI = "oc-yeshi";
const JIEYAN = "oc-jieyan";
const SQUADS = ["oc-g1", "oc-g2", "oc-g3", "oc-g4"];
const burning = [
  u(LAOBAI, "power_armor", "alliance", 4, 6, "laobai"),
  exo(SQUADS[0], 5, 6), exo(SQUADS[1], 3, 6),
  exo(SQUADS[2], 2, 7), exo(SQUADS[3], 4, 8),
  exo(KUANGFENG, 2, 8, "kuangfeng"),
  exo(YESHI, 6, 7, "yeshi"),
  exo(JIEYAN, 7, 6),
];
// 落羽：手里只有一根照明棒和一把手枪，带着小羽躲在芦苇荡里；山坡拿下来时才从赵啸身后冒出来（476）
const LUOYU = "oc-luoyu";
const luoyu = [u(LUOYU, "scavenger_militia", "alliance", 11, 6, "luoyu", 1, 2)];

// 学院“信标”小队：二十余人，一半仿生人、一半义体化 50% 以上的改造人（475）
const ix16 = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "x16_android", "institute", col, row, undefined, 1, vet);
const iexo = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1, general?: string) => u(uid, "exo_infantry", "institute", col, row, general, 1, vet);
// A组：郑昊亲自带队扑向坠机点（477）
const ZHENGHAO = "oc-zhenghao";
const A_SQUAD = ["oc-a-1", "oc-a-2", "oc-a-3"];
const toCrash = at(CRASH);
const aGroup = [
  toCrash(iexo(ZHENGHAO, 5, 1, 2, "zhenghao")),
  toCrash(iexo(A_SQUAD[0], 3, 1, 2)), toCrash(iexo(A_SQUAD[1], 4, 2)),
  toCrash(iexo(A_SQUAD[2], 6, 1)),
];
// B组：玄枫带六个人去湿地拦截“目标”（476）；赵啸在芦苇荡东侧的山坡上架枪
const XUANFENG = "oc-xuanfeng";
const ZHAOXIAO = "oc-zhaoxiao";
const B_SQUAD = ["oc-b-1", "oc-b-2", "oc-b-3"];
const toReeds = at(REEDS);
const bGroup = [
  toReeds(ix16(XUANFENG, 12, 2, 3)),
  toReeds(iexo(B_SQUAD[0], 11, 1)), toReeds(iexo(B_SQUAD[1], 13, 1)), toReeds(iexo(B_SQUAD[2], 14, 2)),
  hold(iexo(ZHAOXIAO, 12, 5), 1),
];
// 老玩家、硬核：C组没在履带车上干等，压上来的人更多；硬核在老玩家之外再加
const extraVeteran = [toReeds(iexo("oc-b-v1", 15, 2))];
const extraHardcore = [toCrash(iexo("oc-a-h1", 2, 2))];

export const STAGE_ORCA_CRASH_212: ScenarioDef = {
  ...blueprint212("all-212-orcacrash"), width: 16, height: 11,
  // 彷徨沼泽边上的湿地和芦苇荡：借用清泉北郊湿地的画面
  mapArtOrder: 1,
  hostileFactions: ["institute"],
  factionLabels: { institute: "学院调查司“信标”小队（郑昊）" },
  // 一场迫降后的遭遇战：不征兵、不复活，学院的C组一直在履带车上没动
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "kuangfeng", "yeshi", "luoyu"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "alliance", "institute", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 1 as const } : t)),
  units: [...burning, ...aGroup, ...bGroup],
  difficultyUnits: { veteran: extraVeteran, hardcore: extraHardcore },
  objectives: [
    { id: "obj-oc-crash", type: "survive", text: "守住虎鲸的坠机点：飞机修好之前，这里不能丢", targetCoords: [CRASH], wholeBattle: true },
    { id: "obj-oc-hill", type: "capture", text: "拿下芦苇荡东侧的山坡，拔掉狙击手，接上躲在芦苇荡里的落羽", targetCoords: [HILL] },
    { id: "obj-oc-agroup", type: "eliminate", text: "让郑昊的A组付出代价", targetUnitUids: A_SQUAD, optional: true },
    { id: "obj-oc-bgroup", type: "eliminate", text: "打垮玄枫带去芦苇荡的B组", targetUnitUids: B_SQUAD, optional: true },
  ],
  introDialogues: [
    say("旁白", "212年秋。落羽的“鹰式”坠毁在彷徨沼泽边上，他带着小羽在荒野里熬了两天。"),
    say("旁白", "企业派“虎鲸”运输机来接他，燃烧兵团二十人随机护送。舱里只放了些步兵武器。"),
    say("旁白", "学院调查司的“信标”小队也在找他——准确地说，是找他身边那个古怪的黏菌母体。"),
    say("zhenghao", "击落它！"),
    say("jiangxuezhou", "命中目标……飞行器左侧引擎起火，正在紧急迫降。"),
    say("laobai", "妈的，你们的飞机没装雷达吗？！"),
    say("旁白", "虎鲸在平地上迫降。玩家们四人一组冲出舱门，散开找掩体。"),
    say("laobai", "狂风放无人机，夜十找高点架枪，戒烟带你的小队往东北找我们的飞行员。"),
    say("laobai", "其余各小队散开防御，我们需要在飞机修好之前守住这里！"),
  ],
  victoryDialogues: [
    say("旁白", "又一名队员被RPG掀飞。郑昊一拳锤在土里——这些人不是企业的员工，是职业的士兵。"),
    say("zhenghao", "撤退！"),
    say("kuangfeng", "他们撤退了。"),
    say("旁白", "杀人之匕想追上去爆金币。可敌方载具就在五公里外，这里离彷徨沼泽也太近了。"),
    say("laobai", "不必了，任务要紧。"),
    say("旁白", "学院扔下了四个人。老白把医疗包丢给腹部中枪的女勘探员陈雨桐。"),
    say("laobai", "不为什么，我军不杀俘虏。"),
    say("旁白", "企业怕飞机再被打下来。楚光把全息地图推到易川面前："),
    say("chuguang", "那就让它降落到8号绿洲！沙漠是我们的力量投射范围！"),
    say("旁白", "后来老白真放了人。玄枫没装“知性插件”，联盟说它算装备，扣下了。"),
    say("旁白", "赵啸可以回家了。陈雨桐却说：“我改变主意了……我打算留下。”"),
  ],
  events: [
    // 476：郑昊向坠机点投送“蜂巢”，老白一枚EMP手雷废掉五十架微型无人机；狂风报告一支小队不到八百米
    {
      id: "evt-oc-hive", trigger: "turn", turn: 1,
      dialogues: [
        say("jiangxuezhou", "队长……我必须提醒您，我们只剩下‘两架’了。"),
        say("zhenghao", "向坠机点位置投送‘蜂巢’。"),
        { ...say("kuangfeng", "发现敌方地面载具……他们向我们发射了一枚飞弹！"), ifAlive: [KUANGFENG] },
        say("旁白", "弹体在头顶张开，几十架巴掌大的无人机扑了下来。老白扔出了从管理者那儿弄来的EMP手雷。"),
        say("jiangxuezhou", "蜂群被摧毁……对方使用了EMP武器。"),
        { ...say("kuangfeng", "一支小队正在向我们接近，距离不到八百米。"), ifAlive: [KUANGFENG] },
        say("laobai", "三组、四组就地防御，一组、二组随我迎击！各单位注意，打开保险，自由开火！"),
      ],
    },
    // 476：芦苇荡里只有三个人的五组撞上了B组；戒烟刚看到落羽的亮点，就被山坡上的赵啸一枪撂倒
    {
      id: "evt-oc-sniper", trigger: "turn", turn: 2, unlessEventIds: ["evt-oc-hill"],
      dialogues: [
        say("旁白", "芦苇荡里，戒烟的五组只有三个人，对面是六个人的交叉火力。"),
        say("戒烟", "我看到他——"),
        say("旁白", "话没说完，戒烟的后脑勺咣地响了一声。"),
        say("戒烟", "草！狙击手！"),
        say("旁白", "道具带师扔出带热源干扰的烟雾弹，悲愤地接过了指挥权。"),
        say("道具带师", "戒烟他又凉了！"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [JIEYAN] },
    },
    // 476：夜十摸上山坡逼赵啸缴枪；玄枫走上山坡，小羽的触须从芦苇荡里射出缠住了他；落羽俘虏了赵啸
    {
      id: "evt-oc-hill", trigger: "capture", coord: HILL,
      dialogues: [
        { ...say("yeshi", "笑话，还用的着发现么？这附近就这么一个高点。"), ifAlive: [YESHI, ZHAOXIAO] },
        { ...say("旁白", "一道人影从山坡下走上来，两把螳螂刀与胳膊融为一体。手雷都炸不死他。"), ifAlive: [XUANFENG] },
        { ...say("旁白", "十几根猩红色的触须从芦苇荡里射出，把玄枫缠得动弹不得。小羽咬住了他，却吃不动。"), ifAlive: [XUANFENG] },
        { ...say("luoyu", "最后一次，立刻放下武器！"), ifAlive: [ZHAOXIAO] },
        { ...say("旁白", "没想到一天被俘虏两次。赵啸苦笑着扔掉了手枪。"), ifAlive: [ZHAOXIAO] },
        say("luoyu", "这里是落羽，我已经成功和来接我的人汇合……你们那边情况怎么样？"),
      ],
      surrenderUnitUids: [XUANFENG, ZHAOXIAO],
      surrenderLog: "{n} 名学院队员在芦苇荡边被俘",
      spawnUnits: luoyu,
    },
  ],
};

export const ORCA_CRASH_UIDS = { LAOBAI, KUANGFENG, YESHI, JIEYAN, SQUADS, LUOYU, ZHENGHAO, A_SQUAD, XUANFENG, ZHAOXIAO, B_SQUAD, CRASH, HILL, REEDS };
