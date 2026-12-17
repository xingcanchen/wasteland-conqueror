import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 323~327 章：青石县大捷后，楚光把战线推到县城以北十公里的松林峪，防线修在南侧高地上（323）。
// 牙氏族把全部装甲运来，军师迪隆等一场暴雨好让飞机投不准；楚光干脆用干冰给他下了一场（323~324）。
// 二十七辆征服者十号分五个梯队冲锋。死亡兵团三百人守南侧高地：坑道里的炸药包炸断第一梯队的履带，
// 蚊子的五十架 W-2 雨停后俯冲第四、五梯队（落羽撞坦克拿首杀，五十架全灭），
// 坦克冲到战壕前二十米时上百架六旋翼无人机钻进底盘，二十七辆全灭（324~325）。
// 坚守任务完成后死亡兵团选了“战斗至最后一刻”，在熊牙两支千人队的围攻下撑了一个小时，无一被俘（325~326）。
// 迪隆刚站上高地，H-1 空中炮艇打掉仅剩的防空卡车；楚光带近千名玩家反攻，十分钟夺回高地，
// 骷髅兵团的装甲卡车冲上北侧高地切断退路，松林里的掠夺者全部投降（326）。迪隆死在战壕里，熊牙、图门被俘（327）。
const MAP = [
  "MF.F.u.FRF.u.F.M", // 0
  "F.F..F.FCF.F..FF", // 1 北侧高地(8,1)：迪隆的指挥所；两翼是 100mm 炮阵地
  ".F.FF.F.R.FF.F.F", // 2
  "FF.F.FF.R.F.FF.F", // 3 松林
  "F.FF.F.FRF.FF.FF", // 4
  ".FF.FF.FR.FF.F.F", // 5
  "F..F..F.R.F..F..", // 6 山脚：拒马、陷坑和盖着草皮的坑道口
  "M.u.u.uuCuu.u.uM", // 7 南侧高地(8,7)：壕沟和防炮洞
  "MM..u...R..u..MM", // 8
  "F.F.....R....F.F", // 9
  "FF.F...RCR..F.FF", // 10 南坡后的炮兵阵地(8,10)
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const GUNLINE = ax(8, 10);
const HEIGHTS = ax(8, 7);
const NORTH = ax(8, 1);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const trench = { structure: { kind: "trench" as const, faction: "alliance" as const } };
// 南侧高地上的壕沟：从 (6,7) 到 (10,7)
const TRENCH_COLS = [6, 7, 9, 10];
const TRENCH = [HEIGHTS, ...TRENCH_COLS.map((col) => ax(col, 7))];

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 第一兵团的 100mm 炮阵地：高地丢了以后，迪隆下一步就是来端它（326）
  { ...site(8, 10, "松林峪南坡 · 炮兵阵地", "alliance", true), ...noIncome },
  { ...site(8, 7, "南侧高地 · 死亡兵团阵地", "alliance", true), ...noIncome, ...trench },
  ...TRENCH_COLS.map((col): GridBrush => ({ col, row: 7, terrain: "ruins", ...trench })),
  site(8, 1, "北侧高地 · 迪隆指挥所", "raiders", true),
];
// 南侧高地和它背后归我们，松林和北侧高地归牙氏族
const startOwner = (_col: number, row: number) => (row >= 7 ? "alliance" : "raiders");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
const gunmen = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "slum_gang_gunmen", "raiders", col, row, undefined, 1, vet);
const tank = (uid: string, col: number, row: number) => u(uid, "conqueror_10", "raiders", col, row);
const aaTruck = (uid: string, col: number, row: number) => u(uid, "aa_quad_truck", "raiders", col, row);

// 死亡兵团：LV21，三百人，守南侧高地（324）。高地陷落时无一被俘（326）
const BIANYUAN = "sl-bianyuan";
const DEATH = [BIANYUAN, "sl-death-1", "sl-death-2", "sl-death-3", "sl-death-4", "sl-death-5", "sl-death-6", "sl-death-mortar"];
const death = [
  // 团长的指挥位在高地背后的防炮洞口；高地顶上那一格留给玩家自己派人上去
  u(BIANYUAN, "graycoat_infantry", "alliance", 8, 8, "bianyuan"),
  u(DEATH[1], "graycoat_infantry", "alliance", 6, 7),
  u(DEATH[2], "graycoat_infantry", "alliance", 7, 7),
  u(DEATH[3], "graycoat_infantry", "alliance", 9, 7),
  u(DEATH[4], "graycoat_infantry", "alliance", 10, 7),
  u(DEATH[5], "graycoat_infantry", "alliance", 4, 7),
  u(DEATH[6], "graycoat_infantry", "alliance", 12, 7),
  u(DEATH[7], "mortar_squad", "alliance", 7, 8),
];
// 后方的炮兵阵地：两门 100mm 榴弹炮和守炮的第一兵团
const gunline = [
  u("sl-howitzer-1", "howitzer_100mm", "alliance", 7, 10),
  u("sl-howitzer-2", "howitzer_100mm", "alliance", 9, 10),
  u("sl-first-corps", "graycoat_infantry", "alliance", 8, 10),
];

