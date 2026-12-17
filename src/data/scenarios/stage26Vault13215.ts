import type { ScenarioDef, TerrainType, UnitInstance } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 1047~1048 章：“天雷”照射过后的 13 号避难所地表。骷髅兵团从北（开拓城方向）、死亡和沙漠兵团从南（拉文卡方向）合围，
// 一夜之间突破人形战斗装甲守的三道防线；天虹的仿生躯壳被塔兰斩首，莫尔顿的复制体倒在死亡兵团手里，清晨肃清。
// 987~1046（太空坟场、夺回猎户号、盖亚、近轨平台、地下守望者起事、莫尔顿自尽、天雷）写进开场；1048 战后写进胜利对白，停在燃烧兵团还在拉格朗日点。
// 地下城市、中转站和服务器都在场外；门本身只是背景，不设复活点。三道防线是围着门前广场压缩过的环段，方位是示意。
const MAP = [
  "U....C.........U", // 0 北路兵站(5,0)，往北是场外的开拓城
  "....RRR.........", // 1 骷髅兵团的奇美拉和四号坦克
  "..U..C....U.....", // 2 北外线(5,2)，人形战斗装甲和自动炮台
  "...UU...C.UUUU..", // 3 北二线(8,3)；东面残骸里藏着无人机蜂房(11,3)
  "U.......R.....U.", // 4 北三线：混凝土地堡(6,4)/(8,4)/(10,4)
  "...U....C...CU..", // 5 门前广场(8,5)，合金巨门在场外地下；东面回收调度点(12,5)
  "....R...R...R...", // 6 南三线：混凝土地堡(6,6)/(8,6)/(10,6)
  "..UUU...C..U....", // 7 南二线(8,7)；西面残骸里藏着无人机蜂房(4,7)
  "......U....C..U.", // 8 南外线(11,8)
  "................", // 9 死亡兵团的死亡之爪骑兵、沙漠兵团
  "U.........C....U", // 10 南路兵站(10,10)，往南是场外的拉文卡
];
const TERRAIN: Record<string, TerrainType> = { R: "road", ".": "plains", C: "city", U: "ruins" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const N_OUTER = ax(5, 2);
const S_OUTER = ax(11, 8);
const N_SECOND = ax(8, 3);
const S_SECOND = ax(8, 7);
const GATE = ax(8, 5);
const DISPATCH = ax(12, 5);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(5, 0, "北路兵站", "alliance"), incomeCoins: 25, incomeAlloy: 8 },
  { ...site(10, 10, "南路兵站", "alliance"), incomeCoins: 25, incomeAlloy: 8 },
  { ...site(5, 2, "北外线", "celestials", true), incomeCoins: 10, incomeAlloy: 4 },
  { ...site(11, 8, "南外线", "celestials", true), incomeCoins: 10, incomeAlloy: 4 },
  { ...site(8, 3, "北二线", "celestials", true), incomeCoins: 15, incomeAlloy: 5 },
  { ...site(8, 7, "南二线", "celestials", true), incomeCoins: 15, incomeAlloy: 5 },
  { ...site(8, 5, "门前广场", "celestials", true), incomeCoins: 20, incomeAlloy: 6 },
  { ...site(12, 5, "回收调度点", "celestials"), incomeCoins: 20, incomeAlloy: 8 },
  // 第三道防线：门前的混凝土地堡
  ...[[6, 4], [8, 4], [10, 4], [6, 6], [8, 6], [10, 6]].map(([col, row]): GridBrush =>
    ({ col, row, terrain: TERRAIN[MAP[row][col]], supplyRoad: MAP[row][col] === "R", structure: { kind: "bunker", faction: "celestials" } })),
];
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 北路兵站: 1, 南路兵站: 1, 北外线: 1, 南外线: 1, 北二线: 2, 南二线: 2, 门前广场: 2, 回收调度点: 2 };
// 北面两排是骷髅兵团的出发阵地，南面两排是死亡和沙漠兵团的；中间是天人的防区
const startOwner = (_col: number, row: number) => (row <= 1 || row >= 9 ? "alliance" : "celestials");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 骷髅兵团：鼹鼠坐在奇美拉里喊“开炮”（1047），四号坦克是联盟最新款
const MOLES = "u26-moles";
const skulls = [
  u(MOLES, "chimera_ifv", "alliance", 5, 1, "moles"),
  u("u26-chimera-1", "chimera_ifv", "alliance", 4, 0),
  u("u26-tank-1", "alliance_tank_4", "alliance", 3, 0),
  u("u26-tank-2", "alliance_tank_4", "alliance", 7, 0),
  u("u26-tank-3", "alliance_tank_4", "alliance", 6, 1),
  u("u26-skull-exo-1", "exo_infantry", "alliance", 2, 1),
  u("u26-skull-exo-2", "exo_infantry", "alliance", 8, 1),
];
// 死亡兵团骑着套了外骨骼的死亡之爪、近卫旅跟在后面，沙漠兵团跟着塔兰；南路也配了一辆骷髅兵团的奇美拉
const BIANYUAN = "u26-bianyuan";
const TALAN = "u26-talan";
const southCorps = [
  u("u26-chimera-2", "chimera_ifv", "alliance", 7, 10),
  u(BIANYUAN, "tamed_deathclaw", "alliance", 10, 9, "bianyuan"),
  u("u26-rider-1", "tamed_deathclaw", "alliance", 8, 9),
  u("u26-rider-2", "tamed_deathclaw", "alliance", 12, 9),
  u(TALAN, "desert_raiders", "alliance", 13, 9, "talan"),
  u("u26-desert-1", "desert_raiders", "alliance", 14, 9),
  u("u26-desert-2", "desert_raiders", "alliance", 13, 10),
  u("u26-death-1", "death_corps_guard", "alliance", 9, 10),
  u("u26-death-2", "death_corps_guard", "alliance", 11, 10),
];

