import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 561~563 章：213 年 1 月初的夜里，燃烧兵团潜进锦河市，侦察“冠军”生物制药研究所（561）。
// 学院说地下设施里存着一千立方米的液态氦三，可研究所已经被奇部落的变种人占了，外面能看到的就有上百个（561）。
// 正打算收工，一伙左臂缠着铁塔袖章的游击队在北 13 号街开了火；变种人派出十二辆焊着钢板的车增援（562）。
// 老白让 A、C、D 组后撤，只留方长的 B 小队、夜十和狂风的侦察组救游击队（562）。夜十在楼顶打掉变种人的机枪，
// 随后被盯上：电梯缆绳被炸断，他摔到 B4，干掉了义体变种人欧鲁，用 C4 炸塌楼板，从后门上街（562~563）。
// 两辆武装皮卡被狂风的飞弹吞没，方长带人杀回来，一行人跑到三百米外的露天停车场，登上蝰蛇（563）。
// 北为研究所的四栋高楼，中间横着北 13 号街，南边是废弃大楼的露天停车场。
const MAP = [
  "uuuuCuu.uuCuuu.R", // 0  研究所西侧、东侧的百层高楼(4,0)(10,0)；东北角是变种人车队开来的路
  "u.u.u.uCu.u.u.RR", // 1  “冠军”生物制药研究所(7,1)
  "..u.u..R.u..u.Ru", // 2
  "u..u.u.R.u.u.R.u", // 3
  "RRRRRRRRRRRRRR.u", // 4  北 13 号街：游击队在这里开火
  "u..u..u..u..u..u", // 5
  ".u..u.u..uu.u.u.", // 6  半塌的高楼(6,6)；夜十趴着的废弃大厦楼顶(10,6)
  "u..u......u..u..", // 7
  ".u..u..R..u..u.u", // 8
  "...u..RRR..u....", // 9
  "u..u..RR...u...u", // 10 废弃大楼的露天停车场(8,10)
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", R: "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const INSTITUTE = ax(7, 1);
const STREET = ax(3, 4);
const MG_NEST = ax(6, 6);
const ROOFTOP = ax(10, 6);
const PARKING = ax(8, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 地上四栋百层高楼，每栋都有通往地下的入口；变种人在上面筑了窝（561）
  { ...site(7, 1, "“冠军”生物制药研究所", "mutants"), ...noIncome },
  { ...site(4, 0, "研究所西侧的百层高楼", "mutants"), ...noIncome },
  { ...site(10, 0, "研究所东侧的百层高楼", "mutants"), ...noIncome },
  { col: 3, row: 4, terrain: "road", label: "北13号街" },
  // 变种人钻进半塌的高楼，想绕到游击队的侧后方架机枪（562）
  { col: 6, row: 6, terrain: "ruins", label: "半塌的高楼" },
  // 夜十趴在七百米外一栋废弃大厦的楼顶（561）
  { col: 10, row: 6, terrain: "ruins", label: "废弃大厦的楼顶" },
  // 撤离点：废弃大楼的露天停车场，蝰蛇停在中央（563）
  { col: 8, row: 10, terrain: "plains", label: "露天停车场（蝰蛇）", isKeyObjective: true },
];
// 北 13 号街以北是变种人的地盘
const startOwner = (_col: number, row: number) => (row >= 4 ? "alliance" : "mutants");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 燃烧兵团：夜十穿着 OD-10“龙骑兵”动力装甲，方长带着三名队友（其中一个是戒烟），狂风管侦查和无人机（561~562）
const YESHI = "ch-yeshi";
const FANGCHANG = "ch-fangchang";
const KUANGFENG = "ch-kuangfeng";
const BSQUAD = ["ch-b1", "ch-b2"];
const corps = [
  u(YESHI, "power_armor", "alliance", 10, 6, "yeshi"),
  u(FANGCHANG, "exo_infantry", "alliance", 3, 7, "fangchang"),
  u(BSQUAD[0], "exo_infantry", "alliance", 2, 8), u(BSQUAD[1], "exo_infantry", "alliance", 4, 8),
  u(KUANGFENG, "exo_infantry", "alliance", 12, 8, "kuangfeng"),
];
// 铁塔游击队：十来个人，穿各式便装、拿杂牌武器；打了就跑，撤回来六个，其中两人受了重伤（562~563）
const GUERRILLAS = ["ch-g1", "ch-g2", "ch-g3", "ch-g4"];
const guerrillas = [
  u(GUERRILLAS[0], "tieta_guerrilla", "alliance", 1, 4, undefined, 0.85), u(GUERRILLAS[1], "tieta_guerrilla", "alliance", 2, 4, undefined, 0.85),
  u(GUERRILLAS[2], "tieta_guerrilla", "alliance", 4, 4, undefined, 0.6), u(GUERRILLAS[3], "tieta_guerrilla", "alliance", 3, 5, undefined, 0.6),
];

// 奇部落的变种人：把倒地的同伴拖回掩体，抄起家伙朝枪声扑过去（562）
const HUNTERS = ["ch-m1", "ch-m2", "ch-m3", "ch-m4", "ch-m5"];
const hunters = [
  u(HUNTERS[0], "mutant_gunner", "mutants", 2, 2), u(HUNTERS[1], "mutant_gunner", "mutants", 4, 2),
  u(HUNTERS[2], "mutant_gunner", "mutants", 6, 3), u(HUNTERS[3], "mutant_goblin", "mutants", 1, 2),
  u(HUNTERS[4], "mutant_goblin", "mutants", 5, 3),
];
// 研究所门口的巡逻队：守在筑了窝的大楼边上（561）
const GARRISON = ["ch-gar1", "ch-gar2"];
const garrison = [
  hold(u(GARRISON[0], "mutant_gunner", "mutants", 8, 2), 1, INSTITUTE),
  hold(u(GARRISON[1], "mutant_recoilless", "mutants", 6, 1), 1, INSTITUTE),
];
// 一支十人队钻进半塌的高楼，把机枪甩到破窗边展开支架（562）
const MG = ["ch-mg1", "ch-mg2"];
const mg = [
  hold(u(MG[0], "mutant_gunner", "mutants", 6, 6), 1, MG_NEST),
  hold(u(MG[1], "mutant_goblin", "mutants", 5, 6), 1, MG_NEST),
];
// 老玩家、硬核：追游击队的变种人更多
const veteranExtra = [u("ch-mv1", "mutant_gunner", "mutants", 3, 2), u("ch-mv2", "mutant_goblin", "mutants", 0, 3)];
const hardcoreExtra = [u("ch-mh1", "mutant_gunner", "mutants", 7, 3), u("ch-mh2", "mutant_gunner", "mutants", 5, 2)];

// 变种人部落派出的增援：十二辆焊着钢板的车，三分钟之内到（562）
const CONVOY = ["ch-c1", "ch-c2", "ch-c3", "ch-c4"];
const CONVOY_HEAD = ax(15, 0);
const convoy = [
  u(CONVOY[0], "mutant_technical", "mutants", 15, 0), u(CONVOY[1], "mutant_technical", "mutants", 15, 1),
  u(CONVOY[2], "mutant_technical", "mutants", 14, 1), u(CONVOY[3], "mutant_technical", "mutants", 14, 2),
];
// 义体化的变种人欧鲁：左半边身体换成了金属，左臂镶着一根大口径枪管（563）
const OULU = "ch-oulu";
// 四五个变种人蹲在安全通道的楼梯口（563）
const STAIR = ["ch-s1", "ch-s2"];
const hunt = [
  u(OULU, "mutant_cyborg", "mutants", 11, 6, undefined, 1, 2),
  u(STAIR[0], "mutant_gunner", "mutants", 10, 7), u(STAIR[1], "mutant_gunner", "mutants", 11, 7),
];

export const STAGE_CHAMPION_213: ScenarioDef = {
  ...blueprint212("all-213-champion"), width: 16, height: 11,
  // 锦河市区的废墟：沿用锦河那一关的画面
  mapArtOrder: 15,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "奇部落的变种人" },
  // 小股部队夜里潜进城：没有据点征兵，也没有存档点
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["yeshi", "fangchang", "kuangfeng"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 7,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner),
  units: [...corps, ...guerrillas, ...hunters, ...garrison, ...mg],
  difficultyUnits: { veteran: veteranExtra, hardcore: hardcoreExtra },
  objectives: [
    { id: "obj-ch-guerrillas", type: "evacuate", text: "掩护铁塔游击队撤到停车场的蝰蛇（至少两队）", targetUnitUids: GUERRILLAS, targetCoords: [PARKING], minCount: 2 },
    { id: "obj-ch-yeshi", type: "evacuate", text: "夜十从楼里杀出来，赶到停车场的蝰蛇", targetUnitUids: [YESHI], targetCoords: [PARKING], afterEventIds: ["evt-ch-street"] },
    { id: "obj-ch-mg", type: "eliminate", text: "打掉半塌高楼里的机枪", targetUnitUids: MG, optional: true },
    { id: "obj-ch-oulu", type: "eliminate", text: "干掉义体变种人欧鲁", targetUnitUids: [OULU], optional: true },
  ],
  introDialogues: [
    say("旁白", "213年1月初的夜里，一架蝰蛇贴着楼群飞进锦河市，停在一栋废弃大厦的楼顶。"),
    say("旁白", "任务坐标是“冠军”生物制药研究所：学院说，地下设施里存着一千立方米的液态氦三。"),
    say("yeshi", "变种人！而且不是一个两个……外面能看到的至少就有上百个！"),
    say("yeshi", "妈的，这帮家伙在上面筑窝了！"),
    say("fangchang", "B小队到达位置……这儿离那个‘奇’部落太近了。"),
    say("laobai", "至少我们要的东西大概率还在里面……总之先向管理者报告吧。"),
    say("旁白", "夜十恋恋不舍地收起了枪。他前脚刚踏进机舱，远处忽然传来“啪”的一声枪响。"),
    say("laobai", "安静！不是我们的枪声！"),
    say("fangchang", "……北13号街发现交火，除了我们还有人盯上了这儿。"),
    say("旁白", "那伙人十来个，穿着各式便装，左臂缠着袖章，上面画的像是高压电塔。"),
    say("kuangfeng", "附近的变种人部落派出了增援……能看见的有十二辆改装过的装甲车辆。"),
    say("laobai", "我们得想办法弄清楚他们的身份，最好是能带两个活的回来。"),
    say("fangchang", "交给我……我这边这伙人八成要出事儿，应该能救回来一两个。"),
    say("laobai", "夜十，你支援他，A、C、D组后撤，这里交给B组和侦查。"),
  ],
  victoryDialogues: [
    say("旁白", "一行人登上蝰蛇，朝郊外飞去。灯火沸腾的半边城区越来越远，危机终于解除。"),
    say("yeshi", "你们不是撤了吗？怎么回来了？"),
    say("戒烟", "兄弟，一百万呢！把你丢下不是亏麻了！"),
    { ...say("yeshi", "改造义体！我从那精英怪——哦不，从那BOSS身上拆下来的。"), ifDead: [OULU] },
    { ...say("fangchang", "那些变种人无论是战术还是装备，都不像是一般的变种人部落。"), ifAlive: [FANGCHANG] },
    say("laobai", "嗯，尤其是那些载具和武器，就像是为他们量身定做的一样。"),
    say("旁白", "蝰蛇降在郊外的森林边上。跟着撤回来的游击队员围坐在火堆旁，两个人受了重伤。"),
    say("李锦荣", "谢谢你们出手相救。"),
    say("laobai", "你的名字，你们是谁？然后又是谁派你们来的。"),
    say("李锦荣", "李锦荣，你可以称呼我们‘铁塔’，我们组织就叫这个名字。"),
    say("李锦荣", "没有人派我们来，我们不是任何人的手下，我们只为自己而战……"),
    say("laobai", "老白，联盟。至于其他的无可奉告。"),
    say("李锦荣", "我听说你们靠着粗制滥造的装备，在落霞行省把军团揍了一顿……"),
    say("李锦荣", "变种人？我们不在乎那些绿皮肤的家伙，我们的目标是那群举着火把的神棍儿。"),
    say("旁白", "铁塔从海涯行省一路追着火炬教会来到锦河市；教会到锦河市的第一站，就是冠军研究所。"),
    say("laobai", "我们有共同的敌人，或许可以合作，但我只是个兵团长，没法立刻给你们答复。"),
    say("李锦荣", "没关系，我们可以等！"),
    { ...say("fangchang", "锦川行省的南边，地处热带……那里据说是火炬教会的老巢。"), ifAlive: [FANGCHANG] },
  ],
  events: [
    // 562：变种人钻进半塌的高楼，要在游击队侧后方架机枪；方长让夜十打掉它
    {
      id: "evt-ch-mg", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "一伙变种人在半塌的高楼里快速移动，把机枪甩到了破损的窗口旁边。"),
        say("fangchang", "你的三点钟方向能看到吗？"),
        say("yeshi", "看到了……规模大概一支十人队，他们准备架设机枪。"),
        say("fangchang", "打掉他们！"),
        say("yeshi", "收到！"),
      ],
    },
    // 562：一道刺耳的嗡鸣坠向变种人的增援车队，那是狂风的“弹簧刀”
    {
      id: "evt-ch-convoy", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "变种人增援的车队开到了街口。一道刺耳的嗡鸣朝着地面坠落，车队窜起一道火光。"),
        say("旁白", "那是狂风的“弹簧刀”。爆炸让车队堵在了街上，游击队趁机朝方长的小队靠拢。"),
      ],
      spawnUnits: convoy,
      // 打头的那辆刚开到东北角的路口就挨了弹簧刀
      bombard: { coords: [CONVOY_HEAD], damage: 999, targetFactions: ["mutants"] },
    },
    // 562：夜十被盯上，钻进电梯井往下降，缆绳被炸断，电梯厢一路摔到 B4；欧鲁找上门来
    {
      id: "evt-ch-elevator", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "一股警兆爬上了夜十的心头：有什么东西盯上了他，却感知不到杀意的方向。"),
        say("yeshi", "我好像被盯上了！"),
        say("fangchang", "你先撤回来，立刻前往撤离点！我们这边已经准备收工了。"),
        say("yeshi", "收到！基地见！"),
        say("旁白", "夜十拽着缆绳滑下电梯井。头顶一声爆炸：有人炸断了缆绳。"),
        say("yeshi", "我焯啊——！"),
        say("旁白", "电梯厢摔到了B4。走廊那头走来一个绿皮巨人，左半边身体是金属，左臂镶着一根枪管。"),
        say("旁白", "“欧鲁。”那声沉闷的低吼像是战吼，也像是它的名字。"),
        say("yeshi", "爸爸！"),
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: [YESHI] },
      spawnUnits: hunt,
    },
    // 563：C4 炸塌楼板，守在楼梯口的变种人跟着掉下来；夜十从后门上街，方长带人杀回来
    {
      id: "evt-ch-street", trigger: "turn", turn: 4,
      dialogues: [
        say("yeshi", "下来吧你！"),
        say("旁白", "C4炸塌了老旧的混凝土板，守在安全通道口的变种人跟着掉进了滚滚尘埃里。"),
        say("旁白", "夜十从后门绕到街上，两辆武装皮卡亮起车灯；两发飞弹从夜空坠落，火光吞没了它们。"),
        say("旁白", "通讯频道里传来熟悉的声音：“夜十！你那边情况怎么样？”"),
        say("yeshi", "好兄弟——"),
        say("旁白", "粗鲁的嗓门打断了他：“别特么废话了，赶紧过来！！！”撤离点就在三百米外。"),
      ],
      bombard: { coords: [], damage: 80, targetUnitUids: STAIR },
    },
  ],
};

export const CHAMPION_UIDS = { YESHI, FANGCHANG, KUANGFENG, BSQUAD, GUERRILLAS, HUNTERS, GARRISON, MG, CONVOY, OULU, STAIR, INSTITUTE, STREET, MG_NEST, ROOFTOP, PARKING };