// 第一梯队：七辆征服者十号打正面，车队队长巴格罗；梯队之间是四联装防空卡车和超编百人队（324）
const E1 = ["sl-e1-tank-1", "sl-e1-tank-2", "sl-e1-tank-3"];
const START_AA = ["sl-aa-1", "sl-aa-2"];
const echelon1 = [
  hold(tank(E1[0], 7, 5), 1, ax(7, 6)),
  hold(tank(E1[1], 8, 5), 1, ax(8, 6)),
  hold(tank(E1[2], 9, 5), 1, ax(9, 6)),
  hold(aaTruck(START_AA[0], 7, 4), 1),
  hold(aaTruck(START_AA[1], 9, 4), 1),
  mob("sl-e1-inf-1", 6, 5), mob("sl-e1-inf-2", 6, 4), mob("sl-e1-inf-3", 10, 4),
  mob("sl-e1-inf-4", 10, 5), mob("sl-e1-inf-5", 8, 4), mob("sl-e1-inf-6", 8, 3),
];
// 北侧高地：迪隆的指挥所和两翼的 100mm 炮（324）
const north = [
  hold(mob("sl-hq-guard", 8, 1, 3), 0),
  hold(mob("sl-hq-1", 7, 1, 2), 1, NORTH),
  hold(mob("sl-hq-2", 9, 1, 2), 1, NORTH),
  hold(u("sl-gun-1", "howitzer_100mm", "raiders", 4, 1), 0),
  hold(u("sl-gun-2", "howitzer_100mm", "raiders", 12, 1), 0),
];

// 第二、第三梯队向两侧散开，三个方向同时进攻（324）
const E23 = ["sl-e2-tank-1", "sl-e2-tank-2", "sl-e3-tank-1", "sl-e3-tank-2"];
const flank = [
  hold(tank(E23[0], 3, 5), 1, ax(4, 6)),
  hold(tank(E23[1], 4, 6), 1, ax(5, 6)),
  hold(tank(E23[2], 12, 5), 1, ax(11, 6)),
  hold(tank(E23[3], 12, 6), 1),
  mob("sl-e2-inf-1", 2, 6), mob("sl-e2-inf-2", 0, 5), mob("sl-e3-inf-1", 14, 6), mob("sl-e3-inf-2", 14, 5),
];
// 第四、第五梯队：十辆坦克、二十辆防空卡车、五支百人队，沿第一梯队的路线突击（324）
const LUOYU_KILL = "sl-e4-tank-1";
const E45 = [LUOYU_KILL, "sl-e5-tank-1"];
const E45_AA = "sl-e4-aa";
const reserve = [
  tank(E45[0], 8, 2),
  hold(tank(E45[1], 9, 2), 1, ax(8, 5)),
  aaTruck(E45_AA, 7, 2),
  mob("sl-e4-inf-1", 5, 2), mob("sl-e4-inf-2", 12, 2),
];
const TANKS = [...E1, ...E23, ...E45];

// 熊牙亲自带两千余人穿过松林攻上来（325）
const XIONGYA = ["sl-xy-1", "sl-xy-2", "sl-xy-3", "sl-xy-4", "sl-xy-5", "sl-xy-6", "sl-xy-7", "sl-xy-8"];
const xiongya = [
  mob(XIONGYA[0], 7, 3, 2), mob(XIONGYA[1], 9, 3, 2), mob(XIONGYA[2], 4, 3, 2), mob(XIONGYA[3], 11, 3, 2),
  mob(XIONGYA[4], 2, 3, 2), mob(XIONGYA[5], 14, 3, 2), gunmen(XIONGYA[6], 5, 4, 2), gunmen(XIONGYA[7], 11, 4, 2),
];
const wave2 = [mob("sl-w2-1", 6, 2, 2), mob("sl-w2-2", 10, 2, 2), mob("sl-w2-3", 2, 2, 2), mob("sl-w2-4", 14, 2, 2)];

