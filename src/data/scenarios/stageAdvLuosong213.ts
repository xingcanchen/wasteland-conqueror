import type { ScenarioDef, TerrainType } from "../../engine/types";
import { hexDistance } from "../../engine/hexMath";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 狂潮线，火炬“铁锋”骑士团视角的逆转推演（第 801~802 章）：213 年冬，死亡海岸战役的最后阶段。
// 联军控制了海涯行省八成以上的战区，残余的使徒和变种人从广田一带撤到罗松山，想靠险要的地势做最后的挣扎（801）。
// 丛林兵团和风暴兵团兵分两路在罗松山一带会师，装甲部队封死了退路，风暴兵团的炮兵阵地准备完毕（801）。
// 退到这里的使徒只剩 677 人，其中 417 名裁判庭的裁判；“铁锋”骑士团只剩 120 人；前线还有 4000 多只变种人（801）。
// 团长巴斯金向先行者“人皇”报告海北基地失联、圣子的信号消失；人皇劝他逃走，他拒绝了（801）。
// 钢铁之心号破云而来，400mm 主炮开火，巴斯金喊“准备战斗！！”跳进防炮洞；火箭弹和 W-2 攻击机随后覆盖了山头，
// 穿 K-10“铁壁”外骨骼的丛林兵团从四面八方杀上山，午夜杀鸡砍倒了巴斯金（801）；
// 链锯玩家砍倒最后一只变种人冠军，黄昏前联盟的旗插上了山顶，人皇的芯片停止运行（802）。
// 逆转推演（“做对了”的版本）：照人皇的话走。两条路都算赢——
// 趁炮击的间隙带人从西边的山沟突围出山；或者撑到黄昏（第 15 回合打完），借着夜色下山。
// 两条路都要巴斯金活着出去，七支使徒部队里至少跟出三支（撑到黄昏时还活着的，入夜一起撤走）。
// 只打仗：少量非战斗研究人员不做兵牌、不写遭遇；第 802 章链锯剖胸的描写不照搬。
// 巴斯金是将领（锁定），人皇不做将领，两人用各自的立绘说原著里的话；人皇是全息投影，只说话不打仗，不上地图。
// 兵牌：铁锋骑士团的动力装甲沿用裁判庭行刑者的数值、换了圣骑士的兵牌（和圣光骑士团一样），裁判庭的裁判用裁判庭行刑者，
// 其余使徒的外骨骼用火炬外骨骼渗透兵；变种人冠军沿用奇部落义体绿皮巨兽的数值、换了自己的兵牌，
// 扛反装甲火箭的绿皮沿用变种人无后坐力炮组的数值、换了自己的兵牌；风暴兵团封路的装甲车用 37mm 炮的“奇美拉”，侦察连用外骨骼突击队。
// 钢铁之心号、火箭炮和 W-2 攻击机不上地图，只按回合由剧情打击。
const MAP = [
  ".F..F...R...C.F.", // 0 (8,0) 北坡下的公路：风暴兵团从北线压过来；(12,0) 风暴兵团的炮兵阵地
  "F..F.u..R.uu..F.", // 1
  "..MMuMuuRuuMuMF.", // 2
  "..MuuTuuBuuuTM.F", // 3 (5,3)(12,3) 变种人的战壕；(8,3) 防炮洞
  "...MuuBuuBuuMu..", // 4 (6,4)(9,4) 防炮洞
  "......TuBCBuTuu.", // 5 (9,5) 罗松山山顶；(0~5,5) 西边的山沟；(0,3)~(0,7) 出山的小路
  "...MuuBuuBuuMu..", // 6 (6,6)(9,6) 防炮洞
  "..MuuTuuBuuuTM.F", // 7 (5,7)(12,7) 变种人的战壕；(8,7) 防炮洞
  "..MMuMuuRuuMuMF.", // 8
  "F..F.u..R.uu..F.", // 9
  ".F..F...R.....F.", // 10 (8,10) 南坡下的路：丛林兵团从海边压过来
];
// . 山脚的荒地；F 松林；u 乱石；M 崖壁；R 山路；C 据点；B 防炮洞（乱石里挖的）；T 变种人的战壕
const TERRAIN: Record<string, TerrainType> = { ".": "plains", F: "forest", u: "ruins", M: "mountain", R: "road", C: "city", B: "ruins", T: "ruins" };
const LABELS: Record<string, string> = { B: "防炮洞", T: "变种人的战壕" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({
  col, row, terrain: TERRAIN[ch],
  ...(LABELS[ch] ? { label: LABELS[ch] } : {}),
  ...(ch === "B" ? { structure: { kind: "bunker" as const, faction: "torch" as const } } : {}),
  ...(ch === "T" ? { structure: { kind: "trench" as const, faction: "allies" as const } } : {}),
})));
const cells = (pick: (ch: string, col: number, row: number) => boolean) =>
  MAP.flatMap((line, row) => [...line].flatMap((ch, col) => (pick(ch, col, row) ? [ax(col, row)] : [])));