// 天雷之后只剩机器：三米高的人形战斗装甲、人形大小的仿生兵、自动炮台与无人机蜂房（1046~1047）
const mech = (uid: string, col: number, row: number, radius: number) => hold(u(uid, "celestial_mech", "celestials", col, row), radius);
const android = (uid: string, col: number, row: number, radius: number, generalId?: string) => hold(u(uid, "celestial_android", "celestials", col, row, generalId), radius);
const turret = (uid: string, col: number, row: number) => hold(u(uid, "enlightenment_turret", "celestials", col, row), 0);

const TIANHONG = "u26-tianhong";
const MORTON = "u26-morton";
const HIVES = ["u26-hive-n", "u26-hive-s"];
const OUTER_MECHS = ["u26-no-mech-1", "u26-no-mech-2", "u26-so-mech-1", "u26-so-mech-2"];
const defenders: UnitInstance[] = [
  // 第一道防线：南北外线
  android("u26-no-hold", 5, 2, 0), mech(OUTER_MECHS[0], 4, 2, 1), mech(OUTER_MECHS[1], 6, 2, 1), turret("u26-no-turret", 8, 2),
  android("u26-so-hold", 11, 8, 0), mech(OUTER_MECHS[2], 10, 8, 1), mech(OUTER_MECHS[3], 12, 8, 1), turret("u26-so-turret", 8, 8),
  // 第二道防线，两道防线之间的残骸里藏着无人机蜂房
  android("u26-ns-hold", 8, 3, 0), mech("u26-ns-mech-1", 7, 3, 1), mech("u26-ns-mech-2", 9, 3, 1), turret(HIVES[0], 11, 3),
  android("u26-ss-hold", 8, 7, 0), android("u26-ss-guard", 7, 7, 1), mech("u26-ss-mech", 9, 7, 1), turret(HIVES[1], 4, 7),
  // 第三道防线：门前的地堡，战甲塞不进步兵工事，由仿生兵守
  android("u26-nt-1", 6, 4, 1), android("u26-nt-2", 8, 4, 0), android("u26-nt-3", 10, 4, 1),
  android("u26-st-1", 6, 6, 1), android("u26-st-2", 8, 6, 0), android("u26-st-3", 10, 6, 1),
  // 门前广场：莫尔顿的复制体和天虹都用军用仿生躯壳（不是三米高的战甲）
  android("u26-gate-hold", 8, 5, 0), android(MORTON, 6, 5, 1, "morton"), android(TIANHONG, 10, 5, 2, "tianhong"),
  // 回收调度点不派人钉守：仿生兵从这里调出来
];

