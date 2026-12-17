import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 企业外传，企业视角（第 932 章）：联盟上午在永夜港登陆，两个小时就把两万城防军赶进了北部城区。入夜，
// 丛林兵团和威兰特人远征军一师打北部城区的正面，企业第 100 山地师切断北部城区和黑水巷之间的路，防止南方军团的残部逃跑。
// 唐风的小队守在光荣街边上；上千个从黑水巷游荡出来的平民走上街，威兰特人的百夫长逼着机枪手开了火，
// 唐风顾不上纪律，带着小队冲了上去。半小时后丛林兵团拿下了史丹佛和他的亲卫，剩下的威兰特人举了白旗。正常打赢。
// 平民不做成兵牌，只在旁白里出现；唐风、库鲁安没有立绘，只在旁白里出现。企业山地师的步兵沿用企业佣兵的数值、换了自己的兵牌（主线拉文卡一关同样）。
// 联盟登陆永夜港、丛林兵团攻北部城区正面是别的战场，不在本关。
const MAP = [
  "uuuuuuuCuuuuuuuu", // 0 北部城区的水泥房子：(7,0) 史丹佛的指挥部
  "u.u.u.u.u.u.u.u.", // 1
  ".u..u..u..u..u..", // 2
  "u..u..u..u..u..u", // 3
  ".u.u...C...u.u..", // 4 (7,4) 街对面的威兰特人阵地
  "..u..u.....u..u.", // 5
  "================", // 6 光荣街
  ".u.C.u..u..u.C..", // 7 (3,7) 西路口、(13,7) 东路口
  "u.u.u.u.u.u.u.u.", // 8 黑水巷的窝棚
  ".u.u.u.u.u.u.u.u", // 9
  "u.u.u.uCu.u.u.u.", // 10 (7,10) 往港口去的路
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", "=": "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const HQ = ax(7, 0);
const POST = ax(7, 4);
const CUTS = [ax(3, 7), ax(13, 7)];
const HARBOR_ROAD = ax(7, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(7, 0, "史丹佛的指挥部", "legion"), ...noIncome },
  { ...site(7, 4, "街对面的威兰特人阵地", "legion", true), ...noIncome },
  { ...site(3, 7, "黑水巷西路口", "enterprise", true), ...noIncome },
  { ...site(13, 7, "黑水巷东路口", "enterprise", true), ...noIncome },
  { ...site(7, 10, "往港口去的路", "enterprise"), ...noIncome },
];
// 光荣街以北是城防军退守的北部城区，以南是企业守着的黑水巷
const startOwner = (_col: number, row: number) => (row <= 5 ? "legion" as const : "enterprise" as const);

// 企业第 100 山地师：唐风的小队守在光荣街中段，两个路口各有人守
const mine = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, "enterprise_mercenary", "enterprise", col, row, undefined, 1, vet);
const TANGFENG = "tn7-tangfeng";
const division = [
  mine(TANGFENG, 8, 7, 3),
  mine("tn7-west-1", 3, 7), mine("tn7-west-2", 2, 8),
  mine("tn7-east-1", 13, 7), mine("tn7-east-2", 14, 8),
  mine("tn7-mid-1", 6, 7), mine("tn7-mid-2", 10, 7),
];

// 永夜港城防军（史丹佛）：街对面的阵地有机枪和百夫长，北部城区里还缩着残部
const foe = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "legion", col, row, undefined, 1, 2);
const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const garrison = [
  hold(foe("tn7-post-gun", "exo_infantry", 7, 4), 0), hold(foe("tn7-centurion", "legion_decurion", 7, 3), 1),
  foe("tn7-post-1", "graycoat_infantry", 5, 4), foe("tn7-post-2", "graycoat_infantry", 9, 4),
  foe("tn7-west-guard", "graycoat_infantry", 2, 3), foe("tn7-east-guard", "graycoat_infantry", 13, 3),
  foe("tn7-mortar", "mortar_squad", 7, 2),
  hold(foe("tn7-hq-guard", "exo_infantry", 7, 1), 1),
];
// 北部城区的残部想从两个路口冲出去，往黑水巷跑
const BREAKOUT = [
  { ...foe("tn7-run-1", "graycoat_infantry", 1, 1), aiOrder: { kind: "attack" as const, target: CUTS[0] } },
  { ...foe("tn7-run-2", "graycoat_infantry", 14, 1), aiOrder: { kind: "attack" as const, target: CUTS[1] } },
];
// 唐风他们开火之后，街对面的机枪也扫到了企业这边的掩体
const STREET = MAP.flatMap((_line, row) => (row === 6 || row === 7 ? [...MAP[row]].map((_ch, col) => ax(col, row)) : []));

