import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第十一关，启蒙会与天人视角的逆转推演（第 1043~1048 章）：地下会议上庄岚揭穿了启蒙会，守望者封死了 13 号的闸门（1043~1045）。
// 莫尔顿不肯被仿生复制体顶替，开枪自尽，复制体接过了指挥（1046）；日落时联盟的“天雷”照透地表，有机守军一个没剩（1047）。
// 剩下的是人形战斗装甲、仿生兵、自动炮台和无人机蜂房。原著里一夜之间三道防线全破，天虹被塔兰斩首，莫尔顿的复制体倒在死亡兵团手里（1047~1048）。
// 逆转推演：这一次，天虹和莫尔顿的复制体守住大门前的广场，撑到天亮。
// 只打仗：地图和主线第 26 关是同一片地表，地下城市、居民都在场外。
const MAP = [
  "U....C.........U", // 0 北路兵站(5,0)，往北是场外的开拓城
  "....RRR.........", // 1 骷髅兵团的奇美拉和四号坦克
  "..U..C....U.....", // 2 北外线(5,2)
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
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const GATE = ax(8, 5);
const N_SECOND = ax(8, 3);
const S_SECOND = ax(8, 7);
const N_OUTER = ax(5, 2);
const S_OUTER = ax(11, 8);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(5, 0, "北路兵站", "alliance"), ...noIncome },
  { ...site(10, 10, "南路兵站", "alliance"), ...noIncome },
  { ...site(5, 2, "北外线阵地", "celestials"), ...noIncome },
  { ...site(11, 8, "南外线阵地", "celestials"), ...noIncome },
  { ...site(8, 3, "北二线阵地", "celestials"), ...noIncome },
  { ...site(8, 7, "南二线阵地", "celestials"), ...noIncome },
  { ...site(8, 5, "13号避难所的门前广场", "celestials", true), ...noIncome },
  { ...site(12, 5, "地表守军指挥部", "celestials"), ...noIncome },
  // 第三道防线：门前的混凝土地堡
  ...[[6, 4], [8, 4], [10, 4], [6, 6], [8, 6], [10, 6]].map(([col, row]): GridBrush =>
    ({ col, row, terrain: TERRAIN[MAP[row][col]], structure: { kind: "bunker", faction: "celestials" } })),
];
// 北面两排是骷髅兵团的出发阵地，南面两排是死亡和沙漠兵团的；中间是天人的防区
const startOwner = (_col: number, row: number) => (row <= 1 || row >= 9 ? "alliance" as const : "celestials" as const);

// 天雷之后只剩机器：三米高的人形战斗装甲、人形大小的仿生兵、自动炮台与无人机蜂房（1046~1047）
const mech = (uid: string, col: number, row: number) => u(uid, "celestial_mech", "celestials", col, row, undefined, 1, 2);
const android = (uid: string, col: number, row: number) => u(uid, "celestial_android", "celestials", col, row, undefined, 1, 2);
const turret = (uid: string, col: number, row: number) => u(uid, "enlightenment_turret", "celestials", col, row, undefined, 1, 2);

// 天虹和莫尔顿的复制体都用军用仿生躯壳，不是三米高的战甲（1046）
const TIANHONG = "a11-tianhong";
const MORTON = "a11-morton";
const HIVES = ["a11-hive-n", "a11-hive-s"];
const OUTER = ["a11-no-mech-1", "a11-no-mech-2", "a11-so-mech-1", "a11-so-mech-2", "a11-no-turret", "a11-so-turret"];
const defenders = [
  { ...u(TIANHONG, "celestial_android", "celestials", 10, 5, "tianhong", 1, 3), morale: "high" as const },
  { ...u(MORTON, "celestial_android", "celestials", 6, 5, "morton", 1, 3), morale: "high" as const },
  android("a11-gate", 8, 5),
  // 第一道防线：南北外线
  android("a11-no-hold", 5, 2), mech(OUTER[0], 4, 2), mech(OUTER[1], 6, 2), turret(OUTER[4], 8, 2),
  android("a11-so-hold", 11, 8), mech(OUTER[2], 10, 8), mech(OUTER[3], 12, 8), turret(OUTER[5], 8, 8),
  // 第二道防线，两道防线之间的残骸里藏着无人机蜂房
  android("a11-ns-hold", 8, 3), mech("a11-ns-mech", 9, 3), turret(HIVES[0], 11, 3),
  android("a11-ss-hold", 8, 7), mech("a11-ss-mech", 7, 7), turret(HIVES[1], 4, 7),
];