// 回收调度点调出来补二线的战甲（占了调度点就不再来）
const RESERVE_1 = ["u26-reserve-1", "u26-reserve-2"];
const RESERVE_2 = ["u26-reserve-3", "u26-reserve-4"];
const reserve = (ids: string[], col: number) => [
  { ...u(ids[0], "celestial_mech", "celestials", col, 4), anchor: { ...N_SECOND, radius: 2 } },
  { ...u(ids[1], "celestial_mech", "celestials", col, 6), anchor: { ...S_SECOND, radius: 2 } },
];
// 天虹带上前线的莫尔顿亲卫
const GUARDS = ["u26-guard-1", "u26-guard-2"];
const MECHS = [...defenders.filter((x) => x.defId === "celestial_mech").map((x) => x.uid), ...RESERVE_1, ...RESERVE_2];

// 南海联盟巡洋舰的电磁脉冲：哪条外线先破就在那时打，只打一次。后撤的战甲挨了脉冲乱了阵脚，蜂房的无人机全砸回地上
const cruiser = (id: string, coord: typeof N_OUTER, other: string) => ({
  id, trigger: "capture" as const, coord, unlessEventIds: [other],
  dialogues: [
    say("旁白", "第一道防线快垮了，天虹把战甲撤向二线，纵深只留无人机蜂房。"),
    say("旁白", "西部海域，南海联盟的导弹巡洋舰射出两枚巡航导弹，电磁脉冲罩住了整片纵深。"),
    say("旁白", "往二线撤的战甲也挨了脉冲，顿时乱了阵脚。"),
  ],
  bombard: { coords: [], damage: 100, targetUnitUids: MECHS, targetFactions: ["celestials" as const] },
});
const drones = (id: string, coord: typeof N_OUTER, cruiserId: string) => ({
  id, trigger: "capture" as const, coord, afterEventIds: [cruiserId],
  dialogues: [say("旁白", "上万架自爆无人机刚起飞，就像雨点一样砸回了地上。两处蜂房都哑了。")],
  bombard: { coords: [], damage: 999, targetUnitUids: HIVES, targetFactions: ["celestials" as const] },
});

