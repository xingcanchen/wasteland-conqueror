import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第八关，奇部落视角的逆转推演（第 597~599 章）：213 年初，联盟的轻步兵从锦河市北边几个入口往城里渗透，
// 打了整整三天，往前推了两公里。第三日中午，千夫长德禄向伽恩请战，伽恩给了他三十辆武装载具、一千个弟兄、
// 二十吨弹药，要他在太阳落山前把丢掉的阵地夺回来（599）。德禄在半塌的高架桥边撕开了白银兵团的阵地，
// 可联盟早有准备，飞快地收缩到一栋废弃的百货大楼附近重新垒起防线——这是方长的主意：推得太快，
// 变种人就缩进掩体里，不如退一步把它们引出来打（599）。逆转推演：这一次，德禄不追进那条街，先把大楼拿下来。
// 只打仗：对面全是拿枪的玩家。
const MAP = [
  "..u..u...u...u..", // 0 城外：联盟进城的几条路
  "uu.uuuu=.uuu.uuu", // 1 (4,1) 北边的入城路口
  "uuuuuuu=uuuuuuuu", // 2
  "uu.uuuu=uuuuuuuu", // 3 (9,3) 废弃的百货大楼
  "uuuuu.u=uuuuuuuu", // 4
  "========uuuuuuuu", // 5 半塌的高架路
  "uuuuuuu=uuuuuuuu", // 6 (8,6) 高架桥边，白银兵团推进到最深的阵地
  "uuuuuuu=uuuuuuuu", // 7
  "uu.uuuu=uuuu.uuu", // 8 奇部落的防线
  "uuuuuuu=uuuuuuuu", // 9
  "uuuuuuu=uuuuuuuu", // 10
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", "=": "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const ENTRY = ax(4, 1);
const STORE = ax(9, 3);
const OVERPASS = ax(8, 6);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(4, 1, "北边的入城路口", "alliance"), ...noIncome },
  { ...site(9, 3, "废弃的百货大楼", "alliance", true), ...noIncome },
  { ...site(8, 6, "高架桥边的白银阵地", "alliance", true), ...noIncome },
  { ...site(5, 9, "奇部落的帐篷营地", "mutants"), ...noIncome },
];
// 三天里联盟往前推了两公里：第 6 行以北都在他们手里
const startOwner = (_col: number, row: number) => (row <= 6 ? "alliance" as const : "mutants" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 德禄和伽恩拨给他的三十辆武装载具、一千个弟兄（599）
const DELU = "a8-delu";
const TECHS = ["a8-tech-1", "a8-tech-2", "a8-tech-3", "a8-tech-4", "a8-tech-5", "a8-tech-6"];
const mutant = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, "mutant_gunner", "mutants", col, row, undefined, 1, vet);
const counterattack = [
  { ...u(DELU, "mutant_cyborg", "mutants", 7, 9, "delu", 1, 3), morale: "high" as const },
  ...TECHS.map((id, i) => u(id, "mutant_technical", "mutants", 3 + i * 2, 8, undefined, 1, 2)),
  // 经过义体改造的大只佬
  u("a8-big-1", "mutant_cyborg", "mutants", 6, 9, undefined, 1, 2), u("a8-big-2", "mutant_cyborg", "mutants", 10, 9, undefined, 1, 2),
  mutant("a8-m-1", 4, 9), mutant("a8-m-2", 8, 9), mutant("a8-m-3", 12, 9),
  mutant("a8-m-4", 5, 10), mutant("a8-m-5", 9, 10), mutant("a8-m-6", 13, 10),
];
// 刚上前线的喽啰，第 3 回合压上来
const SECOND = [mutant("a8-s-1", 2, 10, 1), mutant("a8-s-2", 7, 10, 1), mutant("a8-s-3", 11, 10, 1), mutant("a8-s-4", 14, 10, 1)];

// 白银兵团：推进到变种人战线腹地，团长白银之爹、白银之剑、白银之手和几个萌新（599）
const BAIYIN_DIE = "a8-baiyin-die";
const BAIYIN_JIAN = "a8-baiyin-jian";
const BAIYIN_SHOU = "a8-baiyin-shou";
const gray = (uid: string, col: number, row: number) => u(uid, "graycoat_infantry", "alliance", col, row);
const newbie = (uid: string, col: number, row: number) => u(uid, "scavenger_militia", "alliance", col, row);
const baiyin = [
  hold(gray(BAIYIN_DIE, 8, 6), 1), hold(gray(BAIYIN_JIAN, 7, 6), 1), hold(gray(BAIYIN_SHOU, 9, 5), 1),
  hold(newbie("a8-newbie-1", 8, 5), 1), hold(newbie("a8-newbie-2", 7, 5), 1),
];
const BAIYIN = baiyin.map((x) => x.uid);
// 燃烧兵团守在百货大楼：方长、戒烟穿着兵团的“龙骑兵”动力装甲（558、599）
const FANGCHANG = "a8-fangchang";
const exo = (uid: string, col: number, row: number, generalId?: string) => u(uid, "exo_infantry", "alliance", col, row, generalId, 1, 2);
const burning = [
  hold(exo(FANGCHANG, 9, 3, "fangchang"), 2, STORE), hold(exo("a8-burn-1", 8, 3), 2, STORE),
  hold(u("a8-jieyan", "power_armor", "alliance", 10, 3, undefined, 1, 2), 2, STORE),
];
// 死亡兵团在东边的街口
const death = [hold(gray("a8-death-1", 12, 3), 2), hold(gray("a8-death-2", 13, 4), 2)];
// 599：防线出现缺口的同时，联盟往后收缩，在百货大楼附近垒起沙袋
const RALLY = [hold(exo("a8-rally-1", 10, 2), 2, STORE), hold(exo("a8-rally-2", 8, 2), 2, STORE)];
// 别的入口打过来的丛林兵团和死亡兵团
const NORTH = [hold(u("a8-jungle", "jungle_corps", "alliance", 5, 1), 2, STORE), hold(gray("a8-death-3", 11, 1), 2, STORE)];

