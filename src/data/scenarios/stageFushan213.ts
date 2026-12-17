import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 727~729 章：213 年夏，天堂之战开打。死亡兵团五百名玩家骑着死亡之爪坐军列南下，
// 拖板上焊着两门南方军团工厂造、凯旋城赞助的 902 毫米重型臼炮（727）。铁路尽头是南方建设兵团
// 在卫河北岸修了半年的卫府军事基地（728）。府山上石角部落的千夫长格瑞拉起约莫千人下山过河（728）。
// 军列半途刹车，一发 902 毫米炮弹落进河床，蒸干了近百米宽的河道，变种人转瞬没了一半；
// 趴在南岸芦苇荡里的垃圾君也被卷了进去（728~729）。格瑞吼着“散开！冲锋！”带残部冲上北岸，
// 被边缘划水的骑枪挑起、死亡之爪咬杀；不到半小时河边的仗就打完了（729）。
// 边缘谢绝了建设兵团的营地，带人杀上府山：从岩壁杀进洞穴、地道，两个小时把石角氏族清剿一空，
// 在孵化室的铁笼子里救出幸存者，黄昏把旗插上府山最高峰；负债大眼带着子实体帮工兵搭起浮桥（729）。
// 北边是铁路和卫府军事基地，中间是卫河（中段被炮弹蒸干成了弹坑，东边有一处浅滩），南边是府山。
const MAP = [
  "RRRRRRRRRRRRRRRR", // 0  铁路：军列停在这里
  ".F....C......F..", // 1  卫府军事基地(6,1)
  "..F.............", // 2  建设兵团的战壕
  "F..F.........F..", // 3  北岸：芦苇荡烧成了草木灰
  "~~~~~~uuu~~~.~~~", // 4  卫河：中段被 902 毫米炮弹蒸干(6~8,4)，东边浅滩(12,4)
  "FF.F...F....F.FF", // 5  南岸芦苇荡
  "MM..u.F..F.u..MM", // 6  府山脚下：人骨垒的方塔
  "MM.u..S..S...uMM", // 7  西洞口(6,7)、东洞口(9,7)
  "MMM.u..C..u..MMM", // 8  石角氏族巢穴（孵化室）(7,8)
  "MMMM..uRu...MMMM", // 9  地道
  "MMMMMM.UU.MMMMMM", // 10 府山最高峰(7,10)
];
const TERRAIN: Record<string, TerrainType> = {
  ".": "plains", F: "forest", R: "road", C: "city", "~": "river", u: "ruins", U: "ruins", S: "shelter", M: "mountain",
};
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const BASE = ax(6, 1);
const CAVE_W = ax(6, 7);
const CAVE_E = ax(9, 7);
const NEST = ax(7, 8);
const PEAK = ax(7, 10);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const trench = (col: number, row: number): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "allies" } });

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 能住十万人的大型军事基地，拿下十峰山后是联盟陆军的陆上后勤枢纽（728~729）
  { ...site(6, 1, "卫府军事基地", "allies"), ...noIncome },
  trench(4, 2), trench(6, 2), trench(9, 2),
  // 变种人用人的头骨铸成方塔，用股骨铸成哨塔和营寨（729）
  { ...site(4, 6, "人骨方塔", "mutants", false, "ruins"), ...noIncome },
  { ...site(11, 6, "股骨哨塔", "mutants", false, "ruins"), ...noIncome },
  { ...site(6, 7, "府山西洞口", "mutants", false, "shelter"), ...noIncome },
  { ...site(9, 7, "府山东洞口", "mutants", false, "shelter"), ...noIncome },
  // 正中央的巢穴：十几个能塞进大象的铁笼子，关着被抓来的幸存者（729）
  { ...site(7, 8, "石角氏族巢穴（孵化室）", "mutants", true), ...noIncome },
  { ...site(7, 10, "府山最高峰", "mutants", true), ...noIncome },
];
// 铁路是联盟的，卫河北岸是建设兵团的阵地，河和府山是石角氏族的地盘
const startOwner = (_col: number, row: number) => (row === 0 ? "alliance" : row <= 3 ? "allies" : "mutants");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const charge = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: BASE } });

