import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 761~763 章：沙洲岛起义求援，两架霸王在海面放下二十艘冲锋艇，方长的连上北滩、老白的连靠南码头。
// 北联邦礁石号驱逐舰炮击南岸，近千名教会绿皮抢滩；海龙导弹的 EMP 让礁石号雷达失灵，午夜杀鸡带帝王蟹登舰。
// 755~758（北线净化）写进开场；764~783（沙洲建设、北岛决战、拉西去婆罗）写进胜利对白。
// 北上西左，岛外全是海（水格画成海）；格位为压缩示意。
const MAP = [
  "WWWWWWWWWWWWWWWW", // 0 海
  "WWWWWWWWWWWWWWWW", // 1 海：北方投送方向
  "WWWWWW....WWWWWW", // 2 北滩：方长和杜门的守军
  "WWWW.RRRRCR.WWWW", // 3 环岛公路，北侧观察点(9,3)
  "WWWWFF.C....WWWW", // 4 西林，岛心避难点(7,4)
  "WWW.F..R...F.WWW", // 5 岛心公路
  "WWWW.M.C..F.WWWW", // 6 较高的南侧居民区(7,6)
  "WWWW..CRUUC.WWWW", // 7 南码头(6,7)、海边街、郊区罐头厂(10,7)
  "WWWWW.......WWWW", // 8 南滩：绿皮登陆艇冲上来的地方
  "WWWWWWWWWWWWWWWW", // 9 海：登陆舰在外海放艇
  "WWWWWWWWWWWWWWWW", // 10 海
];
const TERRAIN: Record<string, TerrainType> = { M: "mountain", F: "forest", R: "road", U: "ruins", ".": "plains", W: "river", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const RESIDENTIAL = ax(7, 6);
const REFUGE = ax(7, 4);
const DOCK = ax(6, 7);
const CANNERY = ax(10, 7);
const REEF_SEA = ax(12, 8);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(9, 3, "北侧观察点", "alliance"), incomeCoins: 15, incomeAlloy: 4 },
  { ...site(7, 4, "岛心避难点", "alliance", true), incomeCoins: 20, incomeAlloy: 4 },
  { ...site(7, 6, "南侧居民区", "alliance", true), incomeCoins: 25, incomeAlloy: 6 },
  { ...site(6, 7, "南码头", "alliance"), incomeCoins: 15, incomeAlloy: 4 },
  { ...site(10, 7, "郊区罐头厂", "alliance"), incomeCoins: 15, incomeAlloy: 4 },
  // 北滩的沙袋阵地是杜门的人挖的（762）
  { col: 7, row: 2, terrain: "plains", structure: { kind: "trench", faction: "alliance" } },
  { col: 8, row: 2, terrain: "plains", structure: { kind: "trench", faction: "alliance" } },
];
// 沙洲岛战前没有机场，码头只能靠船上岸，修不了也造不了军舰（764 才开始建设）
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 北侧观察点: 1, 岛心避难点: 1, 南侧居民区: 2, 南码头: 1, 郊区罐头厂: 2 };

const hold = <T extends { q: number; r: number }>(v: T, c: { q: number; r: number }, radius: number) =>
  ({ ...v, anchor: { q: c.q, r: c.r, radius } });

// 两个燃烧连：老白在南码头（本人穿动力甲），方长在北滩；迫击炮近似随连火力（762）
const burning = [
  u("u20-laobai", "power_armor", "alliance", 7, 7, "laobai"),
  u("u20-south-2", "exo_infantry", "alliance", 6, 6),
  u("u20-south-3", "exo_infantry", "alliance", 8, 6),
  u("u20-south-4", "exo_infantry", "alliance", 9, 7),
  u("u20-mortar", "mortar_squad", "alliance", 7, 5),
  u("u20-fangchang", "exo_infantry", "alliance", 7, 2, "fangchang"),
  u("u20-north-2", "exo_infantry", "alliance", 6, 3),
  u("u20-north-3", "exo_infantry", "alliance", 7, 3),
];

// 杜门的沙洲岛守军（起义的警卫，军用外骨骼套警用防弹衣）：北滩两队、南侧居民撤离点两队（762）
const islandGuards = [
  hold(u("u20-guard-n1", "town_guard", "allies", 8, 2), ax(8, 2), 0),
  hold(u("u20-guard-n2", "town_guard", "allies", 8, 3), ax(8, 2), 1),
  hold(u("u20-guard-s1", "town_guard", "allies", 7, 6), RESIDENTIAL, 0),
  hold(u("u20-guard-s2", "town_guard", "allies", 6, 5), RESIDENTIAL, 1),
];

