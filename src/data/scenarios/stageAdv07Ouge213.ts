import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第七关，奇部落视角的逆转推演（第 565~567 章）：213 年 1 月，火炬教会派去尘埃镇的使徒一去不回，
// 奇部落首领伽恩让欧格带五支百人队北上，给死在玩家枪下的兄长欧鲁报仇（565）。
// 尘埃镇的居民已经跟着燃烧兵团撤走，留下来断后的只有 23 个人：丛林兵团的二十名重步兵和尘埃镇的“三柱神”（566）。
// 他们在林子边上用火箭筒伏击车队，再退进林子里拼刺刀；欧格丢下两百二十个弟兄、一个百夫长、大个子匹多和五辆车，
// 才把这 23 个人全部打倒（566~567）。逆转推演：这一次，能不能少死点人、把匹多带回去？
// 只打仗：镇上的人已经撤空，战场上只有变种人和断后的玩家。
const MAP = [
  "..u.CCC.u.......", // 0 尘埃镇：居民已经撤空
  "....u.u.........", // 1 镇外的田地
  "FFF.FFFFF.FFFFFF", // 2 森林北缘
  "FFFFF.FFFFFF.FFF", // 3
  "F.FFFFF.FFFF.FFF", // 4
  "FFFF.FFFFF.FFFFF", // 5 林子南缘：丛林兵团的伏击线
  "................", // 6 旷野
  "..M.............", // 7
  "............M...", // 8
  "................", // 9 车队
  "................", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const TOWN = ax(5, 0);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(5, 0, "尘埃镇（已经撤空）", "alliance"), ...noIncome },
  // 566：二十人分成五支小队，沿着林子边上呈弧形散开
  { ...site(10, 5, "丛林兵团的林缘阵地", "alliance"), ...noIncome },
];
// 林子和镇子在断后的玩家手里，旷野是变种人的
const startOwner = (_col: number, row: number) => (row <= 5 ? "alliance" as const : "mutants" as const);

// 林子南缘那一排：强人所难的陷阱埋在这里
const EDGE_TILES = MAP[5].split("").flatMap((ch, col) => (ch === "F" ? [ax(col, 5)] : []));

// 欧格和他的五支百人队：卡车和武装越野车打头，跟不上车的在后面跑（565~566）
const OUGE = "a7-ouge";
const PIDUO = "a7-piduo";
const mutant = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, "mutant_gunner", "mutants", col, row, undefined, 1, vet);
const TECHS = ["a7-tech-1", "a7-tech-2", "a7-tech-3", "a7-tech-4"];
const warband = [
  { ...u(OUGE, "mutant_cyborg", "mutants", 7, 9, "ouge", 1, 3), morale: "high" as const },
  // 567：被垃圾君掏了喉咙的巨型变种人
  u(PIDUO, "mutant_cyborg", "mutants", 8, 10, undefined, 1, 2),
  ...TECHS.map((id, i) => u(id, "mutant_technical", "mutants", 5 + i * 2, 8, undefined, 1, 2)),
  mutant("a7-m-1", 4, 9), mutant("a7-m-2", 6, 9), mutant("a7-m-3", 9, 9), mutant("a7-m-4", 10, 9),
  mutant("a7-m-5", 5, 10), mutant("a7-m-6", 7, 10), mutant("a7-m-7", 10, 10),
];
// 跟不上车、晃晃悠悠掉队的那几个，第 2 回合才追上来
const STRAGGLERS = [mutant("a7-late-1", 2, 10, 1), mutant("a7-late-2", 13, 10, 1)];
// 567：后面的百人队潮水一样扑上来
const TIDE = [mutant("a7-tide-1", 3, 10), mutant("a7-tide-2", 6, 10), mutant("a7-tide-3", 9, 10), mutant("a7-tide-4", 12, 10),
  u("a7-tide-5", "mutant_technical", "mutants", 14, 9, undefined, 1, 2)];
// 最后压上来的两支百人队，百夫长带头
const LAST = [u("a7-last-c", "mutant_cyborg", "mutants", 11, 10, undefined, 1, 2),
  mutant("a7-last-1", 4, 10), mutant("a7-last-2", 1, 9), mutant("a7-last-3", 12, 9), mutant("a7-last-4", 15, 10)];

// 断后的 23 人：丛林兵团五支小队（其中一支是反坦克小队），加上垃圾君和静静（566）
const SHAJI = "a7-shaji";
const LAJIJUN = "a7-lajijun";
const JINGJING = "a7-jingjing";
const AT = "a7-at";
const jungle = (uid: string, col: number, row: number, generalId?: string) => u(uid, "jungle_corps", "alliance", col, row, generalId);
// 另外三支小队穿的是 KV-1 外骨骼
const squad = (uid: string, col: number, row: number) => u(uid, "exo_infantry", "alliance", col, row, undefined, 1, 2);
// 他们留下来就是为了拖住欧格：守在林子里，不往镇子里退
const hold = <T extends { q: number; r: number }>(v: T, radius = 2) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const rearguard = [
  // 午夜杀鸡抡着伐木斧站在最前面
  jungle(SHAJI, 6, 5, "shaji"),
  jungle(AT, 8, 5),
  squad("a7-j-2", 3, 4), squad("a7-j-3", 10, 4), squad("a7-j-4", 12, 5),
  u(LAJIJUN, "k10_heavy_infantry", "alliance", 7, 3, "lajijun", 1, 3),
  // 静静扛着老白塞给他的 20mm 骑枪
  u(JINGJING, "exo_infantry", "alliance", 5, 3, undefined, 1, 2),
].map((x) => hold(x));
const REARGUARD = rearguard.map((x) => x.uid);

