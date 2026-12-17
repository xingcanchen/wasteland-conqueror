import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第十关，兽王视角的逆转推演（第 749~751 章）：血山的母巢被小羽同化之后，兽王手里只剩最后的牌。
// 那一夜，上万只蝠翼人散在雾里扑向卫府军事基地，穿着生物学动力装甲的使徒混在里面（749）。
// 兽王夺了使徒库博的身体，亲自撞开临时研究所的外墙杀了进去——那里正在培育专克纳果傀儡的 B 型菌株（750）。
// 原著里他在走廊里撞上了楚光，被三拳一锤打垮，基地天亮前解围（750~751）。
// 逆转推演：这一次，兽王冲进研究所之前先打掉防空，别在走廊里撞上那只拳头。
// 只打仗：只用蝠翼人和使徒，不写被菌丝操纵的傀儡；对面是基地守军和玩家。
const MAP = [
  "...u...=...u....", // 0 (7,0) 马夫镇方向的铁路口：骷髅兵团的装甲从这里来
  ".u...u.=..u...u.", // 1
  "...C...=........", // 2 (3,2) 昆镇方向
  "..u....=...u....", // 3
  "....u..=....C...", // 4 (12,4) 机场和防空阵地
  "..u....C..u.....", // 5 (7,5) 联军指挥部
  "....u...C...u...", // 6 (8,6) 临时研究所
  "..u.....=....u..", // 7
  ".F..F...=...F..F", // 8 基地南边的林子
  "FF.FF...=..FF.FF", // 9
  "FFF.....=.....FF", // 10 南边的荒原：蝠翼人从雾里扑过来
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", F: "forest", C: "city", "=": "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const LAB = ax(8, 6);
const COMMAND = ax(7, 5);
const AIRFIELD = ax(12, 4);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 6, "卫府基地的临时研究所", "alliance", true), ...noIncome },
  { ...site(7, 5, "联军指挥部", "alliance"), ...noIncome },
  { ...site(12, 4, "机场防空阵地", "alliance"), ...noIncome },
  { ...site(3, 2, "昆镇", "alliance"), ...noIncome },
];
// 基地和周围都在联军手里，南边的荒原和林子是雾
const startOwner = (_col: number, row: number) => (row >= 8 ? "torch" as const : "alliance" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 兽王附在库博身上：三米高、长着肉翅的生物学动力装甲（750）
const SHOUWANG = "a10-shouwang";
const BATS = ["a10-bat-1", "a10-bat-2", "a10-bat-3", "a10-bat-4", "a10-bat-5", "a10-bat-6"];
const bat = (uid: string, col: number, row: number) => u(uid, "batwing", "torch", col, row, undefined, 1, 2);
const apostle = (uid: string, col: number, row: number) => u(uid, "torch_exo_raider", "torch", col, row, undefined, 1, 2);
const swarm = [
  { ...u(SHOUWANG, "plague_champion", "torch", 8, 10, "shouwang", 1, 3), morale: "high" as const },
  bat(BATS[0], 3, 10), bat(BATS[1], 5, 10), bat(BATS[2], 7, 10), bat(BATS[3], 10, 10), bat(BATS[4], 12, 10), bat(BATS[5], 6, 9),
  // 混在蝠翼人里的使徒
  apostle("a10-apo-1", 5, 8), apostle("a10-apo-2", 9, 9), apostle("a10-apo-3", 11, 8),
];
// 749：蝠翼人不是一窝蜂冲上来，而是一拨接一拨散在夜空里
const SECOND_SWARM = [bat("a10-bat-7", 2, 10), bat("a10-bat-8", 4, 10), bat("a10-bat-9", 11, 10), bat("a10-bat-10", 13, 10)];

// 卫府基地的守军：近卫兵团守着研究所，吕北带队；楚光就在研究所里（750）
const LVBEI = "a10-lvbei";
const CHUGUANG = "a10-chuguang";
const AA = "a10-aa-tenfist";
const guard = (uid: string, col: number, row: number, generalId?: string) => u(uid, "guard_corps", "alliance", col, row, generalId, 1, 2);
const defenders = [
  hold(guard(LVBEI, 7, 6, "lvbei"), 1, LAB), hold(guard("a10-guard-2", 8, 6), 0),
  hold(u(CHUGUANG, "power_armor", "alliance", 9, 6, "chuguang", 1, 3), 1, LAB),
  // 750：十拳超人开着拖四联装高射机枪的卡车杀到研究所门口
  hold(u(AA, "aa_quad_truck", "alliance", 8, 7, undefined, 1, 2), 1, LAB),
  // 机场的防空阵地，基地边上的机枪阵地
  hold(u("a10-aa-field", "aa_quad_truck", "alliance", 12, 4, undefined, 1, 2), 1),
  hold(u("a10-mg-1", "exo_infantry", "alliance", 5, 7, undefined, 1, 2), 2),
  hold(u("a10-mg-2", "exo_infantry", "alliance", 11, 7, undefined, 1, 2), 2),
];
// 751：骷髅兵团的装甲编队从北面杀到
const SKULL = [hold(u("a10-skull-1", "chimera_ifv", "alliance", 6, 0, undefined, 1, 2), 3, LAB), hold(u("a10-skull-2", "chimera_ifv", "alliance", 8, 0, undefined, 1, 2), 3, LAB)];

export const ADV10_UIDS = { SHOUWANG, BATS, SECOND_SWARM: SECOND_SWARM.map((x) => x.uid), LVBEI, CHUGUANG, AA, SKULL: SKULL.map((x) => x.uid) };
export const ADV10_COORDS = { LAB, COMMAND, AIRFIELD };

export const STAGE_ADV10_WEIFU_213: ScenarioDef = {
  ...blueprint212("adv-10-weifu-213"), playerFaction: "torch", width: 16, height: 11,
  // 和主线血山、卫府是同一片十峰山
  mapArtOrder: 19,
  hostileFactions: ["alliance"],
  factionLabels: { torch: "兽王与火炬教会的蝠翼人", alliance: "卫府基地的联军守军" },
  // 兽王最后的底牌：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["shouwang"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 9,
  tiles: buildScenarioGrid(16, 11, "torch", "alliance", brushes, startOwner),
  units: [...swarm, ...defenders],
  difficultyUnits: {
    veteran: [hold(u("a10-v-1", "exo_infantry", "alliance", 6, 6, undefined, 1, 2), 2, LAB)],
    hardcore: [hold(u("a10-h-1", "exo_infantry", "alliance", 10, 6, undefined, 1, 2), 2, LAB), hold(u("a10-h-2", "exo_infantry", "alliance", 4, 4, undefined, 1, 2), 2)],
  },
  objectives: [
    { id: "obj-a10-lab", type: "capture", text: "冲进临时研究所，毁掉他们正在培育的B型菌株", targetCoords: [LAB] },
    { id: "obj-a10-shouwang", type: "protect", text: "兽王附着的这具身体不能倒下", targetUnitUids: [SHOUWANG] },
    { id: "obj-a10-aa", type: "eliminate", text: "先打掉研究所门口那辆四联装高射机枪卡车", targetUnitUids: [AA], optional: true },
    { id: "obj-a10-airfield", type: "capture", text: "拿下机场的防空阵地，给蝠翼人开路", targetCoords: [AIRFIELD], optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从“兽王”那一边打，结局不照原著。"),
    say("旁白", "血山的母巢被联盟同化了。兽王手里只剩最后几张牌。"),
    say("旁白", "卫府军事基地的临时研究所里，联盟在培育专克纳果的B型菌株。"),
    say("库博", "老板，联盟应该是掌握了某种能同化母巢的技术……"),
    say("shouwang", "你的这套装甲是我做的。身体借我用一用。"),
    say("旁白", "上万只蝠翼人散在雾里，扑向了卫府基地。"),
  ],
  victoryDialogues: [
    say("旁白", "蝠翼人撞开了研究所的外墙，培养皿碎了一地。"),
    say("旁白", "这一次，兽王没有在走廊里撞上那只拳头。"),
    say("shouwang", "B型菌株……就到此为止了。"),
  ],
  events: [
    // 749：空中的防线很快被突破，防空阵地和机场先被波及
    {
      id: "evt-a10-swarm", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "蝠翼人不是一窝蜂冲上来送死，而是一拨一拨地散在夜空里。"),
        say("旁白", "地上的防空阵地打不过来。基地边缘的机枪阵地也被波及了。"),
      ],
      bombard: { coords: [], damage: 25, targetUnitUids: ["a10-aa-field", "a10-mg-1", "a10-mg-2"] },
    },
    {
      id: "evt-a10-second", trigger: "turn", turn: 3,
      dialogues: [say("旁白", "雾里又飞出来一拨蝠翼人。")],
      spawnUnits: SECOND_SWARM,
      difficultySpawns: {
        veteran: [hold(u("a10-v-2", "exo_infantry", "alliance", 3, 5, undefined, 1, 2), 2, LAB)],
        hardcore: [hold(u("a10-h-3", "exo_infantry", "alliance", 13, 6, undefined, 1, 2), 2, LAB)],
      },
    },
    // 750：十拳超人的卡车杀到研究所门口，近卫架枪开火
    {
      id: "evt-a10-lab", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "火炬教会察觉到了什么，对临时研究所的攻势越来越猛。"),
        say("lvbei", "保护研究所！近卫兵团，开火！"),
      ],
    },
    // 751：骷髅兵团的装甲编队从北面杀到
    {
      id: "evt-a10-skull", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "北面亮起了车灯。骷髅兵团的装甲编队杀到了基地北边。"),
        say("shouwang", "来不及了。在他们赶到之前，撞进去！"),
      ],
      spawnUnits: SKULL,
    },
  ],
};