export const STAGE_26_VAULT13_215: ScenarioDef = {
  ...blueprint212("all-26-vault13-215"), width: 16, height: 11,
  hostileFactions: ["celestials"],
  factionLabels: { celestials: "启蒙会—天人地表防卫军" },
  // 回收调度点从仓库调出已有的仿生兵；战甲是精英，不自动造，只按剧情两批补二线
  enemyProduction: [{ faction: "celestials", unitIds: ["celestial_android"], startingFunds: { coins: 200, alloy: 60 },
    maxAlive: 30, maxProduced: 8, fromTurn: 2, untilTurn: 14 }],
  unlockedUnitIds: ["exo_infantry", "desert_raiders"], unlockedEliteIds: [],
  allowedGeneralIds: ["moles", "bianyuan", "talan"],
  startingResources: { coins: 240, alloy: 90, tech: 90, respawnPoints: 5 }, maxTurns: 20,
  tiles: buildScenarioGrid(16, 11, "alliance", "celestials", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...skulls, ...southCorps, ...defenders],
  // 老玩家：北三线地堡后面多一队仿生兵、门前多一队挨过天雷的半残仿生兵；硬核另在门前两侧地堡后面加两队（硬核不叠加老玩家这两队）
  difficultyUnits: {
    veteranOnly: [android("v26-1", 7, 4, 1), hold(u("v26-2", "celestial_android", "celestials", 9, 4, undefined, 0.5), 0)],
    hardcore: [android("h26-1", 9, 6, 1), android("h26-2", 7, 4, 1)],
  },
  objectives: [
    { id: "obj-26-lines", type: "capture", text: "突破南北外线和第二道防线，拿下13号避难所大门前的广场",
      targetCoords: [N_OUTER, S_OUTER, N_SECOND, S_SECOND, GATE], afterEventIds: ["evt-26-breach", "evt-26-gate"] },
    { id: "obj-26-commanders", type: "eliminate", text: "击败天虹和莫尔顿复制体的仿生躯壳", targetUnitUids: [TIANHONG, MORTON] },
    { id: "obj-26-dispatch", type: "capture", text: "拿下东面的回收调度点，断掉仿生兵和战甲的补充", targetCoords: [DISPATCH], optional: true },
  ],
  introDialogues: [
    say("旁白", "太空坟场一战，燃烧的太空队几乎全灭。夜十活了下来，帮蒋雪洲夺回了猎户号。"),
    say("旁白", "猎户号去了五光年外的盖亚，回来时，联盟的近轨防御平台已经造好。"),
    say("旁白", "215年，守望者在13号避难所里夺下中转站，医学奇迹拿到权限，封死了闸门。"),
    say("旁白", "启蒙会被关在大门外。莫尔顿不肯被仿生复制体顶替，开枪自尽，复制体接过了指挥。"),
    say("morton", "在大门解封之前，不惜一切代价守住防线。"),
    say("旁白", "日落时，联盟的“天雷”从轨道上照了一刻钟。地表的守军和变种人一个没剩。"),
    say("tianhong", "空间站毫无反应……被摆了一道。"),
    say("旁白", "剩下的全是不怕死的机器：人形战斗装甲、仿生兵和无人机蜂房，死守着三道防线。"),
    say("moles", "13号里的弟兄已经揭竿而起，是时候送这帮鼠辈下地狱了！前进！"),
  ],
  victoryDialogues: [
    say("旁白", "天虹的仿生躯壳倒在乱军里，沙漠兵团的塔兰一斧剁下了他的金属脑袋。"),
    say("talan", "BOSS！！！我抢到了！"),
    say("旁白", "莫尔顿的复制体断了胳膊和腿，问边缘划水：“你们怎么做到的？我们有现役人联军官。”"),
    say("bianyuan", "你们的仗打了三年，我们的仗打了两个世纪。你凭什么认为自己更专业？"),
    say("旁白", "机器照着旧命令打了一整晚。朝阳升起时，最后一台人形战斗装甲报废了。"),
    say("旁白", "十几个兵团一夜伤亡两万人，死亡兵团阵亡1.1万。三天后，他们会从培养舱里醒来。"),
    say("旁白", "第一军开进来接管战场，把启蒙会从别的避难所抢来的黑箱一车车拉走。"),
    say("旁白", "扳手批准拾荒者帮着打扫战场。管理者打算在这里建一座新的聚居地。"),
    say("旁白", "合金大门缓缓打开，守望者领着居民走进废土。庄岚拎着归墟的脖子走在后面。"),
    say("旁白", "燃烧兵团不在这里。他们的战场在拉格朗日点，那边的仗还没打完。"),
  ],
  events: [
    // 1047：雷霆扔下两枚 EMP 导弹，外线射出的追踪导弹失了准头；鼹鼠在奇美拉里喊开炮
    {
      id: "evt-26-thunder", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "“雷霆”扔下两枚EMP导弹。外线射出的追踪导弹像没头苍蝇，一头扎进沙子里。"),
        { ...say("moles", "开炮——！"), ifAlive: [MOLES] },
      ],
      bombard: { coords: [ax(4, 2), ax(5, 2), ax(6, 2), ax(8, 2), ax(8, 8), ax(10, 8), ax(11, 8), ax(12, 8)], damage: 170, targetFactions: ["celestials"] },
    },
    cruiser("evt-26-cruiser-n", N_OUTER, "evt-26-cruiser-s"),
    cruiser("evt-26-cruiser-s", S_OUTER, "evt-26-cruiser-n"),
    drones("evt-26-drones-n", N_OUTER, "evt-26-cruiser-n"),
    drones("evt-26-drones-s", S_OUTER, "evt-26-cruiser-s"),
    {
      id: "evt-26-reserve-1", trigger: "turn", turn: 4, unlessEventIds: ["evt-26-dispatch"],
      dialogues: [say("旁白", "回收调度点又调出两台人形战斗装甲，补进第二道防线。")],
      spawnUnits: reserve(RESERVE_1, 12),
    },
    {
      id: "evt-26-reserve-2", trigger: "turn", turn: 8, unlessEventIds: ["evt-26-dispatch"],
      dialogues: [say("旁白", "调度点把最后两台战甲也派了出来。")],
      spawnUnits: reserve(RESERVE_2, 13),
    },
    {
      id: "evt-26-dispatch", trigger: "capture", coord: DISPATCH,
      dialogues: [say("旁白", "回收调度点拿下了。分拣线停了，天人再调不出新的仿生兵和战甲。")],
      endProductionFactions: ["celestials"],
    },
    // 1047：四号坦克停上高坡，电磁炮点掉后撤的战甲
    {
      id: "evt-26-second-n", trigger: "capture", coord: N_SECOND,
      dialogues: [say("旁白", "四号坦克开上高坡，电磁炮一台台点掉后撤的战甲，陶钢脆得像纸。")],
    },
    // 1047：死亡之爪骑兵冲破第二道防线，20 毫米机炮跟不上蜥蜴的尾巴
    {
      id: "evt-26-second-s", trigger: "capture", coord: S_SECOND,
      dialogues: [
        { ...say("bianyuan", "准备战斗！！！"), ifAlive: [BIANYUAN] },
        say("旁白", "死亡之爪骑兵冲进第二道防线。战甲的20毫米机炮跟不上蜥蜴乱窜的尾巴。"),
      ],
    },
    // 1047：两道二线都破了，第三线摇摇欲坠；天虹下令战斗到最后一刻，带莫尔顿的亲卫上前线
    {
      id: "evt-26-breach", trigger: "capture", coord: N_SECOND, afterEventIds: ["evt-26-second-n", "evt-26-second-s"],
      dialogues: [
        { ...say("旁白", "第三道防线摇摇欲坠。天虹下令战斗到最后一刻，带着莫尔顿的亲卫压上了前线。"), ifAlive: [TIANHONG] },
        { ...say("旁白", "第三道防线摇摇欲坠。莫尔顿的亲卫照着“战斗到最后一刻”的命令压了上来。"), ifDead: [TIANHONG] },
        { ...say("tianhong", "你们这是自寻死路！等我们降临那天，会把你们屠杀殆尽！"), ifAlive: [TIANHONG] },
        { ...say("旁白", "这番咆哮没吓住谁。频道里反倒更热闹了：“刷BOSS了！！！”"), ifAlive: [TIANHONG] },
      ],
      spawnUnits: [
        { ...u(GUARDS[0], "celestial_android", "celestials", 9, 5), anchor: { ...GATE, radius: 1 } },
        { ...u(GUARDS[1], "celestial_android", "celestials", 7, 5), anchor: { ...GATE, radius: 1 } },
      ],
    },
    // 门前广场：合金巨门还关着，守望者在门里等天亮；机器不会投降
    {
      id: "evt-26-gate", trigger: "capture", coord: GATE, afterEventIds: ["evt-26-breach"],
      dialogues: [
        say("旁白", "门前广场拿下了。齿轮状的合金巨门还关着，守望者在门里等天亮。"),
        { ...say("旁白", "天虹的躯壳还在开火。机器不会投降，得把它拆了。"), ifAlive: [TIANHONG] },
        { ...say("bianyuan", "莫尔顿那铁疙瘩还在！死亡兵团，去把他拆了！"), ifAlive: [MORTON, BIANYUAN] },
      ],
    },
  ],
};

export const STAGE_26_HIVES = HIVES;
export const STAGE_26_OUTER_MECHS = OUTER_MECHS;
export const STAGE_26_RESERVES = [...RESERVE_1, ...RESERVE_2];
export const STAGE_26_GUARDS = GUARDS;