export const TN07_UIDS = { TANGFENG, BREAKOUT: BREAKOUT.map((x) => x.uid) };
export const TN07_COORDS = { HQ, POST, CUTS, HARBOR_ROAD, STREET };

const STAGE_TN07_YONGYE_214_BASE: ScenarioDef = {
  ...blueprint212("tn-07-yongye-214"), playerFaction: "enterprise", width: 16, height: 11,
  // 永夜港和拉文卡同在南方军团的殖民地
  mapArtOrder: 24,
  hostileFactions: ["legion"],
  factionLabels: { enterprise: "企业第100山地师", legion: "永夜港城防军（史丹佛）" },
  // 一晚上的巷战：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 9,
  tiles: buildScenarioGrid(16, 11, "enterprise", "legion", brushes, startOwner),
  units: [...division, ...garrison],
  difficultyUnits: {
    veteran: [foe("tn7-v-1", "graycoat_infantry", 4, 2)],
    hardcore: [foe("tn7-h-1", "graycoat_infantry", 11, 0), foe("tn7-h-2", "graycoat_infantry", 3, 0)],
  },
  objectives: [
    { id: "obj-tn7-cuts", type: "survive", text: "守住北部城区通往黑水巷的两个路口，别让残部跑掉", targetCoords: CUTS, untilEventIds: ["evt-tn7-stanford"] },
    { id: "obj-tn7-post", type: "capture", text: "唐风顾不上纪律：冲过光荣街，攻下对面的阵地", targetCoords: [POST], optional: true },
    { id: "obj-tn7-tangfeng", type: "protect", text: "唐风的小队撑到最后", targetUnitUids: [TANGFENG], optional: true },
  ],
  introDialogues: [
    say("旁白", "永夜港。联盟上午登陆，两个小时就把两万城防军赶进了北部城区的水泥房子里。"),
    say("旁白", "城防军指挥官史丹佛还在叫嚣，要和联盟、企业决一死战，与军团共存亡。"),
    say("旁白", "丛林兵团和威兰特人远征军一师在打北部城区的正面。"),
    say("旁白", "企业第100山地师切断了北部城区和黑水巷之间的路，不让南方军团的残部跑掉。"),
    say("旁白", "上级的命令是守住。唐风的小队趴在光荣街边的掩体后面。"),
  ],
  victoryDialogues: [
    say("旁白", "街上的广播说，史丹佛和他的亲卫被丛林兵团拿下了。对面的威兰特人丢下了枪。"),
    say("旁白", "师长从装甲车上下来，看着满街的尸骸，问唐风：上级不是让你们守着吗！"),
    say("旁白", "远征军的库鲁安蹲在尸堆前，闻了闻手指上的血。他闻到了一丝阴谋的味道。"),
    say("旁白", "守俘虏的士兵想不明白，那些人为什么要这样。这一次人又死了不少，好像又白死了。"),
  ],
  events: [
    {
      id: "evt-tn7-breakout", trigger: "turn", turn: 2,
      dialogues: [say("旁白", "北部城区里有一股残部摸了出来，想从路口冲过去，往黑水巷跑。")],
      spawnUnits: BREAKOUT,
    },
    // 932：上千个平民从黑水巷走上光荣街，百夫长逼着机枪手开了火；唐风带着小队冲了上去
    {
      id: "evt-tn7-crowd", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "黑水巷那边，上千个平民踉踉跄跄地走上了光荣街，往威兰特人那边去。"),
        say("旁白", "唐风扯着嗓子喊他们回去，这里是前线。可没有一个人停下。"),
        say("旁白", "对面的百夫长拔枪逼着机枪手开了火。街上的人倒了一片。"),
        say("旁白", "唐风顾不上纪律了，带着小队冲出掩体，在单兵无人机的掩护下杀了过去。"),
      ],
      bombard: { coords: STREET, damage: 20, targetFactions: ["enterprise"] },
    },
    // 932：丛林兵团端掉了城防军的指挥部，剩下的威兰特人投降
    {
      id: "evt-tn7-stanford", trigger: "turn", turn: 8,
      dialogues: [say("旁白", "北部城区的正面传来消息：丛林兵团端掉了城防军的指挥部。")],
      surrenderFactions: ["legion"],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_TN07_YONGYE_214: ScenarioDef = dressUnits(STAGE_TN07_YONGYE_214_BASE, [
  { defId: "enterprise_mercenary", art: "enterprise_mountain_infantry", label: "企业第100山地师步兵" },
]);