// 死亡兵团：五百名穿外骨骼的玩家骑着同样披着外骨骼的死亡之爪，20mm“骑枪”（727、729）
const BIANYUAN = "fs-bianyuan";
const RIDERS = ["fs-d1", "fs-d2", "fs-d3", "fs-d4", "fs-d5"];
const deathLegion = [
  u(BIANYUAN, "tamed_deathclaw", "alliance", 5, 0, "bianyuan"),
  u(RIDERS[0], "tamed_deathclaw", "alliance", 3, 0), u(RIDERS[1], "tamed_deathclaw", "alliance", 4, 0),
  u(RIDERS[2], "tamed_deathclaw", "alliance", 7, 0), u(RIDERS[3], "tamed_deathclaw", "alliance", 8, 0),
  u(RIDERS[4], "tamed_deathclaw", "alliance", 9, 0),
];
// 南方建设兵团：近四千人，守着阵地上的战壕和机枪碉堡（728）
const CORPS = ["fs-c1", "fs-c2", "fs-c3"];
const corps = [
  hold(u(CORPS[0], "graycoat_infantry", "allies", 4, 2), 1),
  hold(u(CORPS[1], "graycoat_infantry", "allies", 6, 2), 1),
  hold(u(CORPS[2], "graycoat_infantry", "allies", 9, 2), 1),
];
// 格瑞的千人队：一发 902 毫米炮弹之后只剩一半，跟着它的小矮子死伤更是不计其数（729）。
// 火炬给变种人改装了义体（729：杨凯看到“一些改装义体的变种人”）
const GERUI = "fs-gerui";
const WARBAND = ["fs-w1", "fs-w2", "fs-w3", "fs-w4", "fs-w5", "fs-w6", "fs-w7"];
const warband = [
  charge(u(GERUI, "mutant_gunner", "mutants", 7, 5, undefined, 0.9, 2)),
  charge(u(WARBAND[0], "mutant_gunner", "mutants", 5, 5, undefined, 0.5)),
  charge(u(WARBAND[1], "mutant_gunner", "mutants", 9, 5, undefined, 0.5)),
  charge(u(WARBAND[2], "mutant_gunner", "mutants", 6, 4, undefined, 0.4)),
  charge(u(WARBAND[3], "mutant_cyborg", "mutants", 8, 5, undefined, 0.55)),
  charge(u(WARBAND[4], "mutant_goblin", "mutants", 8, 4, undefined, 0.4)),
  charge(u(WARBAND[5], "mutant_goblin", "mutants", 4, 5, undefined, 0.5)),
  charge(u(WARBAND[6], "mutant_goblin", "mutants", 10, 5, undefined, 0.5)),
];
// 山上剩下的：上了年纪的、刚高过膝盖的、负了伤的，还有被拴在门口看门的哥布林（729）
const GARRISON = ["fs-g1", "fs-g2", "fs-g3", "fs-g4", "fs-g5", "fs-g6"];
const garrison = [
  hold(u(GARRISON[0], "mutant_gunner", "mutants", 6, 7, undefined, 0.6), 1),
  hold(u(GARRISON[1], "mutant_gunner", "mutants", 9, 7, undefined, 0.6), 1),
  hold(u(GARRISON[2], "mutant_gunner", "mutants", 7, 8, undefined, 0.7), 0),
  hold(u(GARRISON[3], "mutant_goblin", "mutants", 4, 8), 1),
  hold(u(GARRISON[4], "mutant_goblin", "mutants", 10, 8), 1),
  hold(u(GARRISON[5], "goblin_rocket", "mutants", 7, 10), 1),
];
// 老玩家、硬核：洞穴和地道里钻出更多哥布林和没跟格瑞下山的绿皮（山上光哥布林就有好几千，729）
const garrisonVeteran = [
  hold(u("fs-gv1", "mutant_gunner", "mutants", 5, 6, undefined, 0.7), 1), hold(u("fs-gv2", "mutant_goblin", "mutants", 8, 9), 1),
  hold(u("fs-gv3", "mutant_goblin", "mutants", 3, 7), 1), hold(u("fs-gv4", "mutant_goblin", "mutants", 13, 7), 1),
  hold(u("fs-gv5", "mutant_gunner", "mutants", 6, 8), 1), hold(u("fs-gv6", "mutant_gunner", "mutants", 11, 8), 1),
];
const garrisonHardcore = [
  hold(u("fs-gh1", "mutant_gunner", "mutants", 10, 6, undefined, 0.7), 1), hold(u("fs-gh2", "goblin_rocket", "mutants", 8, 10), 1),
  hold(u("fs-gh3", "mutant_cyborg", "mutants", 9, 8), 1), hold(u("fs-gh4", "mutant_gunner", "mutants", 4, 9), 1),
];