// 礁石号：北联邦驱逐舰，炮击只走剧情（章若文有意避开城区），EMP 后被帝王蟹登舰俘获（762~763）
const REEF = "u20-reef";
const reef = { ...hold(u(REEF, "federal_destroyer", "raiders", 12, 8), REEF_SEA, 0), dormant: true, dormantNote: "炮击只走剧情 · 不参与交火，等着被登舰俘获" };

// 近千名教会绿皮压缩成三批抢滩（同一次登陆分批上岸，不是三个独立军团）
const BEACH = [ax(6, 8), ax(7, 8), ax(8, 8), ax(9, 8)];
const wave = (n: number) => BEACH.map((c, i) => ({
  ...u(`u20-green-${n}-${i + 1}`, "mutant_gunner", "mutants", 0, 0), q: c.q, r: c.r,
}));
const WAVES = [wave(1), wave(2), wave(3)];
// 难度加码：同一支千人队里多上岸的几艇，落点被占时就近上岸
// 多出来的艇冲上南滩两头（主力四艇占中间四格）
const FLANKS = [ax(5, 8), ax(10, 8), ax(11, 8)];
const extra = (tag: string, n: number, count: number, from: number) => Array.from({ length: count }, (_, i) => ({
  ...u(`u20-${tag}-${n}-${i + 1}`, "mutant_gunner", "mutants", 0, 0), q: FLANKS[from + i].q, r: FLANKS[from + i].r,
}));
// 多出来的艇和基础 12 艇是同一支登陆队，全部算进歼灭目标。老玩家每批多 1 艇；
// 硬核（血量另有加码，不叠加老玩家这一组）最后一批多 2 艇。两档不同场，落点可以重叠
const VETERAN_EXTRA = [1, 1, 1];
const HARDCORE_EXTRA = [0, 0, 2];
const HARDCORE_FROM = [0, 0, 0];
const waveExtras = (n: number) => ({
  veteranOnly: extra("vog", n, VETERAN_EXTRA[n - 1], 0),
  hardcore: extra("hg", n, HARDCORE_EXTRA[n - 1], HARDCORE_FROM[n - 1]),
});
// 老玩家/硬核多上岸的艇也是同一支登陆队，一并计入歼灭目标（萌新局里没有它们，引擎自动不计）
const GREEN_UIDS = [
  ...WAVES.flat(),
  ...[1, 2, 3].flatMap((n) => { const x = waveExtras(n); return [...x.veteranOnly, ...x.hardcore]; }),
].map((x) => x.uid);

// 礁石号开炮的地方：南滩和海边街，不打居民区
const SHORE = [...BEACH, ax(8, 7), ax(9, 7)];