const SUMMIT = ax(9, 5);
const ARTILLERY = ax(12, 0);
const GULLY = ax(3, 5);
// 出山的小路：西边山沟口外的五格，走到这里就算突围出山
const EXITS = [3, 4, 5, 6, 7].map((row) => ax(0, row));
const SHELTERS = cells((ch) => ch === "B");
const TRENCHES = cells((ch) => ch === "T");
// 400mm 主炮的落点：山顶两格以内、没进防炮洞的地方
const BLAST = cells((ch, col, row) => ch !== "B" && ch !== "M" && hexDistance(ax(col, row), SUMMIT) <= 2);
// 火箭弹覆盖整座山（山脚下联军自己的阵地不打），防炮洞里的人躲得过
const BARRAGE = cells((ch, col, row) => ch !== "B" && ch !== "M" && col >= 2 && col <= 13 && row >= 1 && row <= 9);
// W-2 攻击机扫的是变种人的战壕和战壕周围一圈
const FRONT = cells((ch, col, row) => ch !== "B" && ch !== "M" && TRENCHES.some((t) => hexDistance(t, ax(col, row)) <= 1));

const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(9, 5, "罗松山山顶阵地", "torch", true), ...noIncome },
  { ...site(12, 0, "风暴兵团炮兵阵地", "alliance"), ...noIncome },
  { col: 3, row: 5, terrain: "plains", label: "西边的山沟" },
  ...EXITS.map((_c, i): GridBrush => ({ col: 0, row: 3 + i, terrain: "plains", owner: "torch", isKeyObjective: true,
    label: i === 2 ? "出山的小路 · 往西边的荒野" : "出山的小路" })),
];
// 山上是火炬的；北坡脚、南坡脚、东坡脚和西边山沟口外都被联军封住了（出山的小路还在火炬手里）
const startOwner = (col: number, row: number) =>
  (col === 0 && row >= 3 && row <= 7 ? "torch" as const
    : row <= 1 || row >= 9 || col <= 2 || col >= 14 ? "alliance" as const : "torch" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// ---------- 火炬（玩家）：铁锋骑士团只剩 120 人，裁判庭 417 人，其余是穿外骨骼的使徒；士气低迷（801） ----------
const BASKIN = "ls-baskin";
const IRON = ["ls-iron-1", "ls-iron-2"];
const JUDGES = ["ls-judge-1", "ls-judge-2", "ls-judge-3"];
const EXOS = ["ls-exo-1", "ls-exo-2"];
const FOLLOWERS = [...IRON, ...JUDGES, ...EXOS];
const APOSTLES = [BASKIN, ...FOLLOWERS];
const knight = (uid: string, col: number, row: number) => u(uid, "inquisitor_executioner", "torch", col, row, undefined, 0.9, 2);
const judge = (uid: string, col: number, row: number) =>
  ({ ...u(uid, "inquisitor_executioner", "torch", col, row, undefined, 0.85, 2), morale: "low" as const });
const exo = (uid: string, col: number, row: number) =>
  ({ ...u(uid, "torch_exo_raider", "torch", col, row, undefined, 0.85, 1), morale: "low" as const });
const apostles = [
  // 巴斯金穿着动力装甲，站在人皇身后
  u(BASKIN, "inquisitor_executioner", "torch", 9, 5, "basijin", 1, 3),
  knight(IRON[0], 10, 4), knight(IRON[1], 10, 6),
  judge(JUDGES[0], 8, 4), judge(JUDGES[1], 8, 6), judge(JUDGES[2], 11, 5),
  exo(EXOS[0], 9, 3), exo(EXOS[1], 9, 7),
];

// ---------- 前线的变种人（友军）：4000 多只，被炸得晕头转向，守着半山腰的战壕 ----------
const mutant = (uid: string, defId: string, col: number, row: number, hp: number, radius: number) =>
  hold(u(uid, defId, "allies", col, row, undefined, hp, 1), radius);
const CHAMPIONS = ["ls-champion-west", "ls-champion-east"];
const mutants = [
  mutant(CHAMPIONS[0], "mutant_cyborg", 6, 5, 1, 2),
  mutant(CHAMPIONS[1], "mutant_cyborg", 12, 5, 1, 2),
  mutant("ls-mut-nw", "mutant_gunner", 5, 3, 0.85, 1),
  mutant("ls-mut-ne", "mutant_gunner", 12, 3, 0.85, 1),
  mutant("ls-mut-sw", "mutant_gunner", 5, 7, 0.85, 1),
  mutant("ls-mut-se", "mutant_gunner", 12, 7, 0.85, 1),
  mutant("ls-mut-rr", "mutant_recoilless", 8, 2, 0.85, 1),
  mutant("ls-mut-gob", "mutant_goblin", 8, 8, 0.85, 1),
];
const MUTANTS = mutants.map((x) => x.uid);

// ---------- 联军（敌方）：丛林兵团、风暴兵团 ----------
// 风暴兵团的装甲车封死了西边的山沟口（801）
const chimera = (uid: string, col: number, row: number, radius = 1) => hold(u(uid, "chimera_ifv", "alliance", col, row, undefined, 1, 2), radius);
const shield = (uid: string, col: number, row: number) => u(uid, "storm_shield_squad", "alliance", col, row, undefined, 1, 2);
const k10 = (uid: string, col: number, row: number) => u(uid, "k10_heavy_infantry", "alliance", col, row, undefined, 1, 2);
const scout = (uid: string, col: number, row: number) => u(uid, "exo_infantry", "alliance", col, row, undefined, 1, 2);
const WEST_ARMOR = ["ls-chimera-1", "ls-chimera-2"];
const westCordon = [chimera(WEST_ARMOR[0], 1, 4), chimera(WEST_ARMOR[1], 1, 6), hold(shield("ls-west-shield", 2, 5), 1)];
// 北坡脚是风暴兵团，南坡脚是丛林兵团：守着包围圈，不往山上冲
const cordon = [
  hold(shield("ls-north-1", 6, 1), 2), hold(shield("ls-north-2", 10, 1), 2),
  hold(k10("ls-south-1", 6, 9), 2), hold(k10("ls-south-2", 10, 9), 2),
];
// 山腰上的几队侦察兵是本关为了玩法加的，原著没写
const SCOUTS = [scout("ls-scout-nw", 4, 1), scout("ls-scout-sw", 4, 9)];
// 801：炮火停歇之后，K-10“铁壁”的大块头们从四面八方杀上山，午夜杀鸡打头
const SHAJI = "ls-shaji";
const ASSAULT = [
  { ...u(SHAJI, "k10_heavy_infantry", "alliance", 8, 10, "shaji", 1, 3), morale: "high" as const },
  k10("ls-assault-s1", 5, 10), k10("ls-assault-s2", 11, 10),
  k10("ls-assault-e", 15, 5),
  shield("ls-assault-n1", 4, 0), shield("ls-assault-n2", 11, 0),
];
// 801~802：后面的人压上来
const SECOND = [k10("ls-second-sw", 2, 10), k10("ls-second-se", 13, 10), shield("ls-second-nw", 2, 0)];
const THIRD = [k10("ls-third-s", 7, 10), shield("ls-third-n", 9, 0), k10("ls-third-e", 15, 6)];
// 老玩家、硬核：包围圈更厚，后面压上来的人更多
const VET_START = [chimera("ls-v-chimera", 1, 8, 2), hold(shield("ls-v-shield", 1, 2), 2)];
const HC_START = [hold(k10("ls-h-k10", 1, 3), 1)];
const VET_ASSAULT = [k10("ls-v-assault", 3, 10)];
const HC_ASSAULT = [k10("ls-h-assault", 1, 10)];
const VET_SECOND = [shield("ls-v-second", 6, 0)];
const HC_SECOND = [k10("ls-h-second", 15, 7)];

export const LUOSONG_UIDS = {
  BASKIN, IRON, JUDGES, EXOS, FOLLOWERS, APOSTLES, CHAMPIONS, MUTANTS, WEST_ARMOR, SHAJI,
  WEST_CORDON: westCordon.map((x) => x.uid), CORDON: cordon.map((x) => x.uid), SCOUTS: SCOUTS.map((x) => x.uid),
  ASSAULT: ASSAULT.map((x) => x.uid), SECOND: SECOND.map((x) => x.uid), THIRD: THIRD.map((x) => x.uid),
  VET_START: VET_START.map((x) => x.uid), HC_START: HC_START.map((x) => x.uid),
  VET_ASSAULT: VET_ASSAULT.map((x) => x.uid), HC_ASSAULT: HC_ASSAULT.map((x) => x.uid),
  VET_SECOND: VET_SECOND.map((x) => x.uid), HC_SECOND: HC_SECOND.map((x) => x.uid),
};
export const LUOSONG_COORDS = { SUMMIT, ARTILLERY, GULLY, EXITS, SHELTERS, TRENCHES, BLAST, BARRAGE, FRONT };

const STAGE_ADV_LUOSONG_213_BASE: ScenarioDef = {
  ...blueprint212("adv-213-luosong"), playerFaction: "torch", width: 16, height: 11,
  // 和主线死亡海岸、军团线广田同一片海涯行省（冬天）
  mapArtOrder: 21,
  hostileFactions: ["alliance"],
  alliesLabel: "罗松山前线的变种人",
  factionLabels: { torch: "火炬“铁锋”骑士团与裁判庭", alliance: "联盟丛林兵团与风暴兵团" },
  // 退到罗松山的就这些人：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["basijin"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 15,
  tiles: buildScenarioGrid(16, 11, "torch", "alliance", brushes, startOwner),
  units: [...apostles, ...mutants, ...westCordon, ...cordon, ...SCOUTS],
  difficultyUnits: { veteran: VET_START, hardcore: HC_START },
  objectives: [
    { id: "obj-ls-baskin", type: "evacuate", text: "照人皇的话：巴斯金从西边的小路突围出山，或者撑到黄昏、借着夜色下山",
      targetUnitUids: [BASKIN], targetCoords: EXITS },
    { id: "obj-ls-followers", type: "evacuate", text: "身边的七支使徒部队，至少带出三支",
      targetUnitUids: FOLLOWERS, targetCoords: EXITS, minCount: 3 },
    { id: "obj-ls-all", type: "evacuate", text: "一支都不丢下：七支使徒部队全部带出山", targetUnitUids: FOLLOWERS, targetCoords: EXITS, optional: true },
    { id: "obj-ls-armor", type: "eliminate", text: "打掉堵在西边山沟口的两辆“奇美拉”", targetUnitUids: WEST_ARMOR, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从火炬“铁锋”骑士团那一边打，结局不照原著。"),
    say("旁白", "213年冬，海涯行省。联军已经控制了八成以上的战区。"),
    say("旁白", "残余的使徒和变种人从广田一带撤到罗松山，想靠险要的地势做最后的挣扎。"),
    say("旁白", "丛林兵团和风暴兵团兵分两路围了上来，装甲部队封死了所有的退路。"),
    say("旁白", "乱石嶙峋的山头上，铁锋骑士团团长巴斯金向先行者“人皇”报告。"),
    say("巴斯金", "尊敬的先行者大人，我们在海北市的基地失去了联络……"),
    say("巴斯金", "我先前尝试与指挥部取得联系，但圣子的信号似乎消失了。"),
    say("巴斯金", "我们……现在怎么办？"),
    say("人皇", "从这儿逃走吧。"),
    say("旁白", "原著里，巴斯金拒绝了。"),
    say("巴斯金", "如果是那样屈辱的结局，我宁可在天国沉沦的最后一刻死去！"),
    say("旁白", "这一次，照人皇的话走：从西边的山沟突围，或者撑到黄昏，借着夜色下山。"),
  ],
  victoryDialogues: [
    say("旁白", "巴斯金带着剩下的使徒，离开了罗松山。推演到此为止。"),
    say("旁白", "原著里，巴斯金没有走。他爬出防炮洞开枪，倒在了午夜杀鸡的电锯下。"),
    say("旁白", "这场终结火炬教会的战役，在黄昏降临在罗松山的山头之前便落下了帷幕。"),
    say("旁白", "联盟的旗帜插上了山顶，最后一枚承载着圣堂的仿生学芯片也停止了运行。"),
  ],
  events: [
    // 801：两军会师；风暴兵团的炮兵阵地准备完毕
    {
      id: "evt-ls-meet", trigger: "turn", turn: 1,
      dialogues: [
        say("quanshui", "你们不行啊，鸡兄，我们这都快打完了你们才刚刚上岸。"),
        say("shaji", "有没有一种可能，正是因为我们上岸了，你们才推得这么快。"),
        say("旁白", "就在两军会师的同一时间，风暴兵团的炮兵阵地已经准备完毕。"),
      ],
    },
    // 801：钢铁之心号破云而来，400mm 炮管对准了山头
    {
      id: "evt-ls-ironheart", trigger: "turn", turn: 2,
      dialogues: [
        say("巴斯金", "已经没有机会了吗？"),
        say("人皇", "……大概是没有了。"),
        say("旁白", "人皇抬起头。钢铁之心号的舰艏劈开了云层，露出了400毫米的炮管。"),
        say("旁白", "下一发炮弹会落在山顶一带，没进防炮洞的人非死即伤。"),
      ],
    },
    // 801：400mm 主炮开火，巴斯金喊“准备战斗！！”跳进防炮洞
    {
      id: "evt-ls-maingun", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "主炮炮口炸裂出耀眼的火光。巴斯金用尽全身的力气嘶吼。"),
        say("巴斯金", "准备战斗！！"),
        say("旁白", "炮弹落在山头上。没来得及跑进防炮洞的使徒，被火焰吞没。"),
      ],
      bombard: { coords: BLAST, damage: 200, targetFactions: ["torch", "allies"] },
    },
    // 801：火箭弹在空中连成一片
    {
      id: "evt-ls-rockets", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "密密麻麻的火雨遮蔽了天空，呼啸的火箭弹在空中连成了一片。"),
        say("旁白", "无论是外骨骼还是动力装甲，在这火力面前都像是纸糊的。"),
      ],
      bombard: { coords: BARRAGE, damage: 40, targetFactions: ["torch", "allies"] },
    },
    // 801：W-2 对地攻击机像蝗虫一样扑上来
    {
      id: "evt-ls-w2", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "W-2对地攻击机像蝗虫一样扑上来，朝被炮火耕耘过的山坡倾泻弹雨。"),
        say("旁白", "一只受伤的变种人爬出战壕，举着霰弹枪朝天上开火，连飞机的影子都摸不到。"),
      ],
      bombard: { coords: FRONT, damage: 40, targetFactions: ["torch", "allies"] },
    },
    // 801：炮火声停了，K-10“铁壁”的大块头从四面八方杀上山
    {
      id: "evt-ls-assault", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "远处的炮火声终于停了，取而代之的是从四面八方围向罗松山的枪响。"),
        say("旁白", "穿K-10“铁壁”的大块头一手拎着爆弹枪，一手握着电锯，杀上山来。"),
      ],
      spawnUnits: ASSAULT,
      difficultySpawns: { veteran: VET_ASSAULT, hardcore: HC_ASSAULT },
    },
    // 801：午夜杀鸡杀到兴头上
    {
      id: "evt-ls-crazy", trigger: "turn", turn: 7,
      dialogues: [
        { ...say("shaji", "疯狂！！彻底疯狂！！哈哈哈！！！"), ifAlive: [SHAJI] },
        { ...say("旁白", "看着那恶鬼一般的模样，变种人和使徒的眼中都露出了惊恐。"), ifAlive: [SHAJI] },
        { ...say("旁白", "拎电锯的那个家伙倒下了。山上的人总算喘了一口气。"), ifDead: [SHAJI] },
      ],
    },
    // 801：钢铁之心号的舰桥上，瓦努斯放下了望远镜；后面的人压上来
    {
      id: "evt-ls-bridge", trigger: "turn", turn: 9,
      dialogues: [
        say("瓦努斯", "这片山区应该就是火炬最后的阵地了……看样子今天太阳落山之前，您就可以发表胜利的宣言了。"),
        say("chuguang", "嗯。"),
        say("旁白", "丛林兵团和风暴兵团后面的人，又压了上来。"),
      ],
      spawnUnits: SECOND,
      difficultySpawns: { veteran: VET_SECOND, hardcore: HC_SECOND },
    },
    // 802：链锯和战斧；联军的最后一波
    {
      id: "evt-ls-champion", trigger: "turn", turn: 12,
      dialogues: [
        { ...say("旁白", "变种人冠军还拎着战斧站在山坡上，一步也没有退。"), ifAlive: [CHAMPIONS[0]] },
        { ...say("旁白", "变种人冠军还拎着战斧站在山坡上，一步也没有退。"), ifDead: [CHAMPIONS[0]], ifAlive: [CHAMPIONS[1]] },
        { ...say("旁白", "最后一只变种人冠军也倒下了。"), ifDead: CHAMPIONS },
        say("旁白", "太阳偏西了。联军要赶在黄昏前收尾，最后一波人冲了上来。"),
      ],
      spawnUnits: THIRD,
    },
    // 逆转推演：黄昏降临，没突围出去的人借着夜色下山
    {
      id: "evt-ls-dusk", trigger: "turn", turn: 16,
      dialogues: [
        say("旁白", "黄昏降临在罗松山的山头。联军没能在天黑之前收尾。"),
        say("旁白", "巴斯金带着还活着的使徒，借着夜色摸下了山。"),
      ],
      withdrawUnitUids: APOSTLES,
      withdrawLog: "{n} 支使徒部队借着夜色撤下了山",
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_ADV_LUOSONG_213: ScenarioDef = dressUnits(STAGE_ADV_LUOSONG_213_BASE, [
  { uids: [BASKIN], art: "torch_paladin", label: "铁锋骑士团团长" },
  { uids: IRON, art: "torch_paladin", label: "铁锋骑士" },
  { defId: "mutant_cyborg", art: "mutant_champion", label: "变种人冠军" },
  { defId: "mutant_recoilless", art: "mutant_rocketeer", label: "火箭筒绿皮" },
]);