export const STAGE_FUSHAN_213: ScenarioDef = {
  ...blueprint212("all-213-fushan"), width: 16, height: 11,
  // 十峰山：沿用断刃山那一关的山地画面
  mapArtOrder: 18,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "石角氏族（千夫长格瑞）" },
  alliesLabel: "南方建设兵团",
  // 军列运来的就是这五百骑：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["bianyuan"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 9,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner),
  units: [...deathLegion, ...corps, ...warband, ...garrison],
  difficultyUnits: { veteran: garrisonVeteran, hardcore: garrisonHardcore },
  objectives: [
    { id: "obj-fs-gerui", type: "eliminate", text: "在卫河边截住冲过河的格瑞", targetUnitUids: [GERUI] },
    { id: "obj-fs-nest", type: "capture", text: "杀进石角氏族的巢穴，救出笼子里的幸存者", targetCoords: [NEST] },
    { id: "obj-fs-peak", type: "capture", text: "把联盟的旗插上府山最高峰", targetCoords: [PEAK] },
    { id: "obj-fs-river", type: "eliminate", text: "过了河的变种人，一个也别放回南岸", targetUnitUids: WARBAND, optional: true },
  ],
  introDialogues: [
    say("旁白", "213年夏，天堂之战开打。死亡兵团五百名玩家骑着死亡之爪，坐军列南下锦川。"),
    say("旁白", "拖板上焊着两门902毫米重型臼炮：南方军团的工厂造的，凯旋城赞助。"),
    say("旁白", "铁路尽头是卫府军事基地。近四千人的南方建设兵团，在卫河北岸修了半年。"),
    say("旁白", "府山上，石角部落的千夫长格瑞拉起了约莫千人的队伍，下山过河。"),
    say("旁白", "垃圾君趴在卫河南岸的芦苇荡里，正打算杀它们个出其不意。远处传来一声轰鸣。"),
    say("lajijun", "……什么玩意儿？"),
    say("旁白", "军列半途刹车。902毫米炮弹落进河床，蒸干了近百米宽的一段河道。"),
    say("旁白", "千人规模的变种人转瞬间没了一半。芦苇荡里的垃圾君，也没了动静。"),
    say("旁白", "格瑞咽下血和恐惧，仰头吼了一声。"),
    say("格瑞", "散开！冲锋！"),
    say("旁白", "边缘划水一马当先跳出车厢，举起了20毫米口径的“骑枪”。"),
  ],
  victoryDialogues: [
    say("旁白", "两个小时，石角氏族被清剿一空。玩家们在山上放了一把火，封住了洞穴的入口。"),
    say("旁白", "黄昏，联盟的旗帜与死亡兵团的军旗飘荡在府山的最高峰。"),
    say("旁白", "负债大眼带着一百来个子实体小弟，帮建设兵团的工兵把浮桥搭了起来。"),
    say("负债大眼", "修工事也有分，只要参团了就不算混。"),
    say("旁白", "十峰山的第一座山头拿下了。联盟的战线离血山还剩四十里山路。"),
    say("旁白", "这是联盟与火炬教会正面交锋的第一战。此战大捷！"),
  ],
  events: [
    // 729：建设兵团在阵地上看呆了；变种人也是会恐惧的
    {
      id: "evt-fs-watch", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "阵地上，建设兵团的士兵们眺望着河边。比特咽了口唾沫。"),
        say("比特", "大角鹿神在上……"),
        say("旁白", "李锦荣看着变种人转身往河里跳。它们并非不可战胜，也是会恐惧的。"),
      ],
    },
    // 729：李锦荣来请死亡兵团进营地休整，边缘谢绝，带人杀上府山
    {
      id: "evt-fs-uphill", trigger: "turn", turn: 3,
      dialogues: [
        say("李锦荣", "我是李锦荣。"),
        say("bianyuan", "死亡兵团的兵团长，边缘。"),
        say("李锦荣", "我们为你们准备了下榻的驻点，请随我们去营地内休整吧！"),
        say("bianyuan", "不必了，我们的驻地在前面那座山上！"),
        say("bianyuan", "管理者说了。让我们拿出联盟的气势来，莫让远方的朋友们看扁了！"),
        say("bianyuan", "兄弟们！随我杀上山去！把我们的旗帜插在他们的山顶！"),
      ],
    },
    // 729：负债大眼带着子实体气喘吁吁地赶到，人早就过河了
    {
      id: "evt-fs-fuzhai", trigger: "turn", turn: 4,
      dialogues: [
        say("负债大眼", "MMP！累死老子了！"),
        say("负债大眼", "人呢？那些骑狗的！"),
        say("旁白", "李锦荣茫然地指了指山上。"),
        say("负债大眼", "你们咋不修个桥？"),
        say("李锦荣", "山上可是变种人……我们急着把桥修起来，不是给自己找麻烦么。"),
        say("负债大眼", "算了算了……一会儿我来修吧，你们去把东西带过来。"),
      ],
    },
    // 729：孵化室里的铁笼子；火炬给幸存者用了药，边缘没有狠下心
    {
      id: "evt-fs-nest", trigger: "capture", coord: NEST,
      dialogues: [
        say("旁白", "巢穴最深处，十几个能塞进大象的铁笼子，幸存者挤在里面，连腿都伸不直。"),
        say("工地少年与砖", "火炬给这些幸存者使用了药物……八成是纳果，否则这儿的人们可能早就死了。"),
        say("bianyuan", "……送她们去奇点城吧。"),
        say("旁白", "无论她们以后做何选择，这个选择至少应该由她们自己来做。"),
      ],
    },
  ],
};

export const FUSHAN_UIDS = { BIANYUAN, RIDERS, CORPS, GERUI, WARBAND, GARRISON, BASE, CAVE_W, CAVE_E, NEST, PEAK };