export const ADV07_UIDS = { OUGE, PIDUO, TECHS, STRAGGLERS: STRAGGLERS.map((x) => x.uid), TIDE: TIDE.map((x) => x.uid), LAST: LAST.map((x) => x.uid), SHAJI, LAJIJUN, JINGJING, AT, REARGUARD };
export const ADV07_COORDS = { TOWN, EDGE_TILES };

export const STAGE_ADV07_OUGE_213: ScenarioDef = {
  ...blueprint212("adv-07-ouge-213"), playerFaction: "mutants", width: 16, height: 11,
  // 和主线锦河市是同一片地方
  mapArtOrder: 15,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "断后的丛林兵团和“三柱神”" },
  // 五支百人队一口气冲过来：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["ouge"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "mutants", "alliance", brushes, startOwner),
  units: [...warband, ...rearguard],
  difficultyUnits: {
    veteran: [u("a7-v-1", "exo_infantry", "alliance", 9, 3, undefined, 1, 2)],
    hardcore: [u("a7-h-1", "exo_infantry", "alliance", 11, 3, undefined, 1, 2), u("a7-h-2", "exo_infantry", "alliance", 2, 3, undefined, 1, 2)],
  },
  objectives: [
    { id: "obj-a7-leaders", type: "eliminate", text: "打倒带头断后的午夜杀鸡和垃圾君", targetUnitUids: [SHAJI, LAJIJUN] },
    { id: "obj-a7-ouge", type: "protect", text: "欧格不能倒下", targetUnitUids: [OUGE] },
    // 原著里匹多被垃圾君掏了喉咙
    { id: "obj-a7-piduo", type: "protect", text: "这一次，别让大个子匹多死在林子里", targetUnitUids: [PIDUO], optional: true },
    { id: "obj-a7-rearguard", type: "eliminate", text: "断后的几支小队，一个都别放走", targetUnitUids: REARGUARD, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从奇部落那一边打，结局不照原著。"),
    say("戈摩", "火炬教会派去尘埃镇的使徒，到现在都没有回来。"),
    say("jiaen", "欧格，带上五支百人队，去北边那个叫尘埃镇的地方。"),
    say("jiaen", "杀你兄长欧鲁的人类，就藏在那里。去给他报仇。"),
    say("旁白", "五十公里，变种人不到两个小时就跑完了大半。前面是一片林子。"),
    say("旁白", "镇上的人已经撤走了。林子里只留下二十三个断后的人类。"),
  ],
  victoryDialogues: [
    say("旁白", "林子里最后一个人类倒下了。"),
    { ...say("旁白", "大个子匹多还站着，脖子上一道口子都没有。"), ifAlive: [PIDUO] },
    say("旁白", "哨兵跑回来报告：镇子上空了，一个人都不见了。"),
    say("旁白", "那个杀了欧鲁、穿着动力装甲的人类，从头到尾都没有出现。"),
    say("旁白", "欧格第一次觉得，这些人类有点不对劲。"),
  ],
  events: [
    // 566：反坦克小队四发火箭轰向车队，打头的卡车被轰了个正着
    {
      id: "evt-a7-ambush", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "四道火箭拖着白烟从林子里钻出来，打头的车被轰了个正着。"),
        say("旁白", "变种人被甩出车外，在地上摔了个狗啃泥，爬起来就朝林子冲。"),
      ],
      bombard: { coords: [], damage: 45, targetUnitUids: TECHS },
    },
    // 566：欧格让越野车拖着尾巴冲到前面拉烟，掉队的也追上来了
    {
      id: "evt-a7-smoke", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "欧格抓起对讲机一顿吼。越野车冲到步兵前面，扬起一大片尘土。"),
        say("旁白", "跟不上车的那几个也哼哧哼哧地追上来了。"),
      ],
      spawnUnits: STRAGGLERS,
      difficultySpawns: {
        veteran: [u("a7-v-2", "exo_infantry", "alliance", 13, 3, undefined, 1, 2)],
        hardcore: [u("a7-h-3", "exo_infantry", "alliance", 14, 2, undefined, 1, 2)],
      },
    },
    // 566：冲在最前面的一脚踩进强人所难的陷阱
    {
      id: "evt-a7-traps", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "冲在最前面的变种人一脚踩空，林子边上接二连三地炸开了。"),
        say("旁白", "一只膝盖高的肥老鼠咬着匕首，顺着变种人的腿往上爬。"),
      ],
      bombard: { coords: EDGE_TILES, damage: 30, targetFactions: ["mutants"] },
    },
    // 567：丛林兵团边打边退，把变种人拉进林子深处拼刺刀
    {
      id: "evt-a7-melee", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "丛林兵团边打边退，把变种人拉进了林子深处。"),
        say("shaji", "差点忘了告诉你们。咱就是来送死的！"),
        say("lajijun", "今天特么的不杀二三十个，爷的名字倒着写！"),
      ],
    },
    {
      id: "evt-a7-tide", trigger: "turn", turn: 4,
      dialogues: [say("旁白", "后面的百人队赶到了，潮水一样的绿皮朝林子里扑过去。")],
      spawnUnits: TIDE,
    },
    {
      id: "evt-a7-last", trigger: "turn", turn: 6,
      dialogues: [say("旁白", "最后两支百人队也压上来了。欧格要在天黑前把林子踏平。")],
      spawnUnits: LAST,
    },
  ],
};