// 骷髅兵团从北面来，鼹鼠坐在奇美拉里（1047）
const MOLES = "a11-moles";
const BIANYUAN = "a11-bianyuan";
const TALAN = "a11-talan";
const tank = (uid: string, col: number, row: number) => u(uid, "alliance_tank_4", "alliance", col, row, undefined, 1, 2);
const chimera = (uid: string, col: number, row: number, generalId?: string) => u(uid, "chimera_ifv", "alliance", col, row, generalId, 1, 2);
const exo = (uid: string, col: number, row: number) => u(uid, "exo_infantry", "alliance", col, row, undefined, 1, 2);
const rider = (uid: string, col: number, row: number, generalId?: string) => u(uid, "tamed_deathclaw", "alliance", col, row, generalId, 1, 2);
const raider = (uid: string, col: number, row: number, generalId?: string) => u(uid, "desert_raiders", "alliance", col, row, generalId, 1, 2);
const attackers = [
  chimera(MOLES, 5, 1, "moles"), chimera("a11-chimera-1", 4, 0), tank("a11-tank-1", 3, 0), tank("a11-tank-2", 7, 0), exo("a11-exo-1", 2, 1), exo("a11-exo-2", 8, 1),
  // 死亡兵团骑着套了外骨骼的死亡之爪，沙漠兵团跟着塔兰
  rider(BIANYUAN, 10, 9, "bianyuan"), rider("a11-rider-1", 8, 9), rider("a11-rider-2", 12, 9),
  raider(TALAN, 13, 9, "talan"), raider("a11-desert-1", 14, 9), chimera("a11-chimera-2", 7, 10),
];
// 1047：联盟十几个兵团一拨接一拨压上来
const NORTH2 = [tank("a11-tank-3", 6, 0), exo("a11-exo-3", 9, 0), chimera("a11-chimera-3", 1, 1)];
const SOUTH2 = [rider("a11-rider-3", 11, 10), raider("a11-desert-2", 13, 10), exo("a11-exo-4", 9, 10)];
const LAST = [tank("a11-tank-4", 10, 0), rider("a11-rider-4", 5, 10), raider("a11-desert-3", 15, 9)];

export const ADV11_UIDS = {
  TIANHONG, MORTON, HIVES, OUTER, MOLES, BIANYUAN, TALAN,
  NORTH2: NORTH2.map((x) => x.uid), SOUTH2: SOUTH2.map((x) => x.uid), LAST: LAST.map((x) => x.uid),
};
export const ADV11_COORDS = { GATE, N_SECOND, S_SECOND, N_OUTER, S_OUTER };