export const ADV08_UIDS = { DELU, TECHS, SECOND: SECOND.map((x) => x.uid), BAIYIN, BAIYIN_DIE, BAIYIN_JIAN, BAIYIN_SHOU, FANGCHANG,
  RALLY: RALLY.map((x) => x.uid), NORTH: NORTH.map((x) => x.uid) };
export const ADV08_COORDS = { ENTRY, STORE, OVERPASS };

export const STAGE_ADV08_DELU_213: ScenarioDef = {
  ...blueprint212("adv-08-delu-213"), playerFaction: "mutants", width: 16, height: 11,
  // 和主线锦河市是同一片城区
  mapArtOrder: 15,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "联盟的玩家兵团（白银、燃烧、死亡、丛林）" },
  // 伽恩拨的兵一次给齐：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["delu"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "mutants", "alliance", brushes, startOwner),
  units: [...counterattack, ...baiyin, ...burning, ...death],
  difficultyUnits: {
    veteran: [hold(gray("a8-v-1", 6, 3), 2, STORE)],
    hardcore: [hold(gray("a8-h-1", 11, 4), 2, STORE), hold(newbie("a8-h-2", 9, 4), 1)],
  },
  objectives: [
    { id: "obj-a8-overpass", type: "capture", text: "夺回高架桥边丢掉的阵地", targetCoords: [OVERPASS] },
    { id: "obj-a8-store", type: "capture", text: "太阳落山之前，拿下人类重新垒起防线的百货大楼", targetCoords: [STORE] },
    { id: "obj-a8-delu", type: "protect", text: "德禄不能倒下", targetUnitUids: [DELU] },
    { id: "obj-a8-entry", type: "capture", text: "顺势夺下北边的入城路口", targetCoords: [ENTRY], optional: true },
    { id: "obj-a8-fangchang", type: "eliminate", text: "揪出想出后撤诱敌这一招的方长", targetUnitUids: [FANGCHANG], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从奇部落那一边打，结局不照原著。"),
    say("旁白", "联盟的轻步兵从锦河市北边的几个入口往城里渗透，已经打了三天。"),
    say("delu", "联盟的攻势减缓了。今早到中午，我们打退了他们三轮进攻。"),
    say("jiaen", "我再给你三十辆武装载具，一千个弟兄，二十吨弹药。"),
    say("jiaen", "务必在太阳落山之前，将我们昨天丢掉的阵地夺回来！"),
    say("delu", "遵命！德禄定不辜负族长大人的期望！"),
    say("旁白", "孢子雾浓得化不开，人类的飞机没法从天上帮他们。"),
  ],
  victoryDialogues: [
    say("旁白", "太阳落山之前，奇部落的人冲上了百货大楼。"),
    say("旁白", "这一次，联盟没来得及在大楼底下重新垒起防线。"),
    say("delu", "胜利！"),
    say("旁白", "可是第二天就是第四天。第一天阵亡的人类，就要陆续回来了。"),
  ],
  events: [
    // 599：焊着钢板的越野车从雾里杀出来，车顶的六联装转轮枪对准了白银兵团
    {
      id: "evt-a8-strafe", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "一辆焊着钢板的越野车从雾里杀出来，车顶的转轮枪对准了白银兵团。"),
        say("白银之手", "车！雾里有车！"),
      ],
      bombard: { coords: [], damage: 30, targetUnitUids: BAIYIN },
    },
    // 599：白银之爹刚想喊快跑，转轮机枪便扫了过去
    {
      id: "evt-a8-die", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "白银之爹刚想喊一声快跑，转轮机枪便扫了过去。"),
        say("旁白", "白银之剑扛起RPG一发打了过去，车上立刻有一只手接过了机枪。"),
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: [BAIYIN_DIE] },
    },
    // 599：防线出现缺口的同时，联盟飞快地往后收缩，在百货大楼附近垒起沙袋
    {
      id: "evt-a8-rally", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "联盟以不可思议的速度往后收缩，在百货大楼附近垒起了沙袋。"),
        say("旁白", "他们好像早就知道哪儿会出问题。"),
        say("delu", "别追进那条街！先把那栋大楼围起来！"),
      ],
      spawnUnits: [...RALLY, ...SECOND],
      difficultySpawns: {
        veteran: [hold(gray("a8-v-2", 12, 2), 2, STORE)],
        hardcore: [hold(exo("a8-h-3", 7, 2), 2, STORE)],
      },
    },
    // 599：从别的入口打过来的人赶来支援
    {
      id: "evt-a8-north", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "北边的入口又进来一批人类，朝百货大楼赶过来。"),
        say("fangchang", "别急着冲，等它们从掩体里出来再打。"),
      ],
      spawnUnits: NORTH,
      difficultySpawns: { veteran: [hold(gray("a8-v-3", 2, 0), 2, STORE)] },
    },
  ],
};