export const STAGE_20_SHAZHOU_213: ScenarioDef = {
  ...blueprint212("all-20-shazhou-213"), width: 16, height: 11,
  hostileFactions: ["mutants", "raiders"],
  factionLabels: { mutants: "火炬教会绿皮登陆队", raiders: "查拉斯北联邦" },
  alliesLabel: "沙洲岛守军与南海联盟",
  unlockedUnitIds: ["exo_infantry", "mortar_squad"], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "fangchang", "shaji"],
  startingResources: { coins: 200, alloy: 70, tech: 80, respawnPoints: 4 }, maxTurns: 8,
  // 南滩是无人防守的登陆场，开局划给登陆方；岛上其余地方都已起义归我方
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, (col, row) => (row === 8 && MAP[8][col] !== "W" ? "mutants" : "alliance"))
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...burning, ...islandGuards, reef],
  objectives: [
    { id: "obj-20-landing", type: "eliminate", text: "消灭抢滩的绿皮登陆队，拿下礁石号",
      targetUnitUids: GREEN_UIDS, afterEventIds: ["evt-20-reef"] },
    { id: "obj-20-hold", type: "capture", text: "守住南侧居民区和岛心避难点",
      targetCoords: [RESIDENTIAL, REFUGE], afterEventIds: ["evt-20-reef"] },
    { id: "obj-20-coast", type: "capture", text: "守住南码头和郊区罐头厂", targetCoords: [DOCK, CANNERY], optional: true },
  ],
  introDialogues: [
    say("旁白", "213年八月。北线的净化战还在推进，联盟近万人一寸寸清理独立天国留下的菌毯。"),
    say("旁白", "南海的沙洲岛不肯听查拉斯调遣，岛上警卫没流一滴血就起义了，随即向联盟求援。"),
    say("旁白", "两架霸王运输机贴着海面放下二十艘冲锋艇。方长带一个连上了北滩，老白带一个连靠上南码头。"),
    say("旁白", "警卫局长杜门把岛上的守军交给联盟指挥：居民往岛心撤，北滩由他的人守。"),
    say("laobai", "南岸是正面。查拉斯的船和教会的绿皮都会从这边来。"),
    say("fangchang", "北滩我和杜门守着。居民区和避难点，一个都不能丢。"),
  ],
  victoryDialogues: [
    say("旁白", "天亮前，最后一批绿皮在郊区罐头厂被清剿干净。这一仗燃烧死了十个人。"),
    say("旁白", "联盟缴获了那艘改装登陆舰。礁石号挂上南海联盟的旗，章若文仍当舰长。"),
    say("旁白", "九月，拉西带着约一百名部下辞去民防办的职务，去婆罗投奔月族抵抗军。"),
    say("旁白", "查拉斯手里只剩北岛和最后几艘船。南海联盟在海上布下了“拉肯”计划。"),
  ],
  events: [
    // 762：礁石号 150mm 炮击南岸空滩和海边街，章若文有意避开居民区
    {
      id: "evt-20-reef-fire", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "海平线上闪了一下。北联邦的礁石号驱逐舰开炮了，炮弹砸在南滩和海边街上。"),
        say("laobai", "炮弹都落在滩头和公路上……他们没打居民区。"),
      ],
      bombard: { coords: SHORE, damage: 30, targetFactions: ["alliance", "allies"] },
    },
    // 762：炮火一停，登陆艇冲滩
    {
      id: "evt-20-wave-1", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "炮火一停，三十多艘重型登陆艇冲上南滩。跳下来的是绿皮，穿着北岛造的外骨骼和厚钢胸板。"),
        say("laobai", "教会的绿皮！守住居民区，别让它们冲进街里！"),
      ],
      spawnUnits: WAVES[0],
      difficultySpawns: waveExtras(1),
    },
    // 762：两架雷霆对舰试探被密集阵拦下；安乐岛报来 150 海里内的 27 个信号
    {
      id: "evt-20-thunder", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "两架雷霆朝礁石号打了一轮导弹。"),
        say("旁白", "可导弹全被近防炮拦住了。通讯频道里传来地精兵团飞行员的声音。"),
        say("风清", "……这里是风清，敌方驱逐舰的火力网太密集了！我们的导弹无法突破他们的点防御系统……"),
        say("liminghui", "安乐岛的声呐和雷达在一百五十海里内发现二十七个信号，有劳空军逐一核实。"),
      ],
    },
    {
      id: "evt-20-wave-2", trigger: "turn", turn: 3,
      dialogues: [say("旁白", "第二批登陆艇冲上了南滩。")],
      spawnUnits: WAVES[1],
      difficultySpawns: waveExtras(2),
    },
    // 762：环形岛浮动机场的海龙导弹在礁石号上空炸开 EMP，雷达和声呐失灵约五分钟，火控还能用
    {
      id: "evt-20-emp", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "环形岛的浮动机场打出一枚海龙导弹，在礁石号上空炸开电磁脉冲。舰上的雷达和声呐全黑了。"),
        say("shaji", "哈哈，对面雷达瞎了！大概能撑五分钟，帝王蟹，下潜！"),
        say("旁白", "礁石号的炮没了雷达，只能照着原来的坐标往滩头盲打。"),
      ],
      bombard: { coords: SHORE, damage: 15, targetFactions: ["alliance", "allies"] },
    },
    {
      id: "evt-20-wave-3", trigger: "turn", turn: 4,
      dialogues: [say("旁白", "最后一批绿皮也上岸了。")],
      spawnUnits: WAVES[2],
      difficultySpawns: waveExtras(3),
    },
    // 763：十只帝王蟹爬上礁石号，章若文投降，安乐岛水兵接舰；其余的蟹上岸帮着清滩
    {
      id: "evt-20-reef", trigger: "turn", turn: 5,
      dialogues: [
        say("shaji", "十只帝王蟹爬上礁石号了！舰桥拿下，谁都别动！"),
        say("旁白", "舰长章若文举手投降。他说一直让炮口避开城区——岛上也有他的同胞。"),
        say("liminghui", "安乐岛的水兵正乘快艇去接舰。辛苦各位，礁石号从现在起归南海联盟。"),
        say("shaji", "剩下的蟹全部上岸，帮老白清滩！"),
      ],
      defectToFaction: "allies", defectUnitUids: [REEF], defectAnchor: { ...REEF_SEA, radius: 0 },
      spawnUnits: [
        u("u20-shaji", "king_crab", "alliance", 9, 8, "shaji"),
        u("u20-crab-2", "king_crab", "alliance", 6, 8),
      ],
    },
  ],
};

export const STAGE_20_GREEN_UIDS = GREEN_UIDS;