export const STAGE_ADV11_VAULT13_215: ScenarioDef = {
  ...blueprint212("adv-11-vault13-215"), playerFaction: "celestials", width: 16, height: 11,
  // 和主线第 26 关是同一片地表
  mapArtOrder: 26,
  hostileFactions: ["alliance"],
  factionLabels: { celestials: "启蒙会—天人地表守军", alliance: "联盟骷髅、死亡、沙漠兵团" },
  // 天雷之后只剩这些机器：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["tianhong", "morton"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 9,
  tiles: buildScenarioGrid(16, 11, "celestials", "alliance", brushes, startOwner),
  units: [...defenders, ...attackers],
  difficultyUnits: {
    veteran: [exo("a11-v-1", 11, 1)],
    hardcore: [exo("a11-h-1", 1, 0), rider("a11-h-2", 6, 9)],
  },
  objectives: [
    { id: "obj-a11-gate", type: "survive", text: "守住13号大门前的广场，撑到天亮", targetCoords: [GATE] },
    { id: "obj-a11-tianhong", type: "protect", text: "天虹的仿生躯壳不能倒下", targetUnitUids: [TIANHONG] },
    { id: "obj-a11-morton", type: "protect", text: "莫尔顿的复制体不能倒下", targetUnitUids: [MORTON] },
    { id: "obj-a11-second", type: "survive", text: "两道二线阵地也别丢", targetCoords: [N_SECOND, S_SECOND], optional: true },
    { id: "obj-a11-talan", type: "eliminate", text: "拦下沙漠兵团的塔兰，别让他的斧子摸到天虹身边", targetUnitUids: [TALAN], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从启蒙会和天人那一边打，结局不照原著。"),
    say("旁白", "地下会议上，庄岚揭穿了启蒙会。守望者封死了13号的闸门，启蒙会被关在了大门外。"),
    say("旁白", "莫尔顿不肯被仿生复制体顶替，开枪自尽。复制体面无表情地接过了指挥。"),
    say("morton", "在大门解封之前，不惜一切代价守住防线。"),
    say("旁白", "日落时，联盟的“天雷”从轨道上照了一刻钟。地表的守军和变种人一个没剩。"),
    say("tianhong", "空间站毫无反应……被摆了一道。"),
    say("旁白", "剩下的全是机器：人形战斗装甲、仿生兵、自动炮台和无人机蜂房。撑到天亮。"),
  ],
  victoryDialogues: [
    say("旁白", "朝阳升了起来。联盟的攻势停在了第三道防线前面。"),
    say("旁白", "这一次，天虹的脑袋还长在自己的仿生躯壳上。"),
    say("tianhong", "我说过，我们是不死的。"),
    say("morton", "大门还在。防线还在。"),
  ],
  events: [
    // 1047：雷霆扔下两枚 EMP 导弹，外线的战甲和炮台先挨了一下；鼹鼠在奇美拉里喊开炮
    {
      id: "evt-a11-thunder", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "联盟的“雷霆”扔下两枚EMP导弹。外线射出的追踪导弹像没头苍蝇，一头扎进沙子里。"),
        { ...say("moles", "开炮——！"), ifAlive: [MOLES] },
      ],
      bombard: { coords: [], damage: 30, targetUnitUids: OUTER },
    },
    {
      id: "evt-a11-north", trigger: "turn", turn: 3,
      dialogues: [say("旁白", "北面又亮起一串车灯。骷髅兵团的第二梯队开上来了。")],
      spawnUnits: NORTH2,
    },
    // 1047：西部海域，南海联盟的巡洋舰射出两枚巡航导弹，电磁脉冲罩住纵深的蜂房
    {
      id: "evt-a11-cruiser", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "西部海域，南海联盟的导弹巡洋舰射出两枚巡航导弹，电磁脉冲罩住了纵深。"),
        say("旁白", "蜂房里的无人机刚起飞，就像雨点一样砸回了地上。"),
      ],
      bombard: { coords: [], damage: 40, targetUnitUids: HIVES },
    },
    {
      id: "evt-a11-south", trigger: "turn", turn: 5,
      dialogues: [
        { ...say("bianyuan", "准备战斗！！！"), ifAlive: [BIANYUAN] },
        say("旁白", "南面的死亡兵团又压上来一拨。死亡之爪的尾巴扫得战甲的机炮跟不上。"),
      ],
      spawnUnits: SOUTH2,
      difficultySpawns: {
        veteran: [exo("a11-v-2", 12, 10)],
        hardcore: [rider("a11-h-3", 3, 10), tank("a11-h-4", 12, 0)],
      },
    },
    // 1047：天虹下令战斗到最后一刻
    {
      id: "evt-a11-last", trigger: "turn", turn: 7,
      dialogues: [
        say("tianhong", "所有单位，战斗到最后一刻。"),
        say("旁白", "联盟把最后的预备队也押了上来。离天亮还有两个钟头。"),
      ],
      spawnUnits: LAST,
    },
  ],
};
