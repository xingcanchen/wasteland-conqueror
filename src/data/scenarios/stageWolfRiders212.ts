import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 399 章：拿下 79 号避难所三天后，钢铁之心号炮击了玩家在瑞谷市城区架的临时通讯基站。
// 泉水指挥官在一座商场的五楼放了个无线电诱饵（对讲机里放的是相声），天黑后果然又挨了九发 100mm 炮弹。
// 雷契尔从落叶营地调来一支扈从军百人队，带着航空陆战队的十人队进城查看；
// 打头阵的“穿山甲”百夫长（联盟的双料特工战地佬）带着心腹进了商场，留在街上的人等着他回话。
// 墙壁和楼顶上的死亡之爪背上骑着人：死亡兵团的十七名狼骑兵先打一轮榴弹和破甲弹，再冲进街道。
// 不到三分钟，扈从军的百人队死伤惨重，军团的十人队几乎团灭；骑兵冲完一轮就撤，散进黑暗（399~400）。
// 残存的地面部队撤走之后，钢铁之心号朝那片城区投送了十多分钟的区域火力（399）。
const MAP = [
  "uu.uu.uRuu.uu.uu", // 0
  "u.uu.uuRu.uuu.u.", // 1
  "R.uu.u.Ruu.u.uuu", // 2  西边的小巷(0,2)
  ".uu.uu.R.uuu.u.u", // 3
  "u.u.u..Ruu..uu.u", // 4
  "RRRRRRRRRRCRRRRR", // 5  西边的小巷(0,5)　被炸塌的商场(10,5)
  "u.uu.u.Ru..u.uu.", // 6
  ".u.uu..R.uu.u.u.", // 7
  "R.u.uu.Ru.uu..uu", // 8  西边的小巷(0,8)
  "u.uu.u.Ruu.u.uu.", // 9
  "uu.u.uuRu.uu.u.u", // 10
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const MALL = ax(10, 5);
const EXITS = [ax(0, 2), ax(0, 5), ax(0, 8)];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const alley = (row: number): GridBrush =>
  ({ col: 0, row, terrain: "road", owner: "alliance", label: "钻进黑暗的小巷", isKeyObjective: true });

const brushes: GridBrush[] = [
  ...terrainBrushes,
  alley(2), alley(5), alley(8),
  { ...site(10, 5, "被炸塌的商场（无线电诱饵）", "legion"), ...noIncome },
  // 泉水和坟头捉鬼趴着看商场的那栋居民楼（399）
  { ...site(4, 0, "泉水趴着的居民楼楼顶", "alliance"), ...noIncome },
];
// 骑兵藏身的西半边是黑漆漆的楼群，东边那片街区是扈从军搜过来的地方
const startOwner = (col: number) => (col <= 5 ? "alliance" : "legion");

// 死亡兵团的十七名狼骑兵：骑着装了心灵干涉装置的死亡之爪，趴在墙壁和楼顶上（399）
const RIDERS = ["wr-rider-1", "wr-rider-2", "wr-rider-3", "wr-rider-4", "wr-rider-5", "wr-rider-6", "wr-rider-7"];
const rider = (i: number, col: number, row: number) => u(RIDERS[i], "tamed_deathclaw", "alliance", col, row);
const riders = [
  rider(0, 6, 3), rider(1, 6, 7), rider(2, 8, 2), rider(3, 8, 8),
  rider(4, 12, 2), rider(5, 13, 3), rider(6, 12, 8),
];
// 航空陆战队派来的十人队：披着黑袍，在后面压阵督战（399）
const MARINES = ["wr-marine-1", "wr-marine-2", "wr-marine-3"];
const marine = (i: number, col: number, row: number) => u(MARINES[i], "exo_infantry", "legion", col, row, undefined, 1, 2);
// 落叶营地的扈从军百人队：装备良莠不齐，打头阵、扫楼、探路（399）
const RETAINERS = ["wr-ret-1", "wr-ret-2", "wr-ret-3", "wr-ret-4", "wr-ret-5", "wr-ret-6"];
const retainer = (i: number, col: number, row: number) => u(RETAINERS[i], "scavenger_militia", "legion", col, row);
// 带队的军官：被一名扈从拖进商场，活了下来（399）
const OFFICER = "wr-officer";
const legion = [
  marine(0, 9, 4), marine(1, 9, 6), marine(2, 11, 5),
  retainer(0, 8, 4), retainer(1, 8, 6), retainer(2, 10, 4), retainer(3, 10, 6), retainer(4, 7, 5), retainer(5, 12, 5),
  u(OFFICER, "legion_decurion", "legion", 11, 4),
];
// 老玩家、硬核：街口多了几支扈从军（硬核在老玩家那两支之外再加两支）
const veteranExtra = [u("wr-ret-v1", "scavenger_militia", "legion", 11, 6), u("wr-ret-v2", "scavenger_militia", "legion", 9, 3)];
const hardcoreExtra = [u("wr-ret-h1", "scavenger_militia", "legion", 9, 7), u("wr-ret-h2", "scavenger_militia", "legion", 12, 4)];

// 钢铁之心号的区域火力：商场周围那几条街
const STREETS: { q: number; r: number }[] = [];
for (let row = 3; row <= 7; row++) for (let col = 6; col <= 13; col++) STREETS.push(ax(col, row));
const SURVIVORS = [OFFICER, ...RETAINERS, "wr-ret-v1", "wr-ret-v2", "wr-ret-h1", "wr-ret-h2"];

export const STAGE_WOLF_RIDERS_212: ScenarioDef = {
  ...blueprint212("all-212-wolfriders"), width: 16, height: 11,
  mapArtOrder: 8,
  hostileFactions: ["legion"],
  factionLabels: { legion: "扈从军百人队与航空陆战队十人队" },
  // 夜里的城区不是我们的据点：不能征兵，阵亡的玩家在后方复活，这一仗回不来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 6,
  tiles: buildScenarioGrid(16, 11, "alliance", "legion", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 2 as const } : t)),
  units: [...riders, ...legion],
  difficultyUnits: { veteran: veteranExtra, hardcore: hardcoreExtra },
  objectives: [
    { id: "obj-wr-marines", type: "eliminate", text: "打掉航空陆战队的十人队", targetUnitUids: MARINES },
    { id: "obj-wr-out", type: "evacuate", text: "冲完一轮就撤：至少五名狼骑兵钻进西边的小巷，躲开飞艇的炮火",
      targetUnitUids: RIDERS, targetCoords: EXITS, minCount: 5, afterEventIds: ["evt-wr-pullout"] },
    { id: "obj-wr-all", type: "evacuate", text: "七队狼骑兵一个不少地撤回来", targetUnitUids: RIDERS, targetCoords: EXITS,
      afterEventIds: ["evt-wr-pullout"], optional: true },
  ],
  introDialogues: [
    say("旁白", "拿下79号避难所的第三天。钢铁之心号还悬在瑞谷市上空，楚光留在前线安排复活点和临时基地。"),
    say("旁白", "玩家刚在城区架好的临时通讯基站，十分钟就挨了几炮。军团能定位二十公里内的无线电信号。"),
    say("旁白", "泉水指挥官趴在一栋居民楼的楼顶，旁边是坟头捉鬼。这家伙连枪都没带。"),
    say("quanshui", "那么大的信号功率，换我是对面的指挥官也会派人去看看。"),
    say("quanshui", "这里离飞艇太近了，他们的炮管八成已经对准了这片城区……等天黑吧。"),
    say("旁白", "天一黑，城里又冒出一个大功率信号。九发100mm炮弹给一座露天商场洗了个澡。"),
    say("旁白", "那是泉水放的诱饵：一个背包，一部电台，一支对讲机，循环播着相声。"),
    say("旁白", "雷契尔从落叶营地调来一支扈从军百人队，带着航空陆战队的十人队进城，要看看炸到了什么。"),
    say("旁白", "打头阵的“穿山甲”百夫长带着心腹进了商场。他是联盟的双料特工战地佬，知道接下来会发生什么。"),
  ],
  victoryDialogues: [
    say("旁白", "从交火到结束不到三分钟，对方几乎没形成有效的抵抗。骑兵散进黑暗，就像突然冲出来时一样。"),
    say("旁白", "被一名扈从拖进商场的军官缓过劲来，对穿山甲挤出一句“谢谢”。战地佬没说话，怕露出马脚。"),
    say("旁白", "“我们得从这里撤走……”“那些伤员呢？”军官眼里闪过一丝不忍：“他们……已经死了。”"),
    say("旁白", "钢铁之心号朝那片城区打了十多分钟的区域火力。舰桥上，麦克伦盯着被炮火点亮的街区。"),
    say("旁白", "先是比炮弹飞得还快的飞机，现在又是骑在死亡之爪身上冲锋的骑兵。他越打，对面越强。"),
    say("旁白", "参谋报告：城区里又冒出更多信号源，不同区域、不同频段，说的话谁也听不懂。"),
    say("旁白", "当天，第一批狼骑兵在官网上交了战报：冲完一轮就撤，几乎不用下马。"),
    say("bianyuan", "咳咳，你们私下喊喊就算了，当着垃圾君的面还是收敛一点儿。"),
    say("weiba", "可恶，尾巴也想养一只！QAQ"),
    say("sisi", "阿尾不骑肉肉了吗？"),
    say("旁白", "几天后，战地佬在群里报信：格里芬召集他们去落霞省的9号绿洲，那群大鼻子打算撤了。"),
    say("quanshui", "这是最后的机会，也是唯一的机会。在它撤离河谷行省之前，我们必须将它留在这里。"),
  ],
  events: [
    // 399：一轮先发制人的榴弹和手雷，打头阵的五名骑兵用破甲弹点穿重甲的人
    {
      id: "evt-wr-charge", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "商场外的街上一片寂静。站在外面的军官猜，里面的人要么死了，要么撤了。"),
        say("旁白", "月光洒在街上。他瞥见黑暗里一抹琥珀色的瞳孔，紧接着，是第二抹、第三抹……"),
        say("旁白", "墙壁和楼顶上的死亡之爪嘶吼着扑下来。更可怕的是，它们的背上骑着人！"),
        say("旁白", "先到的是一轮“旋风”榴弹和手雷，没穿护甲的扈从被炸得人仰马翻。"),
      ],
      bombard: { coords: STREETS, damage: 20, targetFactions: ["legion"] },
    },
    // 400：打头阵的五名狼骑兵用的是特制的破甲榴弹，专打穿重甲的人
    {
      id: "evt-wr-ap", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "打头阵的五名骑兵打的是特制破甲弹，专挑十人队里穿重甲的人。"),
      ],
      bombard: { coords: [], damage: 60, targetFactions: ["legion"], targetUnitUids: MARINES },
    },
    {
      id: "evt-wr-mall", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "商场里，李八的枪口跟着一名骑兵转，迟迟扣不下扳机。"),
        say("zhandilao", "不要开枪把那些怪物引来，我们不是它们的对手……"),
        say("旁白", "天上的飞艇只能干着急：双方已经短兵相接，炮弹落下来会连自己人一起炸。"),
      ],
    },
    // 399~400：街上没了能突袭的目标，骑兵毫不拖沓地撤退
    {
      id: "evt-wr-pullout", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "该撤了。狼骑兵几乎不下马作战，冲完一轮就撤才是最有效率的打法。"),
        say("旁白", "西边的几条小巷没有灯，钻进去就是一片黑。飞艇的炮口迟早会转过来。"),
      ],
    },
    // 399：残存的地面部队撤离
    {
      id: "evt-wr-withdraw", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "军官判断，没法确定对面在城里藏了多少只死亡之爪，指挥部不可能批准支援。"),
        say("旁白", "还能动的扈从和军官退进商场，从后门撤了。街上只剩哀嚎的伤员。"),
      ],
      withdrawUnitUids: SURVIVORS,
      withdrawLog: "{n} 支扈从军带着军官撤离城区",
    },
    // 399：钢铁之心号的区域火力，炮声响了十多分钟
    {
      id: "evt-wr-barrage", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "地面部队一撤，钢铁之心号的炮口就落了下来。那片城区被炮火照得通亮。"),
      ],
      bombard: { coords: STREETS, damage: 90, targetFactions: ["alliance"] },
    },
    {
      id: "evt-wr-barrage2", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "炮声还没停。还留在那几条街上的骑兵，躲不过这一轮。"),
      ],
      bombard: { coords: STREETS, damage: 90, targetFactions: ["alliance"] },
    },
  ],
};

export const WOLF_RIDERS_UIDS = { RIDERS, MARINES, RETAINERS, OFFICER, SURVIVORS, EXITS, MALL, STREETS };