// 326：迪隆站上南侧高地。工事只装得下一千人，仅剩的七辆防空卡车停在山脚
const OCCUPIERS = ["sl-occ-1", "sl-occ-2", "sl-occ-3", "sl-occ-4", "sl-occ-5"];
const FALL_AA = ["sl-occ-aa-1", "sl-occ-aa-2"];
const occupiers = [
  hold(mob(OCCUPIERS[0], 8, 7, 2), 0),
  hold(mob(OCCUPIERS[1], 8, 6, 2), 1, HEIGHTS),
  hold(mob(OCCUPIERS[2], 6, 6, 2), 1, ax(7, 7)),
  hold(mob(OCCUPIERS[3], 10, 6, 2), 1, ax(9, 7)),
  hold(mob(OCCUPIERS[4], 5, 7, 2), 1, ax(6, 7)),
  hold(aaTruck(FALL_AA[0], 7, 6), 0),
  hold(aaTruck(FALL_AA[1], 9, 6), 0),
];
const ALL_AA = [...START_AA, E45_AA, ...FALL_AA];

// 326：楚光带近千名玩家反攻。骷髅兵团的装甲卡车最先冲上高地，丛林、风暴兵团冲进战壕
const MOLES = "sl-moles";
const SHAJI = "sl-shaji";
const COUNTER = [MOLES, "sl-aa-truck-2", "sl-irena", "sl-skeleton", SHAJI, "sl-jungle", "sl-quanshui", "sl-zhandilao", "sl-storm"];
const counter = [
  u(MOLES, "aa_quad_truck", "alliance", 7, 9, "moles"),
  u(COUNTER[1], "aa_quad_truck", "alliance", 9, 9),
  u(COUNTER[2], "graycoat_infantry", "alliance", 6, 9, "irena"),
  u(COUNTER[3], "graycoat_infantry", "alliance", 6, 10),
  u(SHAJI, "exo_infantry", "alliance", 5, 9, "shaji"),
  u(COUNTER[5], "exo_infantry", "alliance", 4, 10),
  u(COUNTER[6], "exo_infantry", "alliance", 10, 9, "quanshui"),
  u(COUNTER[7], "graycoat_infantry", "alliance", 11, 9, "zhandilao"),
  u(COUNTER[8], "graycoat_infantry", "alliance", 11, 10),
];

// 松林峪中部：边缘划水呼叫的五轮覆盖射击
const MID = [ax(6, 5), ax(7, 5), ax(8, 5), ax(9, 5), ax(10, 5), ax(6, 4), ax(7, 4), ax(8, 4), ax(9, 4), ax(10, 4), ax(7, 6), ax(8, 6), ax(9, 6)];
// 行进中的第四、第五梯队挨炸的那段路
const ROAD_NORTH = [ax(7, 2), ax(8, 2), ax(9, 2), ax(7, 3), ax(8, 3), ax(9, 3), ax(8, 4), ax(5, 2), ax(12, 2)];

export const STAGE_SONGLINYU_212: ScenarioDef = {
  ...blueprint212("all-212-songlinyu"), width: 16, height: 11,
  mapArtOrder: 7,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落牙氏族 · 迪隆的装甲与五支千人队" },
  // 前线没有避难所：不能征兵。阵亡的玩家三天后在曙光城复活，这一仗里回不来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["bianyuan", "moles", "irena", "shaji", "quanshui", "zhandilao"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 15,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 2 as const } : t)),
  units: [...death, ...gunline, ...echelon1, ...north],
  objectives: [
    { id: "obj-sl-gunline", type: "survive", text: "守住南坡后的炮兵阵地（失守即失败），直到夺回南侧高地",
      targetCoords: [GUNLINE], untilEventIds: ["evt-sl-retake"] },
    { id: "obj-sl-heights", type: "capture", text: "反攻打响后，南侧高地要在我方手里",
      targetCoords: [HEIGHTS], afterEventIds: ["evt-sl-retake"] },
    { id: "obj-sl-north", type: "capture", text: "骷髅兵团冲上北侧高地，切断掠夺者的退路",
      targetCoords: [NORTH], afterEventIds: ["evt-sl-north"] },
    { id: "obj-sl-xiongya", type: "eliminate", text: "战斗至最后一刻：骷髅兵团冲上北侧高地之前，打垮熊牙带上来的先头",
      targetUnitUids: XIONGYA, afterEventIds: ["evt-sl-stand"], optional: true },
    { id: "obj-sl-trench", type: "eliminate", text: "反攻时肃清战壕里的残敌（骷髅兵团冲上北侧高地之前）",
      targetUnitUids: OCCUPIERS, afterEventIds: ["evt-sl-fall"], optional: true },
  ],
  introDialogues: [
    say("旁白", "212年5月。青石县大捷之后，楚光把战线推到了县城以北十公里的松林峪。"),
    say("旁白", "防线修在南侧高地。对峙半个多月，新联盟往北倾泻上千枚炮弹，对方缩在防炮洞里不出。"),
    say("旁白", "牙氏族把全部装甲从西洲运了过来。坐镇前线的是军师迪隆，曾是军团的万夫长。"),
    say("旁白", "二十七辆征服者十号坦克，近五十辆四联装防空卡车，五支千人队，后面还有100mm火炮。"),
    say("旁白", "迪隆在等一场暴雨。雨天里，新联盟的螺旋桨飞机只能靠目视投弹，打不准。"),
    say("旁白", "南侧高地上是密密麻麻的壕沟和防炮洞。81号钢铁厂一周造出了五百座钢制反坦克拒马。"),
    say("旁白", "拒马填不满一公里宽的战线，玩家们就在山脚下挖坑、埋陷阱。"),
    say("chuguang", "既然你们这么苟……那我就帮你们一把好了！"),
    say("旁白", "云层上，联盟的H-1“蜻蜓”通用飞机倒下三百公斤干冰。雨，落了下来。"),
    say("熊牙", "哈哈哈哈！看来连老天都站在我们这边！"),
    say("迪隆", "各单位注意！启用一号作战方案，所有人立刻带着你们的家伙，前往战斗位置集合！"),
    say("迪隆", "决战时刻已至！"),
  ],
  victoryDialogues: [
    say("旁白", "北侧的山头也被新联盟占领。装死的百夫长瓦布被从尸体堆里拖了出来。"),
    say("旁白", "千夫长熊牙和副手图门被俘。迪隆死在战壕里，一枚37mm高爆弹炸飞了他的左半边脑袋。"),
    say("旁白", "一个当过一次逃兵的人，死在了不属于自己的战场。没人想得明白，他到底图什么。"),
    say("旁白", "死亡兵团守高地的三百人，一个也没有撤。他们选的那条支线，叫“战斗至最后一刻”。"),
    say("旁白", "牙氏族丧失了和新联盟对抗的一切底牌。松林峪往北，就是西洲。"),
  ],
  events: [
    // 324：一号作战方案。后方的 100mm 火炮齐射十分钟，第一梯队出现在对面山头
    {
      id: "evt-sl-barrage", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "敌军后方的100mm火炮对着南侧高地齐射，整整十分钟没有停。"),
        say("负债大眼", "妈耶……这帮土匪什么时候这么有钱了。"),
        say("旁白", "二十七辆坦克排成箭头阵型，分五个梯队，第一梯队七辆打头。梯队间是防空卡车和超编百人队。"),
        { ...say("bianyuan", "对面山头出现敌方坦克！一共七辆！"), ifAlive: [BIANYUAN] },
        { ...say("bianyuan", "不着急！等对面的所有坦克都进入范围再打！咱们争取一次将他们歼灭，不给他们撤退的机会！"), ifAlive: [BIANYUAN] },
        say("旁白", "守南侧高地的是死亡兵团，三百人。指挥部的命令：不惜一切代价摧毁坦克，阻止掠夺者冲上高地。"),
      ],
      bombard: { coords: TRENCH, damage: 20, targetFactions: ["alliance"] },
    },
    // 324：边缘划水呼叫炮击，覆盖射击五轮
    {
      id: "evt-sl-call", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("bianyuan", "这里是死亡兵团，呼叫炮击支援，坐标松林峪中部区域，覆盖射击五轮！"), ifAlive: [BIANYUAN] },
        { ...say("bianyuan", "敌人的坦克已经近在咫尺，但胜利终将属于我们！"), ifAlive: [BIANYUAN] },
        { ...say("bianyuan", "就让我们山脚下的森林，成为他们的坟墓！"), ifAlive: [BIANYUAN] },
        { ...say("旁白", "死亡兵团呼叫了炮击支援：坐标松林峪中部区域，覆盖射击五轮。"), ifDead: [BIANYUAN] },
      ],
      bombard: { coords: MID, damage: 35, targetFactions: ["raiders"] },
    },
    // 324：坑道里跳出腰缠炸药的玩家，第一梯队七辆抛锚五辆
    {
      id: "evt-sl-tunnel", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "第一梯队打正面。我方100mm榴弹落在征服者十号的装甲上，只是刮痧。"),
        say("旁白", "泥地里，盖着草皮的木板忽然掀开。腰缠炸药的玩家跳出来，扑向了履带。"),
        say("旁白", "车队队长巴格罗吼道：“瓦布，让你的人留意脚下！那些蓝外套在高地下面挖了坑道！”"),
        say("旁白", "第一梯队七辆坦克，转眼抛锚了五辆。剩下的两辆不敢再冲，随行的步兵减员四成。"),
      ],
      bombard: { coords: [], damage: 9999, targetFactions: ["raiders"], targetUnitUids: [E1[0], E1[2]] },
    },
    // 324：第二、三梯队两翼散开；曙光城北机场，蚊子的五十架 W-2 起飞；第四、五梯队跟上
    {
      id: "evt-sl-flank", trigger: "turn", turn: 3, unlessEventIds: ["evt-sl-north"],
      dialogues: [
        say("旁白", "第二、第三梯队向两侧散开，三个方向同时压了上来。"),
        say("旁白", "曙光城北机场。飞行教练蚊子一声令下：“登机——！”五十架W-2依次滑出了跑道。"),
        say("luoyu", "教练！你确定这破——我的意思是这飞机雨天真的能开吗？"),
        say("wenzi", "不碍事儿！我做了防水！"),
        say("wenzi", "别想那么多，跟着老子把电门踩到底，干就完事儿了！奥利给！"),
        { ...say("bianyuan", "……敌方坦克已经进入交战范围，他们正在朝我们开火！妈的，你们还有多久？！"), ifAlive: [BIANYUAN] },
        say("wenzi", "二十分钟！我们正在全速前进！你们撑住！"),
        say("迪隆", "第四、第五梯队跟上，沿着第一梯队的前进路线突击！"),
        say("旁白", "十辆坦克随即压上。"),
      ],
      spawnUnits: [...flank, ...reserve],
    },
    // 324~325：雨停了。五十架 W-2 分三路俯冲行进中的第四、第五梯队
    {
      id: "evt-sl-airraid", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "雨忽然停了。云被撕开，露出了晴空和彩虹。迪隆这才意识到，那是一场人工降雨。"),
        say("旁白", "“防空车队！注意你们的头顶！”“敌机来袭！！”"),
        say("wenzi", "A队跟着我上！B、C侧翼迂回！"),
        say("wenzi", "就算只有一次俯冲，也要给老子把航弹扔下去再死！"),
        say("旁白", "五十架W-2分三路俯冲，扑向行进中的第四、第五梯队。防空车打出了绿色的曳光弹。"),
      ],
      bombard: { coords: ROAD_NORTH, damage: 60, targetFactions: ["raiders"] },
    },
    // 325：落羽连人带飞机撞上坦克，拿下坦克首杀；五十架飞机全灭
    {
      id: "evt-sl-luoyu", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "落羽的飞机被打成了筛子。他把电门踩到底，直扑最近的那辆坦克。"),
        say("luoyu", "爷跟你们拼了！"),
        say("旁白", "全服公告：恭喜玩家“落羽”成功拿下本场战役坦克首杀。"),
        say("wenzi", "好兄弟！三天后见！"),
        say("wenzi", "老子也拼了！"),
        say("旁白", "几分钟里五辆坦克报废，剩下的五辆冲进了松林。五十架飞机，一架也没有回去。"),
      ],
      bombard: { coords: [], damage: 9999, targetFactions: ["raiders"], targetUnitUids: [LUOYU_KILL] },
    },
    // 325：坦克冲到战壕前二十米，上百架六旋翼无人机钻进底盘。二十七辆坦克全灭
    {
      id: "evt-sl-drones", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "无后坐力炮打不穿征服者十号。坦克冲到了离战壕二十米的地方。"),
        say("迪隆", "结束了。"),
        say("旁白", "上百架六旋翼无人机从战壕起飞，钻进坦克底盘引爆。负债大眼一人操控了五架。"),
        say("旁白", "右翼、左翼的装甲矛头先后被粉碎，逃进松林的那几辆也被追上。二十七辆坦克，全灭。"),
        say("工地少年与砖", "哈哈哈！干的漂亮！"),
        say("滚筒洗头机", "这回可算是爽到了。"),
        say("负债大眼", "妈的，你们是爽了，老子差点儿晕过去……"),
        { ...say("bianyuan", "好家伙，我们刚才至少灭了一支千人队！"), ifAlive: [BIANYUAN] },
      ],
      bombard: { coords: [], damage: 9999, targetFactions: ["raiders"], targetUnitUids: TANKS },
    },
    // 325：坚守任务完成。死亡兵团选了“战斗至最后一刻”；熊牙带两千余人攻上来
    {
      id: "evt-sl-stand", trigger: "turn", turn: 5, unlessEventIds: ["evt-sl-north"],
      dialogues: [
        say("图门", "……我们现在该怎么办。"),
        say("迪隆", "让炮兵、第三千人队准备……新联盟的抵抗已是强弩之末，不能让先头部队的牺牲浪费。"),
        say("迪隆", "至少，我们得把这座高地啃下来！"),
        say("旁白", "VM弹出提示：坚守任务已完成，反攻两小时后开始。炸毁补给去撤离点，可得银盾牌。"),
        say("旁白", "另一条支线是“战斗至最后一刻”，奖励金盾牌。这块盾牌，还没有人拿到过。"),
        say("旁白", "三百人打没了一百九十八个，还剩一百零二人。"),
        { ...say("bianyuan", "这下可真特么成死亡黑车了……"), ifAlive: [BIANYUAN] },
        { ...say("bianyuan", "兄弟们！我们的任务已经完成了！……或者——战斗至最后一刻！"), ifAlive: [BIANYUAN] },
        say("旁白", "“撤个鸡儿！谁爱撤谁撤！”“永不撤退！”“向管理者献上忠诚！”"),
        say("旁白", "松林里，熊牙亲自带着两千多人攻了上来。"),
      ],
      spawnUnits: xiongya,
    },
    {
      id: "evt-sl-wave2", trigger: "turn", turn: 6, unlessEventIds: ["evt-sl-north"],
      dialogues: [
        say("旁白", "炮火把高地轰得面目全非。熊牙抬头望着那片阵地，心里竟生出了一丝胆怯。"),
      ],
      spawnUnits: wave2,
    },
    // 326：一小时后迪隆站上南侧高地。没有抓到一个俘虏
    {
      id: "evt-sl-fall", trigger: "turn", turn: 8, unlessEventIds: ["evt-sl-north"],
      dialogues: [
        say("旁白", "一个小时后，迪隆站上了南侧高地。不到两百人，在两支千人队的围攻下撑了一个小时。"),
        say("旁白", "没有抓到一个俘虏。那些人把最后一颗手榴弹留给了自己。"),
        say("熊牙", "一共找到了五百……我的意思是两百七十具尸体。"),
        say("旁白", "掠夺者伤亡两千四百一十人，还能动的三千一百二十二人，防空卡车只剩七辆。"),
        say("熊牙", "我们没法和首领大人交代……他会暴跳如雷地把我们送去喂鬣狗。"),
        say("迪隆", "继续南下。"),
        say("熊牙", "你疯了吗？！继续南下？！光是这一座高地，我们就丢下了八百多具尸体，我们拿什么打青石县！"),
        say("迪隆", "拿命。"),
        say("迪隆", "回收弹药，我们半小时后出发。"),
      ],
      seizeTiles: { coords: TRENCH, faction: "raiders" },
      bombard: { coords: [], damage: 9999, targetFactions: ["alliance"], targetUnitUids: DEATH },
      spawnUnits: [...occupiers, ...counter],
      // 老玩家、硬核：没挤进防炮洞的人退进松林，沿公路两侧接着打
      difficultySpawns: {
        veteran: [hold(mob("sl-v-fall-1", 7, 3, 2), 1), hold(mob("sl-v-fall-2", 9, 3, 2), 1)],
        veteranOnly: [hold(mob("sl-vo-fall-1", 5, 5, 2), 1), hold(mob("sl-vo-fall-2", 11, 5, 2), 1), hold(mob("sl-vo-fall-3", 7, 2, 2), 1), hold(mob("sl-vo-fall-4", 9, 2, 2), 1),
          hold(mob("sl-vo-fall-5", 6, 3, 2), 1), hold(mob("sl-vo-fall-6", 10, 3, 2), 1), hold(mob("sl-vo-fall-7", 8, 2, 2), 1),
          hold(mob("sl-vo-fall-8", 4, 4, 2), 1), hold(mob("sl-vo-fall-9", 12, 4, 2), 1)],
        hardcore: [hold(mob("sl-h-fall-1", 11, 5, 3), 1), hold(mob("sl-h-fall-2", 8, 2, 3), 1)],
      },
    },
    // 326：H-1 空中炮艇先打掉仅剩的防空卡车，再降到五六百米点射
    {
      id: "evt-sl-gunship", trigger: "turn", turn: 8, afterEventIds: ["evt-sl-fall"],
      dialogues: [
        say("旁白", "乌云下盘旋着一架十字架似的飞机。那是H-1空中炮艇，机身侧面的二联装37mm航炮开火了。"),
        say("旁白", "仅剩的七辆防空卡车先被打掉。飞机降到五六百米，朝着高地一串串点射。"),
        say("旁白", "高地上的工事只装得下一千人。三十个防炮洞塞满了，其余的人往北坡的松林里逃。"),
      ],
      bombard: { coords: [], damage: 9999, targetFactions: ["raiders"], targetUnitUids: ALL_AA },
    },
    // 326：楚光带近千名玩家赶到；十二枚 100mm 炮弹落在高地上，冲锋号响
    {
      id: "evt-sl-charge", trigger: "turn", turn: 8, afterEventIds: ["evt-sl-gunship"],
      dialogues: [
        say("旁白", "楚光身披动力装甲，带着近千名玩家赶到战场边缘。无人机画面里，是死亡兵团的遗体。"),
        say("chuguang", "联盟会记住你们的牺牲。"),
        say("chuguang", "全军——前进！"),
        say("旁白", "十二枚100mm炮弹落在高地上。冲锋号响了。"),
        { ...say("moles", "不用管那些猫在战壕里的步兵！我们的目标是往北逃的那些人头！"), ifAlive: [MOLES] },
        { ...say("moles", "咱们直接开到北边的高地上收人头！"), ifAlive: [MOLES] },
      ],
      bombard: { coords: TRENCH, damage: 40, targetFactions: ["raiders"], targetUnitUids: OCCUPIERS },
    },
    // 326：丛林、风暴兵团冲进战壕，十分钟夺回南侧高地
    {
      id: "evt-sl-retake", trigger: "capture", coord: HEIGHTS, afterEventIds: ["evt-sl-charge"],
      dialogues: [
        say("旁白", "丛林兵团和风暴兵团冲进了战壕。留在里面的掠夺者约有千人，被逼进了防炮洞。"),
        { ...say("shaji", "里面的人，投降不？"), ifAlive: [SHAJI] },
        { ...say("旁白", "没人回应。伏地劳模提醒他：你喊的是普通话，NPC听不懂。"), ifAlive: [SHAJI] },
        { ...say("shaji", "对哦……你怎么不早说。"), ifAlive: [SHAJI] },
        say("旁白", "丛林兵团的喷火兵走上前去。十分钟，南侧高地夺了回来。"),
      ],
    },
    // 326：骷髅兵团切断北边退路，松林里的掠夺者丢下武器投降
    {
      id: "evt-sl-north", trigger: "capture", coord: NORTH, afterEventIds: ["evt-sl-retake"],
      dialogues: [
        say("旁白", "骷髅兵团的六辆装甲卡车不到两分钟就突破了高地，穿过松林里坦克残骸夹道的路。"),
        { ...say("moles", "……都炸了也太可惜了。"), ifAlive: [MOLES] },
        say("旁白", "装甲卡车冲上北侧高地，切断退路。松林里的掠夺者丢下武器，全部投降。"),
        say("旁白", "留在南侧高地的掠夺者被全歼。"),
      ],
      surrenderFactions: ["raiders"],
      surrenderLog: "{n} 支掠夺者丢下武器投降",
    },
  ],
};

export const SONGLINYU_UIDS = { BIANYUAN, DEATH, E1, E23, E45, LUOYU_KILL, TANKS, START_AA, ALL_AA, XIONGYA, OCCUPIERS, FALL_AA, COUNTER, MOLES, SHAJI };
